import { createPlatform } from './platform.js';
import { transcribe, arrange } from './transcribe.js';
import { livePitch, resample, RATE } from './pitch.js';
import { toMidi } from './midi.js';
import { tone, toneOct, keyName } from './names.js';
import * as player from './player.js';

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3200); };
const pref = { get names() { try { return localStorage.names || 'h'; } catch { return 'h'; } }, set names(v) { try { localStorage.names = v; } catch { /* nevadí */ } } };

let ideas = [];        // [{id, audio, meta, error?, progress?}]
let open = null;       // otvorený nápad
let view = 'home';
const P = createPlatform((ev, id) => onEvent(ev, id));

// ---------- obrazovky ----------
const COLORS = { home: ['bg', 'sun'], live: ['sun', 'sun'], detail: ['bg', 'bg'] };
const dark = matchMedia('(prefers-color-scheme: dark)');
function bars() {
  const hex = { sun: '#ffc928', bg: dark.matches ? '#14120c' : '#ffffff' }, [t, b] = COLORS[view];
  P.bars(hex[t], hex[b], dark.matches && t === 'bg');
}
dark.addEventListener('change', () => { bars(); draw(); });
function show(v) {
  view = v;
  for (const id of ['home', 'live', 'detail']) $('#' + id).hidden = id !== v;
  bars();
}

// ---------- zoznam ----------
const whenOf = id => new Date(+id.slice(0, 4), id.slice(4, 6) - 1, +id.slice(6, 8), +id.slice(9, 11), +id.slice(11, 13));
const autoTitle = id => { const s = whenOf(id).toLocaleString('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' }); return s[0].toUpperCase() + s.slice(1); };
const count = n => n === 0 ? 'žiadne tóny' : n === 1 ? '1 tón' : n < 5 ? `${n} tóny` : `${n} tónov`;

function thumb(notes) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('aria-hidden', 'true');
  if (!notes.length) return s;
  const show = notes.slice(0, 40), t0 = show[0].t, end = show.at(-1).t + show.at(-1).d, ps = show.map(q => q.p), lo = Math.min(...ps), span = Math.max(7, Math.max(...ps) - lo + 1), w = Math.max(4, end - t0);
  s.setAttribute('viewBox', `0 0 100 ${span}`); s.setAttribute('preserveAspectRatio', 'none');
  for (const q of show) {
    const r = document.createElementNS(NS, 'rect');
    for (const [k, v] of Object.entries({ x: (q.t - t0) / w * 100, y: span - 1 - (q.p - lo), width: Math.max(1.2, q.d / w * 100 - 0.6), height: 1 })) r.setAttribute(k, v);
    s.append(r);
  }
  return s;
}
function renderList() {
  $('#empty').hidden = ideas.length > 0;
  $('#shareAll').hidden = ideas.filter(i => i.meta?.notes.length).length < 2;
  $('#list').replaceChildren(...ideas.map(i => {
    const sub = i.meta ? `${mmss(i.meta.dur)}, ${count(i.meta.notes.length)}` : i.error ? 'Prepis sa nepodaril, ťukni a skús znova' : `Prepisujem… ${Math.round((i.progress || 0) * 100)} %`;
    const b = el('button', { onclick: () => i.meta ? openIdea(i) : i.error && (i.error = false, work()) }, el('b', { textContent: i.meta?.title || autoTitle(i.id) }), el('small', { textContent: sub }));
    if (i.meta) b.append(thumb(i.meta.notes));
    i.small = b.querySelector('small');
    return el('li', {}, b);
  }));
}
async function refresh() {
  const old = new Map(ideas.map(i => [i.id, i]));
  ideas = (await P.list()).sort((a, b) => a.id < b.id ? 1 : -1).map(n => { const o = old.get(n.id); return o ? Object.assign(o, { audio: n.audio, meta: o.meta || n.meta }) : n; });
  renderList(); work();
}

