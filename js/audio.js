// Microphone capture for speaking reps.
//
// While you speak it keeps a loudness reading every 50 ms (for timing metrics, computed on the phone)
// and records audio (so you can play your answer back, and optionally send it for transcription).
// Optionally the phone's own recogniser runs alongside to get a free transcript.
// Nothing is uploaded unless you've added an OpenRouter key and turned on transcription.

import { FRAME_MS } from './metrics.js';

export const micAvailable = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export const phoneRecognitionAvailable = () =>
  typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// ---------- audio helpers ----------

export function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function encodeWav(pcm, rate) {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buf;
}

/** Recorded blob → 16 kHz mono WAV as base64 (for transcription). */
export async function blobToWavB64(blob, rate = 16000) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  let decoded;
  try { decoded = await ac.decodeAudioData(await blob.arrayBuffer()); } finally { ac.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  return toBase64(encodeWav(pcm, rate));
}

// ---------- capture ----------

export class Capture {
  /**
   * opts.maxSeconds: stop by itself after this long.
   * opts.recognise: also run the phone's recogniser for a free transcript.
   * opts.onLevel(rms): called every frame (for a live level meter).
   */
  async start(opts = {}) {
    this.opts = opts;
    this.stream = await navigator.mediaDevices.getUserMedia({
      // processing off, so pause timing isn't distorted by noise gating or gain changes
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    this.frames = [];
    this.chunks = [];
    this.startedAt = performance.now();
    this.rec = new MediaRecorder(this.stream);
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.stopped = new Promise((resolve) => { this.rec.onstop = resolve; });
    this.rec.start();

    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const src = this.ctx.createMediaStreamSource(this.stream);
    const an = this.ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    this.meter = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const x of buf) sum += x * x;
      const rms = Math.sqrt(sum / buf.length);
      this.frames.push(Math.round(rms * 10000) / 10000);
      opts.onLevel?.(rms);
    }, FRAME_MS);

    if (opts.maxSeconds) this.timer = setTimeout(() => opts.onMax?.(), opts.maxSeconds * 1000);
    if (opts.recognise && phoneRecognitionAvailable()) this.startRecognition(opts.lang || 'en-GB');
  }

  startRecognition(lang) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.texts = [];
    this.recWanted = true;
    const begin = () => {
      const r = new SR();
      r.lang = lang;
      r.continuous = true;
      r.interimResults = false;
      r.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) this.texts.push(ev.results[i][0].transcript.trim());
        }
      };
      r.onerror = () => {};
      // The recogniser stops after a silence; restart so pauses don't end the transcript.
      r.onend = () => { if (this.recWanted) { try { begin(); } catch { /* ignore */ } } else this.recDone?.(); };
      this.sr = r;
      try { r.start(); } catch { /* mic busy on some phones: skip the free transcript */ }
    };
    this.recEnded = new Promise((resolve) => { this.recDone = resolve; });
    begin();
  }

  /** Seconds since start. */
  elapsed() { return (performance.now() - this.startedAt) / 1000; }

  /** Stop. Returns {frames, blob, seconds, phoneText}. */
  async stop() {
    clearTimeout(this.timer);
    clearInterval(this.meter);
    if (this.rec?.state === 'recording') this.rec.stop();
    let phoneText = '';
    if (this.sr) {
      this.recWanted = false;
      try { this.sr.stop(); } catch { /* ignore */ }
      await Promise.race([this.recEnded, new Promise((r) => setTimeout(r, 2000))]);
      phoneText = (this.texts || []).join(' ').trim();
    }
    await this.stopped;
    const seconds = this.elapsed();
    this.release();
    const blob = new Blob(this.chunks, { type: this.rec?.mimeType || 'audio/webm' });
    return { frames: this.frames, blob, seconds, phoneText };
  }

  cancel() {
    clearTimeout(this.timer);
    clearInterval(this.meter);
    this.recWanted = false;
    try { this.sr?.abort(); } catch { /* ignore */ }
    try { if (this.rec?.state === 'recording') this.rec.stop(); } catch { /* ignore */ }
    this.release();
  }

  release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

/** Ask for the microphone once, with a friendly error. */
export function micError(err) {
  if (err?.name === 'NotAllowedError') return 'Microphone permission was denied. Allow it in Chrome: ⋮ → Settings → Site settings → Microphone.';
  if (err?.name === 'NotFoundError') return 'No microphone was found.';
  return err?.message || 'Could not start the microphone.';
}
