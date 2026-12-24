// Terén, podkladová mapa (canvas), cesty, potoky, koľaje
import * as THREE from 'three';

export const BUD = 'rgb(150,92,74)';
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const pary = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i] / 10, p[i + 1] / 10]); return o; };

// Zásobník trojuholníkov. Vstup je v mapových súradniciach (x = východ, y = sever, h = výška).
export class Siet {
  constructor() { this.p = []; this.u = []; this.c = []; }
  tri(a, b, c, col, ua = [0, 0], ub = [0, 0], uc = [0, 0]) {
    this.p.push(a[0], a[2], -a[1], b[0], b[2], -b[1], c[0], c[2], -c[1]);
    this.u.push(...ua, ...ub, ...uc);
    for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
  }
  quad(a, b, c, d, col, ua, ub, uc, ud) { this.tri(a, b, c, col, ua, ub, uc); this.tri(a, c, d, col, ua, uc, ud); }
  mesh(mat, cast = false, recv = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; return m;
  }
}

export class Teren {
  constructor(D) {
    this.D = D; const G = this.G = D.grid;
    const rozbal = (d, nx) => { const h = new Float32Array(d.length); let s = 0; for (let i = 0; i < d.length; i++) { s = i % nx ? s + d[i] : d[i]; h[i] = s / 10; } return h; };
    this.h = rozbal(G.h, G.nx); this.fh = rozbal(D.far.h, D.far.n);
    this.x1 = G.x0 + G.step * (G.nx - 1); this.y1 = G.y0 + G.step * (G.ny - 1);
  }
  // presne zodpovedá trojuholníkom vykreslenej siete
  vyska(x, y) {
    const G = this.G; let a = (x - G.x0) / G.step, b = (y - G.y0) / G.step;
    if (a < 0 || b < 0 || a >= G.nx - 1 || b >= G.ny - 1) return this.vyskaDaleko(x, y);
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * G.nx + i, h = this.h;
    const A = h[k], B = h[k + 1], C = h[k + G.nx], E = h[k + G.nx + 1];
    return u + v <= 1 ? A + u * (B - A) + v * (C - A) : E + (1 - u) * (C - E) + (1 - v) * (B - E);
  }
  vyskaDaleko(x, y) {
    const { n, step } = this.D.far, c = (n - 1) / 2; const a = Math.min(Math.max(x / step + c, 0), n - 1.001), b = Math.min(Math.max(y / step + c, 0), n - 1.001);
    const i = a | 0, j = b | 0, u = a - i, v = b - j, h = this.fh, k = j * n + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
  }

