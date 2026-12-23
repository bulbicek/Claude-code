'use strict';
{
const $ = id => document.getElementById(id);
const mem = { // localStorage môže chýbať alebo byť plný
  daj(k, v) { try { return JSON.parse(localStorage.getItem('kresli.' + k)) ?? v; } catch { return v; } },
  uloz(k, v) { try { localStorage.setItem('kresli.' + k, JSON.stringify(v)); return true; } catch { return false; } }
};
const klud = matchMedia('(prefers-reduced-motion: reduce)');
const hotove = mem.daj('hotove', {});   // { idLekcie: { 1:1, 2:1, 3:1, p:1 } }
let album = mem.daj('album', []);       // [{ n: názov, c: čas, o: obrázok }]

/* ---------- titulka ---------- */
const HV = `<svg viewBox="0 0 400 400"><path d="${hviezda(200, 215, 180)}" stroke-linejoin="round"/></svg>`;
const najdi = id => LEKCIE.find(l => l.id === id);
const PARTIA = [['mracik', 0, 0, 36], ['raketa', 66, 0, 32], ['jednorozec', 33, 6, 36], ['macka', 0, 38, 40], ['dracik', 56, 32, 44], ['jahodka', 34, 48, 31]];
$('partia').innerHTML = PARTIA.map(([id, x, y, w]) => obrazok(najdi(id), { nalepka: true }).replace('<svg', `<svg style="left:${x}%;top:${y}%;width:${w}%"`)).join('');

function domov() {
  $('kapitoly').innerHTML = KAPITOLY.map(k => `<section class="pas kap" style="background:var(--${k.farba})"><h2>${k.nazov}</h2><p>${k.popis}</p><div class="nalepky">${k.lekcie.map(l => {
    const h = hotove[l.id] || {};
    return `<a href="#${l.id}">${obrazok(l, { nalepka: true, farebne: !!hotove[l.id] })}${l.nazov}<span class="hviezdy" role="img" aria-label="Hviezdičky: ${[1, 2, 3].filter(i => h[i]).length} z 3">${[1, 2, 3].map(i => `<span class="${h[i] ? 'ma' : ''}">${HV}</span>`).join('')}</span></a>`;
  }).join('')}</div></section>`).join('');
  const n = LEKCIE.filter(l => hotove[l.id]).length, dalsia = LEKCIE.find(l => !hotove[l.id]);
  $('pokracuj').textContent = !n ? 'Začni kresliť' : dalsia ? `Pokračuj: ${dalsia.nazov}` : 'Kresli, čo chceš';
  $('pokracuj').href = '#' + (dalsia ? dalsia.id : 'volne');
  $('stav').textContent = n ? `Vyfarbené nálepky: ${n} z ${LEKCIE.length}` : '';
}

/* ---------- miešačka nápadov ---------- */
// vec: [názov, rod 0 = on, 1 = ona, 2 = ono]
const VECI = [['zubná kefka', 1], ['ponožka', 1], ['lampa', 1], ['vankúš', 0], ['hrniec', 0], ['mesiac', 0], ['žaba', 1], ['korytnačka', 1], ['palacinka', 1], ['banán', 0], ['hruška', 1], ['autobus', 0], ['dáždnik', 0], ['kniha', 1], ['ceruzka', 1], ['slniečko', 2], ['vajíčko', 2], ['prasiatko', 2], ['kuriatko', 2], ['zemiak', 0], ['snehuliak', 0], ['mrkva', 1], ['chobotnica', 1], ['balón', 0], ['domček', 0], ['budík', 0], ['slimák', 0], ['čižma', 1], ['syr', 0], ['autíčko', 2]];
const tvar = kroky => obrazok({ kroky: [['', [vyp(E(200, 200, 190), '#ffd95a'), ...kroky, ...lica(200, 250, 118, '#ff8fab', 26)]]] });
const O = [140, 260];
const NALADY = [
  [['veselý', 'veselá', 'veselé'], [...oci(200, 190, 62, 22), pusa(200, 225, 30)]],
  [['ospalý', 'ospalá', 'ospalé'], [...zav(200, 190, 62, 26), p(E(200, 245, 12, 15), '#e8476f')]],
  [['prekvapený', 'prekvapená', 'prekvapené'], [...oci(200, 185, 62, 28), p(E(200, 252, 17, 22), '#e8476f')]],
  [['zaľúbený', 'zaľúbená', 'zaľúbené'], [...O.map(x => p(srdce(x, 188, 28), '#ff5470')), usmev(200, 232, 28)]],
  [['šibalský', 'šibalská', 'šibalské'], [oci(200, 190, 62, 22)[0], p('M236 196L262 184L286 198'), macUsmev(200, 236, 32)]],
  [['smutný', 'smutná', 'smutné'], [...oci(200, 200, 62, 22), p('M176 262Q200 236 224 262'), p('M112 158L150 146M288 158L250 146')]],
  [['smejúci sa', 'smejúca sa', 'smejúce sa'], [...O.map(x => p(`M${x - 26} 200Q${x} 156 ${x + 26} 200`)), pusa(200, 222, 36)]]
];
let napad = mem.daj('napad', { v: 8, n: 1 });
if (!VECI[napad.v] || !NALADY[napad.n]) napad = { v: 8, n: 1 };
const napadText = () => `${NALADY[napad.n][0][VECI[napad.v][1]]} ${VECI[napad.v][0]}`;
const napadTvar = () => tvar(NALADY[napad.n][1]);
const velke = s => s[0].toUpperCase() + s.slice(1);
function ukazNapad() { $('napad').textContent = velke(napadText()); $('napadTvar').innerHTML = napadTvar(); }
const ine = (n, stare) => (stare + 1 + Math.floor(Math.random() * (n - 1))) % n;
$('miesaj').onclick = () => { napad = { v: ine(VECI.length, napad.v), n: ine(NALADY.length, napad.n) }; mem.uloz('napad', napad); ukazNapad(); };
ukazNapad();

/* ---------- plátno: dve vrstvy (farba pod čiarami), história ako zoznam ťahov ---------- */
const N = 1000, S = N / 400;
const vrstva = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); };
const ciary = vrstva(), farba = vrstva(), platno = $('platno').getContext('2d');
let tahy = [], vratene = [], zivy = null;
const HRUBKY = { ceruzka: [3, 6, 11], stetec: [14, 28, 50], guma: [12, 28, 56] };

