// Umelé hmkanie so známou melódiou: kĺzanie, vibrato, rozladenie, dych, šum.
export function hum(notes, { rate = 22050, detune = 0, vib = 0.25, noise = 0.004, glide = 0.05, wobble = 0.12, harm = [1, 0.5, 0.25, 0.12, 0.06], rumble = 0, seed = 1 } = {}) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const end = Math.max(...notes.map(n => n[0] + n[1])) + 0.4, x = new Float32Array(Math.ceil(end * rate));
  let ph = 0, cur = null, lp = 0;
  const off = notes.map(() => (rnd() - 0.5) * 2 * wobble);
  for (let i = 0; i < x.length; i++) {
    const t = i / rate, k = notes.findIndex(n => t >= n[0] && t < n[0] + n[1]);
    let v = 0;
    if (k >= 0) {
      const [a, d, p] = notes[k], target = p + detune + off[k];
      if (cur === null) cur = target - 0.8;
      cur += (target - cur) / (glide * rate / 3);
      const u = t - a, env = Math.min(1, u / 0.03, (d - u) / 0.04);
      const f = 440 * 2 ** ((cur + (u > 0.2 ? vib * Math.sin(2 * Math.PI * 5.5 * t) : 0) - 69) / 12);
      ph += 2 * Math.PI * f / rate;
      harm.forEach((h, j) => { if (f * (j + 1) < rate / 2) v += h * Math.sin(ph * (j + 1)); });
      v *= 0.18 * (0.25 + 0.75 * env);
    } else if (cur !== null && !notes.some(n => Math.abs(t - n[0]) < 0.05)) cur = null;
    const w = rnd() - 0.5; lp += (w - lp) * 0.01;
    x[i] = v + w * 2 * noise + lp * rumble;
  }
  return x;
}
export function melody(pitches, beats, bpm = 100, gap = 0.04, start = 0.5) {
  let t = start; return pitches.map((p, i) => { const d = beats[i] * 60 / bpm, n = [t, d - gap, p]; t += d; return n; }).filter(n => n[2]);
}
