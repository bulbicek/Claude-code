import * as E from './engine.js';
import { Scene } from './scene.js';
import { T } from './i18n.js';
import { sfx, unlock, setSound, duck, bonusMusic } from './audio.js';
import { coins, stopCoins } from './coins.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const wait = ms => new Promise(r => setTimeout(r, ms));
const START_CREDIT = 50000, KEY = 'sunny-jackpots';

// ---- stav ----
const st = { credit: START_CREDIT, bet: 100, lang: 'en', sound: true, turbo: false };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* bez úložiska hra beží ďalej */ }
if (!E.BETS.includes(st.bet)) st.bet = 100;
if (!Number.isSafeInteger(st.credit) || st.credit < 0) st.credit = START_CREDIT;
if (!T[st.lang]) st.lang = 'en';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* nič */ } };
let shownCredit = st.credit, busy = false, auto = false, cheat = null, inBonus = false, skip = null, tab = 0, scene, factI = 0, idle = 0;
const t = () => T[st.lang];

const money = c => { const n = (c / 100).toLocaleString(st.lang === 'sk' ? 'sk-SK' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return st.lang === 'sk' ? `${n} €` : `€ ${n}`; };
const whole = c => String(Math.round(c / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0€';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// ---- zlaté tabuľky jackpotov ----
const TONES = [['#ff5548', '#b80d12', '#5e0206'], ['#a94bea', '#5f13a0', '#2c0353'], ['#3f8dff', '#0b43c0', '#041d66'], ['#2fce6b', '#067a35', '#023a18']];
let pid = 0;
function plaque(w, h, k, name, value, lamps) {
  const id = 'p' + pid++, o = (d, c) => `M${d + c} ${d}H${w - d - c}L${w - d} ${d + c}V${h - d - c}L${w - d - c} ${h - d}H${d + c}L${d} ${h - d - c}V${d + c}Z`, c = h * .2;
  const fit = Math.min(h * .44, (w - h * .5) / (value.length * .56)), nf = Math.min(h * .3, (w - h * .5) / (name.length * .68));
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>
  <linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#fff6c2"/><stop offset=".22" stop-color="#ffd257"/><stop offset=".48" stop-color="#b56a08"/><stop offset=".56" stop-color="#ffe48a"/><stop offset=".8" stop-color="#d58d17"/><stop offset="1" stop-color="#7d4303"/></linearGradient>
  <linearGradient id="${id}i" x2="0" y2="1"><stop stop-color="#8a4d05"/><stop offset=".5" stop-color="#ffe28a"/><stop offset="1" stop-color="#fff3bb"/></linearGradient>
  <linearGradient id="${id}t" x2="0" y2="1"><stop stop-color="#fffbdc"/><stop offset=".42" stop-color="#ffdf70"/><stop offset=".58" stop-color="#f9b425"/><stop offset="1" stop-color="#ffdc78"/></linearGradient>
  <radialGradient id="${id}r" cy=".32" r=".8"><stop stop-color="${TONES[k][0]}"/><stop offset=".45" stop-color="${TONES[k][1]}"/><stop offset="1" stop-color="${TONES[k][2]}"/></radialGradient><clipPath id="${id}c"><path d="${o(h * .105, c * .86)}"/></clipPath></defs>
  <path d="${o(0, c)}" fill="url(#${id}g)" stroke="#4d2700" stroke-width="1.5"/><path d="${o(h * .07, c * .92)}" fill="url(#${id}i)"/><path d="${o(h * .105, c * .86)}" fill="url(#${id}r)" stroke="#3a1a00" stroke-width="1.5"/>
  <g clip-path="url(#${id}c)"><path d="M0 0H${w}V${h * .36}Q${w / 2} ${h * .54} 0 ${h * .36}Z" fill="#fff" opacity=".13"/><path class="shine" d="M${-h * .3} ${h}L${h * .3} 0H${h * .75}L${h * .15} ${h}Z" fill="#fff" opacity=".28"/></g>
  <g font-family="Fira" font-weight="800" text-anchor="middle" fill="url(#${id}t)" stroke="#5b2c00" stroke-width="${h * .022}" paint-order="stroke" stroke-linejoin="round"><text x="${w / 2}" y="${h * .39}" font-size="${nf}">${name.toUpperCase()}</text><text x="${w / 2}" y="${h * .8}" font-size="${fit}">${value}</text></g>
  ${lamps ? `<g class="lamp">${[-1, 0, 1].map(i => `<circle cx="${w / 2 + i * h * .2}" cy="${h * .965}" r="${h * .07}"/>`).join('')}</g>` : ''}</svg>`;
}
function drawJackpots() {
  const L = scene.L, S = L.S, box = $('jackpots'); box.style.left = L.jack[0] + 'px'; box.style.top = L.jack[1] + 'px';
  const pos = L.port ? [[0, 0, 1052, 148], [0, 160, 344, 112], [354, 160, 344, 112], [708, 160, 344, 112]] : [[0, 0, 384, 116], [386, 3, 324, 109], [712, 5, 290, 107], [1004, 5, 264, 107]];
  box.replaceChildren(...E.JACKPOTS.map((j, i) => { const [x, y, w, h] = pos[i], d = el('div', 'jp'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${t().j[i]} ${whole(j.mult * st.bet)}`); Object.assign(d.style, { left: x * S + 'px', top: y * S + 'px', width: w * S + 'px', height: h * S + 'px' }); d.innerHTML = plaque(w, h, i, t().j[i], whole(j.mult * st.bet), true); return d; }));
}