// ---------- prepis ----------
let working = false;
async function analyse(i) {
  const a = await P.audio(i.id);
  const r = await transcribe(a.x, a.rate, p => { i.progress = p; if (i.small) i.small.textContent = `Prepisujem… ${Math.round(p * 100)} %`; });
  return { ...r, dur: a.x.length / a.rate };
}
async function work() {
  if (working) return;
  working = true;
  for (let i; (i = ideas.find(q => !q.meta && !q.error && q.audio));) {
    try {
      const r = await analyse(i);
      const meta = { id: i.id, title: autoTitle(i.id), dur: r.dur, notes: r.notes, set: { bpm: r.bpm, key: r.key, grid: 0, snap: false, shift: 0 } };
      await P.save(meta); i.meta = meta;
      // zmazané počas prepisu
      if (!ideas.includes(i)) { await P.remove(i.id); continue; }
      if (i.id === justRecorded && view === 'home') openIdea(i);
    } catch (e) { console.error(e); i.error = true; }
    renderList();
  }
  working = false;
}

// ---------- nahrávanie ----------
let justRecorded = null, trail = [], raf = 0;
function onEvent(ev, id) {
  if (ev === 'started') enterLive();
  if (ev === 'stopped') { justRecorded = id; leaveLive(); refresh(); }
  if (ev === 'denied') { leaveLive(); toast('Bez povolenia mikrofónu neviem nahrávať. Povoľ ho v nastaveniach.'); }
  if (ev === 'error') { leaveLive(); refresh(); toast('Nahrávanie sa nepodarilo. Skontroluj miesto v telefóne a mikrofón.'); }
}
function enterLive() {
  if (view === 'live') return;
  player.stop(); trail = [];
  $('#liveHint').textContent = P.native ? 'Telefón môžeš zamknúť a dať do vrecka, nahrávam ďalej.' : 'Nechaj túto stránku otvorenú, kým nahrávaš.';
  $('#stop').disabled = false;
  show('live'); cancelAnimationFrame(raf); liveFrame();
}
function leaveLive() {
  cancelAnimationFrame(raf);
  if (view !== 'live') return;
  if (history.state?.idea) history.replaceState(null, '');
  open = null; show('home');
}
let liveAt = 0;
function liveFrame() {
  if (view !== 'live') return;
  raf = requestAnimationFrame(liveFrame);
  if (performance.now() - liveAt < 45) return;
  liveAt = performance.now();
  const st = P.status();
  if (!st.id) return;
  $('#clock').textContent = mmss(st.ms / 1000);
  const { rate, x } = P.live(), r = livePitch(resample(x, rate, RATE));
  trail.push(r); if (trail.length > 160) trail.shift();
  // názov sa ukáže, až keď tón chvíľu drží
  const lastM = trail.slice(-3).map(q => q.m);
  if (lastM.length === 3 && lastM.every(m => m !== null && Math.abs(m - lastM[2]) < 0.6)) $('#now').textContent = tone(Math.round(lastM[2]), 0, pref.names);
  else if (trail.slice(-12).every(q => q.m === null)) $('#now').textContent = '';
  drawTrail();
}
function fit(c, w, h) {
  const d = devicePixelRatio || 1;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g;
}
function drawTrail() {
  const c = $('#trail'), w = c.clientWidth, h = c.clientHeight, g = fit(c, w, h), ms = trail.filter(q => q.m !== null).map(q => q.m);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#1d1a12';
  const mid = ms.length ? (Math.min(...ms) + Math.max(...ms)) / 2 : 60, span = ms.length ? Math.max(14, Math.max(...ms) - Math.min(...ms) + 4) : 14;
  const X = i => w - (trail.length - i) * w / 160, Y = m => h / 2 - (m - mid) / span * h;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i], lw = q => Math.max(3, Math.min(16, (q.db + 60) / 3));
    if (a.m === null || b.m === null || Math.abs(a.m - b.m) > 5) continue;
    g.lineWidth = lw(b); g.beginPath(); g.moveTo(X(i - 1), Y(a.m)); g.lineTo(X(i), Y(b.m)); g.stroke();
  }
}
$('#rec').onclick = () => { player.stop(); P.start(); };
$('#stop').onclick = () => { $('#stop').disabled = true; P.stop(); };

// ---------- detail ----------
let sel = -1, undo = [], out = [], head = null, playing = null, audioCache = null;
const roll = $('#roll'), canvas = $('#roll canvas'), GUT = 44, PX = 84;   // px na sekundu
$('#key').append(...Array.from({ length: 24 }, (_, k) => el('option', { value: k })));

