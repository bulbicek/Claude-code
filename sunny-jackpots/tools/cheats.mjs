// Overí, že každá testovacia voľba naozaj dá sľúbený výsledok:  node tools/cheats.mjs
import { spin, bestWin } from '../js/engine.js';
const cases = [[{ min: 1, max: 5 }], [{ min: 10, max: 25 }], [{ min: 25, max: 50 }], [{ min: 50 }], ...[0, 1, 2, 3, 4, 5, 6, 7].map(sym => [{ sym, max: 10 }]), [{ radars: 2 }], ...[0, 1, 2, 3, null].map(tier => [{ tier }])];
let bad = 0;
for (const [c] of cases) {
  let slow = 0, ok = true;
  for (let i = 0; i < 25; i++) {
    const t0 = performance.now(), r = spin([20, 100, 2000][i % 3], c), x = r.total / r.bet; slow = Math.max(slow, performance.now() - t0);
    if ('tier' in c) ok &&= r.bonus && (c.tier === null || r.jackpot.tier === c.tier);
    else if (c.radars) ok &&= !r.bonus && r.radars.length === 2;
    else ok &&= !r.bonus && x >= (c.min ?? .01) && x < (c.max ?? Infinity) && (c.sym === undefined || bestWin(r.wins).sym === c.sym);
  }
  if (!ok) bad++; console.log(ok ? 'ok ' : 'ZLE', JSON.stringify(c), `najviac ${slow.toFixed(1)} ms`);
}
process.exit(bad ? 1 : 0);