// ---- texty a rozhranie ----
function say(text, sec = 4.2, optional = false) {
  const c = $('caption'), s = c.lastElementChild; s.textContent = text; idle = 0;
  if (optional && c.classList.contains('flat') && s.scrollWidth > s.clientWidth) { c.classList.remove('on'); return; } // dlhá zaujímavosť sa do pruhu nezmestí
  c.classList.add('on'); scene.a.talk = Math.min(sec - .6, 1 + text.length * .042); clearTimeout(say.h); say.h = setTimeout(() => c.classList.remove('on'), sec * 1000); 
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function message(win) { $('m1').textContent = win === undefined ? t().hint : `${t().win}: ${money(win)}`; $('msg').classList.toggle('win', win !== undefined); }
function creditText() { $('m2').textContent = `${t().credits}: ${money(shownCredit)}`; }
function texts() {
  const x = t(); root.lang = st.lang; $('menu').textContent = x.menu; $('lines').firstElementChild.textContent = x.lines; $('bet').querySelector('.lb').textContent = x.bet; $('bet').querySelector('.v').textContent = money(st.bet);
  $('auto').firstElementChild.textContent = x.auto; $('start').lastElementChild.textContent = busy ? x.stop : x.start; $('demo').textContent = x.demo; $('lang').textContent = st.lang === 'sk' ? 'EN' : 'SK'; $('caption').firstElementChild.textContent = x.live;
  for (const [id, l] of [['less', x.less], ['more', x.more], ['snd', x.sound], ['turbo', x.turbo], ['full', x.full], ['lang', x.lang]]) { $(id).setAttribute('aria-label', l); $(id).title = l; }
  $('snd').setAttribute('aria-pressed', st.sound); $('turbo').setAttribute('aria-pressed', st.turbo); $('auto').setAttribute('aria-checked', auto); $('collect').textContent = x.collect; $('close').textContent = x.close;
  const lock = busy || inBonus, i = E.BETS.indexOf(st.bet); $('less').disabled = lock || !i; $('more').disabled = lock || i === E.BETS.length - 1; $('menu').disabled = $('lines').disabled = lock; $('start').disabled = inBonus; $('auto').disabled = inBonus; document.body.classList.toggle('spin', busy); creditText();
}
function layout() {
  const W = innerWidth, H = innerHeight; root.style.setProperty('--k', Math.min(W / 1672, H / 941) + 'px');
  const L = scene.layout(W, H, $('bar').offsetHeight), S = L.S, px = (e, o) => Object.entries(o).forEach(([k, v]) => { e.style[k] = v + 'px'; }); scene.dpr = Math.min(devicePixelRatio || 1, 2);
  root.style.setProperty('--s', S + 'px'); px($('logo'), { left: L.logo[0], top: L.logo[1], width: L.logo[2] }); // Na šírku idú hlášky do spodného pruhu namiesto textu o deme, aby nikdy neprekryli valce.
  const cap = $('caption'); cap.classList.toggle('flat', !L.port);
  if (L.port) { px(cap, { left: L.capt[0], bottom: H - L.capt[1] - L.capt[3], minHeight: L.capt[3], maxWidth: L.capt[2] }); cap.style.width = cap.style.height = ''; }
  else { const q = $('demo').getBoundingClientRect(); px(cap, { left: q.left, bottom: 0, width: q.width, maxWidth: q.width, height: $('strip').offsetHeight, minHeight: 0 }); }
  const [x, y] = scene.cell(2, 1); px($('pop'), { left: x, top: y }); $('pop').style.fontSize = (L.port ? 120 : 112) * S + 'px';
  const pw = L.cw * 4.9, ph = L.ch * 3.02; px($('picks'), { left: x - pw / 2, top: y - ph / 2, width: pw, height: ph }); $('picks').style.setProperty('--d', Math.min(pw / 4, ph / 3) * .97 + 'px'); const lit = [...document.querySelectorAll('.jp')].map(j => [j.className, j.querySelectorAll('.on').length]);
  drawJackpots(); document.querySelectorAll('.jp').forEach((j, i) => { if (lit[i]) { j.className = lit[i][0]; lamps(i, lit[i][1]); } });
}
const lamps = (i, n) => document.querySelectorAll('.jp')[i].querySelectorAll('circle').forEach((c, k) => c.classList.toggle('on', k < n));

function countUp(from, to, ms, each) { // vracia sa po dopočítaní alebo po preskočení
  return new Promise(done => { const t0 = performance.now(); let last = 0; skip = () => { skip = null; each(to); done(); }; const f = n => { if (!skip) return; const k = Math.min(1, (n - t0) / ms); each(Math.round(from + (to - from) * (1 - (1 - k) ** 2))); if (n - last > 70) { last = n; sfx.tick(); } if (k < 1) requestAnimationFrame(f); else { skip = null; done(); } }; requestAnimationFrame(f); });
}
const pause = ms => new Promise(done => { const h = setTimeout(() => { skip = null; done(); }, ms); skip = () => { clearTimeout(h); skip = null; done(); }; });

// ---- točenie ----
async function play() {
  if (busy || inBonus) return;
  if (st.credit < st.bet) { auto = false; texts(); say(t().broke, 5); return; }
  busy = true; clearInterval(cycle); $('pop').classList.remove('on'); st.credit -= st.bet; shownCredit = st.credit; const res = E.spin(st.bet, cheat); cheat = null;
  // Výsledok je známy hneď, preto sa výhra uloží skôr, než sa prehrá animácia.
  const before = st.credit; st.credit += res.total + (res.jackpot ? res.jackpot.amount : 0); save(); message(); texts(); sfx.spin();
  const two = [0, 2].every(r => res.grid[r].includes(E.RADAR)), q = st.turbo, times = [0, 1, 2, 3, 4].map(r => q ? .2 + r * .07 : .55 + r * .24); if (two) times[4] += q ? .9 : 1.7;
  let radars = 0;
  await scene.spin(res.stops, times, r => {
    sfx.stop(r); if (res.grid[r].includes(E.RADAR)) sfx.radar(radars++);
    if (r === 3 && two && scene.reels[4].mode === 'run') { scene.hot = 4; sfx.suspense(); say(t().radarTwo, 2.4); }
    if (r === 4) { scene.hot = -1; sfx.spinEnd(); }
  });
  if (res.total) await presentWins(res, before);
  if (res.jackpot) await jackpotGame(res, before + res.total);
  busy = false; texts();
  if (auto) { await wait(q ? 150 : 450); if (auto && !$('panel').open) play(); }
}
let cycle = 0;
async function presentWins(res, before) {
  const x = res.total / st.bet, best = E.bestWin(res.wins); scene.show(res.wins); scene.weather(best.sym, x >= 10 ? 4 : 2.3); scene.a.lift = 2.2;
  if (x >= 2 || Math.random() < .3) say(pick([t().on[best.sym]]), 3.4);
  if (x >= 10) { sfx.win(9); await pause(900); say(t().bigSay, 5); await celebrate(t().big[x >= 50 ? 2 : x >= 25 ? 1 : 0], res.total, x >= 50 ? 5200 : x >= 25 ? 4000 : 2800, x >= 25 ? 60 : 32); shownCredit = before + res.total; message(res.total); creditText(); }
  else { sfx.win(x); const p = $('pop'); if (x >= 1) { p.className = 'goldt on'; } await countUp(0, res.total, st.turbo ? 250 : Math.min(1300, 350 + x * 160), v => { message(v); p.textContent = money(v); shownCredit = before + v; creditText(); }); if (x >= 5) coins(.6, 30); await pause(auto || x < 1 ? 450 : 700); setTimeout(() => p.classList.remove('on'), 600); }
  if (res.wins.length > 1 && !res.jackpot) { let i = 0; cycle = setInterval(() => { scene.show([res.wins[i++ % res.wins.length]]); }, 1300); }
}
async function celebrate(title, amount, ms, rate) {
  const b = $('big'), n = b.querySelector('.n'); b.querySelector('.t').className = 't goldt'; b.querySelector('.t').textContent = title; n.className = 'n goldt'; $('collect').hidden = true; b.hidden = $('bigbg').hidden = false; duck(.12); sfx.fanfare(); coins(ms / 1000 + .8, rate); scene.a.lift = ms / 1000 + 2;
  await countUp(0, amount, ms, v => { n.textContent = money(v); }); sfx.coin(); const c = $('collect'); c.hidden = false; c.focus({ preventScroll: true });
  await new Promise(done => { const end = () => { clearTimeout(h); c.onclick = null; done(); }, h = setTimeout(end, 6000); c.onclick = end; }); stopCoins(); b.hidden = $('bigbg').hidden = true; duck(.5);
}

// ---- hra o jackpot ----
const SPARK = [[1, .4, .3], [.8, .45, 1], [.4, .7, 1], [.4, 1, .55]];
// Oznámenie výhry hry o jackpot. Čaká, kým ho hráč odklikne (klik kamkoľvek, medzerník alebo Enter).
function announce(bet) {
  const x = t(), box = $('won'), go = $('go'); box.querySelector('h2').textContent = x.wonTitle; box.querySelector('.sub').textContent = x.wonText; box.querySelector('.upto').textContent = `${x.upTo} ${whole(E.JACKPOTS[0].mult * bet)}`; go.textContent = x.click;
  box.hidden = false; sfx.fanfare(); coins(1.4, 26); go.focus({ preventScroll: true });
  return new Promise(done => { box.onclick = () => { box.onclick = null; sfx.coin(); stopCoins(true); box.hidden = true; done(); }; });
}
async function jackpotGame(res, before) {
  const { tier, order, amount } = res.jackpot, grid = $('picks'); auto = false; inBonus = true; texts(); clearInterval(cycle); $('pop').classList.remove('on');
  scene.showCells(res.radars); scene.a.lift = 3; say(t().bonus, 3.5); sfx.bonus(); await wait(1500); await announce(res.bet); scene.show(null); scene.bonus = true; bonusMusic(true); document.body.classList.add('bonus'); $('m1').textContent = t().pick; $('msg').classList.add('win'); say(t().pick, 6);
  const cnt = [0, 0, 0, 0]; let n = 0;
  const tiles = order.map((_, i) => { const b = el('button', 'pk'); b.style.animationDelay = i * 45 + 'ms'; b.style.setProperty('--w', -i * .37 + 's'); b.setAttribute('aria-label', `${t().cell} ${i + 1}`); b.append(el('span', 'c'), el('span', 'f')); return b; }); grid.replaceChildren(...tiles); grid.hidden = false;
  const open = (b, k) => { b.lastElementChild.innerHTML = plaque(150, 118, k, t().j[k], whole(E.JACKPOTS[k].mult * res.bet), false); b.classList.add('open'); b.dataset.k = k; b.disabled = true; b.setAttribute('aria-label', t().j[k]); };
  await new Promise(done => tiles.forEach(b => { b.onclick = () => { if (b.disabled || cnt[tier] === 3) return; const k = order[n++]; open(b, k); lamps(k, ++cnt[k]); sfx.reveal(3 - k); { const q = b.getBoundingClientRect(); scene.burst(q.x + q.width / 2, q.y + q.height / 2, SPARK[k], 18 + (3 - k) * 8); } scene.a.lift = .8; if (cnt[k] === 2) sfx.radar(1); if (cnt[k] === 3) done(); }; }));
  await wait(550); tiles.forEach(b => { if (+b.dataset.k === tier) b.classList.add('hit'); }); document.querySelectorAll('.jp').forEach((j, i) => j.classList.add(i === tier ? 'hot' : 'off')); sfx.win(9); say(t().jackSay[tier < 2 ? 0 : 1], 6);
  await wait(900); for (const b of tiles) if (!b.disabled) { b.classList.add('rest'); open(b, order[n++]); } await wait(1300);
  await celebrate(`${t().j[tier]} ${t().jwon}`, amount, [8000, 6000, 4200, 3000][tier], [90, 75, 50, 35][tier]);
  scene.bonus = false; bonusMusic(false); document.body.classList.remove('bonus'); grid.hidden = true; grid.replaceChildren(); document.querySelectorAll('.jp').forEach((j, i) => { j.className = 'jp'; lamps(i, 0); }); inBonus = false; shownCredit = before + amount; message(res.total + amount); creditText();
}

// ---- menu ----
const pic = s => `<span class="pic"><img src="assets/sym-${E.SYMBOLS[s]}.webp" alt="">${s ? '' : '<img class="wl" src="assets/wild.webp" alt="WILD">'}</span>`;
function panel(i = tab) {
  tab = i; const x = t(), b = $('body'), nav = $('panel').querySelector('nav'); $('panel').setAttribute('aria-label', x.menu);
  nav.replaceChildren(...x.tabs.map((n, k) => { const q = el('button', '', n); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', k === i); q.onclick = () => { sfx.click(); panel(k); }; return q; }));
  if (i === 0) { b.innerHTML = `<p class="note">${x.payNote} ${money(st.bet)}</p><div class="pays"><div class="wide">${pic(8)}<h3>${x.names[8]}</h3><p>${x.radar}</p></div>` + E.PAYS.map((p, s) => `<div>${pic(s)}<h3>${x.names[s]}</h3><ul>${[2, 1, 0].map(k => `<li><b>${k + 3}</b>${money(Math.round(p[k] * st.bet))}</li>`).join('')}</ul></div>`).join('') + `<div class="wide">${pic(0)}<h3>${x.names[0]}</h3><p>${x.wild}</p></div></div>`; }
  if (i === 1) b.innerHTML = `<div class="ln">${E.LINES.map((l, k) => `<figure>${k + 1}<svg viewBox="0 0 50 30">${l.map((r, c) => [0, 1, 2].map(y => `<rect x="${c * 10 + 1}" y="${y * 10 + 1}" width="8" height="8" rx="2" fill="${y === r ? '#ffd23c' : '#1a4593'}"/>`).join('')).join('')}<polyline points="${l.map((r, c) => `${c * 10 + 5},${r * 10 + 5}`)}" fill="none" stroke="#fff" stroke-width="1.4"/></svg></figure>`).join('')}</div>`;
  if (i === 2) b.innerHTML = x.rules.map(r => `<p>${r}</p>`).join('') + `<p>${x.rtp}: ${(E.RTP * 100).toLocaleString(st.lang === 'sk' ? 'sk-SK' : 'en-US', { maximumFractionDigits: 1 })} %. ${x.odds} ${E.BONUS_ODDS} ${x.spins}.</p><p>${x.demo}</p>`;
  if (i === 3) cheats(b);
  b.scrollTop = 0; if (!$('panel').open) $('panel').showModal();
}

// Každé tlačidlo zavrie menu a hneď roztočí valce s vybraným výsledkom.
function cheats(b) {
  const c = t().cheats, box = el('div', 'set'), run = q => () => { unlock(); $('panel').close(); if (st.credit < st.bet) { st.credit = shownCredit = START_CREDIT; } cheat = q; play(); };
  const group = (title, items, cls = '') => { const g = el('div', 'row ' + cls); g.append(...items); box.append(el('h2', '', title), g); };
  const btn = (label, note, f, cls = '') => { const q = el('button', 'btn y ' + cls); q.append(el('span', '', label)); if (note) q.append(el('small', '', note)); q.onclick = f; return q; };
  box.append(el('p', '', c.note));
  group(c.wins, [btn(c.small, '1–5×', run({ min: 1, max: 5 })), btn(t().big[0], '10–25×', run({ min: 10, max: 25 })), btn(t().big[1], '25–50×', run({ min: 25, max: 50 })), btn(t().big[2], '50×+', run({ min: 50 }))]);
  group(c.jack, [...t().j.map((n, k) => btn(n, whole(E.JACKPOTS[k].mult * st.bet), run({ tier: k }), 'j' + k)), btn(c.random, '', run({ tier: null })), btn(c.two, '', run({ radars: 2 }))]);
  group(c.weather, E.PAYS.map((_, k) => { const q = btn('', '', run({ sym: k, max: 10 })); q.innerHTML = pic(k); q.setAttribute('aria-label', t().names[k]); q.title = t().names[k]; return q; }), 'pics');
  const add = n => () => { st.credit = n ? st.credit + n : START_CREDIT; shownCredit = st.credit; save(); creditText(); sfx.coin(); $('panel').close(); };
  group(t().credits, [btn(`+ ${whole(100000)}`, '', add(100000)), btn(c.refill, whole(START_CREDIT), add(0))]);
  b.replaceChildren(box);
}

function press() { if (skip) skip(); else if (scene.plan) scene.plan.fast(); else play(); }
function bind() {
  const on = (id, f) => $(id).addEventListener('click', () => { unlock(); sfx.click(); f(); });
  addEventListener('pointerdown', unlock, { capture: true });
  on('start', press); on('menu', () => { auto = false; panel(); texts(); }); on('lines', () => { auto = false; panel(1); texts(); }); on('close', () => $('panel').close());
  const bet = d => { st.bet = E.BETS[E.BETS.indexOf(st.bet) + d] || st.bet; save(); texts(); drawJackpots(); }; on('less', () => bet(-1)); on('more', () => bet(1));
  on('auto', () => { auto = !auto; texts(); if (auto && !busy) play(); }); on('snd', () => { st.sound = !st.sound; setSound(st.sound); save(); texts(); }); on('turbo', () => { st.turbo = !st.turbo; save(); texts(); });
  on('lang', () => { st.lang = st.lang === 'sk' ? 'en' : 'sk'; save(); texts(); if (!inBonus) { message(); layout(); } say(t().hello[1]); });
  const fs = root.requestFullscreen; if (!fs || !document.fullscreenEnabled) $('full').hidden = true; on('full', () => { (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}); });
  $('big').addEventListener('click', e => { if (e.target.id !== 'collect' && skip) skip(); });
  addEventListener('keydown', e => { if (e.repeat || $('panel').open || (e.code !== 'Space' && e.code !== 'Enter')) return; if (e.target.closest('button') && (e.code === 'Enter' || inBonus || e.target.id === 'collect')) return; if (!$('won').hidden) { e.preventDefault(); $('go').click(); return; } e.preventDefault(); unlock(); if (!inBonus) press(); else if (skip) skip(); });
  addEventListener('keyup', e => { if (e.code === 'Space' && !inBonus && !$('panel').open && e.target.closest?.('button') && e.target.id !== 'collect') e.preventDefault(); });
  let h; addEventListener('resize', () => { clearTimeout(h); h = setTimeout(layout, 60); });
  const clock = () => { $('clock').textContent = new Date().toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' }); }; clock(); setInterval(clock, 5000);
}

async function boot() {
  try { scene = new Scene($('stage')); } catch (e) { if (e.message !== 'webgl2') console.error(e); $('loading').textContent = t().nogl; return; }
  await scene.load(p => { $('loading').querySelector('i').style.width = p * 100 + '%'; }); await Promise.all([600, 700, 800].map(w => document.fonts.load(`${w} 20px Fira`, 'Aačž'))).catch(() => {});
  setSound(st.sound); message(); texts(); layout(); bind(); scene.setGrid([0, 0, 0, 0, 0].map((_, r) => { for (;;) { const s = E.randInt(E.STRIPS[r].length); if (r % 2 || [0, 1, 2].some(y => E.STRIPS[r][(s + y) % E.STRIPS[r].length] === E.RADAR) === (r < 4)) return s; } }));
  scene.run(dt => { idle += dt; if (idle > 14 && !busy && !inBonus && !$('panel').open) say(t().facts[factI++ % t().facts.length], 7, true); });
  $('loading').classList.add('done'); setTimeout(() => { $('loading').remove(); say(t().hello[0], 5.5); }, 500);
}
if (new URLSearchParams(location.search).has('test')) globalThis.__game = { st, E, get scene() { return scene; }, play, force: () => { cheat = { tier: null }; }, cheat: c => { cheat = c; }, get busy() { return busy; }, get inBonus() { return inBonus; } };
boot();
