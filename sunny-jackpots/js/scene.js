// Kreslená scéna: štúdio, valce, moderátorka a počasie.
import { GL, FX, fxAtlas } from './gl.js';
import { STRIPS, LINES, RADAR, ROWS, REELS } from './engine.js';
import { sfx } from './audio.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a);
const GOLD = [1, .78, .28];
// V jednosúborovej verzii (tools/build.mjs) sú obrázky vložené priamo v stránke.
export const asset = n => globalThis.SUNNY_ASSETS?.[n] ?? `assets/${n}`;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

export class Scene {
  constructor(canvas) {
    this.gl = new GL(canvas); this.t = 0; this.parts = []; this.fx = []; this.flash = 0; this.dim = 0; this.hide = 0;
    this.storm = 0; this.win = null; this.shown = null; this.hot = -1; this.tz = 0; this.teaseLand = 1.2;
    this.reels = STRIPS.map((s, r) => ({ r, off: 3, map: new Map(), base: Math.floor(Math.random() * s.length), v: 0, mode: 'idle', land: [0, 0, 0] }));
    this.a = { breath: 0, sway: 0, arm: 0, head: 0, blink: 0, mouth: 0, light: 0, lift: 0, nextBlink: 2 };
    this.wind = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(.4, 1) }));
  }
  async load(progress) {
    const names = ['studio-land', 'studio-port', 'symbols', 'symbols-blur', 'symbols-glow', 'anchor', 'wild']; let n = 0;
    const im = await Promise.all(names.map(k => load(asset(`${k}.webp`)).then(i => (progress(++n / names.length), i))));
    const T = im.map(i => this.gl.texture(i)); [this.land, this.port, this.sym, this.blur, this.glow, this.anc, this.wild] = T; this.tfx = this.gl.texture(fxAtlas());
  }
  // ---- rozloženie ----
  layout(W, H, barH) {
    const L = this.L = { W, H, port: W < H }, A = H - barH; L.A = A;
    if (!L.port) {
      const S = L.S = Math.min(W / 1672, A / 807), ex = W - 1672 * S, ey = A - 807 * S;
      L.cw = 243 * S; L.ch = 195 * S + Math.min(ey * .2, 40 * S); L.sz = Math.min(L.ch * 1.24, 242 * S);
      L.rx = 155 * S + ex * .5; L.floor = A - 55 * S; L.top = 150 * S;
      L.ry = (L.top + L.floor) / 2 + 20 * S - L.ch; const k = 1 + Math.min(.06, ey / (807 * S));
      const aw = 512 * S * k, ah = 657 * S * k; // končeky prstov (3 % šírky obrázka) siahajú kúsok do bunky piateho valca
      L.anc = [L.rx + L.cw * 4.33 - aw * .03, A - ah + 6 * S, aw, ah];
      L.logo = [L.rx + 1205 * S, 2 * S, 300 * S]; L.jack = [L.rx - 101 * S, 18 * S, S];
      if (ey > 60 * S) L.logo[1] = Math.max(2 * S, L.anc[1] - 172 * S);
    } else {
      const S = L.S = Math.min(W / 1080, A / 1390), m = (W - 1080 * S) / 2;
      L.cw = 212 * S; L.ch = 186 * S + clamp((A - 1500 * S) * .12, 0, 22 * S); L.sz = Math.min(L.ch * 1.26, 224 * S); L.rx = m + 116 * S;
      L.floor = A - 58 * S; L.ry = L.floor - L.ch * 2.5 - 8 * S; L.top = L.ry - L.ch * .62;
      const z0 = 292 * S, z = L.top - z0, k = z / (657 * .60), aw = Math.min(512 * k, W * .91), ah = aw / 512 * 657;
      L.anc = [W - aw * .945 + 6 * S - m * .4, L.top - ah * .60, aw, ah];
      const lw = Math.min(z * .92, 430 * S); L.logo = [m + 14 * S, z0 + Math.max(0, z * .05), lw]; L.jack = [m + 14 * S, 14 * S, S];
    }
    const T = L.port ? this.port : this.land, fy = .8, k = Math.max(W / T.w, L.floor / (T.h * fy), (A - L.floor) / (T.h * (1 - fy)));
    L.bg = [L.port ? (W - T.w * k) / 2 : W - T.w * k, L.floor - T.h * fy * k, k]; return L;
  }
  cell(r, y) { const L = this.L; return [L.rx + r * L.cw, L.ry + y * L.ch]; }
  // ---- valce ----
  at(R, j) { if (!R.map.has(j)) { const s = STRIPS[R.r]; R.map.set(j, s[(((R.base - j) % s.length) + s.length) % s.length]); } return R.map.get(j); }
  setGrid(stops) { this.reels.forEach((R, r) => { R.map.clear(); R.off = 3; R.base = stops[r] + 3; R.mode = 'idle'; }); }
  spin(stops, times, tease, onStop) { // tease: piaty valec dobieha dlho a spomaľuje
    this.win = null; this.shown = null; const t0 = this.t;
    return new Promise(done => {
      let left = REELS; this.plan = { fast: () => this.reels.forEach(R => { if (R.mode === 'run') { R.at = Math.min(R.at, this.t + .03 * R.r); R.tease = false; } }) };
      this.reels.forEach((R, r) => Object.assign(R, { mode: 'run', start: t0 + r * .045, at: t0 + times[r], stop: stops[r], tease: tease && r === 4, done: () => { onStop(r); if (!--left) { this.plan = null; done(); } } }));
    });
  }
  updateReels(dt) {
    const V = 21;
    for (const R of this.reels) {
      if (R.mode === 'run') {
        const s = this.t - R.start; if (s < 0) continue;
        R.v = s < .12 ? -2.2 * Math.sin(s / .12 * Math.PI) : Math.min(V, (s - .12) * 130); R.off += R.v * dt;
        if (this.t >= R.at && R.v >= V) {
          const O = Math.ceil(R.off) + (R.tease ? 10 : 3), c = R.tease ? .5 : .9; for (const k of [...R.map.keys()]) if (k > O - 3 - 1) R.map.delete(k);
          const s = STRIPS[R.r]; for (let y = -3; y < 4; y++) if (O - y > R.off + 1) R.map.set(O - y, s[(R.stop + y + s.length * 2) % s.length]);
          Object.assign(R, { mode: 'land', from: R.off, to: O, lt: 0, c, T: (O - R.off) * (3 + c) / V, hit: false });
        }
      } else if (R.mode === 'land') {
        R.lt += dt; const x = clamp(R.lt / R.T), q = x - 1, p = 1 + (1 + R.c) * q * q * q + R.c * q * q, was = R.off; R.off = mix(R.from, R.to, p); R.v = dt ? (R.off - was) / dt : 0;
        if (!R.hit && (1 - p) * (R.to - R.from) <= .1) { R.hit = true; R.land = [this.t, this.t, this.t]; R.done(); }
        if (x >= 1) { R.mode = 'idle'; R.off = R.to; R.v = 0; for (const k of [...R.map.keys()]) if (k < R.to - 5) R.map.delete(k); }
      }
    }
  }
  spr(tex, i, x, y, w, h, a, rot, add, r, g, b) { const s = tex.w / 5; this.gl.quad(tex, i % 5 * s + .5, Math.floor(i / 5) * s + .5, s - 1, s - 1, x, y, w, h, a, rot, add, r, g, b); }
  e(n, x, y, w, h, a, rot = 0, add = 1, c = [1, 1, 1]) { const q = FX[n]; this.gl.quad(this.tfx, q[0] + 1, q[1] + 1, q[2] - 2, q[3] - 2, x, y, w, h, a, rot, add, ...c); }
  drawReels() {
    const L = this.L, S = L.S, act = this.shown ? this.shown.cells : null, vis = 1 - this.hide; if (vis <= 0) return;
    const lo = L.ry - L.ch * (L.port ? .62 : .66), hi = L.ry + L.ch * 2.72;
    const tz = ease(this.tz), zm = L.port ? .12 : .16; if (tz > 0) this.drawTease(tz, 1 + zm * tz);
    const list = [];
    for (const R of this.reels) {
      const n = Math.floor(R.off), sp = clamp((Math.abs(R.v) - 7) / 9);
      for (let j = n - 3; j <= n + 2; j++) {
        const row = R.off - j, y = L.ry + row * L.ch, x = L.rx + R.r * L.cw, m = L.ch * .36, a = clamp((y - lo) / m) * clamp((hi - y) / m); if (a <= 0) continue;
        const hz = R.r === 4 ? 1 + zm * tz : 1, cy = L.ry + L.ch, s = this.at(R, j), on = act && (R.mode === 'idle' || R.hit && R.mode === 'land') && act.has(R.r * 3 + Math.round(row)); list.push({ s, x: x - (hz - 1) * L.cw * (L.port ? .6 : .25), y: cy + (y - cy) * hz, hz, a: a * vis, sp, on, row: Math.round(row), R });
      }
    }
    for (const c of list) { // tieň + žiara
      const z = L.sz * c.hz * (c.s === RADAR ? .86 : 1); this.spr(this.glow, c.s, c.x + 5 * S, c.y + 13 * S, z, z, .55 * c.a * (1 - c.sp * .6), 0, 0, 0, .02, .1);
      if (c.on) { const p = .75 + .25 * Math.sin(this.t * 6); this.e('rays', c.x, c.y, z * 1.9, z * 1.9, .55 * p, this.t * .35, 1, GOLD); this.e('dot', c.x, c.y, z * 1.7, z * 1.7, .5 * p, 0, 1, GOLD); }
    }
    if (this.shown) this.drawLines();
    for (const c of list) {
      let z = L.sz * c.hz * (c.s === RADAR ? .86 : 1), y = c.y; const wait = tz && c.R.r < 4, d = act && !c.on ? .5 : 0, k = (1 - d * this.dim) * (wait && c.s !== RADAR ? 1 - .6 * tz : 1), since = this.t - c.R.land[0];
      if (wait && c.s === RADAR) z *= 1 + tz * (.07 + .05 * Math.sin(this.t * 9));
      if (c.R.mode !== 'run' && since < .3 && c.sp < .1) { const q = Math.sin(since / .3 * Math.PI) * .06; z *= 1 + q; }
      if (c.on) z *= 1.05 + .045 * Math.sin(this.t * 6);
      if (c.sp < 1) this.symbol(c, z, k, c.a * (1 - c.sp)); if (c.sp > 0) this.spr(this.blur, c.s, c.x, y, z, z * 1.12, c.a * c.sp * .95, 0, 0, 1, 1, 1);
    }
  }
  // Napätie pred dopadom tretieho radaru: stmavené štúdio, zlatý stĺp, prúdy iskier z oboch radarov.
  drawTease(k, zoom) {
    const L = this.L, S = L.S, t = this.t, [X, y] = this.cell(4, 1), x = X - (zoom - 1) * L.cw * (L.port ? .6 : .25), h = L.ch * 3.15 * zoom, w = L.cw * zoom, p = .5 + .5 * Math.sin(t * 13);
    const y0 = L.port ? L.top + 8 * S : 0; this.e('white', L.W / 2, (y0 + L.A) / 2, L.W * 1.02, L.A - y0, .5 * k, 0, 0, [0, .01, .07]);
    // jantárová výplň modrú prekryje (čisté sčítanie by dalo sivú), až na ňu ide svetlo
    this.e('line', x, y, w * 1.7, h * 1.02, .8 * k, 0, 0, [.62, .2, .02]); this.e('dot', x, y, w * 2.2, h * 1.5, (.6 + .2 * p) * k, 0, .15, [1, .55, .08]); this.e('rays', x, y, w * 3.2, w * 3.2, .6 * k, t * .8, .5, [1, .72, .2]);
    for (const d of [-.52, .52]) { this.e('line', x + d * w, y, 34 * S, h, .55 * k, 0, 1, [1, .55, .1]); this.e('line', x + d * w, y, 10 * S, h, k, 0, .3, [1, .9, .5]); }
    for (let i = 0; i < 3; i++) { const f = (t * 1.1 + i / 3) % 1; this.e('ring', x, y, w * (3 - 2.4 * f), w * (3 - 2.4 * f), .55 * k * f, 0, 1, i % 2 ? GOLD : [.3, 1, .45]); }
    for (let i = 0; i < (calm ? 12 : 64); i++) { // iskry stúpajúce po hranách valca
      const f = (i * .381 + t * (.55 + (i % 5) * .13)) % 1, sx = x + (i % 2 ? 1 : -1) * w * (.52 + .14 * Math.sin(i * 7 + t * 4)) * (1 - .1 * f), z = (i % 5 ? 16 + (i % 4) * 9 : 66) * S;
      this.e(i % 5 ? 'dot' : 'spark', sx, y + h * (.52 - f * 1.06), z, z, Math.sin(f * Math.PI) * k, t * 3 + i, 1, i % 4 ? GOLD : [1, 1, .85]);
    }
    for (const R of [this.reels[0], this.reels[2]]) for (let row = 0; row < 3; row++) { // prúdy z pristátých radarov
      if (this.at(R, Math.round(R.off) - row) !== RADAR) continue; const [rx, ry] = this.cell(R.r, row), q = (t * 1.3 + R.r * .2) % 1;
      this.e('dot', rx, ry, L.sz * 1.7, L.sz * 1.7, (.5 + .3 * p) * k, 0, 1, GOLD); this.e('ring', rx, ry, L.sz * (.8 + q), L.sz * (.8 + q), (1 - q) * k, 0, 1, [.3, 1, .45]);
      const n = calm ? 5 : 26; for (let i = 0; i < n; i++) { const f = (i / n + t * .7) % 1, e = ease(f), z = (i % 4 ? 18 : 46) * S * (1.2 - .5 * f); this.e(i % 4 ? 'dot' : 'spark', mix(rx, x, e), mix(ry, y, e) - Math.sin(f * Math.PI) * L.ch * (.55 - R.r * .1) + Math.sin(i * 5 + t * 6) * 9 * S, z, z, Math.sin(f * Math.PI) * k, t * 4, 1, i % 3 ? GOLD : [.45, 1, .5]); }
    }
  }
  radarHit(cells) { this.burst(...this.cell(...cells[cells.length - 1]), GOLD, 60); cells.slice(0, -1).forEach(c => this.burst(...this.cell(...c), [.4, 1, .5], 20)); }
  symbol(c, z, k, a) {
    const { s, x, y } = c, t = this.t, i = x * .01;
    const base = (rot = 0, al = a) => this.spr(this.sym, s, x, y, z, z, al, rot, 0, k, k, k);
    if (s === 0) { base(c.on ? t * .7 : Math.sin(t * .8 + i) * .05); const W = this.wild, w = z * .7 * (c.on ? 1.06 + .05 * Math.sin(t * 6) : 1); this.gl.quad(W, 0, 0, W.w, W.h, x, y + z * .01, w, w * W.h / W.w, a, 0, 0, k, k, k); return; }
    if (s === 7) { this.spr(this.sym, s, x + Math.sin(t * .9 + i + y) * z * .035, y, z, z, a, 0, 0, k, k, k); return; }
    base();
    if (s === RADAR) { const q = z * .706; this.e('sweep', x, y, q, q, .85 * a * k, t * 2.6 + c.R.r, 1, [.25, 1, .3]); if (this.t - c.R.land[0] < .9 && c.R.mode !== 'run' && c.row >= 0 && c.row < 3) { const f = (this.t - c.R.land[0]) / .9; this.e('ring', x, y, z * (.8 + f * 1.3), z * (.8 + f * 1.3), (1 - f) * a, 0, 1, GOLD); this.e('spark', x + z * .3, y - z * .33, z * .7 * (1 - f), z * .7 * (1 - f), 1 - f, f); } }
    if (c.on && s === 1) { const f = Math.sin(t * 9) > .55 ? 1 : 0; if (f && !calm) { this.e('dot', x, y + z * .12, z * 1.1, z * 1.1, .55, 0, 1, [.75, .85, 1]); this.spr(this.sym, s, x, y, z, z, .45, 0, 1, 1, 1, 1); } }
    if (c.on && (s === 4 || s === 5)) for (let n = 0; n < 7; n++) { const f = (t * (s === 4 ? 1.5 : .6) + n * .37) % 1, px = x + (((n * 53) % 100) / 100 - .5) * z * .6; if (s === 4) this.e('drop', px, y + z * (.08 + f * .5), z * .035, z * .14, (1 - f) * .9, 0, .6, [.5, .85, 1]); else this.e('flake', px + Math.sin(t * 3 + n) * z * .03, y + z * (.08 + f * .5), z * .1, z * .1, (1 - f), t + n, .3); }
  }
  drawLines() {
    const L = this.L, S = L.S;
    for (const w of this.shown.wins) {
      const p = LINES[w.line].map((row, r) => this.cell(r, row)), all = [[p[0][0] - L.cw * .52, p[0][1]], ...p, [p[4][0] + L.cw * .5, p[4][1]]], g = clamp((this.t - this.shown.t0) * 3.2) * (all.length - 1);
      for (let i = 0; i < all.length - 1; i++) {
        const f = clamp(g - i); if (!f) break; const [x0, y0] = all[i], x1 = mix(x0, all[i + 1][0], f), y1 = mix(y0, all[i + 1][1], f), d = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
        this.e('line', (x0 + x1) / 2, (y0 + y1) / 2, 30 * S, d + 6 * S, .5, an, 1, [1, .6, .1]); this.e('line', (x0 + x1) / 2, (y0 + y1) / 2, 9 * S, d + 3 * S, 1, an, .2, [1, .9, .5]);
      }
      const q = ((this.t - this.shown.t0) * .9) % 1 * (all.length - 1), i = Math.floor(q), f = q - i; this.e('spark', mix(all[i][0], all[i + 1][0], f), mix(all[i][1], all[i + 1][1], f), 90 * S, 90 * S, 1, this.t * 2, 1, [1, .95, .7]);
    }
  }
  show(wins) { this.shown = wins && { wins, t0: this.t, cells: new Set(wins.flatMap(w => LINES[w.line].slice(0, w.count).map((row, r) => r * 3 + row))) }; }
  showCells(cells) { this.shown = { wins: [], t0: this.t, cells: new Set(cells.map(([r, y]) => r * 3 + y)) }; }
  // ---- počasie cez celú mapu ----
  weather(s, dur = 2.2) {
    const kind = ['sun', 'storm', 'sun', 'fog', 'rain', 'snow', 'fog', 'fog'][s]; this.fx = this.fx.filter(f => f.t > f.dur - .4).concat({ kind, t: 0, dur });
    ({ sun: sfx.sun, storm: sfx.storm, fog: sfx.fog, rain: sfx.rain, snow: sfx.snow })[kind](); if (kind === 'storm' && !calm) this.bolts = [rnd(.15, .4), rnd(.5, .75)];
  }
  drawWeather(dt) {
    const L = this.L, S = L.S, w = L.port ? L.W : L.rx + L.cw * 4.6, h = L.floor;
    for (const f of this.fx) {
      f.t += dt; const a = clamp(f.t / .3) * clamp((f.dur - f.t) / .6);
      if (f.kind === 'sun') { this.e('rays', w * .5, L.ry + L.ch, w * 1.7, w * 1.7, .32 * a, f.t * .12, 1, GOLD); this.e('dot', w * .5, L.ry + L.ch, w * 1.3, h * 1.7, .22 * a, 0, 1, GOLD); }
      if (f.kind === 'fog') for (let i = 0; i < 9; i++) this.e('puff', ((i * .19 + f.t * .07 + i * i * .03) % 1.3 - .15) * w, h * (.3 + (i % 4) * .17), w * .55, h * .28, .26 * a, 0, .1, [.85, .92, 1]);
      if (f.kind === 'rain' || f.kind === 'storm') for (let i = 0; i < 90; i++) { const q = (i * .137 + f.t * (1.5 + (i % 5) * .16)) % 1.1, X = ((i * 73) % 101) / 101 * w * 1.1 - q * w * .05; this.e('drop', X, q * h, 5 * S, 58 * S, .6 * a, .09, .7, [.6, .85, 1]); }
      if (f.kind === 'snow') for (let i = 0; i < 70; i++) { const q = (i * .137 + f.t * (.2 + (i % 5) * .05)) % 1.05, X = ((i * 73) % 101) / 101 * w + Math.sin(f.t * 1.4 + i) * 22 * S, z = (12 + (i % 4) * 9) * S; this.e('flake', X, q * h, z, z, .9 * a, f.t + i, .2); }
      if (f.kind === 'storm' && this.bolts) this.bolts.forEach((x, i) => { const s = f.t - .1 - i * .75; if (s > 0 && s < .32) { const p = s < .06 ? 1 : (1 - s / .32); this.e('bolt', x * w, h * .4, h * .8, h * .85, p, 0, 1, [.85, .93, 1]); this.e('white', w / 2, h / 2, w * 1.4, h * 1.1, .2 * p, 0, 1, [.6, .75, 1]); } });
    }
    this.fx = this.fx.filter(f => f.t < f.dur);
  }
  // ---- moderátorka ----
  updateAnchor(dt) {
    const a = this.a, t = this.t, m = calm ? .3 : 1; a.breath = Math.sin(t * 1.55) * m; a.sway = Math.sin(t * .62) * m;
    a.lift = Math.max(0, a.lift - dt); const up = a.lift > 0 ? .17 : 0;
    a.arm = mix(a.arm, up + Math.sin(t * .9) * .018 * m, 1 - Math.exp(-dt * 7));
    a.head = mix(a.head, (Math.sin(t * .5) * .014 + Math.sin(t * .23 + 1) * .012 + (up ? .025 : 0)) * m, 1 - Math.exp(-dt * 6));
    a.mouth = mix(a.mouth, a.lift > 0 ? .5 : 0, 1 - Math.exp(-dt * 6)); // pri výhre sa široko usmeje
    a.nextBlink -= dt; if (a.nextBlink < 0) a.nextBlink = Math.random() < .15 ? .28 : rnd(2.2, 5.2); const b = a.nextBlink; a.blink = b < .17 ? Math.sin(b / .17 * Math.PI) ** .7 : 0;
    a.light = 0;
  }
  drawBg(y0 = 0) {
    const L = this.L, T = L.port ? this.port : this.land, [x, y, k] = L.bg, top = Math.max(y0, y), sy = (top - y) / k, sh = Math.min(T.h - sy, (L.A - top) / k + 2);
    const G = this.gl, n = this.storm; G.flush();
    if (n > 0) { const c = this.cell(2, 1), d = this.res, R = Math.hypot(L.W, L.H) * 1.15; G.wave = [c[0] * d, (L.H - c[1]) * d, Math.max(.01, ease(n) * R * d), R * .12 * d]; }
    G.quad(T, 0, sy, T.w, sh, x + T.w * k / 2, top + sh * k / 2, T.w * k, sh * k); G.flush(); G.wave = null;
  }
  ambient() {
    const L = this.L, S = L.S, w = L.port ? L.W : L.W * .83, m = calm ? .2 : 1;
    for (const p of this.wind) { p.x += .00055 * p.s * m; if (p.x > 1.05) { p.x = -.05; p.y = Math.random(); } const y = p.y + .05 * Math.sin(p.x * 7 + p.y * 9), an = Math.atan2(.35 * Math.cos(p.x * 7 + p.y * 9) * L.floor, w); this.e('line', p.x * w, y * L.floor, 3 * S, 80 * S * p.s, .13 * Math.sin(clamp(p.x) * Math.PI), an - Math.PI / 2, 1, [.55, .85, 1]); }
    [[.018, 1], [.984, -1]].forEach(([x, d], i) => { const q = d * (.42 + .07 * Math.sin(this.t * .4 + i * 2) * m), l = L.floor * 1.25; this.e('drop', L.W * x - Math.sin(-q) * l / 2, L.floor * .04 + Math.cos(q) * l / 2, L.W * .16, l, .1, Math.PI - q, 1, [.6, .82, 1]); });
    for (let i = 0; i < 9; i++) this.e('dot', L.W * ((i * .127 + .06) % 1), L.floor + 10 * S, 190 * S, 26 * S, .18 + .14 * Math.sin(this.t * .8 + i * 2.1), 0, 1, i % 3 ? [.3, .7, 1] : [1, .75, .4]);
  }
  // ---- scéna hry o jackpot: fialová búrková noc, vír mrakov, zlaté iskry ----
  drawStorm(dt) {
    const k = ease(this.storm); if (k <= 0) return; const L = this.L, S = L.S, t = this.t, [x, y] = this.cell(2, 1), w = L.port ? L.W : L.cw * 6.4, y0 = L.port ? L.top : 0, h = L.floor - y0, m = calm ? .25 : 1;
    const R = L.port ? L.ch * 2.7 : L.cw * 5.4, sq = L.port ? 1 : .62, box = v => !L.port || v > y0 + 8 * S;
    this.e('dot', x, y, R * 1.5, R * 1.1, .3 * k, 0, 1, [.62, .1, .75]); this.e('rays', x, y, R * 1.7, R * 1.7, .16 * k, t * .06 * m, 1, [1, .55, .35]);
    for (let i = 0; i < 26; i++) { const q = i * 2.4 + t * (.16 + (i % 4) * .03) * m, r = (.46 + (i % 5) * .13) * R * .62, X = x + Math.cos(q) * r * 1.25, Y = y + Math.sin(q) * r * sq * .95, z = (300 + (i % 3) * 120) * S * (L.port ? .75 : 1); if (box(Y - z * .16)) this.e('puff', X, Y, z, z * .42, .5 * k, q + Math.PI / 2, .1, i % 3 ? [.2, .07, .36] : [.62, .26, .6]); }
    for (const f of [.3, .6, .9, 1.2]) this.e('ring', x, y, R * f, R * f * sq, .42 * k, 0, 1, [.25, 1, .55]);
    const p = (t * .45 * m) % 1; this.e('ring', x, y, R * 1.2 * p, R * 1.2 * p * sq, .8 * k * (1 - p), 0, 1, GOLD); this.e('sweep', x, y, R * 1.15, R * 1.15, .38 * k, t * 1.5, 1, [.2, 1, .5]);
    // stúpajúce iskry a jagavé hviezdičky
    for (let i = 0; i < (calm ? 14 : 80); i++) { const q = (i * .137 + t * (.07 + (i % 7) * .017)) % 1, X = x + (((i * 73) % 101) / 101 - .5) * w + Math.sin(t * 1.1 + i * 1.7) * 26 * S, Y = L.floor - q * h, a = Math.sin(q * Math.PI) * (.55 + .45 * Math.sin(t * 5 + i * 2)), z = (i % 6 ? 20 + (i % 4) * 9 : 74) * S; if (box(Y)) this.e(i % 6 ? 'dot' : 'spark', X, Y, z, z, a * k * (i % 6 ? 1 : .8), t * .5, 1, i % 3 ? GOLD : [1, .5, .75]); }
    if (!calm) { this.nextBolt = (this.nextBolt ?? 1.5) - dt; if (this.nextBolt < -.35) this.nextBolt = rnd(2.2, 4.5); const s = -this.nextBolt; if (s > 0) { const f = s < .05 ? 1 : Math.max(0, 1 - s / .35); if (!this.boltX || s < dt * 1.5) this.boltX = x + (Math.random() < .5 ? -1 : 1) * rnd(.2, .42) * w; this.e('bolt', this.boltX, y0 + h * .3, h * .62, h * .6, f * k, 0, 1, [1, .8, 1]); this.e('dot', this.boltX, y0 + h * .2, h * 1.4, h * .9, .4 * f * k, 0, 1, [.8, .45, 1]); } }
  }
  burst(x, y, c = GOLD, n = 26) { if (calm) n = 6; for (let i = 0; i < n; i++) { const a = rnd(0, 7), v = rnd(120, 620) * this.L.S; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(.5, 1.1), t: 0, z: rnd(18, 60) * this.L.S, s: i % 3 === 0, c }); } this.parts.push({ x, y, vx: 0, vy: 0, l: .5, t: 0, z: 0, ring: 420 * this.L.S, c }); }
  drawParts(dt) {
    for (const p of this.parts) { p.t += dt; const f = p.t / p.l, a = Math.max(0, 1 - f); if (p.ring) { this.e('ring', p.x, p.y, p.ring * f, p.ring * f, a, 0, 1, p.c); continue; } p.vx *= 1 - 2.4 * dt; p.vy += (260 * this.L.S - p.vy * 1.6) * dt; p.x += p.vx * dt; p.y += p.vy * dt; this.e(p.s ? 'spark' : 'dot', p.x, p.y, p.z, p.z, a, p.t * 3, 1, p.c); }
    this.parts = this.parts.filter(p => p.t < p.l);
  }
  frame(dt) {
    const G = this.gl, L = this.L; this.t += dt; this.updateReels(dt); this.updateAnchor(dt);
    this.dim = mix(this.dim, this.shown ? 1 : 0, 1 - Math.exp(-dt * 10)); this.tz = clamp(this.tz + (this.hot >= 0 ? dt / .45 : -dt / .3)); this.hide = clamp(this.hide + (this.bonus ? dt : -dt) * 2.6); this.storm = clamp(this.storm + (this.bonus ? dt : -dt) / 1.1);
    const res = this.res = this.dpr * (this.quality || 1); G.begin(L.W, L.H, res); this.drawBg(); this.ambient();
    if (L.port) {
      this.e('dot', L.anc[0] + L.anc[2] * .6, L.anc[1] + L.anc[3] * .3, L.anc[2] * 1.5, L.anc[2] * 1.5, .22, 0, 1, [.4, .75, 1]);
      G.anchor(this.anc, ...L.anc, this.a); this.drawBg(L.top); const S = L.S, y = L.top;
      this.e('white', L.W / 2, y + 26 * S, L.W, 52 * S, .55, 0, 0, [0, .04, .16]); this.e('dot', L.W / 2, y, L.W * 1.3, 70 * S, .55, 0, 1, GOLD); this.e('white', L.W / 2, y, L.W, 7 * S, 1, 0, 0, [1, .76, .3]); this.e('white', L.W / 2, y - 2 * S, L.W, 2 * S, 1, 0, 0, [1, .95, .7]); this.e('white', L.W / 2, y + 7 * S, L.W, 3 * S, 1, 0, 0, [.45, .24, .04]);
    }
    this.drawStorm(dt); this.drawReels(); this.drawWeather(dt); this.drawParts(dt); if (!L.port) G.anchor(this.anc, ...L.anc, this.a); G.flush();
  }
  run() {
    // Na slabšom telefóne sa po chvíli zníži rozlíšenie scény, aby hra zostala plynulá.
    let last = performance.now(), n = 0, sum = 0; this.quality = 1;
    const loop = now => {
      const ms = now - last; last = now; if (ms < 400) { sum += ms; n++; }
      if (n === 45) { if (sum / n > 30 && this.dpr * this.quality > .8) this.quality *= .75; n = sum = 0; }
      this.frame(Math.min(.1, ms / 1000)); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