function openIdea(i) {
  open = i; sel = -1; undo = []; head = null; audioCache = null; justRecorded = null;
  show('detail'); scrollTo(0, 0);
  if (!history.state?.idea) history.pushState({ idea: 1 }, '');
  $('#title').value = i.meta.title; roll.scrollLeft = 0;
  sync();
  if (!i.meta.notes.length) toast('Nepočul som žiadny tón. Skús to hlasnejšie alebo bližšie pri mikrofóne.');
}
addEventListener('popstate', () => { if (view !== 'detail') return; player.stop(); commitTitle(); open = null; show('home'); renderList(); });
$('#back').onclick = () => history.back();

let saveT = 0;
const saveSoon = () => { const m = open.meta; clearTimeout(saveT); saveT = setTimeout(() => P.save(m).catch(() => toast('Zmenu sa nepodarilo uložiť.')), 60); };
function sync() {
  const { notes, set } = open.meta;
  out = arrange(notes, set);
  if (sel >= notes.length) sel = -1;
  $('#bpm').value = set.bpm; $('#grid').value = set.grid; $('#snap').checked = set.snap;
  $('#oct').textContent = set.shift > 0 ? '+' + set.shift : String(set.shift).replace('-', '−');
  for (const o of $('#key').options) o.textContent = keyName(+o.value, pref.names);
  $('#key').value = set.key; $('#names').value = pref.names;
  $('#tones').textContent = out.map(q => toneOct(q.p, set.key, pref.names)).join(' ');
  const has = out.length > 0;
  for (const id of ['playNotes', 'shareMid', 'saveMid', 'copy']) $('#' + id).disabled = !has;
  for (const id of ['playRec', 'shareWav', 'redo']) $('#' + id).disabled = !open.audio;
  $('#sel').textContent = sel >= 0 ? toneOct(out[sel].p, set.key, pref.names) : has ? 'Ťukni na tón a uprav ho' : 'Žiadne tóny';
  $('#sel').classList.toggle('hint', sel < 0);
  for (const b of document.querySelectorAll('#edit button')) { const e = b.dataset.e; b.hidden = e === 'undo' ? !undo.length : sel < 0; b.disabled = e === 'join' && sel === out.length - 1; }
  const end = has ? out.at(-1).t + out.at(-1).d : 0;
  $('#space').style.width = GUT + end * PX + 60 + 'px';
  draw();
}
function geometry() {
  const h = roll.clientHeight, ps = out.map(q => q.p), lo = Math.min(...ps, 200) - 2, hi = Math.max(...ps, 0) + 2, extra = Math.max(0, 14 - (hi - lo + 1)) / 2;
  const top = hi + Math.ceil(extra), n = top - (lo - Math.floor(extra)) + 1;
  return { w: roll.clientWidth, h, rh: h / n, top, n };
}
function draw() {
  if (view !== 'detail' || !open) return;
  const { w, h, rh, top, n } = geometry(), g = fit(canvas, w, h), sx = roll.scrollLeft, style = getComputedStyle(document.body);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  const C = v => style.getPropertyValue('--' + v).trim();
  const c = { bg: C('bg'), row: C('row'), line: C('line'), note: C('note'), on: C('on-note'), ink: C('ink'), soft: C('soft') };
  const { key, bpm } = open.meta.set, X = t => GUT + t * PX - sx, font = style.fontFamily;
  if (!out.length) return;
  for (let r = 0; r < n; r++) if ([1, 3, 6, 8, 10].includes((top - r + 120) % 12)) { g.fillStyle = c.row; g.fillRect(0, r * rh, w, rh); }
  for (let b = Math.max(0, Math.floor((sx - GUT) / PX * bpm / 60)); ; b++) {
    const x = X(b * 60 / bpm); if (x > w) break;
    g.fillStyle = b % 4 ? c.line : c.soft; g.fillRect(Math.round(x), 0, 1, h);
  }
  g.textBaseline = 'middle';
  out.forEach((q, i) => {
    const x = X(q.t), nw = Math.max(4, q.d * PX - 2), y = (top - q.p) * rh;
    if (x + nw < 0 || x > w) return;
    const on = head !== null && head >= q.t && head < q.t + q.d;
    g.fillStyle = i === sel || on ? c.ink : c.note;
    g.beginPath(); g.roundRect(x, y + 1, nw, rh - 2, Math.min(5, rh / 3)); g.fill();
    const label = tone(q.p, key, pref.names), fs = Math.min(15, Math.max(12, rh * 0.75));
    g.font = `700 ${fs}px ${font}`;
    if (g.measureText(label).width + 8 < nw && rh >= 13) { g.fillStyle = i === sel || on ? c.bg : c.on; g.fillText(label, x + 5, y + rh / 2 + 1); }
  });
  g.fillStyle = c.bg; g.fillRect(0, 0, GUT, h); g.fillStyle = c.line; g.fillRect(GUT - 1, 0, 1, h);
  g.font = `600 13px ${font}`; g.fillStyle = c.soft;
  let lastY = -99;
  for (let r = 0; r < n; r++) {
    const p = top - r, y = (r + 0.5) * rh;
    if (y - lastY < 15 || y < 8 || y > h - 8 || p < 0 || (rh < 15 && ![0, 4, 7].includes(p % 12))) continue;
    g.fillText(toneOct(p, key, pref.names), 6, y + 1); lastY = y;
  }
  if (head !== null) { g.fillStyle = c.ink; g.fillRect(X(head) - 1, 0, 2, h); }
}
roll.addEventListener('scroll', draw, { passive: true });
const resized = new ResizeObserver(draw); resized.observe(roll);
document.fonts?.ready.then(draw);
roll.onclick = e => {
  if (!out.length) return;
  const r = roll.getBoundingClientRect(), { rh, top } = geometry(), t = (e.clientX - r.left - GUT + roll.scrollLeft) / PX, y = e.clientY - r.top;
  let best = -1, dist = 22;   // prstom sa netreba trafiť presne
  out.forEach((q, i) => {
    const dx = Math.max(0, q.t - t, t - q.t - q.d) * PX, dy = Math.max(0, (top - q.p) * rh - y, y - (top - q.p + 1) * rh), d = Math.hypot(dx, dy);
    if (d < dist) { dist = d; best = i; }
  });
  sel = best; sync();
};
function change(fn) {
  undo.push({ sel, meta: structuredClone({ notes: open.meta.notes, set: open.meta.set }) }); if (undo.length > 60) undo.shift();
  player.stop(); fn(open.meta); sync(); saveSoon();
}
$('#edit').onclick = e => {
  const k = e.target.dataset?.e; if (!k) return;
  if (k === 'undo') { const u = undo.pop(); player.stop(); Object.assign(open.meta, u.meta); sel = u.sel; sync(); saveSoon(); return; }
  const i = sel;
  change(m => {
    const q = m.notes[i];
    if (k === 'up' || k === 'down') { q.p = Math.max(0, Math.min(127, out[i].p - 12 * m.set.shift + (k === 'up' ? 1 : -1))); q.fix = true; }
    if (k === 'split') m.notes.splice(i, 1, { ...q, d: q.d / 2 }, { ...q, t: q.t + q.d / 2, d: q.d / 2 });
    if (k === 'join') { const n = m.notes[i + 1]; q.d = n.t + n.d - q.t; m.notes.splice(i + 1, 1); }
    if (k === 'del') { m.notes.splice(i, 1); sel = -1; }
  });
  if (k === 'up' || k === 'down') player.playNotes([{ ...out[i], t: 0, d: 0.35 }], () => {});
};
const setting = o => change(m => Object.assign(m.set, o));
const tempo = v => setting({ bpm: Math.max(40, Math.min(240, Math.round(v) || open.meta.set.bpm)) });
$('#bpm').onchange = e => tempo(+e.target.value);
$('#grid').onchange = e => setting({ grid: +e.target.value });
$('#key').onchange = e => setting({ key: +e.target.value });
$('#snap').onchange = e => setting({ snap: e.target.checked });
$('#names').onchange = e => { pref.names = e.target.value; sync(); };
$('.set').onclick = e => {
  const d = e.target.dataset;
  if (d?.bpm) tempo(open.meta.set.bpm + +d.bpm);
  if (d?.oct) setting({ shift: Math.max(-4, Math.min(4, open.meta.set.shift + +d.oct)) });
};
function commitTitle() {
  if (!open) return;
  const v = $('#title').value.trim() || autoTitle(open.id);
  if (v !== open.meta.title) { open.meta.title = v; saveSoon(); }
  $('#title').value = v;
}
$('#title').onchange = commitTitle;
$('#title').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