  podklad() {
    const D = this.D, G = this.G, M = 2, W = (this.x1 - G.x0) / M, H = (this.y1 - G.y0) / M;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round'; return g; };
    const X = x => (x - G.x0) / M, Y = y => (this.y1 - y) / M;
    const plocha = (g, rings) => { g.beginPath(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(r[i] / 10), Y(r[i + 1] / 10)); g.closePath(); } g.fill('evenodd'); };
    const ciara = (g, p, w) => { g.lineWidth = w / M; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i] / 10), Y(p[i + 1] / 10)); g.stroke(); };
    const F = { les: '#4d6636', luka: '#93a75a', pole: '#a2a762', krovie: '#768b48', obytne: '#84985a', cintorin: '#7d9455', ihrisko: '#6fa04a', priemysel: '#9a978a', park: '#7ba04e', dlazba: '#aca79b', lom: '#a89c86', draha: '#a8735a', parkovisko: '#77777a' };
    const g = mk(), m = mk(); // g = farby, m = maska: R les, G záhrada, B krovie
    g.fillStyle = '#8ea156'; g.fillRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
    for (const [k, ...r] of D.land) {
      g.fillStyle = F[k]; plocha(g, r);
      m.fillStyle = k === 'les' ? '#f00' : k === 'obytne' || k === 'park' || k === 'cintorin' ? '#0f0' : k === 'krovie' ? '#00f' : '#000'; plocha(m, r);
    }
    for (const c of [g, m]) {
      c.strokeStyle = c === g ? '#5c7f8a' : '#000'; for (const s of D.streams) ciara(c, s.p, s.w + (c === m ? 5 : 0));
      c.fillStyle = c === g ? '#4f7f93' : '#000'; for (const l of D.lakes) plocha(c, [l.p]);
      c.strokeStyle = c === g ? '#85796a' : '#000'; for (const r of D.rails) ciara(c, r.p, c === m ? 9 : 4);
      for (const r of D.roads) { c.strokeStyle = c === m ? '#000' : ['track', 'path'].includes(r.c) || r.s ? '#a39373' : r.c === 'footway' ? '#a8a59d' : '#75757a'; ciara(c, r.p, r.w + (c === m ? 3.5 : 0)); }
    }
    m.fillStyle = m.strokeStyle = '#000'; for (const b of D.buildings) { plocha(m, [b.p]); ciara(m, [...b.p, b.p[0], b.p[1]], 5); }
    // verejná mapa = podklad + budovy
    const map = mk(); map.drawImage(g.canvas, 0, 0); map.fillStyle = BUD; for (const b of D.buildings) plocha(map, [b.p]);
    this.maska = m.getImageData(0, 0, W, H).data; this.mW = W; this.mH = H; this.M = M; this.mapa = map.canvas; this.X = X; this.Y = Y;
    return g.canvas;
  }
  kryt(x, y) { const a = this.X(x) | 0, b = this.Y(y) | 0; if (a < 0 || b < 0 || a >= this.mW || b >= this.mH) return 0; const k = (b * this.mW + a) * 4, d = this.maska; return d[k] > 128 ? 1 : d[k + 1] > 128 ? 2 : d[k + 2] > 128 ? 3 : 0; }

  postav(scene, aniso) {
    const G = this.G, tex = new THREE.CanvasTexture(this.podklad()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
    const pos = new Float32Array(G.nx * G.ny * 3), uv = new Float32Array(G.nx * G.ny * 2), ix = new Uint32Array((G.nx - 1) * (G.ny - 1) * 6);
    let q = 0;
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) {
      const k = j * G.nx + i; pos.set([G.x0 + i * G.step, this.h[k], -(G.y0 + j * G.step)], k * 3); uv.set([i / (G.nx - 1), j / (G.ny - 1)], k * 2);
      if (i < G.nx - 1 && j < G.ny - 1) { ix.set([k, k + 1, k + G.nx, k + 1, k + G.nx + 1, k + G.nx], q); q += 6; }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: tex }); zrno(mat, .34);
    const t = new THREE.Mesh(geo, mat); t.receiveShadow = true; scene.add(t);

    // vzdialené kopce
    const n = this.D.far.n, st = this.D.far.step, c = (n - 1) / 2, fp = [], fc = [], fi = [], les = new THREE.Color('#4d6636'), lu = new THREE.Color('#8ea156'), col = new THREE.Color(), R = rng(5);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i - c) * st, y = (j - c) * st, vnutri = x > G.x0 && x < this.x1 && y > G.y0 && y < this.y1, h = this.fh[j * n + i];
      const sk = Math.abs(this.vyskaDaleko(x + st, y) - h) + Math.abs(this.vyskaDaleko(x, y + st) - h);
      fp.push(x, h - (vnutri ? 45 : 0), -y); col.copy(les).lerp(lu, sk < 18 ? .75 : Math.max(0, .35 - sk / 160) + R() * .12); fc.push(col.r, col.g, col.b);
      if (i < n - 1 && j < n - 1 && !(x > G.x0 && x + st < this.x1 && y > G.y0 && y + st < this.y1)) { const k = j * n + i; fi.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
    scene.add(new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.cesty(scene); this.voda(scene);
  }

  // Zjemní lomenú čiaru a vráti body s normálou a prejdenou vzdialenosťou
  linka(p, krok = 4) {
    const q = pary(p), o = []; let s = 0;
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i], [bx, by] = q[i + 1], d = Math.hypot(bx - ax, by - ay); if (d < .01) continue; const n = Math.ceil(d / krok);
      for (let k = 0; k < n; k++) o.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n, s + d * k / n]);
      s += d; if (i === q.length - 2) o.push([bx, by, s]);
    }
    for (let i = 0; i < o.length; i++) { const a = o[Math.max(i - 1, 0)], b = o[Math.min(i + 1, o.length - 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; o[i].push(-(b[1] - a[1]) / d, (b[0] - a[0]) / d); }
    return o;
  }
  pas(S, L, w, off, col, { vys, od = 0, uvl = 1 } = {}) { // stuha na teréne; od = bočný posun
    const N = w > 4 ? 4 : 2, rad = L.map(([x, y, s, nx, ny]) => { const r = []; for (let k = 0; k <= N; k++) { const t = od + w * (k / N - .5), X = x + nx * t, Y = y + ny * t; r.push([X, Y, (vys ? vys(x, y, s, X, Y) : this.vyska(X, Y)) + off, k / N, s / uvl]); } return r; });
    for (let i = 0; i < rad.length - 1; i++) for (let k = 0; k < N; k++) { const a = rad[i][k], b = rad[i][k + 1], c = rad[i + 1][k + 1], d = rad[i + 1][k]; S.quad(b, a, d, c, col, b.slice(3), a.slice(3), d.slice(3), c.slice(3)); }
  }
  cesty(scene) {
    const vr = {}, C = c => new THREE.Color(c), asf = C('#77777c'), cho = C('#aeaaa1'), pol = C('#a59475'), biela = C('#e4e2da'), zab = C('#5d6d78'), kamen = C('#96918a');
    const S = i => vr[i] ??= new Siet(), zabr = new Siet();
    this.useky = new Map(); // mriežka pomenovaných ulíc
    for (const r of this.D.roads) {
      const L = this.linka(r.p), hl = r.c === 'primary', nesp = ['track', 'path'].includes(r.c) || r.s, col = nesp ? pol : r.c === 'footway' || r.c === 'steps' ? cho : asf;
      const v = hl ? 4 : ['residential', 'tertiary', 'secondary', 'unclassified'].includes(r.c) ? 3 : r.c === 'service' ? 2 : 1, off = .03 + v * .02;
      const koniec = L.at(-1)[2], most = s => (r.b || []).find(([a, b]) => s >= a / 10 - 1 && s <= b / 10 + 1);
      let vys;
      if (r.b) { const na = s => { let b = L[0]; for (const l of L) if (Math.abs(l[2] - s) < Math.abs(b[2] - s)) b = l; return this.vyska(b[0], b[1]); };
        vys = (x, y, s, X, Y) => { const m = most(s), h = this.vyska(X, Y); if (!m) return h; const a = Math.max(m[0] / 10 - 1, 0), b = Math.min(m[1] / 10 + 1, koniec), t = (s - a) / Math.max(b - a, .1); return Math.max(h, na(a) * (1 - t) + na(b) * t) + .32 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))); };
        for (const m of r.b) for (const sg of [-1, 1]) { const Z = L.filter(l => l[2] >= m[0] / 10 - 1.5 && l[2] <= m[1] / 10 + 1.5); for (let i = 0; i < Z.length - 1; i++) { const [a, b] = [Z[i], Z[i + 1]].map(l => { const t = sg * (r.w / 2 + .1), x = l[0] + l[3] * t, y = l[1] + l[4] * t; return [x, y, vys(l[0], l[1], l[2], x, y)]; }); const up = (p, h) => [p[0], p[1], p[2] + h]; for (const [h0, h1] of [[-.7, .15], [.5, .58], [.95, 1.05]]) zabr.quad(up(a, h0), up(b, h0), up(b, h1), up(a, h1), h0 < 0 ? kamen : zab); for (const e of [a, b]) zabr.quad(up(e, 0), [e[0] + .08, e[1] + .08, e[2]], [e[0] + .08, e[1] + .08, e[2] + 1], up(e, 1), zab); } }
      }
      this.pas(S(v), L, r.w, off, col, { vys });
      for (const e of [L[0], L.at(-1)]) if (r.w > 1.5) for (let k = 0; k < 10; k++) { const P = t => { const x = e[0] + Math.cos(t) * r.w / 2, y = e[1] + Math.sin(t) * r.w / 2; return [x, y, this.vyska(x, y) + off - .01]; }; S(v).tri([e[0], e[1], this.vyska(e[0], e[1]) + off - .01], P(k * .6283), P((k + 1) * .6283), col); }
      if (hl) for (let s = 0; s + 3 < koniec; s += 9) { const Z = L.filter(l => l[2] >= s && l[2] <= s + 6); if (Z.length > 1) this.pas(S(5), Z.slice(0, 2), .14, .14, biela, { vys }); }
      if (hl) for (const sg of [-1, 1]) this.pas(S(5), L, .12, .135, biela, { vys, od: sg * (r.w / 2 - .3) });
      if (r.n) for (let i = 0; i < L.length; i += 2) { const k = (L[i][0] >> 5) + ',' + (L[i][1] >> 5); (this.useky.get(k) || this.useky.set(k, []).get(k)).push([L[i][0], L[i][1], r.n]); }
    }
    for (const i in vr) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -i, polygonOffsetUnits: -i * 3 }); zrno(m, .16); const q = vr[i].mesh(m); q.renderOrder = +i; scene.add(q); }
    scene.add(zabr.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true));
    // železnica
    const ko = new Siet(), sl = new Siet(), sede = C('#8a8076'), hrdza = C('#8d7f78'), c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6b5a4c'; g.fillRect(10, 20, 44, 22);
    const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    for (const r of this.D.rails) { const L = this.linka(r.p); this.pas(sl, L, 3.6, .12, sede, { uvl: .65 });
      for (const sg of [-1, 1]) for (let i = 0; i < L.length - 1; i++) { const P = (l, o, h) => { const x = l[0] + l[3] * o, y = l[1] + l[4] * o; return [x, y, this.vyska(x, y) + h]; }, o = sg * .72; for (const [p, q, h, k] of [[o + .04, o - .04, .3, .3], [o - .04, o - .04, .3, .1], [o + .04, o + .04, .1, .3]]) ko.quad(P(L[i], p, h), P(L[i], q, k), P(L[i + 1], q, k), P(L[i + 1], p, h), hrdza); } }
    scene.add(sl.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })), ko.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  voda(scene) {
    const v = new Siet(), k = new Siet(), b = new THREE.Color('#ffffff'), kam = new THREE.Color('#8f8b82'), breh = new THREE.Color('#7d8a55');
    for (const s of this.D.streams) {
      const L = this.linka(s.p, 3), hl = L.map(([x, y, , nx, ny]) => Math.max(this.vyska(x, y), this.vyska(x + nx * s.w / 2, y + ny * s.w / 2), this.vyska(x - nx * s.w / 2, y - ny * s.w / 2)) + .05), vm = new Map(L.map((l, i) => [l[2], hl[i]]));
      this.pas(v, L, s.w, 0, b, { vys: (x, y, d) => vm.get(d), uvl: s.w });
      for (let i = 0; i < L.length - 1; i++) for (const sg of [-1, 1]) {
        const P = (j, o, h) => [L[j][0] + L[j][3] * sg * o, L[j][1] + L[j][4] * sg * o, hl[j] + h], w = s.w / 2, mx = P(i, w + 2.6, 0), mesto = s.w > 2 && this.kryt(mx[0], mx[1]) === 2 || s.w > 2 && this.kryt(P(i, w + 5, 0)[0], P(i, w + 5, 0)[1]) === 2;
        const c = mesto ? kam : breh, t = mesto ? .35 : .5, h = mesto ? .32 : .1, z = mesto ? .3 : -.7;
        if (this.naCeste(P(i, 0, 0)) || this.naCeste(P(i + 1, 0, 0))) continue;
        k.quad(P(i, w, -.5), P(i + 1, w, -.5), P(i + 1, w, h), P(i, w, h), c); k.quad(P(i, w, h), P(i + 1, w, h), P(i + 1, w + t, h), P(i, w + t, h), c); k.quad(P(i, w + t, h), P(i + 1, w + t, h), P(i + 1, w + t + (mesto ? 0 : 1), mesto ? -1.2 : z), P(i, w + t + (mesto ? 0 : 1), mesto ? -1.2 : z), c);
      }
    }
    for (const l of this.D.lakes) { const p = pary(l.p), T = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []); for (const [a, c, d] of T) v.tri([...p[a], l.z], [...p[c], l.z], [...p[d], l.z], b, p[a].map(z => z / 4), p[c].map(z => z / 4), p[d].map(z => z / 4)); }
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = rng(3); g.fillStyle = '#4f7d8c'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(215,235,238,${R() * .35})`; g.lineWidth = 1 + R() * 1.5; const x = R() * 128, y = R() * 128; for (const d of [0, 128]) { g.beginPath(); g.moveTo(x, y - d); g.quadraticCurveTo(x + 4, y + 9 - d, x, y + 18 + R() * 8 - d); g.stroke(); } }
    const t = this.vodaTex = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    scene.add(v.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, map: t, shininess: 90, specular: 0x445566, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -.5, polygonOffsetUnits: -2 })), k.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  naCeste([x, y]) { // leží bod na niektorej ceste?
    if (!this.cg) { this.cg = new Map(); for (const r of this.D.roads) for (const l of this.linka(r.p, 2)) { const k = (l[0] >> 3) + ',' + (l[1] >> 3); (this.cg.get(k) || this.cg.set(k, []).get(k)).push([l[0], l[1], r.w / 2 + .6]); } }
    const a = x >> 3, b = y >> 3; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of this.cg.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(q[0] - x, q[1] - y) < q[2]) return true; return false;
  }
  ulica(x, y) { let n = null, d = 45; const a = x >> 5, b = y >> 5; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of this.useky.get((a + i) + ',' + (b + j)) || []) { const e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; n = q[2]; } } return n; }
}
// jemné zrno povrchu, aby podklad nebol zblízka rozmazaný
export function zrno(mat, sila) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSvet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSvet=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSvet;
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float sm(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float dl=length(vSvet-cameraPosition);float zr=(sm(vSvet.xz*9.)-.5)*smoothstep(45.,4.,dl)+(sm(vSvet.xz*1.7)-.5)*.8*smoothstep(260.,30.,dl)+(sm(vSvet.xz*.09)-.5)*.6;
diffuseColor.rgb*=1.+zr*${sila.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'zrno' + sila;
}
