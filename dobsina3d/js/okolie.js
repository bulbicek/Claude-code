// Stromy, lampy, stĺpy, vedenia, zastávky, hroby, uličné tabule, menovky
import * as THREE from 'three';
import { mergeGeometries } from './spoj.js';
import { Siet, pary, rng } from './teren.js';
const C = c => new THREE.Color(c), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(), F = new THREE.Vector3();
const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
export const farba = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = C(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const kv = (w, h, d, x, y, z, c) => farba(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const val = (r, R, h, y, c, n = 6) => farba(new THREE.CylinderGeometry(r, R, h, n).translate(0, y, 0), c);
export const mat4 = (x, y, h, ry = 0, s = 1, sy = s) => M.compose(E.set(x, h, -y), Q.setFromAxisAngle(UP, ry), F.set(s, sy, s)).clone();
function rozmiestni(scene, geo, ms, tien = true, mat = lam()) { if (!ms.length) return; const m = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = tien; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; }

export function stromy(T, scene, riedko = 1) {
  const kuz = (r, h, y, c, n = 7) => farba(new THREE.ConeGeometry(r, h, n, 1, true).translate(0, y, 0), c), gul = (r, x, y, z, c, d = 1) => farba(new THREE.IcosahedronGeometry(r, d).scale(1, .85, 1).translate(x, y, z), c);
  const blizko = [mergeGeometries([val(.1, .17, 1.6, .8, '#5b4636', 5), kuz(1.75, 3.4, 2.7, '#36562f'), kuz(1.35, 3, 4.5, '#3d6035'), kuz(.85, 2.6, 6.3, '#476c3c')]), mergeGeometries([val(.12, .2, 2.6, 1.3, '#66503d', 5), gul(1.75, 0, 3.9, 0, '#5f8038'), gul(1.2, .9, 4.7, .4, '#6d8f42', 0), gul(1.2, -.8, 4.6, -.5, '#668a3e', 0)])];
  const daleko = [farba(new THREE.ConeGeometry(1.7, 7, 4, 1, true).translate(0, 4, 0), '#3b5b32'), farba(new THREE.OctahedronGeometry(2.1).translate(0, 4, 0), '#63843b')];
  const mt = lam(), G = T.G, B = 220, kusy = []; let pocet = 0;
  for (let x0 = G.x0; x0 < T.x1; x0 += B) for (let y0 = G.y0; y0 < T.y1; y0 += B) {
    const R = rng((x0 * 73856093) ^ (y0 * 19349663)), L = [[], []];
    for (let i = 0; i < B * B / 62 * riedko; i++) {
      const x = x0 + R() * B, y = y0 + R() * B, k = T.kryt(x, y), q = R(), r = R(), s = R(); if (x > T.x1 - 3 || y > T.y1 - 3 || !k) continue;
      let d; if (k === 1) d = q < .66 ? 0 : 1; else if (k === 2) { if (q > .17) continue; d = r < .13 ? 0 : 1; } else { if (q > .4) continue; d = 1; }
      const v = k === 1 ? 1.35 + s * 1.15 : k === 2 ? .6 + s * .7 : .35 + s * .45; L[d].push(mat4(x, y, T.vyska(x, y) - .2, r * 6.28, v, v * (.9 + r * .3)));
    }
    L.forEach((ms, d) => {
      if (!ms.length) return; pocet += ms.length; const a = new THREE.InstancedMesh(blizko[d], mt, ms.length), b = new THREE.InstancedMesh(daleko[d], mt, ms.length), c = new THREE.Color();
      ms.forEach((m, i) => { a.setMatrixAt(i, m); const s = .82 + (i * 37 % 100) / 100 * .36; a.setColorAt(i, c.setRGB(s, s, s * .92)); }); b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor;
      a.computeBoundingSphere(); b.boundingSphere = a.boundingSphere.clone(); a.castShadow = true; a.visible = false; scene.add(a, b); kusy.push([x0 + B / 2, y0 + B / 2, a, b]);
    });
  }
  return { pocet, uprav(x, y, dosah) { for (const [X, Y, a, b] of kusy) { const n = Math.hypot(X - x, Y - y) < dosah; a.visible = n; b.visible = !n; } } };
}

export function drobnosti(D, T, scene, vysky, volne) {
  const b = {}; for (const [k, x, y, n] of D.points) (b[k] ??= []).push([x / 10, y / 10, n]);
  const na = (k, f = () => 0) => (b[k] || []).map(([x, y]) => mat4(x, y, T.vyska(x, y), f(x, y)));
  const kCeste = (x, y) => { let d = 1e9, u = 0; for (const r of D.roads) for (let i = 0; i < r.p.length; i += 2) { const X = r.p[i] / 10 - x, Y = r.p[i + 1] / 10 - y, e = X * X + Y * Y; if (e < d) { d = e; u = Math.atan2(Y, X); } } return u + Math.PI / 2; };
  rozmiestni(scene, mergeGeometries([val(.1, .16, 8.6, 4.3, '#8b8377'), kv(1.7, .12, .12, 0, 8, 0, '#6f685f')]), na('stlp'));
  const T0 = []; for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const g = new THREE.CylinderGeometry(.07, .11, 24, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 12) / 24, w = 1.9 * (1 - t) + .3 * t; p.setXYZ(i, p.getX(i) + s[0] * w, p.getY(i) + 12, p.getZ(i) + s[1] * w); } T0.push(farba(g, '#8b9296')); } for (const h of [3, 7, 11, 15, 19]) { const w = 3.8 * (1 - h / 24) + .6 * h / 24; T0.push(kv(w, .1, w, 0, h, 0, '#8b9296')); } for (const h of [17.5, 21]) T0.push(kv(8, .22, .3, 0, h, 0, '#7f868a'));
  rozmiestni(scene, mergeGeometries(T0), na('stoziar', kCeste));
  rozmiestni(scene, mergeGeometries([kv(1.7, .07, .42, 0, .46, 0, '#8a5c37'), kv(1.7, .4, .06, 0, .8, -.22, '#8a5c37'), kv(.08, .46, .4, -.7, .23, 0, '#444'), kv(.08, .46, .4, .7, .23, 0, '#444')]), na('lavicka', kCeste));
  rozmiestni(scene, mergeGeometries([kv(3.4, .1, 1.5, 0, 2.4, 0, '#5c7384'), kv(3.4, 2.4, .08, 0, 1.2, -.7, '#a9c0c8'), kv(.08, 2.4, 1.4, -1.66, 1.2, 0, '#a9c0c8'), kv(.08, 2.4, 1.4, 1.66, 1.2, 0, '#a9c0c8'), kv(2.6, .08, .4, 0, .5, -.4, '#8a5c37'), kv(.07, 2.9, .07, 2.3, 1.45, .5, '#666'), kv(.5, .5, .05, 2.3, 2.7, .5, '#e0a81f')]), (b.zastavka || []).map(([x, y]) => { const u = kCeste(x, y), a = u - Math.PI / 2, X = x - Math.cos(a) * 3, Y = y - Math.sin(a) * 3; return mat4(X, Y, T.vyska(X, Y), u); }));
  rozmiestni(scene, mergeGeometries([kv(.1, 1.9, .1, -.6, .95, 0, '#6d4a30'), kv(.1, 1.9, .1, .6, .95, 0, '#6d4a30'), kv(1.3, .9, .06, 0, 1.4, 0, '#e6dfc8'), kv(1.6, .08, .5, 0, 2, 0, '#6d4a30')]), na('tabula', kCeste));
  rozmiestni(scene, mergeGeometries([kv(1.2, 1.4, 1, -1.4, .7, 0, '#e2b91f'), kv(1.2, 1.4, 1, 0, .7, 0, '#2468b0'), kv(1.2, 1.4, 1, 1.4, .7, 0, '#2f9150')]), na('kontajner', kCeste));
  rozmiestni(scene, mergeGeometries([val(.5, .6, .5, .25, '#8f8b82', 8), val(.2, .34, 1.7, 1.3, '#8a5c37', 8), farba(new THREE.SphereGeometry(.18, 8, 6).translate(0, 2.3, 0), '#8a5c37')]), na('socha'));
  rozmiestni(scene, mergeGeometries([val(5.4, 5.4, .55, .25, '#b0aba0', 24), val(5, 5, .02, .54, '#5f93a5', 24), val(.7, .9, 1.4, .7, '#b0aba0', 12), val(1.5, .4, .3, 1.5, '#b0aba0', 12)]), na('fontana'));
  rozmiestni(scene, mergeGeometries([kv(3, 6, 3, 0, 3, 0, '#e8e0cc'), farba(new THREE.ConeGeometry(2.6, 3, 4).rotateY(.785).translate(0, 7.5, 0), '#7a4234')]), na('zvonica'));
  const vy = []; for (let i = 0; i < 9; i++) vy.push(val(.5 + (8 - i) * .14, .64 + (8 - i) * .14, 5, i * 5 + 2.5, i % 2 ? '#e9e6e0' : '#c0392b', 4)); rozmiestni(scene, mergeGeometries(vy), na('vysielac'));

  // elektrické vedenia medzi stĺpmi s previsom
  const w = []; for (const [vn, p] of D.wires) { const q = pary(p); for (let i = 0; i < q.length - 1; i++) { const [a, c] = [q[i], q[i + 1]], d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / d, (c[0] - a[0]) / d], h = vn ? 20.8 : 8, za = T.vyska(...a), zc = T.vyska(...c); for (const o of vn ? [-3.8, 0, 3.8] : [-.75, .75]) for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) w.push(a[0] + (c[0] - a[0]) * t + n[0] * o, za * (1 - t) + zc * t + h - Math.min(d * .028, 6) * 4 * t * (1 - t) * .7, -(a[1] + (c[1] - a[1]) * t + n[1] * o)); } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#3a3d40', transparent: true, opacity: .55 })));

  // lampy popri uliciach
  const la = []; for (const r of D.roads) if (['primary', 'tertiary', 'residential'].includes(r.c) && r.n) for (const [i, l] of T.linka(r.p).entries()) { if (i % 9 !== 4) continue; const x = l[0] + l[3] * (r.w / 2 + .7), y = l[1] + l[4] * (r.w / 2 + .7); if (volne(x, y, .5) && !T.naCeste([x, y])) la.push(mat4(x, y, T.vyska(x, y), Math.atan2(-l[4], -l[3]))); }
  rozmiestni(scene, mergeGeometries([val(.05, .09, 6, 3, '#70777b'), kv(1.5, .07, .07, .7, 6, 0, '#70777b'), kv(.6, .1, .22, 1.5, 5.96, 0, '#dfe3e4')]), la);

  // hroby
  const hr = [], R = rng(9); for (const [k, o] of D.land) if (k === 'cintorin') { const P = pary(o), xs = P.map(p => p[0]), ys = P.map(p => p[1]); for (let y = Math.min(...ys); y < Math.max(...ys); y += 4.2) for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.3) { let i = false; for (let a = 0, z = P.length - 1; a < P.length; z = a++) if ((P[a][1] > y) !== (P[z][1] > y) && x < (P[z][0] - P[a][0]) * (y - P[a][1]) / (P[z][1] - P[a][1]) + P[a][0]) i = !i; if (i && R() < .55 && T.kryt(x, y) === 2) hr.push(mat4(x, y, T.vyska(x, y), 0, .8 + R() * .4)); } }
  rozmiestni(scene, mergeGeometries([kv(.8, .95, .16, 0, .47, -.9, '#6e6c6b'), kv(.95, .22, 1.9, 0, .1, 0, '#a19d97')]), hr, false);

  // uličné tabule na začiatku a konci každej ulice
  const ul = new Map(); for (const r of D.roads) if (r.n && r.c !== 'track') { const L = T.linka(r.p); if (L.at(-1)[2] < 25) continue; for (const [i, sm] of [[Math.min(2, L.length - 1), 1], [Math.max(L.length - 3, 0), -1]]) { const l = L[i], x = l[0] + sm * l[3] * (r.w / 2 + 1), y = l[1] + sm * l[4] * (r.w / 2 + 1), a = ul.get(r.n) || ul.set(r.n, []).get(r.n); if (volne(x, y, .4) && a.every(q => Math.hypot(q[0] - x, q[1] - y) > 60)) a.push([x, y, Math.atan2(l[4], l[3]) - Math.PI / 2]); } }
  const st = []; for (const [n, a] of ul) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); tabula(g, 512, 128, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshLambertMaterial({ map: t }), geo = mergeGeometries([new THREE.PlaneGeometry(1.5, .375).translate(0, 2.6, .05).toNonIndexed(), new THREE.PlaneGeometry(1.5, .375).rotateY(Math.PI).translate(0, 2.6, -.05).toNonIndexed()]); const ms = a.map(([x, y, u]) => mat4(x, y, T.vyska(x, y), u)); st.push(...ms); rozmiestni(scene, geo, ms, false, m); }
  rozmiestni(scene, val(.04, .04, 2.8, 1.4, '#8b9296'), st);

  // menovky budov a miest
  const men = [], pridaj = (n, x, y, z) => { if (men.some(m => m.n === n && Math.hypot(m.x - x, m.y - y) < 60)) return; const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 40px Overpass,Arial'; g.font = f; const w = c.width = Math.ceil(g.measureText(n).width) + 44; c.height = 72; g.font = f; g.fillStyle = 'rgba(250,247,238,.94)'; g.beginPath(); g.roundRect(0, 0, w, 72, 12); g.fill(); g.fillStyle = '#1d2a3a'; g.textBaseline = 'middle'; g.fillText(n, 22, 39); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, sizeAttenuation: false, transparent: true, depthWrite: false })); s.scale.set(w / 72 * .04, .04, 1); s.position.set(x, z, -y); s.center.set(.5, 0); scene.add(s); men.push({ n, x, y, s, kop: n[0] === '▲' }); };
  for (const v of vysky) if (v.n) pridaj(v.n, v.x, v.y, v.top + 1.5);
  for (const [n, x, y] of D.pois) { let z = T.vyska(x / 10, y / 10) + 7; for (const v of vysky) if (Math.hypot(v.x - x / 10, v.y - y / 10) < 12) z = Math.max(z, v.top + 1.5); pridaj(n, x / 10, y / 10, n[0] === '▲' ? z + 12 : z + 1.8); }
  return men;
}
export function tabula(g, w, h, n) { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#17468f'; g.fillRect(w * .012, w * .012, w * .976, h - w * .024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * .46}px Overpass,Arial`; g.fillText(n, w / 2, h * .54, w * .88); }