// ---------- prehrávanie ----------
/** Čas v nahrávke -> miesto v zápise (po zarovnaní rytmu sa líšia). */
function toRoll(t) {
  const raw = open.meta.notes; let i = 0;
  while (i + 1 < raw.length && raw[i + 1].t <= t) i++;
  const a = raw[i], b = raw[i + 1];
  return b ? out[i].t + (t - a.t) / (b.t - a.t) * (out[i + 1].t - out[i].t) : out[i].t + t - a.t;
}
function tick(map) {
  return t => {
    head = t === null ? null : map(t);
    if (t === null) { playing = null; labels(); } else {
      const x = GUT + head * PX - roll.scrollLeft;
      if (x > roll.clientWidth * 0.8 || x < GUT) roll.scrollLeft = head * PX - 20;
    }
    draw();
  };
}
function labels() {
  $('#playNotes').textContent = playing === 'notes' ? 'Zastaviť' : 'Prehrať tóny';
  $('#playRec').textContent = playing === 'rec' ? 'Zastaviť' : 'Prehrať nahrávku';
}
$('#playNotes').onclick = () => {
  if (playing === 'notes') return player.stop();
  player.playNotes(out, tick(t => t)); playing = 'notes'; labels();
};
$('#playRec').onclick = async () => {
  if (playing === 'rec') return player.stop();
  const me = open;
  try { audioCache ||= await P.audio(me.id); } catch { return toast('Nahrávku sa nepodarilo otvoriť.'); }
  if (open !== me) return;
  // preskočí ticho pred prvým tónom
  const from = me.meta.notes.length ? Math.max(0, me.meta.notes[0].t - 0.3) : 0;
  player.playAudio(audioCache, from, tick(t => me.meta.notes.length ? toRoll(t + from) : 0)); playing = 'rec'; labels();
};

