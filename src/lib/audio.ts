"use client";

let ctx: AudioContext | null = null;
export function audioCtx() {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}

export async function decodeBlob(blob: Blob): Promise<AudioBuffer> {
  const buf = await blob.arrayBuffer();
  return await audioCtx().decodeAudioData(buf.slice(0));
}

/** Peak (max abs) per bucket, normalised to 0..1 over the whole file. */
export function computePeaks(buffer: AudioBuffer, buckets: number, from = 0, to = buffer.duration): number[] {
  const sr = buffer.sampleRate;
  const start = Math.floor(from * sr);
  const end = Math.min(buffer.length, Math.floor(to * sr));
  const span = Math.max(1, end - start);
  const chans = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const out = new Array(buckets).fill(0);
  const per = span / buckets;
  for (let b = 0; b < buckets; b++) {
    const s0 = start + Math.floor(b * per);
    const s1 = Math.min(end, start + Math.floor((b + 1) * per));
    let m = 0;
    const step = Math.max(1, Math.floor((s1 - s0) / 400)); // sample, fast on long files
    for (let s = s0; s < s1; s += step) for (const c of chans) { const v = Math.abs(c[s]); if (v > m) m = v; }
    out[b] = m;
  }
  const max = Math.max(0.0001, ...out);
  return out.map((v) => +(v / max).toFixed(3));
}

/** RMS envelope at `fps` frames per second, normalised 0..1. Drives the live pulse. */
export function computeEnvelope(buffer: AudioBuffer, fps = 30): Float32Array {
  const sr = buffer.sampleRate;
  const per = Math.floor(sr / fps);
  const n = Math.ceil(buffer.length / per);
  const data = buffer.getChannelData(0);
  const env = new Float32Array(n);
  let max = 0.0001;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    const s0 = i * per;
    const s1 = Math.min(buffer.length, s0 + per);
    for (let s = s0; s < s1; s += 4) sum += data[s] * data[s];
    env[i] = Math.sqrt(sum / Math.max(1, (s1 - s0) / 4));
    if (env[i] > max) max = env[i];
  }
  for (let i = 0; i < n; i++) env[i] /= max;
  return env;
}

/** A speech-like 42 s sample episode, synthesised locally so new users can try the editor instantly. */
export async function synthSample(seconds = 42): Promise<Blob> {
  const sr = 44100;
  const off = new OfflineAudioContext(1, sr * seconds, sr);
  const master = off.createGain();
  master.gain.value = 0.6;
  master.connect(off.destination);
  // soft room tone
  const noiseBuf = off.createBuffer(1, sr * seconds, sr);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * 0.004;
  const noise = off.createBufferSource();
  noise.buffer = noiseBuf;
  noise.connect(master);
  noise.start();
  let t = 0.4;
  let rnd = 7;
  const r = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  while (t < seconds - 0.6) {
    const words = 3 + Math.floor(r() * 7);
    for (let w = 0; w < words && t < seconds - 0.6; w++) {
      const syll = 1 + Math.floor(r() * 3);
      for (let s = 0; s < syll; s++) {
        const dur = 0.09 + r() * 0.14;
        const osc = off.createOscillator();
        osc.type = "sawtooth";
        const f0 = 115 + r() * 55;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.linearRampToValueAtTime(f0 * (0.9 + r() * 0.25), t + dur);
        const formant = off.createBiquadFilter();
        formant.type = "bandpass";
        formant.frequency.value = 500 + r() * 1800;
        formant.Q.value = 3;
        const g = off.createGain();
        const peak = 0.25 + r() * 0.75;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(formant).connect(g).connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.02);
        t += dur + 0.015;
      }
      t += 0.06 + r() * 0.08;
    }
    t += 0.25 + r() * 0.55; // breath between phrases
  }
  const rendered = await off.startRendering();
  return encodeWav(rendered);
}

export function encodeWav(buffer: AudioBuffer, from = 0, to = buffer.duration): Blob {
  const sr = buffer.sampleRate;
  const s0 = Math.floor(from * sr);
  const s1 = Math.min(buffer.length, Math.floor(to * sr));
  const ch = buffer.numberOfChannels;
  const n = s1 - s0;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); out.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVE"); w(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, i) => buffer.getChannelData(i));
  let o = 44;
  for (let i = s0; i < s1; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, chans[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], { type: "audio/wav" });
}
