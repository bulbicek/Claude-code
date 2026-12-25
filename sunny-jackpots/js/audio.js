// Všetky zvuky sa syntetizujú, hra nepoužíva žiadne zvukové súbory.
let ac, out, musicBus, noiseBuf, on = true, timer = 0, step = 0, nextT = 0, spinNode = null, sus = null;
const f = m => 440 * 2 ** ((m - 69) / 12);

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
  out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = .5; musicBus.connect(out);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextT = ac.currentTime + .1; timer = setInterval(music, 90);
}
export function setSound(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .03); }

function tone(m, t, len, vol = .2, type = 'triangle', bus = out, slide = 0) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f(m), s); if (slide) o.frequency.exponentialRampToValueAtTime(f(m + slide), s + len);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.0008, s + len);
  o.connect(g).connect(bus); o.start(s); o.stop(s + len + .02);
}
function noise(t, len, vol, freq, q = 1, type = 'lowpass', to = 0) {
  if (!ac) return; const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t;
  n.buffer = noiseBuf; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(freq, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + len);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + Math.min(.04, len / 4)); g.gain.exponentialRampToValueAtTime(.0008, s + len);
  n.connect(b).connect(g).connect(out); n.start(s, Math.random()); n.stop(s + len + .05); return { n, g };
}
const chords = [[45, 57, 60, 64, 67], [41, 57, 60, 65, 69], [48, 55, 60, 64, 71], [43, 55, 59, 62, 69]];
const stormy = [[45, 57, 60, 64, 69], [44, 56, 59, 64, 68], [41, 57, 60, 65, 69], [40, 56, 59, 62, 68]]; let tense = false;
export function bonusMusic(v) { tense = v; step = 0; duck(v ? .75 : .5); }
function music() { // tichá štúdiová slučka, v hre o jackpot rýchlejšia a dramatickejšia
  if (!ac || document.hidden) { if (ac) nextT = ac.currentTime + .1; return; }
  while (nextT < ac.currentTime + .25) {
    const t = nextT - ac.currentTime, c = (tense ? stormy : chords)[(step >> 4) % 4], k = step % 16;
    if (tense ? k % 2 === 0 : k === 0 || k === 6 || k === 10) tone(c[0] - 12, t, .5, .13, 'triangle', musicBus);
    if (k === 0) c.slice(1).forEach(n => tone(n, t, 2.3, .022, 'sawtooth', musicBus));
    if ([0, 3, 6, 8, 11, 14].includes(k)) tone(c[1 + (step * 7 + (step >> 3)) % 4] + 12, t, .3, .045, 'sine', musicBus);
    nextT += tense ? .105 : .135; step++;
  }
}
export function duck(v) { if (ac) musicBus.gain.setTargetAtTime(v, ac.currentTime, .25); }

export const sfx = {
  click() { tone(84, 0, .05, .1, 'square'); },
  spin() { noise(0, .35, .12, 500, 1.2, 'bandpass', 2600); if (ac && !spinNode) { spinNode = noise(0, 30, .035, 900, .7, 'bandpass'); } },
  spinEnd() { if (spinNode) { spinNode.g.gain.cancelScheduledValues(ac.currentTime); spinNode.g.gain.setTargetAtTime(0, ac.currentTime, .05); spinNode.n.stop(ac.currentTime + .3); spinNode = null; } },
  stop(r) { tone(43 + r, 0, .13, .3, 'sine', out, -9); noise(0, .05, .13, 2600); },
  radar(n) { tone(76 + n * 4, 0, .75, .24, 'sine'); tone(88 + n * 4, 0, .4, .09, 'sine'); tone(76 + n * 4, .16, .6, .08, 'sine'); },
  // Stupňujúce sa napätie na d sekúnd: stúpajúci tón, zrýchľujúci sa tlkot a pípanie radaru.
  suspense(d = 3) {
    if (!ac) return; duck(.08); sus = ac.createGain(); sus.connect(out);
    tone(45, 0, d + .4, .09, 'sawtooth', sus, 19); tone(57, 0, d + .4, .05, 'triangle', sus, 19);
    for (let t = 0, i = 0; t < d; i++) { const k = t / d, gap = .46 - .32 * k; tone(38, t, .16, .34, 'sine', sus, -10); tone(76 + Math.floor(k * 12), t + gap / 2, .12, .05 + .06 * k, 'sine', sus); if (i % 2) tone(64 + Math.floor(k * 12), t, .09, .05, 'square', sus); t += gap; }
  },
  suspenseEnd() { if (!sus) return; const s = sus; sus = null; s.gain.setTargetAtTime(0, ac.currentTime, .04); setTimeout(() => s.disconnect(), 400); duck(.5); },
  win(x) { const s = [72, 76, 79, 84, 88, 91, 96], n = x < 1 ? 3 : x < 5 ? 5 : 7; for (let i = 0; i < n; i++) { tone(s[i], i * .085, .32, .16); tone(s[i] + 12, i * .085, .18, .05, 'sine'); } },
  tick() { tone(96, 0, .04, .05, 'square'); },
  coin() { tone(95, 0, .07, .07, 'square'); tone(100, .06, .22, .07, 'square'); },
  fanfare() { [[60, 0], [64, .13], [67, .26], [72, .4], [67, .62], [72, .76]].forEach(([n, t], i) => [0, 4, 7].forEach(k => tone(n + k, t, i === 5 ? 1.5 : .28, .085, 'sawtooth'))); noise(.76, 1.3, .07, 6000, .5, 'highpass'); },
  reveal(k) { [0, 7, 12].forEach((d, i) => tone(64 + k * 3 + d, i * .06, .4, .14)); },
  storm() { noise(0, .12, .4, 5000); noise(.05, 1.9, .55, 220, .6, 'lowpass', 60); },
  rain() { noise(0, 2.2, .1, 3800, .4, 'bandpass'); },
  snow() { [96, 91, 88, 84, 79].forEach((n, i) => tone(n, i * .12, .5, .07, 'sine')); },
  fog() { noise(0, 2, .13, 300, 2, 'bandpass', 700); },
  sun() { [60, 64, 67, 72, 76].forEach((n, i) => tone(n, i * .05, 1.5, .07, 'sine')); },
  bonus() { duck(.15); [0, .22, .44].forEach((t, i) => tone(79 + i * 5, t, .5, .22, 'sine')); [69, 69, 69, 76, 81].forEach((n, i) => tone(n, .8 + [0, .12, .24, .36, .6][i], i > 3 ? 1.1 : .2, .13, 'sawtooth')); },
};
