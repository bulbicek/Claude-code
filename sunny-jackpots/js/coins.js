// Dážď zlatých mincí nad celou hrou (2D plátno, beží len keď má čo kresliť).
const cv = document.getElementById('coins'), g = cv.getContext('2d'), N = 16, Z = 96; let P = [], run = false, W, H, d, left = 0, rate = 0, acc = 0;
const sheet = document.createElement('canvas'); sheet.width = Z * N; sheet.height = Z;
{ const c = sheet.getContext('2d'); for (let i = 0; i < N; i++) { const k = Math.abs(Math.cos(i / N * Math.PI)), rx = Math.max(4, 42 * k); c.save(); c.translate(i * Z + Z / 2, Z / 2);
  const e = (r, dx, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(dx, 0, rx * r, 42 * r, 0, 0, 7); c.fill(); }; const l = (a, b, m) => { const q = c.createLinearGradient(-rx, -42, rx, 42); q.addColorStop(0, a); q.addColorStop(.5, b); q.addColorStop(1, m); return q; };
  e(1, 3 * (1 - k) + 1.5, '#8a4b04'); e(1, 0, l('#fff3b0', '#ffc93a', '#c97a08')); e(.84, 0, l('#d98a10', '#f7b52a', '#fff0a8')); e(.78, 0, l('#ffe88a', '#ffc02e', '#e2930f'));
  c.scale(Math.max(.1, k), 1); c.fillStyle = '#a85c05'; c.beginPath(); for (let j = 0; j < 24; j++) { const a = j / 24 * Math.PI * 2, r = j % 2 ? 15 : 25; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.restore(); } }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function coins(sec, perSec) { if (calm) perSec *= .2; left = sec; rate = perSec; if (!run) { run = true; d = Math.min(devicePixelRatio || 1, 1.5); let last = performance.now(); const f = t => { const dt = Math.min(.05, (t - last) / 1000); last = t; step(dt); if (P.length || left > 0) requestAnimationFrame(f); else { run = false; g.clearRect(0, 0, cv.width, cv.height); } }; requestAnimationFrame(f); } }
export const stopCoins = (now = false) => { left = 0; if (now) P = []; };
function step(dt) {
  W = innerWidth; H = innerHeight; if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); } if (cv.height !== Math.round(H * d)) cv.height = Math.round(H * d);
  const u = Math.min(W, H) / 800; if (left > 0) { left -= dt; acc += dt * rate; while (acc > 1) { acc--; const s = Math.random() < .5 ? -1 : 1; P.push({ x: W / 2 - s * W * .42 * Math.random(), y: H * 1.03, vx: s * (60 + Math.random() * 260) * u, vy: -(850 + Math.random() * 620) * u * Math.max(1, H / 900 / u * .8), s: (30 + Math.random() * 42) * u, f: Math.random() * N, w: 8 + Math.random() * 16, r: Math.random() * 6 }); } }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  for (const p of P) { p.vy += 1150 * u * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.f += p.w * dt; p.r += dt; g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.r) * .6); g.drawImage(sheet, (Math.floor(p.f) % N) * Z, 0, Z, Z, -p.s / 2, -p.s / 2, p.s, p.s); g.restore(); }
  P = P.filter(p => p.y < H * 1.1 || p.vy < 0);
}