function tah(c, t, op) {
  const b = t.b; c.save(); c.globalCompositeOperation = op || 'source-over';
  c.strokeStyle = c.fillStyle = t.c || '#000'; c.lineWidth = t.w * S; c.lineCap = c.lineJoin = 'round'; c.beginPath();
  if (b.length === 2) { c.arc(b[0] * S, b[1] * S, t.w * S / 2, 0, 7); c.fill(); }
  else {
    c.moveTo(b[0] * S, b[1] * S);
    for (let i = 2; i < b.length - 2; i += 2) c.quadraticCurveTo(b[i] * S, b[i + 1] * S, (b[i] + b[i + 2]) / 2 * S, (b[i + 1] + b[i + 3]) / 2 * S);
    c.lineTo(b[b.length - 2] * S, b[b.length - 1] * S); c.stroke();
  }
  c.restore();
}
// Rozšíri masku o r bodov každým smerom.
function rozsir(m, n, r) {
  let a = m;
  for (const [krok, riadok] of [[1, n], [n, 1]]) {
    const v = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0, kam = -1; i < n; i++) { const q = j * riadok + i * krok; if (a[q]) kam = i + r; if (i <= kam) v[q] = 1; }
      for (let i = n - 1, kam = n; i >= 0; i--) { const q = j * riadok + i * krok; if (a[q]) kam = i - r; if (i >= kam) v[q] = 1; }
    }
    a = v;
  }
  return a;
}
// Kýblik: čiary najprv zhrubne, takže farba nevytečie cez malú medzierku.
const mala = document.createElement('canvas'); mala.width = mala.height = N / 2;
const mc = mala.getContext('2d', { willReadFrequently: true });
// Skúsi najprv presné čiary; ak by farba vytiekla až na okraj papiera, zatvára čoraz väčšie medzierky.
const vyliate = new WeakMap(); // ťahy pred kýblikom sa už nemenia, výsledok stačí rátať raz
function vylej(t) {
  if (!vyliate.has(t)) {
    const v = spocitaj(t); if (!v) return false;
    const c = document.createElement('canvas'); c.width = c.height = N / 2; c.getContext('2d').putImageData(v, 0, 0); vyliate.set(t, c);
  }
  farba.drawImage(vyliate.get(t), 0, 0, N, N); return true;
}
function spocitaj(t) {
  const n = N / 2;
  mc.clearRect(0, 0, n, n); mc.drawImage(ciary.canvas, 0, 0, n, n);
  const px = mc.getImageData(0, 0, n, n), ciara = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) ciara[i] = px.data[i * 4 + 3] > 70 ? 1 : 0;
  const x0 = Math.min(n - 1, Math.max(0, Math.round(t.x * S / 2))), y0 = Math.min(n - 1, Math.max(0, Math.round(t.y * S / 2)));
  let v = null;
  for (const r of [0, 2, 4, 7]) {
    const q = zaplav(r ? rozsir(ciara, n, r) : ciara, n, x0, y0); if (!q) break;
    if (!v || !q.okraj) v = rozsir(q.plna, n, r + 2);
    if (!q.okraj) break;
  }
  if (!v) return null;
  const c = parseInt(t.c.slice(1), 16);
  for (let i = 0; i < n * n; i++) { const q = i * 4; px.data[q] = c >> 16; px.data[q + 1] = c >> 8 & 255; px.data[q + 2] = c & 255; px.data[q + 3] = v[i] ? 255 : 0; }
  return px;
}
function zaplav(mur, n, x0, y0) {
  let start = -1, naj = 1e9, okraj = false;
  for (let y = Math.max(0, y0 - 14); y <= Math.min(n - 1, y0 + 14); y++) for (let x = Math.max(0, x0 - 14); x <= Math.min(n - 1, x0 + 14); x++) {
    const d = (x - x0) ** 2 + (y - y0) ** 2; if (!mur[y * n + x] && d < naj) { naj = d; start = y * n + x; }
  }
  if (start < 0) return null;
  const plna = new Uint8Array(n * n), zas = [start]; plna[start] = 1;
  while (zas.length) {
    const i = zas.pop(), x = i % n;
    if (x === 0 || x === n - 1 || i < n || i >= n * (n - 1)) okraj = true;
    for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && !plna[j] && !mur[j]) { plna[j] = 1; zas.push(j); }
  }
  return { plna, okraj };
}
const zmaz = () => { ciary.clearRect(0, 0, N, N); farba.clearRect(0, 0, N, N); };
function pouzi(t) {
  if (t.t === 'ceruzka') tah(ciary, t);
  else if (t.t === 'stetec') tah(farba, t);
  else if (t.t === 'guma') { tah(ciary, t, 'destination-out'); tah(farba, t, 'destination-out'); }
  else if (t.t === 'kyblik') return vylej(t);
  else if (t.t === 'zmaz') zmaz();
  return true;
}
function zloz(c = platno) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, N, N);
  c.drawImage(farba.canvas, 0, 0); if (zivy?.t === 'stetec') tah(c, zivy);
  c.drawImage(ciary.canvas, 0, 0); if (zivy?.t === 'ceruzka') tah(c, zivy);
  if (zivy?.t === 'guma') tah(c, { ...zivy, c: '#fff' });
}
function prekresli() { zmaz(); tahy.forEach(pouzi); zloz(); }
const prazdne = () => !tahy.length || tahy[tahy.length - 1].t === 'zmaz';
function pridaj(t) { if (!pouzi(t)) return; tahy.push(t); vratene = []; zloz(); poTahu(); }
function poTahu() { $('n-undo').disabled = !tahy.length; $('n-redo').disabled = !vratene.length; $('n-zmaz').disabled = prazdne(); $('hlaska').textContent = ''; ulozRozkreslene(); }

