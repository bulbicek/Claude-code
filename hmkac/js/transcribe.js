// Krivka výšky tónu -> noty; tónina, tempo a zarovnanie.
import { RATE, resample, trackPitch } from './pitch.js';

const median = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/** O koľko poltónu (-0,5..0,5) je spev celkovo nad/pod ladením A = 440 Hz. */
function tuning(m) {
  let c = 0, s = 0;
  for (let i = 2; i < m.length; i++) {
    // počítajú sa len pokojné miesta, nie kĺzanie medzi tónmi
    if (!(Math.abs(m[i] - m[i - 2]) < 0.25)) continue;
    c += Math.cos(2 * Math.PI * m[i]); s += Math.sin(2 * Math.PI * m[i]);
  }
  return Math.atan2(s, c) / (2 * Math.PI);
}

/** Rozdelí súvislý znejúci úsek [a, b) na tóny (Viterbi cez poltóny). */
function splitByPitch(m, a, b) {
  let lo = Infinity, hi = -Infinity;
  for (let i = a; i < b; i++) { lo = Math.min(lo, m[i]); hi = Math.max(hi, m[i]); }
  lo = Math.floor(lo); hi = Math.ceil(hi);
  const S = hi - lo + 1, CHANGE = 9;
  let cost = new Float64Array(S);
  const back = [];
  for (let i = a; i < b; i++) {
    let best = 0;
    for (let s = 1; s < S; s++) if (cost[s] < cost[best]) best = s;
    const floor = cost[best], nc = new Float64Array(S), bp = new Uint8Array(S);
    for (let s = 0; s < S; s++) {
      const stay = cost[s], jump = floor + CHANGE, d = m[i] - lo - s;
      bp[s] = stay <= jump ? s : best;
      nc[s] = Math.min(stay, jump) - floor + Math.min(4, d * d * 2.2);
    }
    cost = nc; back.push(bp);
  }
  let s = cost.indexOf(Math.min(...cost));
  const out = [];
  let end = b;
  for (let i = b - 1; i >= a; i--) {
    const p = back[i - a][s];
    if (p !== s || i === a) { out.unshift([i, end]); end = i; }
    s = p;
  }
  return out;
}

/** Miesta, kde sa ten istý tón zopakoval („da-da-da“): krátky pokles hlasitosti. */
function splitByLoudness(db, a, b) {
  const cuts = [], DIP = 5, R = 14;
  for (let i = a + 5; i < b - 5; i++) {
    if (db[i] > db[i - 1] || db[i] >= db[i + 1]) continue;
    let l = -Infinity, r = -Infinity;
    for (let k = Math.max(a, i - R); k < i; k++) l = Math.max(l, db[k]);
    for (let k = i + 1; k < Math.min(b, i + R); k++) r = Math.max(r, db[k]);
    if (Math.min(l, r) - db[i] < DIP) continue;
    if (cuts.length && i - cuts[cuts.length - 1] < 7) { if (db[i] < db[cuts[cuts.length - 1]]) cuts[cuts.length - 1] = i; } else cuts.push(i);
  }
  const edges = [a, ...cuts, b];
  return edges.slice(1).map((e, k) => [edges[k], e]);
}

/** Krivka -> noty [{t, d, p, v}] (sekundy, sekundy, MIDI číslo, sila 1–127). */
export function contourToNotes({ m, db, dt, t0 }) {
  const off = tuning(m), x = m.map(v => v - off), n = x.length;
  // preklenie 1–2 vypadnuté snímky, ak tón pokračuje
  for (let i = 1; i < n - 1; i++) {
    if (!isNaN(x[i]) || isNaN(x[i - 1])) continue;
    let j = i; while (j < n && isNaN(x[j])) j++;
    if (j < n && j - i <= 2 && Math.abs(x[j] - x[i - 1]) < 0.7) for (let k = i; k < j; k++) x[k] = x[i - 1];
    i = j;
  }
  const runs = [];
  for (let i = 0; i < n; i++) {
    if (isNaN(x[i])) continue;
    let j = i; while (j < n && !isNaN(x[j])) j++;
    for (const [a, b] of splitByPitch(x, i, j)) runs.push(...splitByLoudness(db, a, b));
    i = j;
  }
  let notes = [];
  for (const [a, b] of runs) {
    const cut = Math.floor((b - a) * 0.2);
    const pitch = median(x.subarray(a + cut, b - cut));
    let peak = -Infinity;
    for (let i = a; i < b; i++) peak = Math.max(peak, db[i]);
    notes.push({ a, b, pitch, peak });
  }
  // krátke úlomky: nábeh či doznenie pripojí k susedovi, osamotené zahodí
  const MIN = 0.075 / dt;
  for (let i = 0; i < notes.length; i++) {
    const q = notes[i];
    if (q.b - q.a >= MIN) continue;
    const nx = notes[i + 1], pv = notes[i - 1];
    if (nx && nx.a === q.b && nx.b - nx.a >= MIN) nx.a = q.a;
    else if (pv && pv.b === q.a) pv.b = q.b;
    notes.splice(i--, 1);
  }
  const top = Math.max(...notes.map(q => q.peak));
  notes = notes.filter(q => q.peak > top - 32);
  return notes.map(q => ({
    t: q.a * dt + t0, d: (q.b - q.a) * dt, p: Math.max(0, Math.min(127, Math.round(q.pitch))),
    v: Math.round(Math.max(40, Math.min(120, 108 + (q.peak - top) * 2.6))),
  }));
}

