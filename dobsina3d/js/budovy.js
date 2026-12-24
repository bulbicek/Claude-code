// Budovy zo skutočných pôdorysov: steny s oknami, strechy, dvere, súpisné čísla, pamiatky
import * as THREE from 'three';
import { Siet, pary, rng } from './teren.js';
const C = c => new THREE.Color(c), V2 = p => new THREE.Vector2(p[0], p[1]);
const FAS = ['#f1e6cd', '#ead9ae', '#e8c9a0', '#efe9df', '#d9d6cc', '#e2d0c0', '#cfd8c4', '#e6bfa2', '#f3eee2', '#d8c49a', '#c9d3d6', '#e9dca0'].map(C);
const PAN = ['#e9dfc8', '#dcd6cb', '#e8cfa8', '#cfd9d2', '#e6d3c2'].map(C), STR = ['#8f4a36', '#a0553c', '#7a4234', '#6d4a40', '#8b8580', '#5e5a58', '#9c5e45', '#74534a'].map(C);
const DRE = ['#7a5f47', '#8c6f52', '#6b5545', '#94836d'].map(C), DVE = ['#5a3b28', '#6d4a30', '#3e4a45', '#7c6a58', '#e6e2d8'].map(C), SOK = C('#9d978c'), BIE = C('#ffffff'), PLO = C('#8d8b87');

