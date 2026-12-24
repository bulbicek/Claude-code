// Prehrávanie nôt (jednoduchý syntetizátor) a pôvodnej nahrávky.
let ctx, stopNow = null;
export const stop = () => stopNow?.();

function begin(dur, build, onTick) {
  stop();
  ctx ||= new AudioContext(); ctx.resume();
  const out = ctx.createGain(), t0 = ctx.currentTime + 0.08;
  out.connect(ctx.destination);
  build(out, t0);
  let raf = 0;
  stopNow = () => {
    stopNow = null; cancelAnimationFrame(raf);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    setTimeout(() => out.disconnect(), 120);
    onTick(null);
  };
  const me = stopNow, tick = () => {
    if (stopNow !== me) return;
    const t = ctx.currentTime - t0;
    if (t > dur) return me();
    onTick(Math.max(0, t)); raf = requestAnimationFrame(tick);
  };
  tick();
}

export function playNotes(notes, onTick) {
  const last = notes[notes.length - 1];
  // noty sa plánujú priebežne, aby dlhý nápad nevytvoril naraz tisíce oscilátorov
  let next = 0, base, bus;
  const feed = t => {
    while (next < notes.length && notes[next].t < t + 1.5) {
      const q = notes[next++], at = Math.max(ctx.currentTime, base + q.t), end = Math.max(at + 0.05, base + q.t + q.d), peak = 0.34 * q.v / 127;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((q.p - 69) / 12);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.012);
      g.gain.setTargetAtTime(peak * 0.55, at + 0.012, 0.18); g.gain.setTargetAtTime(0, end - 0.02, 0.025);
      o.connect(g).connect(bus); o.start(at); o.stop(end + 0.2);
    }
  };
  begin(last.t + last.d + 0.15, (o, t0) => { bus = o; base = t0; feed(0); }, t => { if (t !== null) feed(t); onTick(t); });
}

export function playAudio({ x, rate }, from, onTick) {
  begin(x.length / rate - from, (out, t0) => {
    const b = ctx.createBuffer(1, x.length, rate); b.copyToChannel(x, 0);
    let peak = 0.05; for (let i = 0; i < x.length; i += 7) peak = Math.max(peak, Math.abs(x[i]));
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.value = Math.min(8, 0.9 / peak); s.connect(g).connect(out); s.start(t0, from);
  }, onTick);
}