let ukazovatel = null, malPero = false, snimka = 0;
const bod = e => { const r = $('platno').getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 4000) / 10, Math.round((e.clientY - r.top) / r.height * 4000) / 10]; };
$('platno').addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen') malPero = true;
  if (ukazovatel !== null || e.button || (malPero && e.pointerType === 'touch') || st.ur === 'p') return; // dlaň pri kreslení perom nevadí
  e.preventDefault(); const [x, y] = bod(e);
  if (nas.t === 'kyblik') return pridaj({ t: 'kyblik', c: nas.c, x, y });
  ukazovatel = e.pointerId; try { $('platno').setPointerCapture(e.pointerId); } catch {}
  zivy = { t: nas.t, c: nas.c, w: HRUBKY[nas.t][nas.h], b: [x, y] }; zloz();
});
$('platno').addEventListener('pointermove', e => {
  if (e.pointerId !== ukazovatel) return;
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const [x, y] = bod(q), b = zivy.b; if (Math.hypot(x - b[b.length - 2], y - b[b.length - 1]) > 1.5) b.push(x, y);
  }
  snimka ||= requestAnimationFrame(() => { snimka = 0; zloz(); });
});
const koniec = e => { if (e.pointerId !== ukazovatel) return; dokonciTah(); };
function dokonciTah() { if (!zivy) return; const t = zivy; zivy = null; ukazovatel = null; pridaj(t); }
$('platno').addEventListener('pointerup', koniec); $('platno').addEventListener('pointercancel', koniec);