// ---------- výstup ----------
const fileName = (m, ext) => {
  const slug = m.title === autoTitle(m.id) ? '' : m.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'hmkac'}-${m.id}.${ext}`;
};
const midi = m => ({ name: fileName(m, 'mid'), mime: 'audio/midi', bytes: toMidi(arrange(m.notes, m.set), { ...m.set, name: m.title }) });
const share = files => P.share(files).catch(() => toast('Zdieľanie sa nepodarilo.'));
$('#shareMid').onclick = () => { commitTitle(); share([midi(open.meta)]); };
$('#shareWav').onclick = () => { commitTitle(); share([{ name: fileName(open.meta, 'wav'), mime: 'audio/wav', id: open.id }]); };
$('#shareAll').onclick = () => share(ideas.filter(i => i.meta?.notes.length).map(i => midi(i.meta)));
$('#saveMid').onclick = async () => { commitTitle(); const f = midi(open.meta); toast(await P.download(f) ? `Uložené v Stiahnutých: ${f.name}` : 'Uloženie sa nepodarilo. Skús Zdieľať MIDI.'); };
$('#copy').onclick = async () => { try { await P.copy($('#tones').textContent); toast('Tóny sú skopírované.'); } catch { toast('Kopírovanie sa nepodarilo.'); } };
$('#redo').onclick = async () => {
  const me = open; $('#redo').disabled = true; toast('Prepisujem znova…');
  try { const r = await analyse(me); if (open === me) { sel = -1; change(m => { m.notes = r.notes; Object.assign(m.set, { bpm: r.bpm, key: r.key }); }); toast('Hotovo. Pôvodné tóny vrátiš tlačidlom Späť.'); } } catch { toast('Prepis sa nepodaril.'); if (open === me) sync(); }
};
$('#del').onclick = () => { $('#ask p').textContent = `Zmazať „${open.meta.title}“ aj s nahrávkou?`; $('#ask').returnValue = ''; $('#ask').showModal(); };
$('#ask').onclose = async () => {
  if ($('#ask').returnValue !== 'ok' || !open) return;
  const id = open.id;
  clearTimeout(saveT); await P.remove(id); ideas = ideas.filter(i => i.id !== id); history.back();
};

// ---------- štart ----------
const resume = () => {
  if (document.hidden) { player.stop(); return; }
  if (P.status().id) enterLive(); else { if (view === 'live' && P.native) leaveLive(); refresh(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden || P.native) resume(); });
if (history.state?.idea) history.replaceState(null, '');
show('home'); resume();
