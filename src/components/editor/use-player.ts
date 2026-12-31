"use client";
import * as React from "react";
import { audioCtx } from "@/lib/audio";

/** Plays [start, end] of an AudioBuffer; exposes clip-relative time t. */
export function usePlayer(buffer: AudioBuffer | null, start: number, end: number, loop: boolean, fades: { in: number; out: number } = { in: 0, out: 0 }) {
  const [playing, setPlaying] = React.useState(false);
  const [t, setT] = React.useState(0);
  const [muted, setMuted] = React.useState(false);
  const src = React.useRef<AudioBufferSourceNode | null>(null);
  const gain = React.useRef<GainNode | null>(null);
  const fade = React.useRef<GainNode | null>(null);
  const anchor = React.useRef({ ctxTime: 0, t: 0 });
  const raf = React.useRef(0);
  const dur = Math.max(0, end - start);
  const tRef = React.useRef(0);
  tRef.current = t;

  const stopNode = () => { if (src.current) { src.current.onended = null; try { src.current.stop(); } catch {} src.current.disconnect(); src.current = null; } cancelAnimationFrame(raf.current); };

  const playFrom = React.useCallback((from: number) => {
    if (!buffer) return;
    const ctx = audioCtx();
    if (ctx.state === "suspended") ctx.resume();
    stopNode();
    if (!gain.current) { gain.current = ctx.createGain(); gain.current.connect(ctx.destination); }
    if (!fade.current) { fade.current = ctx.createGain(); fade.current.connect(gain.current); }
    gain.current.gain.value = muted ? 0 : 1;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(fade.current);
    const f = from >= dur - 0.05 ? 0 : from;
    // fade envelope, scheduled on the audio clock
    const g = fade.current.gain, now = ctx.currentTime;
    const level = (x: number) => Math.min(1, fades.in ? x / fades.in : 1, fades.out ? Math.max(0, dur - x) / fades.out : 1);
    g.cancelScheduledValues(now);
    g.setValueAtTime(level(f), now);
    if (fades.in && f < fades.in) g.linearRampToValueAtTime(1, now + (fades.in - f));
    if (fades.out) { const t0 = Math.max(f, dur - fades.out); g.setValueAtTime(level(t0), now + (t0 - f)); g.linearRampToValueAtTime(0, now + (dur - f)); }
    node.start(0, start + f, Math.max(0.01, dur - f));
    src.current = node;
    anchor.current = { ctxTime: ctx.currentTime, t: f };
    setPlaying(true);
    const tick = () => {
      const now = anchor.current.t + (ctx.currentTime - anchor.current.ctxTime);
      if (now >= dur) {
        if (loop) { playFrom(0); return; }
        stopNode(); setPlaying(false); setT(dur); return;
      }
      setT(now);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [buffer, start, dur, loop, muted, fades.in, fades.out]);

  const pause = React.useCallback(() => { stopNode(); setPlaying(false); }, []);
  const toggle = React.useCallback(() => (playing ? pause() : playFrom(tRef.current)), [playing, pause, playFrom]);
  const seek = React.useCallback((to: number) => {
    const c = Math.max(0, Math.min(dur, to));
    setT(c);
    if (playing) playFrom(c);
  }, [dur, playing, playFrom]);

  React.useEffect(() => { if (gain.current) gain.current.gain.value = muted ? 0 : 1; }, [muted]);
  // trim changed → keep time in range, restart if playing
  React.useEffect(() => { if (tRef.current > dur) setT(0); if (playing) playFrom(Math.min(tRef.current, dur)); }, [start, end]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => stopNode(), []);

  return { playing, t, toggle, pause, seek, muted, setMuted, dur };
}
