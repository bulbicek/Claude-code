// Herná matematika. Bez DOM-u, takže beží rovnako v prehliadači aj v Node (tools/rtp.mjs).
// Všetky sumy sú v centoch. Výhry v tabuľke sú násobky CELKOVEJ stávky.

export const SYMBOLS = ['sun', 'storm', 'partly', 'sunfog', 'rain', 'snow', 'cloudy', 'fog', 'radar'];
export const WILD = 0;
export const RADAR = 8;
export const REELS = 5;
export const ROWS = 3;

export const PAYS = [ // [3x, 4x, 5x]
  [5, 25, 250],   // sun (wild)
  [2, 8, 40],     // storm
  [1.2, 5, 25],   // partly
  [1, 3, 15],     // sunfog
  [0.6, 2.4, 10], // rain
  [0.6, 2.4, 10], // snow
  [0.4, 1.2, 5],  // cloudy
  [0.4, 1.2, 5],  // fog
];

export const LINES = [
  [1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],
  [0,0,1,0,0],[2,2,1,2,2],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0],
  [2,1,1,1,2],[1,0,1,0,1],[1,2,1,2,1],[0,1,0,1,0],[2,1,2,1,2],
  [1,1,0,1,1],[1,1,2,1,1],[0,0,1,2,2],[2,2,1,0,0],[0,2,0,2,0],
];

// Počty symbolov na páse, poradie podľa SYMBOLS.
export const COUNTS = [
  [1, 3, 3, 4, 8, 3, 10, 3, 3],
  [1, 3, 5, 4, 3, 9, 3, 10, 0],
  [2, 4, 3, 5, 8, 3, 9, 3, 2],
  [2, 3, 5, 5, 5, 7, 5, 8, 0],
  [1, 3, 4, 5, 6, 6, 6, 6, 2],
];

export const BETS = [20, 40, 60, 100, 200, 300, 500, 1000, 2000];

// Jackpoty sú násobky stávky, takže návratnosť je rovnaká pri každej stávke.
export const JACKPOTS = [
  { id: 'grand', mult: 10000, weight: 4 },
  { id: 'major', mult: 1000,  weight: 40 },
  { id: 'minor', mult: 100,   weight: 1200 },
  { id: 'mini',  mult: 25,    weight: 8756 },
];

