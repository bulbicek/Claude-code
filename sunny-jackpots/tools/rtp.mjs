// Presná návratnosť (výpočet) + kontrolná simulácia:  node tools/rtp.mjs [počet_točení]
import { STRIPS, COUNTS, JACKPOTS, SYMBOLS, PAYS, RADAR, RTP, BONUS_ODDS, lineWin, spin, drawJackpot, jackpotOrder, LINES } from '../js/engine.js';
const p = COUNTS.map(c => { const n = c.reduce((a, b) => a + b); return c.map(x => x / n); });
let line = 0; const bySym = SYMBOLS.map(() => 0);
const go = (r, s, q) => { if (!q) return; if (r === 5) { const w = lineWin(s); if (w) { line += q * w.mult; bySym[w.sym] += q * w.mult; } return; } for (let i = 0; i < 9; i++) go(r + 1, [...s, i], q * p[r][i]); };
go(0, [], 1);
const trig = [0, 2, 4].reduce((a, r) => a * 3 * p[r][RADAR], 1), W = JACKPOTS.reduce((a, j) => a + j.weight, 0);
const ev = JACKPOTS.reduce((a, j) => a + j.mult * j.weight / W, 0);
STRIPS.forEach((s, r) => { s.forEach((x, i) => { if (x === RADAR && (s[(i + 1) % s.length] === RADAR || s[(i + 2) % s.length] === RADAR)) throw Error('radar 2x v okne'); if (x === s[(i + 1) % s.length]) console.log('susedia', r, i, SYMBOLS[x]); }); });
const base = line * LINES.length, jp = trig * ev;
console.log('základná hra', (base * 100).toFixed(2) + ' %', ' jackpoty', (jp * 100).toFixed(2) + ' %', ' RTP', ((base + jp) * 100).toFixed(2) + ' %', ' bonus 1 :', (1 / trig).toFixed(0));
console.log(JACKPOTS.map(j => `${j.id} 1:${Math.round(W / j.weight / trig)}`).join('  '));
const N = +process.argv[2] || 300000; let pay = 0, sq = 0, hit = 0, b = 0, big = 0;
for (let i = 0; i < N; i++) { const s = spin(100); const t = s.total + 0; pay += t; sq += t * t; if (t) hit++; if (s.bonus) b++; if (t >= 1000) big++; }
const m = pay / N; console.log(`simulácia ${N}: základ ${m.toFixed(2)} % ± ${(1.96 * Math.sqrt((sq / N - m * m) / N)).toFixed(2)}, výherné točenia ${(hit / N * 100).toFixed(1)} %, bonus 1:${(N / b).toFixed(0)}, ≥10x 1:${(N / big).toFixed(0)}`);
const c = [0, 0, 0, 0]; for (let i = 0; i < 200000; i++) c[drawJackpot()]++; console.log('žreb jackpotov /200k', c.join(' '));
for (let t = 0; t < 4; t++) for (let i = 0; i < 300; i++) { const o = jackpotOrder(t), k = [0, 0, 0, 0]; const f = o.find(x => ++k[x] === 3); if (f !== t) throw Error('poradie'); }
if (Math.abs(base + jp - RTP) > .0005 || Math.round(1 / trig) !== BONUS_ODDS) { console.error('RTP alebo BONUS_ODDS v engine.js nesedí s výpočtom'); process.exit(1); }