function textura(w, h, kresli, r = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); kresli(g, w, h); const t = new THREE.CanvasTexture(c); if (r) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const sklo = (g, x, y, w, h) => { const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#5f7687'); q.addColorStop(.5, '#3a4a57'); q.addColorStop(1, '#2b3843'); g.fillStyle = q; g.fillRect(x, y, w, h); };
function okno(g, x, y, w, h, kr = 2, ram = '#f7f5ef') { g.fillStyle = 'rgba(90,80,70,.35)'; g.fillRect(x - 5, y + h, w + 10, 9); g.fillStyle = ram; g.fillRect(x - 7, y - 7, w + 14, h + 14); const k = (w - (kr - 1) * 7) / kr; for (let i = 0; i < kr; i++) sklo(g, x + i * (k + 7), y, k, h); }
const omietka = (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const R = rng(w + h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(110,95,75,${R() * .05})`; g.fillRect(R() * w, R() * h, 2 + R() * 16, 2 + R() * 6); } };

export function budovy(D, T, scene, stav) {
  const mat = {
    dom: textura(256, 256, (g, w, h) => { omietka(g, w, h); okno(g, 76, 66, 104, 118); }),
    panel: textura(256, 256, (g, w, h) => { omietka(g, w, h); g.fillStyle = 'rgba(80,75,70,.28)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); okno(g, 48, 62, 160, 116, 3); }),
    hala: textura(256, 256, (g, w, h) => { omietka(g, w, h); for (let i = 0; i < w; i += 16) { g.fillStyle = 'rgba(70,70,75,.1)'; g.fillRect(i, 0, 5, h); } okno(g, 40, 44, 176, 46, 4, '#c8c8c4'); }),
    obluk: textura(256, 256, (g, w, h) => { omietka(g, w, h); const a = (x, y, W, H, f) => { g.beginPath(); g.moveTo(x, y + H); g.lineTo(x, y + W / 2); g.arc(x + W / 2, y + W / 2, W / 2, Math.PI, 0); g.lineTo(x + W, y + H); g.closePath(); g.fillStyle = f; g.fill(); }; a(70, 46, 116, 154, '#fbf8ef'); a(84, 60, 88, 132, '#3c4d5a'); g.fillStyle = '#fbf8ef'; g.fillRect(124, 60, 8, 132); g.fillRect(84, 112, 88, 7); g.fillRect(60, 200, 136, 10); g.fillStyle = 'rgba(120,95,60,.3)'; g.fillRect(0, 0, w, 7); }),
    lom: textura(256, 512, (g, w, h) => { omietka(g, w, h); const a = (x, y, W, H, f) => { g.beginPath(); g.moveTo(x, y + H); g.lineTo(x, y + W); g.quadraticCurveTo(x, y + W * .35, x + W / 2, y); g.quadraticCurveTo(x + W, y + W * .35, x + W, y + H); g.closePath(); g.fillStyle = f; g.fill(); }; a(84, 96, 88, 300, '#cfc7b8'); a(96, 116, 64, 270, '#34424f'); g.fillStyle = '#cfc7b8'; g.fillRect(125, 120, 6, 266); }),
    stena: null,
    strecha: textura(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(30,15,10,.36)'; g.fillRect(0, y, w, 6); for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.fillStyle = 'rgba(30,15,10,.2)'; g.fillRect(x, y, 3, 32); } } }),
  };
  for (const k in mat) mat[k] = new THREE.MeshLambertMaterial({ map: mat[k], vertexColors: true, side: k === 'strecha' || k === 'stena' ? THREE.DoubleSide : THREE.FrontSide });
  const kusy = new Map(), cisla = [], vysky = [];
  const siet = (x, y, k) => { const id = Math.floor(x / 300) + ',' + Math.floor(y / 300) + ',' + k; return kusy.get(id) || kusy.set(id, new Siet()).get(id); };
  const hash = stav.kolizie = new Map();
  const zraz = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1, vid = new Set(); for (let i = 0; i <= n; i++) { const k = ((a[0] + (b[0] - a[0]) * i / n) >> 3) + ',' + ((a[1] + (b[1] - a[1]) * i / n) >> 3); if (!vid.has(k)) { vid.add(k); (hash.get(k) || hash.set(k, []).get(k)).push([a[0], a[1], b[0], b[1]]); } } };
  const zdvih = (p, h) => [p[0], p[1], h];

  // zvislé steny z0..z1 s textúrou opakovanou po poliach šírky `pole` a podlažiach
  function steny(P, z0, z1, k, col, pole = 3, podl = 1) {
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < .05) continue; const n = Math.round(d / pole), okna = k !== 'stena' && n > 0 && d > 1.9; const S = siet(P[0][0], P[0][1], okna ? k : 'stena'); S.quad(zdvih(a, z0), zdvih(b, z0), zdvih(b, z1), zdvih(a, z1), col, [0, 0], [n, 0], [n, podl], [0, podl]); }
  }
  function vrch(P, z, col, k = 'stena') { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(P.map(V2), [])) siet(P[0][0], P[0][1], k).tri(zdvih(P[a], z), zdvih(P[b], z), zdvih(P[c], z), col); }
  const rozsir = (P, o) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], n = (u, v) => { const d = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / d, -(v[0] - u[0]) / d]; }, m = n(a, p), q = n(p, b), s = 1 + m[0] * q[0] + m[1] * q[1], f = s < .35 ? o : o / s; return [p[0] + (m[0] + q[0]) * f, p[1] + (m[1] + q[1]) * f]; });
  function sedlo(P, uh, cx, cy, hw, z, zd, col, scol, presah = .4) {
    const nx = -Math.sin(uh), ny = Math.cos(uh), v = p => (p[0] - cx) * nx + (p[1] - cy) * ny, u = p => (p[0] - cx) * ny - (p[1] - cy) * nx, H = p => z + .13 + zd * (1 - Math.abs(v(p)) / hw);
    for (const sg of [1, -1]) { // každá polovica strechy je jedna rovina
      const Q = rozsir(P, presah), o = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], va = v(a) * sg, vb = v(b) * sg; if (va >= 0) o.push(a); if (va * vb < 0) { const t = va / (va - vb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
      if (o.length < 3) continue; const uv = p => [u(p) / 1.6, v(p) * Math.hypot(1, zd / hw) / 1.6];
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o.map(V2), [])) siet(P[0][0], P[0][1], 'strecha').tri(zdvih(o[a], H(o[a])), zdvih(o[b], H(o[b])), zdvih(o[c], H(o[c])), col, uv(o[a]), uv(o[b]), uv(o[c]));
    }
    const S = siet(P[0][0], P[0][1], 'stena'); // štíty
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], va = v(a), vb = v(b), ha = Math.max(z, H(a) - .16), hb = Math.max(z, H(b) - .16); if (va * vb < 0) { const t = va / (va - vb), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], hm = z + zd - .05; S.quad(zdvih(a, z), zdvih(m, z), zdvih(m, hm), zdvih(a, ha), scol); S.quad(zdvih(m, z), zdvih(b, z), zdvih(b, hb), zdvih(m, hm), scol); } else if (ha + hb > 2 * z + .1) S.quad(zdvih(a, z), zdvih(b, z), zdvih(b, hb), zdvih(a, ha), scol); }
  }
  const kvader = (cx, cy, w, d, uh, z0, z1, col, k = 'stena', pole = 3, podl = 1, veko = true) => { const c = Math.cos(uh), s = Math.sin(uh), P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [cx + (x * c - y * s) / 2, cy + (x * s + y * c) / 2]); steny(P, z0, z1, k, col, pole, podl); if (veko) vrch(P, z1, col); return P; };
  const ihlan = (P, z, h, col) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; siet(P[0][0], P[0][1], 'strecha').tri(zdvih(a, z), zdvih(b, z), [c[0], c[1], z + h], col, [0, 0], [2, 0], [1, 4]); } };
  const baňa = (cx, cy, z, prof, col) => { for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 12; k++) { const q = (r, h, j) => [cx + Math.cos(j * Math.PI / 6) * r, cy + Math.sin(j * Math.PI / 6) * r, z + h], [r0, h0] = prof[i], [r1, h1] = prof[i + 1]; siet(cx, cy, 'stena').quad(q(r0, h0, k), q(r0, h0, k + 1), q(r1, h1, k + 1), q(r1, h1, k), col); } };
  const kriz = (cx, cy, z) => { const z1 = C('#d8b04a'); kvader(cx, cy, .16, .16, 0, z, z + 2, z1); kvader(cx, cy, 1, .16, 0, z + 1.2, z + 1.4, z1); };

  function pamiatka(b, P, z0, zm) {
    if (b.k === 'radnica') { // novorenesančná radnica 1868–69, dve podlažia, presklená strecha uprostred
      const col = C('#ecd9a4'), h = 4.7, z = z0 + .6; steny(P, zm - 1, z, 'stena', SOK); steny(P, z, z + 2 * h, 'obluk', col, 3, 2);
      for (const [q, w, t] of [[z + h - .1, .18, .3], [z + 2 * h - .2, .45, .7]]) { const R = rozsir(P, w); steny(R, q, q + t, 'stena', BIE); vrch(R, q + t, BIE); const S = siet(P[0][0], P[0][1], 'stena'); for (let i = 0; i < R.length; i++) { const j = (i + 1) % R.length; S.quad(zdvih(P[i], q), zdvih(P[j], q), zdvih(R[j], q), zdvih(R[i], q), BIE); } }
      const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), mal = rozsir(P, -1); steny(mal, z + 2 * h, z + 2 * h + 1, 'stena', col); vrch(mal, z + 2 * h + 1, C('#7d4a3a'));
      const uh = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); ihlan(kvader(c[0], c[1], 11, 9, uh, z + 2 * h, z + 2 * h + 2, C('#c9cfd1')), z + 2 * h + 2, 2.6, C('#9cc3cf'));
      return z + 2 * h + 4;
    }
    const evan = b.k === 'evan', uh = evan ? -.02 : 2.47, h = evan ? 10 : 9, col = evan ? C('#e6dfcf') : C('#f0dfae'), st = evan ? C('#7b463a') : C('#8a4a3a');
    let cx, cy, hw; if (evan) [cx, cy, hw] = [-142, -88, 9.6]; else [cx, cy, hw] = [301, -107.5, 6.5];
    steny(P, zm - 1, z0 + .8, 'stena', SOK); let L = P;
    if (evan) { steny(P, z0 + .8, z0 + 5, 'stena', col); vrch(P, z0 + 5, st); L = kvader(cx, cy, 27, 17, uh, z0 + .8, z0 + h, col, 'lom', 4.5, 1, false); hw = 8.5; } // loď + nižšie prístavby podľa pôdorysu
    else steny(P, z0 + .8, z0 + h, 'obluk', col, 4.4, 1);
    sedlo(L, uh, cx, cy, hw, z0 + h, evan ? 9 : 6.5, st, col, .3);
    const [tx, ty, w, H] = evan ? [-155, -84, 7.6, 27] : [310.6, -115.4, 5.9, 21];
    const v = kvader(tx, ty, w, w, uh, zm - 1, z0 + H - 6, col), v2 = kvader(tx, ty, w, w, uh, z0 + H - 6, z0 + H, col, evan ? 'lom' : 'obluk', w, 1); const r = rozsir(v2, .3); steny(r, z0 + H, z0 + H + .5, 'stena', BIE); vrch(r, z0 + H + .5, BIE);
    if (evan) { ihlan(v2, z0 + H + .5, 15, C('#5c6b62')); kriz(tx, ty, z0 + H + 15); } else { baňa(tx, ty, z0 + H + .5, [[3.5, 0], [3.4, 1], [2.6, 2.4], [1.2, 3.4], [1, 5], [1.6, 5.8], [1.1, 7], [.15, 9.4]], C('#6b7f74')); kriz(tx, ty, z0 + H + 9.6); }
    for (let i = 0; i < 4; i++) zraz(v[i], v[(i + 1) % 4]);
    return z0 + H + 12;
  }

  for (const b of D.buildings) {
    const P = pary(b.p), R = rng(b.s * 7919 + 13), hs = P.map(p => T.vyska(p[0], p[1])), zm = Math.min(...hs), zM = Math.max(...hs); R();
    let z0 = b.d ? T.vyska(b.d[0] / 10, b.d[1] / 10) + .25 : (zm + zM) / 2; z0 = Math.max(z0, zM - (b.t === 1 || b.t === 5 ? .7 : 1.7));
    const vyb = a => a[R() * a.length | 0], [cx, cy] = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]); let top;
    if (b.t !== 5) for (let i = 0; i < P.length; i++) zraz(P[i], P[(i + 1) % P.length]);
    if (b.k) top = pamiatka(b, P, z0, zm);
    else if (b.t === 5) { top = z0 + 3.4; for (const p of P) kvader(p[0], p[1], .2, .2, 0, T.vyska(p[0], p[1]) - .3, top, SOK); vrch(P, top, PLO); vrch([...P].reverse(), top - .1, PLO); }
    else {
      const typ = [['dom', 3, 3], ['stena', 9, 2.3], ['panel', 3.1, 2.8], ['hala', 5, 3.3], ['dom', 3.2, 3.5]][b.t], ph = typ[2] + (b.t === 0 ? (R() - .4) * .4 : 0);
      const col = (b.w ? vyb(DRE) : vyb(b.t === 2 ? PAN : FAS)).clone().multiplyScalar(.94 + R() * .08), st = b.t === 3 ? C('#8d8f90') : vyb(STR).clone().multiplyScalar(.85 + R() * .3);
      const zp = b.t === 1 ? z0 : z0 + .35, z1 = zp + ph * b.f; steny(P, zm - 1, zp, 'stena', SOK); steny(P, zp, z1, typ[0], col, typ[1], b.t === 3 ? 1 : b.f); top = z1;
      if (b.r) for (const [q, u, x, y, w] of b.q) { const hw = Math.max(w / 10, .8), zd = b.t === 1 ? hw * .5 : b.t === 3 ? hw * .28 : Math.min(hw * .84, 4.8); sedlo(pary(q), u, x / 10, y / 10, hw, z1, zd, st, col, b.t === 1 ? .2 : .4); top = Math.max(top, z1 + zd); }
      else { const h = b.t === 1 ? .15 : .6, r = rozsir(P, .12); steny(r, z1, z1 + h, 'stena', b.t === 2 ? BIE : col); vrch(P, z1 + h - .05, PLO); if (b.t === 2) kvader(cx, cy, 3.5, 3.5, Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), z1, z1 + 2.8, col); top = z1 + h; }
      if (b.t === 0 && b.q[0]) { const [, u, x, y, w] = b.q[0], o = (R() - .5) * 4, v = w / 10 * .3, X = x / 10 + Math.cos(u) * o - Math.sin(u) * v, Y = y / 10 + Math.sin(u) * o + Math.cos(u) * v; kvader(X, Y, .6, .5, u, z1 + 1, z1 + Math.min(w / 10 * .84, 4.8) + .7, C('#8f5a48')); }
    }
    if (b.d) { // dvere a súpisné číslo smerom do ulice
      const [dx, dy, u] = [b.d[0] / 10, b.d[1] / 10, b.d[2]], n = [Math.cos(u), Math.sin(u)], t = [-n[1], n[0]], big = b.t > 1 || b.k, w = big ? .9 : .5, z = T.vyska(dx, dy) - .1, h = Math.max(2.3, z0 + 2.4 - z), S = siet(P[0][0], P[0][1], 'stena');
      const Q = (o, H, e) => [dx + n[0] * e + t[0] * o, dy + n[1] * e + t[1] * o, H], obd = (a, c, d, e, f, k) => S.quad(Q(a, d, f), Q(c, d, f), Q(c, e, f), Q(a, e, f), k);
      obd(-w - .14, w + .14, z, z + h + .14, .04, BIE); obd(-w, w, z, z + h, .07, vyb(DVE));
      if (b.a) cisla.push([b.a, Q(0, z + h + .2, .06), u]);
    }
    vysky.push({ x: cx, y: cy, top, n: b.n, a: b.a, u: b.u });
  }
  for (const [id, S] of kusy) scene.add(S.mesh(mat[id.split(',')[2]], true));

  // všetky súpisné čísla v jednej textúre
  const st = 32, ra = Math.ceil(cisla.length / st), cs = new Siet();
  const at = textura(2048, ra * 40, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; cisla.forEach(([a], i) => { const x = i % st * 64, y = (i / st | 0) * 40; g.fillStyle = '#1d2a3a'; g.fillRect(x, y, 64, 40); g.fillStyle = '#fff'; g.fillRect(x + 3, y + 3, 58, 34); g.fillStyle = '#1d2a3a'; g.font = `800 ${a.length > 4 ? 19 : 25}px Overpass,Arial`; g.fillText(a, x + 32, y + 22, 54); }); }, false);
  cisla.forEach(([, p, u], i) => { const t = [-Math.sin(u) * .26, Math.cos(u) * .26], U = i % st / st, V = 1 - (i / st | 0) / ra, k = 1 / st, m = 1 / ra; cs.quad([p[0] - t[0], p[1] - t[1], p[2]], [p[0] + t[0], p[1] + t[1], p[2]], [p[0] + t[0], p[1] + t[1], p[2] + .33], [p[0] - t[0], p[1] - t[1], p[2] + .33], BIE, [U, V - m], [U + k, V - m], [U + k, V], [U, V]); });
  scene.add(cs.mesh(new THREE.MeshLambertMaterial({ map: at })));
  return vysky;
}