// Pevné poradie pásov: rovnaké symboly nikdy nesusedia, radar je na okne najviac raz.
function buildStrip(counts, seed) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = counts.reduce((a, b) => a + b, 0), out = Array(n).fill(-1);
  const r = counts[RADAR], off = Math.floor(rnd() * n);
  for (let i = 0; i < r; i++) out[(off + Math.round(i * n / r)) % n] = RADAR;
  const bag = [];
  counts.forEach((c, i) => { if (i !== RADAR) for (let k = 0; k < c; k++) bag.push(i); });
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  for (let i = 0; i < n; i++) if (out[i] < 0) out[i] = bag.pop();
  const near = (i, v) => [1, 2].reduce((a, d) => a + (out[(i + d) % n] === v) + (out[(i + n - d) % n] === v), 0);
  for (let pass = 0; pass < 60; pass++) for (let i = 0; i < n; i++) {
    if (out[i] === RADAR || !near(i, out[i])) continue;
    const j = Math.floor(rnd() * n);
    if (out[j] !== RADAR && !near(j, out[i]) && !near(i, out[j])) [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const STRIPS = COUNTS.map((c, i) => buildStrip(c, 7919 * (i + 3)));

// Kryptografický generátor bez modulo skreslenia.
export function randInt(n) {
  const lim = Math.floor(0x100000000 / n) * n, b = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}

export function windowAt(stops) {
  return stops.map((s, r) => Array.from({ length: ROWS }, (_, y) => STRIPS[r][(s + y) % STRIPS[r].length]));
}

// Najlepšia výhra na jednej línii zľava doprava; slnko je divoký symbol.
export function lineWin(sym) {
  let wild = 0; while (wild < REELS && sym[wild] === WILD) wild++;
  let best = wild >= 3 ? { sym: WILD, count: wild, mult: PAYS[WILD][wild - 3] } : null;
  const t = sym[wild];
  if (wild < REELS && t !== RADAR) {
    let c = wild + 1; while (c < REELS && (sym[c] === t || sym[c] === WILD)) c++;
    if (c >= 3 && (!best || PAYS[t][c - 3] > best.mult)) best = { sym: t, count: c, mult: PAYS[t][c - 3] };
  }
  return best;
}

export function evaluate(grid, bet) {
  const wins = []; let total = 0;
  LINES.forEach((ln, i) => {
    const w = lineWin(ln.map((row, r) => grid[r][row]));
    if (w) { const amount = Math.round(w.mult * bet); wins.push({ line: i, ...w, amount }); total += amount; }
  });
  const radars = [];
  grid.forEach((col, r) => col.forEach((s, y) => { if (s === RADAR) radars.push([r, y]); }));
  return { wins, total, radars, bonus: radars.length >= 3 };
}

export function drawJackpot() {
  let k = randInt(JACKPOTS.reduce((a, j) => a + j.weight, 0));
  return JACKPOTS.findIndex(j => (k -= j.weight) < 0);
}

// 12 polí (3x každý jackpot) zamiešaných tak, že ako prvá sa skompletizuje vyžrebovaná úroveň.
export function jackpotOrder(tier) {
  for (;;) {
    const a = [0,0,0,1,1,1,2,2,2,3,3,3];
    for (let i = 11; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    const c = [0,0,0,0];
    for (const t of a) if (++c[t] === 3) { if (t === tier) return a; break; }
  }
}

// Testovacie voľby: hľadá skutočnú kombináciu pásov, ktorá spĺňa zadanie.
//  { min, max } výhra v násobkoch stávky, { sym } najlepšia výhra je na danom symbole,
//  { radars: 2 } dva radary na valcoch 1 a 3, { tier } hra o jackpot s danou úrovňou (null = náhodná)
function cheatStops(c) {
  const rnd = s => Math.floor(Math.random() * s.length); let stops;
  for (let i = 0; i < 2e6; i++) {
    stops = STRIPS.map(rnd); const e = evaluate(windowAt(stops), 100), x = e.total / 100;
    if (e.bonus) continue;
    if (c.radars) { if (e.radars.length === 2 && !e.radars.some(q => q[0] === 4)) return stops; continue; }
    if (c.sym !== undefined && (!e.wins.length || bestWin(e.wins).sym !== c.sym)) continue;
    if (x >= (c.min ?? .01) && x < (c.max ?? Infinity)) return stops;
  }
  return stops;
}
export const bestWin = wins => wins.reduce((a, w) => w.mult > a.mult ? w : a);

// Kompletný výsledok jedného točenia. V ostrej prevádzke musí toto počítať server a cheat tam nepatrí.
export function spin(bet, cheat = null) {
  const jack = cheat && 'tier' in cheat, stops = cheat && !jack ? cheatStops(cheat) : STRIPS.map(s => randInt(s.length));
  if (jack) for (const r of [0, 2, 4]) {
    const at = STRIPS[r].map((s, i) => s === RADAR ? i : -1).filter(i => i >= 0);
    stops[r] = (at[randInt(at.length)] - randInt(ROWS) + STRIPS[r].length) % STRIPS[r].length;
  }
  const grid = windowAt(stops), res = { stops, grid, bet, ...evaluate(grid, bet) };
  if (res.bonus) {
    const tier = jack && cheat.tier !== null ? cheat.tier : drawJackpot();
    res.jackpot = { tier, order: jackpotOrder(tier), amount: JACKPOTS[tier].mult * bet };
  }
  return res;
}

// Presné hodnoty vypočítané z pásov a tabuľky výhier; overuje ich tools/rtp.mjs.
export const RTP = 0.957;
export const BONUS_ODDS = 178;
