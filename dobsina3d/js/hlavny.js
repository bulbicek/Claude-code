import * as THREE from 'three';
import { Teren } from './teren.js';
import { budovy } from './budovy.js';
import { stromy, drobnosti, tabula } from './okolie.js';
const $ = i => document.getElementById(i), dotyk = matchMedia('(pointer:coarse)').matches, stav = { let: false, hra: false };
const chyba = t => { $('stav').textContent = t; $('pas').hidden = true; };

async function nacitaj() {
  const r = await fetch('data/mesto.json'); if (!r.ok) throw new Error('mapa sa nenačítala (' + r.status + ')');
  const rd = r.body.getReader(), k = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; k.push(value); n += value.length; $('stav').textContent = `Sťahujem mapu, ${(n / 1048576).toFixed(1)} MB`; $('pln').style.width = Math.min(60, n / 1e6 * 60) + '%'; }
  return JSON.parse(await new Blob(k).text());
}
const krok = async (t, p) => { $('stav').textContent = t; $('pln').style.width = p + '%'; await new Promise(r => setTimeout(r, 30)); };

async function start() {
  const D = await nacitaj(); await Promise.race([Promise.all(['700 40px Overpass', '800 25px Overpass'].map(f => document.fonts.load(f, 'Dobšiná'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const ren = new THREE.WebGLRenderer({ canvas: $('svet'), antialias: true, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio, dotyk ? 1.5 : 2); ren.setPixelRatio(dpr);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .25, 14000); cam.rotation.order = 'YXZ';
  const hor = new THREE.Color('#cbd9de'); scene.fog = new THREE.Fog(hor, 500, 8500); scene.background = hor;
  scene.add(new THREE.HemisphereLight('#dbe9f5', '#7d7a5c', 1.75));
  const smer = new THREE.Vector3(-.5, .72, .62).normalize(), sln = new THREE.DirectionalLight('#fff0d2', 2.5); sln.castShadow = true; sln.shadow.mapSize.setScalar(dotyk ? 1536 : 3072); Object.assign(sln.shadow.camera, { near: 10, far: 900 }); sln.shadow.bias = -.0004; sln.shadow.normalBias = .25; scene.add(sln, sln.target);
  const obloha = new THREE.Mesh(new THREE.SphereGeometry(12000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: smer } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 s;
float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.60,.70,.745),vec3(.16,.36,.66),pow(y,.55));vec2 p=v.xz/(y+.12)*1.6;float o=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;c=mix(c,vec3(.93,.94,.95),smoothstep(.5,.78,o)*smoothstep(.02,.25,y)*.8);c+=vec3(1.,.85,.6)*(pow(max(dot(v,s),0.),700.)*2.+pow(max(dot(v,s),0.),9.)*.1);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); obloha.renderOrder = -10; obloha.frustumCulled = false; scene.add(obloha);

  await krok('Dvíham kopce a kladiem cesty', 65); const T = new Teren(D); T.postav(scene, ren.capabilities.getMaxAnisotropy());
  await krok(`Staviam ${D.buildings.length} budov`, 78); const vysky = budovy(D, T, scene, stav);
  const okolo = (x, y, f) => { const a = x >> 3, b = y >> 3; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of stav.kolizie.get((a + i) + ',' + (b + j)) || []) f(s); };
  const odstup = (x, y) => { let d = 9; okolo(x, y, ([ax, ay, bx, by]) => { const l = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l || 1))); d = Math.min(d, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)); }); return d; };
  await krok('Sadím stromy a rozvešiavam tabule', 90); const les = stromy(T, scene, dotyk ? .55 : 1), men = drobnosti(D, T, scene, vysky, (x, y, d) => odstup(x, y) > d);

  // ---------- pohyb ----------
  const h = { x: 60, y: -25, z: 0, vz: 0, yaw: 0, pit: 0 }, kl = new Set(), jo = { x: 0, y: 0 }, OKO = 1.72;
  const MIESTA = [['Námestie baníkov', -60, -18, 20], ['Radnica', 21, 15], ['Evanjelický kostol', -148, -86], ['Kostol sv. Františka Xaverského', 303, -108], ['Základná škola', 0, 0], ['Tri ruže', 610, -75, 160], ['Sídlisko', 400, -100, -10], ['Gymnázium', 759, -156], ['Železničná stanica', 1333, -742], ['Vodná nádrž Dobšiná', 1545, -1290, 200], ['Vodná nádrž Vlčia dolina', 350, 1590, 60], ['Lányiho Huta', -1830, 1660, 130], ['Pohľad na mesto z kopca', 420, -900, 115]];
  const naCestu = (x, y) => { // najbližší voľný bod na ceste
    let b = [x, y], d = 1e9; for (const r of D.roads) { if (r.c === 'track' || r.c === 'path') continue; for (const l of T.linka(r.p, 5)) { const e = Math.hypot(l[0] - x, l[1] - y); if (e < d && odstup(l[0], l[1]) > 1) { d = e; b = [l[0], l[1]]; } } } return b; };
  const zs = D.pois.find(p => p[0].startsWith('ZŠ')), zi = MIESTA.findIndex(m => m[0] === 'Základná škola'); if (zs) MIESTA[zi].splice(1, 2, zs[1] / 10, zs[2] / 10); else MIESTA.splice(zi, 1);
  function kPohladu(x, y) { // miesto na ulici, odkiaľ je na budovu dobre vidieť, a smer pohľadu
    let b = null, s0 = 1e9; for (const r of D.roads) { if (r.c === 'track' || r.c === 'path') continue; for (const l of T.linka(r.p, 5)) { const d = Math.hypot(l[0] - x, l[1] - y); if (d < 20 || d > 110 || odstup(l[0], l[1]) < 1.5) continue; let prek = 0; for (let t = 3; t < d - 5; t += 1.5) if (odstup(l[0] + (x - l[0]) * t / d, l[1] + (y - l[1]) * t / d) < .8) { prek = d - t; break; } const s = Math.abs(d - 38) + (prek > 22 ? 200 : prek); if (s < s0) { s0 = s; b = l; } } }
    b ??= [...naCestu(x, y)]; return [b[0], b[1], Math.atan2(y - b[1], x - b[0]) * 180 / Math.PI]; }
  const zem = (x, y) => T.vyska(x, y) + .12;
  function chod(x, y, uhol, presne) { if (!presne && !stav.let) [x, y] = naCestu(x, y); h.x = x; h.y = y; h.z = zem(x, y) + (stav.let ? 60 : 0); h.vz = 0; if (uhol != null) h.yaw = (uhol - 90) * Math.PI / 180; h.pit = stav.let ? -.35 : .04; }
  const moz = p => { $(p).hidden = !$(p).hidden; if (!$(p).hidden && document.pointerLockElement) document.exitPointerLock(); if (p === 'mapa' && !$(p).hidden) kresliMapu(); $(p === 'mapa' ? 'miesta' : 'mapa').hidden = true; };
  const letat = () => { stav.let = !stav.let; if (stav.let) h.z = Math.max(h.z, zem(h.x, h.y) + 25); h.vz = 0; $('bLet').setAttribute('aria-pressed', stav.let); $('bLet').textContent = stav.let ? 'Pristáť' : 'Lietať'; };
  addEventListener('keydown', e => { if (!stav.hra || e.ctrlKey || e.metaKey) return; if (e.code === 'Escape') { $('mapa').hidden = $('miesta').hidden = true; return; } if (e.repeat) { if (/Space|Arrow/.test(e.code)) e.preventDefault(); return; } if (e.code === 'KeyF') letat(); else if (e.code === 'KeyM') moz('mapa'); else if (e.code === 'KeyL') moz('miesta'); else if (/^(Key[WASDQE]|Arrow|Shift|Space)/.test(e.code) && !(e.target.closest('button') && e.code === 'Space')) { kl.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', e => kl.delete(e.code)); addEventListener('blur', () => kl.clear());
  const pl = $('svet'), otoc = (dx, dy, k) => { h.yaw -= dx * k; h.pit = Math.max(-1.5, Math.min(1.5, h.pit - dy * k)); }, prsty = new Map();
  pl.addEventListener('pointerdown', e => { if (!stav.hra) return; $('miesta').hidden = true; pl.focus(); try { pl.setPointerCapture(e.pointerId); } catch {} const L = e.pointerType === 'touch' && e.clientX < innerWidth * .45; prsty.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, L }); if (L) { $('paka').hidden = false; $('paka').style.left = e.clientX + 'px'; $('paka').style.top = e.clientY + 'px'; } if (e.pointerType === 'mouse') { try { const q = pl.requestPointerLock(); q?.catch?.(() => {}); } catch {} } });
  pl.addEventListener('pointermove', e => { if (document.pointerLockElement === pl) { if (Math.abs(e.movementX) < 300) otoc(e.movementX, e.movementY, .0022); return; } const p = prsty.get(e.pointerId); if (!p) return; if (p.L) { const dx = e.clientX - p.sx, dy = e.clientY - p.sy, d = Math.max(1, Math.hypot(dx, dy) / 55); jo.x = dx / 55 / d; jo.y = -dy / 55 / d; $('gula').style.transform = `translate(${jo.x * 36}px,${-jo.y * 36}px)`; } else otoc(e.clientX - p.x, e.clientY - p.y, .005); p.x = e.clientX; p.y = e.clientY; });
  const pust = e => { if (prsty.get(e.pointerId)?.L) { jo.x = jo.y = 0; $('paka').hidden = true; $('gula').style.transform = ''; } prsty.delete(e.pointerId); }; pl.addEventListener('pointerup', pust); pl.addEventListener('pointercancel', pust);

  function pohni(dt) {
    const k = (...c) => c.some(q => kl.has(q)), F = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) + jo.y, S = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) + jo.x, bez = k('ShiftLeft', 'ShiftRight');
    h.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * dt * 1.8;
    const n = Math.max(1, Math.hypot(F, S)), v = stav.let ? (bez ? 110 : 32) : bez ? 9 : 3.2, c = Math.cos(h.yaw), s = Math.sin(h.yaw), dv = [(-s * F + c * S) / n * v * dt, (c * F + s * S) / n * v * dt];
    const krokov = Math.max(1, Math.ceil(Math.hypot(...dv) / .25));
    for (let i = 0; i < (stav.let ? 1 : krokov); i++) {
      const q = stav.let ? 1 : krokov, px = h.x, py = h.y; h.x += dv[0] / q; h.y += dv[1] / q;
      if (!stav.let) { for (let o = 0; o < 3; o++) okolo(h.x, h.y, ([ax, ay, bx, by]) => { const l = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, ((h.x - ax) * (bx - ax) + (h.y - ay) * (by - ay)) / (l || 1))), ex = h.x - ax - (bx - ax) * t, ey = h.y - ay - (by - ay) * t, d = Math.hypot(ex, ey); if (d < .42 && d > 1e-4) { h.x += ex / d * (.42 - d); h.y += ey / d * (.42 - d); } }); if (odstup(h.x, h.y) < .3) { h.x = px; h.y = py; } }
    }
    h.x = Math.max(D.grid.x0 + 15, Math.min(T.x1 - 15, h.x)); h.y = Math.max(D.grid.y0 + 15, Math.min(T.y1 - 15, h.y));
    const z = zem(h.x, h.y);
    if (stav.let) { h.z += ((k('Space', 'KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0)) * v * .6 * dt + Math.sin(h.pit) * F / n * v * dt; h.z = Math.max(z + 1, Math.min(z + 1500, h.z)); }
    else { if (k('Space') && h.z <= z + .02) h.vz = 4.6; h.vz -= 12 * dt; h.z += h.vz * dt; if (h.z <= z || (h.vz <= 0 && h.z < z + .35)) { h.z = z; h.vz = 0; } }
    const ch = !stav.let && (F || S) && h.z <= z + .02; stav.f = (stav.f || 0) + (ch ? dt * (bez ? 13 : 8.5) : 0);
    cam.position.set(h.x, h.z + OKO + (klud ? 0 : Math.sin(stav.f) * .028), -h.y); cam.rotation.set(h.pit, h.yaw, 0);
  }
  const klud = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---------- mapa a tabuľa ----------
  const mg = $('mini').getContext('2d'), MS = 176; $('mini').width = $('mini').height = MS * 2;
  function mini() { const Z = stav.let ? 1.6 : 3.4, g = mg; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#4d6636'; g.fillRect(0, 0, MS * 2, MS * 2); g.translate(MS, MS); g.rotate(h.yaw); g.scale(Z, Z); g.drawImage(T.mapa, -T.X(h.x), -T.Y(h.y)); g.setTransform(1, 0, 0, 1, MS, MS); g.save(); g.rotate(h.yaw); g.fillStyle = '#fff'; g.font = '800 26px Overpass,Arial'; g.textAlign = 'center'; g.fillText('S', 0, -MS + 34); g.restore(); g.fillStyle = '#d3222a'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 7); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); }
  const mp = { x: 0, y: 0, z: 1 };
  function kresliMapu() { const c = $('mapaC'), w = c.clientWidth, H = c.clientHeight, q = Math.min(2, devicePixelRatio); c.width = w * q; c.height = H * q; const g = c.getContext('2d'); mp.z = Math.max(w / 1750, H / 1150) * q * 1.05; mp.x = Math.max(c.width / 2 / mp.z, Math.min(T.mW - c.width / 2 / mp.z, T.X(stav.let || Math.abs(h.x) > 1300 || Math.abs(h.y) > 900 ? h.x : 100))); mp.y = Math.max(c.height / 2 / mp.z, Math.min(T.mH - c.height / 2 / mp.z, T.Y(stav.let || Math.abs(h.x) > 1300 || Math.abs(h.y) > 900 ? h.y : 100)));
    const P = (x, y) => [(T.X(x) - mp.x) * mp.z + c.width / 2, (T.Y(y) - mp.y) * mp.z + c.height / 2]; g.drawImage(T.mapa, c.width / 2 - mp.x * mp.z, c.height / 2 - mp.y * mp.z, T.mW * mp.z, T.mH * mp.z);
    g.font = `700 ${13 * q}px Overpass,Arial`; g.textAlign = 'center'; g.lineWidth = 4 * q; g.lineJoin = 'round'; const zab = [], nap = (t, x, y, f) => { const s = g.measureText(t).width / 2 + 4, b = [x - s, y - 12 * q, x + s, y + 6 * q]; if (zab.some(z => b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1])) return; zab.push(b); g.strokeStyle = 'rgba(255,255,255,.92)'; g.fillStyle = f; g.strokeText(t, x, y); g.fillText(t, x, y); };
    for (const [n, x, y] of MIESTA.slice(1, -1)) nap(n, ...P(x, y), '#8c1c1c'); const vid = new Set(); for (const r of [...D.roads].sort((a, b) => b.p.length - a.p.length)) if (r.n && !vid.has(r.n)) { vid.add(r.n); const m = r.p.length >> 2 << 1; nap(r.n, ...P(r.p[m] / 10, r.p[m + 1] / 10), '#17468f'); }
    const [x, y] = P(h.x, h.y); g.fillStyle = '#d3222a'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 7 * q, 0, 7); g.stroke(); g.fill(); mp.q = q; }
  $('mapaC').addEventListener('click', e => { const c = $('mapaC'), r = c.getBoundingClientRect(), x = ((e.clientX - r.left) * mp.q - c.width / 2) / mp.z + mp.x, y = ((e.clientY - r.top) * mp.q - c.height / 2) / mp.z + mp.y; chod(D.grid.x0 + x * T.M, T.y1 - y * T.M); $('mapa').hidden = true; });
  let minule = ''; const tg = $('tabula').getContext('2d');
  function info() {
    const u = T.ulica(h.x, h.y) || 'Dobšiná'; if (u !== minule) { minule = u; $('tabula').width = 640; $('tabula').height = 136; tabula(tg, 640, 136, u); $('tabula').setAttribute('aria-label', 'Ulica ' + u); }
    let b = null, d = 22; if (!stav.let) for (const v of vysky) if (v.a || v.n) { const e = Math.hypot(v.x - h.x, v.y - h.y); if (e < d) { d = e; b = v; } }
    $('kde').textContent = (b ? (b.n || 'Dom č. ' + b.a) + ', ' : '') + Math.round(T.vyska(h.x, h.y)) + ' m n. m.';
    const dos = stav.let ? 1500 : 260; for (const m of men) { const e = Math.hypot(m.x - h.x, m.y - h.y); m.d = e; m.s.visible = false; }
    if (stav.hra) { // najbližšie menovky majú prednosť, prekryté sa skryjú
      const zab = [], v = new THREE.Vector3(), ky = 1 / Math.tan(cam.fov * Math.PI / 360), kx = ky / cam.aspect;
      for (const m of [...men].sort((a, b) => a.d - b.d)) { if (!(m.kop ? m.d < 5000 : m.d < dos && m.d > 9)) continue; v.copy(m.s.position).project(cam); if (v.z > 1) continue; const w = m.s.scale.x * kx / 2 + .01, hh = m.s.scale.y * ky + .01; if (zab.some(z => Math.abs(z[0] - v.x) < z[2] + w && Math.abs(z[1] - v.y) < hh)) continue; zab.push([v.x, v.y, w]); m.s.visible = true; }
    }
    les.uprav(cam.position.x, -cam.position.z, dotyk ? 230 : 420);
  }
  for (const [n, x, y, u] of MIESTA) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { u == null && !stav.let ? chod(...kPohladu(x, y), true) : chod(x, y, u ?? 90, n.startsWith('Pohľad')); $('miesta').hidden = true; pl.focus(); }; $('zoznam').append(b); }
  $('bLet').onclick = letat; $('bMapa').onclick = $('mini').onclick = () => moz('mapa'); $('bMiesta').onclick = () => moz('miesta'); $('zavri').onclick = () => { $('mapa').hidden = true; };
  const vstup = () => { stav.hra = true; document.body.classList.add('hra'); $('uvod').hidden = true; cam.clearViewOffset(); pl.focus(); };

  const rozmer = () => { ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 78 : 66; if (!stav.hra) { const [w, v] = [innerWidth, innerHeight]; w > 700 ? cam.setViewOffset(w, v, -215, 0, w, v) : cam.setViewOffset(w, v, 0, v * .2, w, v); } cam.updateProjectionMatrix(); if (!$('mapa').hidden) kresliMapu(); }; addEventListener('resize', rozmer); rozmer();
  let t0 = performance.now(), i = 0, pom = 0;
  const snimka = t => {
    const dt = Math.min(.1, (t - t0) / 1000); t0 = t; i++;
    if (dt > .04) pom++; else pom = Math.max(0, pom - .5); if (pom > 45 && dpr > .8) { dpr = Math.max(.8, dpr * .8); ren.setPixelRatio(dpr); rozmer(); pom = 0; }
    if (stav.hra) pohni(dt); else { const a = (klud ? 0 : t / 26000) + 3.9; cam.position.set(120 + Math.cos(a) * 640, 760, 10 + Math.sin(a) * 560); cam.lookAt(120, 455, 10); }
    const c = cam.position; obloha.position.copy(c); T.vodaTex.offset.y = -t / 2600 % 1;
    const vys = stav.hra ? Math.max(0, c.y - T.vyska(c.x, -c.z)) : 300, R = vys > 25 ? 420 : 115, kr = R / 60, fx = stav.hra ? c.x : 120, fz = stav.hra ? c.z : 10; if (sln.shadow.camera.right !== R) { Object.assign(sln.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sln.shadow.camera.updateProjectionMatrix(); }
    sln.target.position.set(Math.round(fx / kr) * kr, Math.round((c.y - vys) / 5) * 5, Math.round(fz / kr) * kr); sln.position.copy(sln.target.position).addScaledVector(smer, 450);
    if (i % 12 === 1) info(); if (i % 3 === 0 && stav.hra) mini();
    ren.render(scene, cam);
  };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ h: { ...h }, let: stav.let, hra: stav.hra }));
  chod(...kPohladu(21, 15), true);
  window.dobsina = { snimka, kPohladu, MIESTA, kl, h, chod, stav, ren, letat, T, pocty: { stromy: les.pocet } };
  await krok('Hotovo', 100); ren.setAnimationLoop(snimka); $('nacitanie').hidden = true; $('vstup').hidden = false; $('vstup').onclick = vstup; $('vstup').focus();
  hot?.ready?.(d => { if (d?.h) { Object.assign(h, d.h); if (d.let) { letat(); h.z = d.h.z; } if (d.hra) vstup(); } });
}
start().catch(e => { console.error(e); chyba('Mesto sa nepodarilo načítať: ' + e.message + '. Skúste stránku obnoviť.'); });
