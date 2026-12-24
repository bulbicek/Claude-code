// Zvuk -> výška tónu v čase. Metóda YIN (cez FFT) a vyhladenie celej krivky Viterbiho algoritmom.

export const RATE = 22050;          // pracovná vzorkovacia frekvencia
export const HOP = 256;             // krok analýzy (~11,6 ms)
const N = 2048, W = 1024;           // dĺžka FFT a porovnávaného okna
const F_MIN = 65, F_MAX = 3200;     // od hlbokého hmkania po pískanie
const TAU_MIN = Math.floor(RATE / F_MAX), TAU_MAX = Math.ceil(RATE / F_MIN);
export const SPAN = W + TAU_MAX;    // koľko vzoriek potrebuje jeden odhad

export const hzToMidi = f => 69 + 12 * Math.log2(f / 440);

// ---------- FFT ----------
const cosT = new Float64Array(N / 2), sinT = new Float64Array(N / 2), rev = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0, bits = Math.log2(N); i < N; i++) {
  let r = 0;
  for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
  rev[i] = r;
}
function fft(re, im) {
  for (let i = 0; i < N; i++) {
    const j = rev[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1, step = N / size;
    for (let s = 0; s < N; s += size) {
      for (let k = 0, t = 0; k < half; k++, t += step) {
        const a = s + k, b = a + half, c = cosT[t], d = -sinT[t];
        const xr = re[b] * c - im[b] * d, xi = re[b] * d + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}

// ---------- príprava signálu ----------

/** Prevzorkuje na RATE (okienkovaný sinc, bez aliasingu). */
export function resample(x, from, to = RATE) {
  if (from === to) return x instanceof Float32Array ? x : Float32Array.from(x);
  const ratio = from / to, cut = Math.min(1, to / from) * 0.95, half = Math.ceil(12 / cut);
  const PH = 64, len = 2 * half + 2, table = new Float32Array((PH + 1) * len);
  for (let p = 0; p <= PH; p++) {
    for (let k = 0; k < len; k++) {
      const d = k - half - p / PH, u = d / (half + 1);
      const s = d === 0 ? 1 : Math.sin(Math.PI * d * cut) / (Math.PI * d * cut);
      table[p * len + k] = Math.abs(u) < 1 ? s * cut * (0.5 + 0.5 * Math.cos(Math.PI * u)) : 0;
    }
  }
  const out = new Float32Array(Math.floor(x.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const pos = i * ratio, base = Math.floor(pos), row = Math.round((pos - base) * PH) * len;
    let v = 0;
    for (let k = 0; k < len; k++) {
      const j = base + k - half;
      if (j >= 0 && j < x.length) v += x[j] * table[row + k];
    }
    out[i] = v;
  }
  return out;
}

/** Horný priepust proti vetru a dunivému hluku ulice. */
export class HighPass {
  constructor(fc = 80) {
    const w = 2 * Math.PI * fc / RATE, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
    this.b0 = (1 + c) / 2 / a0; this.b1 = -(1 + c) / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
  }
  run(x) {
    const y = new Float32Array(x.length);
    let { x1, x2, y1, y2 } = this;
    for (let i = 0; i < x.length; i++) {
      const v = this.b0 * (x[i] + x2) + this.b1 * x1 - this.a1 * y1 - this.a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    Object.assign(this, { x1, x2, y1, y2 });
    return y;
  }
}

// ---------- jeden odhad ----------
const re = new Float64Array(N), im = new Float64Array(N), cum = new Float64Array(SPAN + 1);
const cmnd = new Float64Array(TAU_MAX + 2);

/** Kandidáti na periódu od vzorky `at`: [{m: výška v MIDI, d: nepravidelnosť 0..1}] */
function candidates(x, at) {
  // dve reálne FFT naraz: re = okno W, im = celý úsek
  for (let i = 0; i < N; i++) {
    const v = i < SPAN && at + i < x.length ? x[at + i] : 0;
    re[i] = i < W ? v : 0; im[i] = v;
    if (i < SPAN) cum[i + 1] = cum[i] + v * v;
  }
  if (cum[W] < 1e-9) return [];
  fft(re, im);
  // conj(A)*B, kde A = FFT(okno), B = FFT(úsek)
  for (let k = 0; k <= N / 2; k++) {
    const j = (N - k) % N;
    const ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2;
    const pr = ar * br + ai * bi, pi = ar * bi - ai * br;
    // spätná transformácia cez FFT komplexne združeného spektra
    re[k] = pr; im[k] = -pi; re[j] = pr; im[j] = pi;
  }
  fft(re, im);
  cmnd[0] = 1;
  let sum = 0;
  for (let t = 1; t < TAU_MAX; t++) {
    const d = Math.max(0, cum[W] + cum[W + t] - cum[t] - 2 * re[t] / N);
    sum += d;
    cmnd[t] = sum > 0 ? d * t / sum : 1;
  }
  const minimum = t => {
    const a = cmnd[t - 1], b = cmnd[t], c = cmnd[t + 1], q = a - 2 * b + c;
    const s = q > 0 ? (a - c) / (2 * q) : 0;
    return { t: t + s, d: Math.max(0, b - (a - c) * s / 4) };
  };
  const isMin = t => cmnd[t] <= cmnd[t - 1] && cmnd[t] < cmnd[t + 1];
  const found = [];
  for (let t = Math.max(2, TAU_MIN); t < TAU_MAX - 1; t++) {
    if (cmnd[t] < 0.6 && isMin(t)) {
      const m = minimum(t);
      // krátke periódy (pískanie) spresníme na násobkoch periódy
      if (m.t < 40) {
        for (let k = 2; k <= 8 && m.t * k < TAU_MAX - 3; k++) {
          const g = Math.round(m.t * k);
          let b = g;
          for (let q = g - 1; q <= g + 1; q++) if (cmnd[q] < cmnd[b]) b = q;
          if (!isMin(b)) break;
          m.t = minimum(b).t / k;
        }
      }
      found.push({ m: hzToMidi(RATE / m.t), d: m.d });
    }
  }
  found.sort((a, b) => (a.d - a.m * 0.0015) - (b.d - b.m * 0.0015));
  return found.slice(0, 6);
}

/** Rýchly odhad pre živé zobrazenie. Vráti {m, db}; m je null, keď nepočuť tón. */
export function livePitch(x) {
  const at = Math.max(0, x.length - SPAN);
  let e = 0;
  for (let i = at; i < x.length; i++) e += x[i] * x[i];
  const db = 10 * Math.log10(e / Math.max(1, x.length - at) + 1e-12);
  if (db < -56) return { m: null, db };
  const c = candidates(x, at);
  const best = c.length ? Math.min(...c.map(v => v.d)) : 1;
  if (best > 0.2) return { m: null, db };
  // najvyšší tón, ktorý je takmer rovnako pravidelný ako najlepší = bez skokov o oktávu nižšie
  return { m: Math.max(...c.filter(v => v.d <= best + 0.06).map(v => v.m)), db };
}

// ---------- celá nahrávka ----------
const JUMP = 0.035, SWITCH = 0.16, UNVOICED = 0.3;

/**
 * @returns {{m: Float32Array, db: Float32Array, dt: number}} m = výška v MIDI (NaN = ticho/šum)
 */
export async function trackPitch(raw, onProgress = () => {}) {
  const x = new HighPass().run(raw);
  const n = Math.max(0, Math.floor((x.length - W) / HOP) + 1);
  const db = new Float32Array(n), cands = new Array(n);
  // hlasitosť v krátkom okne okolo stredu analyzovaného úseku
  for (let i = 0; i < n; i++) {
    let e = 0;
    const c = i * HOP + SPAN / 2 | 0;
    for (let j = c - 256; j < c + 256; j++) { const v = x[j] || 0; e += v * v; }
    db[i] = 10 * Math.log10(e / 512 + 1e-12);
  }
  const sorted = Float32Array.from(db).sort(), pct = p => sorted[Math.min(n - 1, Math.floor(p * n))];
  const gate = n ? Math.max(-66, Math.min(pct(0.1) + 6, pct(0.95) - 24)) : 0;

  let last = performance.now();
  for (let i = 0; i < n; i++) {
    cands[i] = db[i] < gate ? [] : candidates(x, i * HOP);
    if (performance.now() - last > 30) {
      onProgress(i / n);
      await new Promise(r => setTimeout(r, 0));
      last = performance.now();
    }
  }
  // Viterbi: najlacnejšia cesta cez kandidátov; posledný stav = bez tónu
  let cost = [0], states = [[null]];
  const back = [];
  for (let i = 0; i < n; i++) {
    const cur = [...cands[i], null], prev = states[i], nc = [], bp = [];
    for (const c of cur) {
      let best = Infinity, arg = 0;
      for (let j = 0; j < prev.length; j++) {
        const p = prev[j];
        const tr = !p && !c ? 0 : !p || !c ? SWITCH : Math.min(0.6, Math.abs(p.m - c.m) * JUMP);
        if (cost[j] + tr < best) { best = cost[j] + tr; arg = j; }
      }
      nc.push(best + (c ? c.d + (96 - c.m) * 0.0015 : UNVOICED));
      bp.push(arg);
    }
    const base = Math.min(...nc);
    cost = nc.map(v => v - base); states.push(cur); back.push(bp);
  }
  const m = new Float32Array(n).fill(NaN);
  let s = cost.indexOf(Math.min(...cost));
  for (let i = n - 1; i >= 0; i--) {
    const c = states[i + 1][s];
    if (c) m[i] = c.m;
    s = back[i][s];
  }
  onProgress(1);
  return { m, db, dt: HOP / RATE, t0: SPAN / 2 / RATE };
}