/* ---------- nástroje ---------- */
const nas = { t: 'ceruzka', h: 1, c: INK };
const FARBY = [INK, '#8a5236', '#e8354f', '#ff6f91', '#ff9ec7', '#ff8a4c', '#ffc27a', '#ffd23f', '#fff0a8', '#5fc46b', '#a5e3b0', '#4bc0b5', '#5cb8ee', '#bfe6ff', '#4a5fd0', '#a06be0', '#d9c2ff', '#ffe2c2'];
const MENA = ['tmavofialová', 'hnedá', 'červená', 'malinová', 'ružová', 'oranžová', 'marhuľová', 'žltá', 'svetložltá', 'zelená', 'svetlozelená', 'tyrkysová', 'modrá', 'svetlomodrá', 'tmavomodrá', 'fialová', 'svetlofialová', 'telová'];
const IK = {
  ceruzka: ['Ceruzka', 'M4 20l1.2-5L16 4.2a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8L9 18.8zM14 6l4 4'],
  stetec: ['Štetec – farba ide pod čiary', 'M20 4c-4 1-9 6-11 9l2 2c3-2 8-7 9-11zM9 14c-3 0-3 2-3.5 4-.3 1-1.5 1.5-2.5 1.5 3 2 8 1 8-3'],
  kyblik: ['Kýblik – vyplní celé miesto', 'M10 4l9 9-7 7a2 2 0 0 1-2.8 0L4 14.8a2 2 0 0 1 0-2.8L11 5M4 13h15M21 16c1 2 1 4-.5 4s-1.5-2 .5-4z'],
  guma: ['Guma', 'M8 20l-4-4a2 2 0 0 1 0-2.8L13 4.2a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11 20zM8.5 9l6.5 6.5M11 20h9']
};
$('nas').innerHTML = Object.entries(IK).map(([k, [n, d]]) => `<button data-t="${k}" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></button>`).join('')
  + `<button id="n-hrubka" class="hr" aria-label="Hrúbka" title="Hrúbka"></button>`
  + [['undo', 'Vrátiť späť', 'M9 5L4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3'], ['redo', 'Vrátiť dopredu', 'M15 5l5 5-5 5M20 10H10a5.5 5.5 0 0 0 0 11h3'], ['zmaz', 'Nový čistý papier', 'M6 3h8l4 4v14H6zM14 3v4h4']].map(([k, n, d]) => `<button id="n-${k}" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></button>`).join('');