/** Celý prepis: vzorky -> {notes, key, bpm} */
export async function transcribe(samples, rate, onProgress) {
  const track = await trackPitch(resample(samples, rate, RATE), onProgress);
  const notes = track.m.length ? contourToNotes(track) : [];
  return { notes, key: detectKey(notes), bpm: detectTempo(notes) };
}

// ---------- tónina ----------
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const corr = (a, b) => {
  const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12;
  let n = 0, p = 0, q = 0;
  for (let i = 0; i < 12; i++) { const u = a[i] - ma, v = b[i] - mb; n += u * v; p += u * u; q += v * v; }
  return p && q ? n / Math.sqrt(p * q) : 0;
};
/** Číslo tóniny: 0–11 dur (C, C♯…), 12–23 mol. */
export function detectKey(notes) {
  if (!notes.length) return 0;
  const h = new Array(12).fill(0);
  for (const q of notes) h[q.p % 12] += Math.min(q.d, 1.2);
  h[notes[notes.length - 1].p % 12] += 0.4;   // melódia rada končí na základnom tóne
  let best = 0, score = -2;
  for (let k = 0; k < 24; k++) {
    const prof = k < 12 ? MAJ : MIN, c = corr(h, h.map((_, i) => prof[(i - k % 12 + 12) % 12]));
    if (c > score) { score = c; best = k; }
  }
  return best;
}
export const scaleOf = key => (key < 12 ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]).map(s => (s + key) % 12);

// ---------- tempo ----------
/** Tempo, pri ktorom začiatky nôt najlepšie sadnú na osminy; pri malom počte nôt 100. */
export function detectTempo(notes) {
  if (notes.length < 4) return 100;
  const on = notes.map(q => q.t);
  let best = 100, score = -Infinity;
  for (let bpm = 60; bpm < 180; bpm += 0.5) {
    const fit = div => {
      const g = 60 / bpm / div;
      let c = 0, s = 0;
      // porovnáva vzdialenosti blízkych nôt, takže nevadí mierne kolísanie tempa
      for (let i = 1; i < on.length; i++) for (let k = 1; k <= 2 && i >= k; k++) { c += Math.cos(2 * Math.PI * (on[i] - on[i - k]) / g); s++; }
      return c / s;
    };
    const sc = fit(1) * 0.5 + fit(2) - 0.35 * Math.abs(Math.log2(bpm / 105));
    if (sc > score) { score = sc; best = bpm; }
  }
  return Math.round(best);
}

// ---------- výsledné noty podľa nastavení ----------
/** Ručne upravené noty (fix) sa do tóniny neťahajú.
 *  @param s {bpm, grid: 0|2|4 (dielov na dobu), snap: bool, key, shift: oktávy} */
export function arrange(notes, s) {
  if (!notes.length) return [];
  const beat = 60 / s.bpm, start = notes[0].t, scale = scaleOf(s.key);
  let out = notes.map(q => {
    let p = q.p;
    if (s.snap && !q.fix && !scale.includes(p % 12)) p += scale.includes((p + 1) % 12) && !scale.includes((p + 11) % 12) ? 1 : -1;
    return { ...q, p: Math.max(0, Math.min(127, p + 12 * s.shift)), t: q.t - start };
  });
  if (s.grid) {
    const g = beat / s.grid;
    // krok sa počíta od predchádzajúcej noty, aby sa nehromadilo kolísanie tempa
    let pos = 0;
    const at = out.map((q, i) => i ? (pos += Math.max(1, Math.round((q.t - out[i - 1].t) / g))) : 0);
    out = out.map((q, i) => {
      let len = Math.max(1, Math.round(q.d / g));
      if (i + 1 < at.length) {
        const room = at[i + 1] - at[i];
        // krátky nádych pred ďalšou notou nie je pauza
        len = room - len <= 1 && q.d / g > room * 0.55 ? room : Math.min(len, room);
      }
      return { ...q, t: at[i] * g, d: len * g };
    });
  }
  return out;
}