$('farby').innerHTML = FARBY.map((f, i) => `<button data-c="${f}" style="background:${f}" aria-label="${MENA[i]}" title="${MENA[i]}"></button>`).join('');
function ukazNastroje() {
  document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === nas.t));
  document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === nas.c));
  $('n-hrubka').innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="${[3, 6, 10][nas.h]}"/></svg>`;
  $('n-hrubka').setAttribute('aria-label', 'Hrúbka: ' + ['tenká', 'stredná', 'hrubá'][nas.h]);
}
$('nas').addEventListener('click', e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t) { nas.t = t; ukazNastroje(); } });
$('farby').addEventListener('click', e => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) { nas.c = c; if (nas.t === 'guma') nas.t = 'ceruzka'; ukazNastroje(); } });
$('n-hrubka').onclick = () => { nas.h = (nas.h + 1) % 3; ukazNastroje(); };
const spatTah = () => { if (tahy.length && !zivy) { vratene.push(tahy.pop()); prekresli(); poTahu(); } };
const znovuTah = () => { if (vratene.length && !zivy) { tahy.push(vratene.pop()); prekresli(); poTahu(); } };
$('n-undo').onclick = spatTah; $('n-redo').onclick = znovuTah;
$('n-zmaz').onclick = () => pridaj({ t: 'zmaz' });
addEventListener('keydown', e => { if ($('lekcia').hidden || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); k === 'y' || e.shiftKey ? znovuTah() : spatTah(); } });

/* ---------- lekcia ---------- */
const UROVNE = [['1', 'Obkresli'], ['2', 'Bodky'], ['3', 'Sama'], ['p', 'Na papier']];
const st = { l: null, ur: '1', k: 0 };   // l = null pri voľnom kreslení
$('urovne').innerHTML = UROVNE.map(([u, n]) => `<button data-u="${u}">${n}</button>`).join('');
$('urovne').addEventListener('click', e => { const u = e.target.closest('[data-u]')?.dataset.u; if (u && u !== st.ur) { st.ur = u; mem.uloz('uroven', u); st.k = Math.min(st.k, posledny()); pripravNastroj(); ukazKrok(); ulozRozkreslene(); } });

let casovac = 0;
const posledny = () => st.l.kroky.length + (st.ur === 'p' ? 0 : 1); // po krokoch: farbenie, potom líčka
const kluc = () => st.l ? st.l.id : 'volne';
const ulozTeraz = () => { clearTimeout(casovac); casovac = 0; if (!$('lekcia').hidden) mem.uloz('rozkreslene', { id: kluc(), ur: st.ur, k: st.k, tahy }); };
function ulozRozkreslene() { clearTimeout(casovac); casovac = setTimeout(ulozTeraz, 400); }
addEventListener('pagehide', () => casovac && ulozTeraz());

function otvor(id) {
  zivy = null; ukazovatel = null;
  st.l = najdi(id) || null; st.k = 0; tahy = []; vratene = [];
  const r = mem.daj('rozkreslene', null);
  st.ur = String(mem.daj('uroven', '1')); if (!UROVNE.some(u => u[0] === st.ur) || !st.l) st.ur = '1';
  if (r?.id === id && Array.isArray(r.tahy)) { tahy = r.tahy; if (st.l) { st.ur = r.ur; st.k = Math.min(r.k, posledny()); } }
  pripravNastroj();
  $('nazov').textContent = st.l ? st.l.nazov : 'Moja postavička';
  $('urovne').hidden = !st.l;
  prekresli(); poTahu(); ukazKrok();
}
function pripravNastroj() {
  const f = st.l ? st.k - st.l.kroky.length : -1;
  Object.assign(nas, f < 0 ? { t: 'ceruzka', h: 1, c: INK } : f ? { t: 'stetec', h: 1, c: '#ff6f91' } : { t: 'kyblik', h: 1, c: '#ff9ec7' }); ukazNastroje();
}
const ciaryKroku = k => st.l.kroky[k][1].filter(q => !q.pomoc && !q.cerv);
const vzorKroku = k => obrazok(st.l, { po: k + 1, farebne: false }).replace('</svg>', `<g fill="none" stroke="#e0246e" stroke-width="8">${ciaryKroku(k).map(q => cesta(q, 0, 1)).join('')}</g></svg>`);

function ukazKrok(bezUkazky) {
  const l = st.l, n = l ? l.kroky.length : 0, farbenie = l && st.k >= n, papier = st.ur === 'p';
  document.querySelectorAll('[data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === st.ur));
  $('nastroje').hidden = papier; $('ukaz').hidden = !l || farbenie; $('bodky').hidden = !l; $('spat').hidden = !l;
  $('platno').style.visibility = papier ? 'hidden' : '';
  $('vzor').hidden = papier; $('hlaska').textContent = '';
  if (!l) {
    $('vzor').innerHTML = napadTvar();
    $('pokyn').textContent = `Nakresli: ${napadText()}. Začni jednoduchým tvarom a pridaj tváričku podľa vzoru.`;
    $('vodidlo').innerHTML = ''; $('dalej').textContent = 'Hotovo'; return;
  }
  $('pokyn').textContent = !farbenie ? l.kroky[st.k][0] : papier ? 'Vyfarbi si obrázok pastelkami. Nezabudni na ružové líčka!' : st.k === n ? 'Teraz farby! Vyber farbu a ťukni do obrázka. Do očiek patrí tmavá.' : 'A na záver to najroztomilejšie: ružovým štetcom namaľuj pod očká líčka.';
  $('vzor').innerHTML = farbenie ? obrazok(l) : vzorKroku(st.k);
  $('bodky').innerHTML = Array.from({ length: posledny() + 1 }, (_, i) => `<i class="${i === st.k ? 'je' : i < st.k ? 'bol' : ''}"></i>`).join('');
  $('spat').disabled = !st.k; $('spat').style.opacity = st.k ? 1 : .4;
  $('dalej').textContent = st.k >= posledny() ? 'Hotovo' : st.k === n - 1 ? 'Ideme farbiť' : st.k === n ? 'Ešte líčka' : 'Ďalší krok';
  if (farbenie) {
    $('vodidlo').innerHTML = papier ? obrazok(l).replace(/^<svg[^>]*>|<\/svg>$/g, '')
      : st.k > n && st.ur !== '3' ? `<g class="nove">${l.kroky.flatMap(q => q[1]).filter(q => q.cerv).map(q => `<path d="${q.d}" fill="none"/>`).join('')}</g>` : '';
    return;
  }
  if (papier) { $('vodidlo').innerHTML = vzorKroku(st.k).replace(/^<svg[^>]*>|<\/svg>$/g, ''); return; }
  const stare = l.kroky.slice(0, st.k).flatMap(q => q[1]).map(q => cesta(q, 0, 1)).join('');
  $('vodidlo').innerHTML = st.ur === '3' ? '' : `<g class="stare" fill="none">${st.ur === '1' ? stare : ''}</g><g class="nove${st.ur === '2' ? ' body' : ''}">${ciaryKroku(st.k).map(q => cesta(q, 0, 1)).join('')}</g>`;
  if (!bezUkazky && st.ur === '1') ukazka();
}
// Čiara sa sama nakreslí, aby bolo vidno smer a poradie ťahov.
function ukazka() {
  if (klud.matches) return;
  $('vodidlo').querySelector('.ukazka')?.remove();
  const s = ciaryKroku(st.k), t = Math.min(1.1, 3.2 / s.length);
  $('vodidlo').insertAdjacentHTML('beforeend', `<g class="ukazka">${s.map((q, i) => `<path d="${q.d}" pathLength="1" fill="none" stroke-linecap="round" style="--t:${t}s;--o:${i * t}s;--k:${s.length * t + .3}s"/>`).join('')}</g>`);
}
$('ukaz').onclick = ukazka;
$('spat').onclick = () => { if (st.k) { st.k--; pripravNastroj(); ukazKrok(); ulozRozkreslene(); } };
$('dalej').onclick = () => {
  dokonciTah();
  const l = st.l;
  if (!l || st.k >= posledny()) return hotovo();
  st.k++; pripravNastroj(); ukazKrok(); ulozRozkreslene();
};

/* čítanie nahlas – iba ak má zariadenie slovenský alebo český hlas */
const hlas = () => { try { const v = speechSynthesis.getVoices(); return v.find(q => /^sk/i.test(q.lang)) || v.find(q => /^cs/i.test(q.lang)); } catch { return null; } };
const mamHlas = () => { $('citaj').hidden = !hlas(); };
mamHlas(); try { speechSynthesis.addEventListener('voiceschanged', mamHlas); } catch {}
$('citaj').onclick = () => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance($('pokyn').textContent); u.voice = hlas(); u.lang = u.voice.lang; u.rate = .9; speechSynthesis.speak(u); } catch {} };

/* ---------- hotovo ---------- */
function hotovo() {
  const l = st.l, papier = st.ur === 'p';
  if (!papier && prazdne()) { $('hlaska').textContent = 'Papier je ešte prázdny. Skús niečo nakresliť!'; return; }
  let ulozene = true;
  if (l) { hotove[l.id] = { ...hotove[l.id], [st.ur]: 1 }; mem.uloz('hotove', hotove); }
  if (papier) $('osObr').src = 'data:image/svg+xml,' + encodeURIComponent(obrazok(l).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"'));
  else {
    const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d');
    zloz(); x.drawImage($('platno'), 0, 0, 640, 640);
    const o = c.toDataURL('image/jpeg', .85); $('osObr').src = o;
    const novy = [{ n: l ? l.nazov : velke(napadText()), c: Date.now(), o }, ...album];
    if ((ulozene = mem.uloz('album', novy))) album = novy;
  }
  clearTimeout(casovac); casovac = 0; mem.uloz('rozkreslene', null);
  const chvaly = ['To je krása!', 'Nádhera!', 'Aké roztomilé!', 'Si šikovná!'], dalsia = l && LEKCIE[LEKCIE.indexOf(l) + 1];
  const tazsia = l && { 1: '2', 2: '3', p: '1' }[st.ur];
  $('osTitul').textContent = chvaly[Math.floor(Math.random() * chvaly.length)];
  $('osText').textContent = (papier ? 'Podarilo sa aj na papieri? Podpíš sa pod obrázok.' : ulozene ? 'Obrázok je v albume.' : 'Album je plný. Vymaž z neho starší obrázok a skús to znova.') + (l && !papier ? ' Máš novú hviezdičku!' : '');
  $('osDalej').textContent = !ulozene ? 'Otvoriť album' : dalsia ? `Ďalej: ${dalsia.nazov}` : l ? 'Vymysli si vlastnú' : 'Nový nápad';
  $('osZnova').textContent = tazsia ? { 2: 'Skús podľa bodiek', 3: 'Skús to sama', 1: 'Kresli tu v knižke' }[tazsia] : 'Kresli znova';
  if (!ulozene) mem.uloz('rozkreslene', { id: kluc(), ur: st.ur, k: st.k, tahy });
  $('osDalej').onclick = () => { $('oslava').close(); if (ulozene && !l) $('miesaj').click(); chod(!ulozene ? 'album' : dalsia ? dalsia.id : 'volne'); };
  $('osZnova').onclick = () => { mem.uloz('rozkreslene', null); if (tazsia) mem.uloz('uroven', tazsia); $('oslava').close(); chod(kluc()); };
  $('konfety').innerHTML = Array.from({ length: 22 }, (_, i) => `<svg viewBox="0 0 400 400" style="left:${i * 4.5}%;--o:${(i * 7 % 22) / 14}s"><path d="${i % 2 ? hviezda(200, 200, 180) : srdce(200, 200, 150)}" fill="${['#ffd23f', '#ff6f91', '#5cb8ee', '#a06be0'][i % 4]}"/></svg>`).join('');
  $('oslava').showModal();
}
$('osDomov').onclick = () => { $('oslava').close(); chod('domov'); };
$('oslava').addEventListener('cancel', e => { e.preventDefault(); $('osDomov').click(); });

/* ---------- album ---------- */
let otvoreny = null, stiahni = null;
function ukazAlbum() {
  $('albumPopis').textContent = album.length ? 'Ťukni na obrázok a pozri si ho zblízka.' : 'Zatiľ je prázdny. Prvý obrázok sem pribudne, keď dokončíš kreslenie.';
  $('obrazky').replaceChildren(...album.map(a => {
    const b = document.createElement('button'), i = new Image(); i.src = a.o; i.alt = ''; b.append(i, a.n);
    b.onclick = () => { otvoreny = a; $('deObr').src = a.o; $('deText').textContent = `${a.n}, ${new Date(a.c).toLocaleDateString('sk-SK')}`; $('deZmaz').textContent = 'Vymazať'; $('detail').showModal(); };
    return b;
  }));
}
$('deZavri').onclick = () => $('detail').close();
$('deZmaz').onclick = () => {
  if ($('deZmaz').textContent === 'Vymazať') { $('deZmaz').textContent = 'Naozaj vymazať?'; return; }
  album = album.filter(a => a !== otvoreny); mem.uloz('album', album); $('detail').close(); ukazAlbum();
};
const naBlob = o => { const b = atob(o.split(',')[1]); return new Blob([Uint8Array.from(b, z => z.charCodeAt(0))], { type: 'image/jpeg' }); };
const subor = a => `${a.n.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase()}.jpg`;
if (window.claude?.use) { // stránka na claude.ai sťahuje cez vlastné rozhranie
  $('deUloz').hidden = true;
  window.claude.use('downloads').then(d => { if (d) { stiahni = a => d.save({ filename: subor(a), data: naBlob(a.o) }); $('deUloz').hidden = false; } }).catch(() => {});
} else stiahni = async a => { const u = document.createElement('a'); u.href = a.o; u.download = subor(a); u.click(); };
$('deUloz').onclick = () => stiahni?.(otvoreny).catch(() => { $('deText').textContent = 'Obrázok sa nestiahol. Skús to ešte raz.'; });

/* ---------- prechody ---------- */
function chod(h) { if (location.hash === '#' + h) trasa(); else location.hash = h; }
function trasa() {
  if (casovac) ulozTeraz();
  try { speechSynthesis.cancel(); } catch {}
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const h = location.hash.slice(1), kde = h === 'album' ? 'album' : h === 'volne' || najdi(h) ? 'lekcia' : 'domov';
  for (const id of ['domov', 'album', 'lekcia']) $(id).hidden = id !== kde;
  if (kde === 'domov') domov(); else if (kde === 'album') ukazAlbum(); else otvor(h);
  scrollTo(0, 0);
}
addEventListener('hashchange', trasa); trasa();

if (!window.claude && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
