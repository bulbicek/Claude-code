/* Lekcie. Plátno má 400 × 400 jednotiek.
   Lekcia = { id, nazov, t (ťažkosť 1–3), kroky: [[text, prvky], …] }
   Prvok = { d: cesta, f: výplň, z: poradie (−1 = za telom), pomoc: 1 = len farba, v kroku sa nekreslí,
             oko: 1 = vyplnené atramentom s odleskom, cerv: 1 = líčko bez obrysu, w: hrúbka čiary } */
'use strict';
const INK = '#40264f';

/* --- pomôcky na tvary --- */
const E = (x, y, rx, ry = rx) => `M${x} ${y - ry}A${rx} ${ry} 0 1 0 ${x + .01} ${y - ry}Z`;
// zrkadlo podľa zvislej osi x = 200 (iba veľké príkazy M L C Q Z)
const Z = d => d.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) => `${+(400 - x).toFixed(1)} ${y}`);
const lucovy = (x, y, r1, r2, n, rot = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => {
  const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
});
const F = n => +n.toFixed(1);
// zaoblený mnohouholník
const obly = (b, k = .25) => b.map((p, i) => {
  const a = b[(i + b.length - 1) % b.length], c = b[(i + 1) % b.length];
  const s = [p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k], e = [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k];
  return `${i ? 'L' : 'M'}${F(s[0])} ${F(s[1])}Q${F(p[0])} ${F(p[1])} ${F(e[0])} ${F(e[1])}`;
}).join('') + 'Z';
const hviezda = (x, y, r, k = .28) => obly(lucovy(x, y, r, r * .55, 5), k);
const vlnka = (x, y, r, a, n) => {
  const b = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI, q = r + a * Math.sin(n * t); b.push(`${F(x + q * Math.cos(t))} ${F(y + q * Math.sin(t))}`); }
  return 'M' + b.join('L') + 'Z';
};
const srdce = (x, y, s) => `M${x} ${y + s}C${x - s * 1.6} ${y} ${x - s} ${y - s * 1.1} ${x} ${y - s * .3}C${x + s} ${y - s * 1.1} ${x + s * 1.6} ${y} ${x} ${y + s}Z`;

/* --- pomôcky na prvky --- */
const p = (d, f, o) => ({ d, f, ...o });
const vyp = (d, f, o) => ({ d, f, pomoc: 1, ...o });
const oci = (x, y, dx, r = 11) => [-dx, dx].map(q => ({ d: E(x + q, y, r, r * 1.12), oko: [x + q, y, r] }));
const lica = (x, y, dx, f = '#ff8fab', r = 15) => [-dx, dx].map(q => ({ d: E(x + q, y, r, r * .66), f, cerv: 1 }));
const usmev = (x, y, w = 13) => p(`M${x - w} ${y}Q${x} ${y + w * 1.35} ${x + w} ${y}`);
const macUsmev = (x, y, w = 17) => p(`M${x - w} ${y}Q${x - w / 2} ${y + 14} ${x} ${y}Q${x + w / 2} ${y + 14} ${x + w} ${y}`);
const pusa = (x, y, w = 15) => p(`M${x - w} ${y}Q${x} ${y + 3} ${x + w} ${y}Q${x + w * .8} ${y + w * 1.5} ${x} ${y + w * 1.5}Q${x - w * .8} ${y + w * 1.5} ${x - w} ${y}Z`, '#e8476f');
const zav = (x, y, dx, r = 13) => [-dx, dx].map(q => p(`M${x + q - r} ${y}Q${x + q} ${y + r * 1.2} ${x + q + r} ${y}`));

const KAPITOLY = [
  { id: 'tvary', nazov: 'Prvé čarovanie', popis: 'Stačí jednoduchý tvar, dve očká a úsmev.', farba: 'zlta', lekcie: [
    { id: 'mracik', nazov: 'Mráčik', t: 1, kroky: [
      ['Začni malým kopčekom vľavo a hneď vedľa neho urob veľký.', [
        vyp('M110 290C60 290 40 250 62 218C78 194 104 192 116 198C112 130 175 95 225 112C262 124 280 152 280 180C330 168 368 205 360 246C355 276 330 290 300 290Z', '#bfe6ff'),
        p('M110 290C60 290 40 250 62 218C78 194 104 192 116 198'), p('M116 198C112 130 175 95 225 112C262 124 280 152 280 180')]],
      ['Pridaj kopček vpravo a dole mráčik uzavri rovnou čiarou.', [p('M280 180C330 168 368 205 360 246C355 276 330 290 300 290L110 290')]],
      ['Nakresli dve očká. Čím ďalej sú od seba, tým je mráčik roztomilejší!', oci(205, 215, 48)],
      ['Medzi očká patrí malý úsmev.', [usmev(205, 224), ...lica(205, 240, 76)]],
      ['Nakoniec spod mráčika prší láska.', [p(srdce(130, 330, 15), '#ff6f91'), p(srdce(205, 345, 15), '#ff6f91'), p(srdce(280, 330, 15), '#ff6f91')]]] },
    { id: 'kvapka', nazov: 'Kvapôčka', t: 1, kroky: [
      ['Od špičky hore potiahni čiaru doľava a do bruška. Potom to isté vpravo.', [p('M200 50C190 105 95 180 95 252C95 315 142 352 200 352C258 352 305 315 305 252C305 180 210 105 200 50Z', '#6fcdf5')]],
      ['Očká daj nízko, až do spodnej polovice.', oci(200, 250, 45)],
      ['Pridaj veselú otvorenú pusu.', [pusa(200, 262), ...lica(200, 278, 72)]],
      ['Lesklý oblúčik ukáže, že je mokrá.', [p('M128 232C132 208 146 186 160 170', 0, { w: 9, c: '#fff' })]],
      ['Okolo nej poletujú malé kvapky.', [p('M70 120C66 138 50 150 50 166C50 180 60 186 70 186C80 186 90 180 90 166C90 150 74 138 70 120Z', '#bfe6ff'), p('M325 90C321 108 305 120 305 136C305 150 315 156 325 156C335 156 345 150 345 136C345 120 329 108 325 90Z', '#bfe6ff')]]] },
    { id: 'hviezdicka', nazov: 'Hviezdička', t: 1, kroky: [
      ['Hviezda má päť cípov. Kresli pomaly a rohy zaobli.', [p(hviezda(200, 215, 165), '#ffd23f')]],
      ['Očká patria doprostred, ďaleko od seba.', oci(200, 215, 40)],
      ['Úsmev už poznáš. Malý oblúčik presne medzi očká.', [usmev(200, 226), ...lica(200, 242, 62, '#ff9b6a')]],
      ['Pridaj trblietky – malé hviezdičky okolo.', [p(hviezda(65, 95, 30), '#fff0a8'), p(hviezda(338, 85, 24), '#fff0a8'), p(hviezda(352, 320, 20), '#fff0a8')]]] },
    { id: 'jahodka', nazov: 'Jahôdka', t: 1, kroky: [
      ['Jahoda je ako srdiečko s guľatou špičkou.', [p('M200 125C260 92 335 122 328 192C320 270 245 355 200 355C155 355 80 270 72 192C65 122 140 92 200 125Z', '#ff5470')]],
      ['Hore jej nasaď zelenú čiapočku z lístkov a stopku.', [p('M110 98C130 140 152 148 170 130C178 166 222 166 230 130C248 148 270 140 290 98C254 86 222 90 200 104C178 90 146 86 110 98Z', '#5fc46b'), p('M200 104C198 82 206 66 222 56')]],
      ['Očká a úsmev.', [...oci(200, 215, 46), usmev(200, 226)]],
      ['Pridaj semienka. Tie vyzerajú ako ryžové zrniečka.', [...lica(200, 242, 74, '#ffa3b1'), ...[[110, 180], [290, 180], [200, 178], [165, 285], [235, 285], [200, 318]].map(q => p(E(q[0], q[1], 4, 7), '#ffe08a', { w: 3 }))]]] },
    { id: 'hribik', nazov: 'Hríbik', t: 1, kroky: [
      ['Nakresli veľký klobúk – ako polovicu bochníka.', [p('M55 215C55 120 122 60 200 60C278 60 345 120 345 215C345 240 325 247 300 247L100 247C75 247 55 240 55 215Z', '#ff6b5e')]],
      ['Pod klobúk patrí bucľatá nôžka.', [p('M130 247C130 285 115 305 120 328C125 354 165 356 200 356C235 356 275 354 280 328C285 305 270 285 270 247', '#fff1dc', { z: -1 })]],
      ['Tvárička je na nôžke.', [...oci(200, 292, 38, 10), usmev(200, 300, 11), ...lica(200, 314, 58, '#ff9fae', 13)]],
      ['Klobúk ozdob bodkami. Každá môže byť inak veľká.', [p(E(200, 120, 30, 26), '#fff'), p(E(115, 180, 23, 26), '#fff'), p(E(285, 180, 23, 26), '#fff'), p(E(200, 205, 16, 14), '#fff')]]] }] },

  { id: 'dobroty', nazov: 'Sladké dobroty', popis: 'Aj jedlo sa vie usmievať.', farba: 'koral', lekcie: [
    { id: 'siska', nazov: 'Šiška', t: 1, kroky: [
      ['Nakresli veľký kruh a v ňom malý.', [vyp(E(200, 200, 152) + E(200, 165, 36), '#e9ab66', { eo: 1 }), vyp(vlnka(200, 200, 126, 8, 9) + E(200, 165, 36), '#ff9ec7', { eo: 1 }), p(E(200, 200, 152)), p(E(200, 165, 36))]],
      ['Poleva je vlnitá čiara dokola. Nemusí byť presná!', [p(vlnka(200, 200, 126, 8, 9))]],
      ['Tvárička sa zmestí pod dierku.', [...oci(200, 238, 46), usmev(200, 247), ...lica(200, 262, 74, '#f2568c')]],
      ['Posyp ju farebnou ryžou.', [['M130 130L144 118', '#fff'], ['M196 98L212 104', '#ffe14d'], ['M262 122L272 136', '#7ad7f0'], ['M108 190L112 206', '#ffe14d'], ['M288 182L284 198', '#fff'], ['M160 292L176 298', '#7ad7f0'], ['M232 296L246 288', '#ffe14d']].map(q => p(q[0], 0, { c: q[1], w: 12, obrys: 1 }))]] },
    { id: 'zmrzlina', nazov: 'Zmrzlinka', t: 1, kroky: [
      ['Kopček zmrzliny je guľatý ako klobúk.', [vyp('M105 200C95 120 145 78 200 78C255 78 305 120 295 200C305 225 268 236 252 216C242 240 208 242 195 217C185 242 150 240 140 215C125 235 95 225 105 200Z', '#ffb3d1'), p('M105 200C95 120 145 78 200 78C255 78 305 120 295 200')]],
      ['Dole sa roztápa. Nakresli štyri vlnky.', [p('M105 200C95 225 125 235 140 215C150 240 185 242 195 217C208 242 242 240 252 216C268 236 305 225 295 200')]],
      ['Kornútok je dlhý trojuholník so zaoblenou špičkou.', [p('M124 226L190 356Q200 372 210 356L276 226', '#f3b562', { z: -1 })]],
      ['Krížom-krážom čiary a je z toho oblátka.', [p('M162 236L234 308M138 254L216 344M238 236L166 308M262 254L184 344', 0, { w: 4, c: '#a8632b', z: -.5 })]],
      ['Tvárička a čerešnička navrch.', [...oci(200, 158, 45), usmev(200, 167), ...lica(200, 182, 72, '#f2568c'), p(E(200, 58, 21), '#e8354f'), p('M203 38C206 22 218 14 232 14')]]] },
    { id: 'avokado', nazov: 'Avokádko', t: 1, kroky: [
      ['Avokádo vyzerá ako hruška: hore úzke, dole bucľaté.', [p('M200 38C245 38 266 88 280 138C294 180 326 202 326 254C326 320 268 352 200 352C132 352 74 320 74 254C74 202 106 180 120 138C134 88 155 38 200 38Z', '#5da84e')]],
      ['Dovnútra nakresli rovnaký tvar, len menší.', [p('M200 62C233 62 248 105 259 148C272 190 302 210 302 255C302 304 254 329 200 329C146 329 98 304 98 255C98 210 128 190 141 148C152 105 167 62 200 62Z', '#e6f2a2', { w: 5 })]],
      ['Kôstka je okrúhle bruško.', [p(E(200, 262, 48), '#b0703c'), p('M172 252C174 242 180 234 188 231', 0, { c: '#e5b283' })]],
      ['Tvárička ide nad kôstku.', [...oci(200, 160, 34, 10), usmev(200, 169, 11), ...lica(200, 184, 50, '#ffab8f', 12)]],
      ['Rúčky a nôžky sú len krátke čiarky.', [p('M84 212C62 206 48 192 42 174M316 212C338 206 352 192 358 174'), p('M160 349L158 378L144 382M240 349L242 378L256 382')]]] },
    { id: 'kakao', nazov: 'Kakauko', t: 2, kroky: [
      ['Najprv nakresli sploštený kruh – okraj hrnčeka.', [p(E(180, 160, 112, 30), '#fff')]],
      ['Od okraja veď čiary dole a zaobli dno.', [p('M68 160L84 302Q90 350 138 350L222 350Q270 350 276 302L292 160', '#8ee0c8', { z: -1 })]],
      ['Uško je ako písmeno C naopak. Urob ho dvakrát.', [vyp('M289 188C372 172 376 286 280 282L283 256C338 258 336 210 286 215Z', '#8ee0c8', { z: -2 }), p('M289 188C372 172 376 286 280 282', 0, { z: -2 }), p('M286 215C336 210 338 258 283 256', 0, { z: -2 })]],
      ['V hrnčeku je kakao a dva penové cukríky.', [p(E(180, 162, 90, 19), '#8a5236', { w: 5 }), p('M135 150Q135 144 142 144L164 144Q171 144 171 150L171 164Q171 170 164 170L142 170Q135 170 135 164Z', '#fff', { w: 5 }), p('M186 154Q186 148 193 148L215 148Q222 148 222 154L222 168Q222 174 215 174L193 174Q186 174 186 168Z', '#ffd3e2', { w: 5 })]],
      ['Tvárička na hrnček.', [...oci(180, 250, 46), macUsmev(180, 258, 15), ...lica(180, 275, 72)]],
      ['A stúpa z neho voňavá para.', [p('M140 105C120 85 160 70 140 45M180 98C160 78 200 60 180 32M220 105C200 85 240 70 220 45', 0, { c: '#b79ac9' })]]] },
    { id: 'pizza', nazov: 'Pizzička', t: 2, kroky: [
      ['Okraj pizze je dlhý mäkký vankúšik.', [p('M66 112C54 78 90 58 118 72C170 52 230 52 282 72C310 58 346 78 334 112C328 138 302 136 285 126C230 112 170 112 115 126C98 136 72 138 66 112Z', '#e9a24f')]],
      ['Z neho vedú dve čiary dole do špičky.', [p('M88 118L184 342Q200 368 216 342L312 118', '#ffd866', { z: -1 })]],
      ['Tvárička.', [...oci(200, 214, 38), pusa(200, 224, 13), ...lica(200, 236, 44, '#ff9b6a', 10)]],
      ['Ozdob ju salámou.', [p(E(142, 164, 19), '#ef5a50'), p(E(236, 158, 21), '#ef5a50'), p(E(200, 294, 20), '#ef5a50')]],
      ['Lístky bazalky a hotovo. Dobrú chuť!', [p('M180 166C186 150 202 148 208 156C202 170 190 174 180 166Z', '#5fc46b', { w: 5 }), p('M252 250C248 234 260 224 270 226C274 240 264 252 252 250Z', '#5fc46b', { w: 5 })]]] }] },

  { id: 'zvieratka', nazov: 'Zvieratká', popis: 'Veľká hlava, malé telíčko – to je celé tajomstvo.', farba: 'modra', lekcie: [
    { id: 'macka', nazov: 'Mačička', t: 2, kroky: [
      ['Hlava je veľký, trochu sploštený kruh.', [p(E(200, 165, 108, 86), '#ffc27a')]],
      ['Na vrch dve špicaté ušká.', [p('M110 118L104 48Q106 38 118 46L170 83', '#ffc27a', { z: -1 }), p(Z('M110 118L104 48Q106 38 118 46L170 83'), '#ffc27a', { z: -1 }), vyp('M121 98L119 66L144 84Z', '#ff9fae', { z: -.5 }), vyp(Z('M121 98L119 66L144 84Z'), '#ff9fae', { z: -.5 })]],
      ['Telíčko je menšie ako hlava. Dole ho uzavri.', [p('M145 238C112 270 108 352 142 354L258 354C292 352 288 270 255 238', '#ffc27a', { z: -1 }), vyp(E(200, 300, 38, 44), '#fff1dc', { z: -.5 })]],
      ['Veselý chvostík a dve labky.', [p('M282 330C335 332 352 288 330 262C314 246 292 260 302 278C310 292 302 304 285 302', '#ffc27a', { z: -2 }), p(E(166, 348, 26, 16), '#fff1dc'), p(E(234, 348, 26, 16), '#fff1dc')]],
      ['Očká, noštek a mačací úsmev ako malé w.', [...oci(200, 172, 52, 12), p('M191 182Q200 178 209 182Q206 192 200 193Q194 192 191 182Z', '#ff7d95', { w: 4 }), macUsmev(200, 195, 18)]],
      ['Fúziky a prúžky na čelo.', [...lica(200, 202, 78), p('M80 178L50 172M80 198L52 204M320 178L350 172M320 198L348 204', 0, { w: 5 }), p('M200 82L200 110M176 86L180 106M224 86L220 106', 0, { c: '#d9813a', w: 8 })]]] },
    { id: 'medvedik', nazov: 'Medvedík', t: 2, kroky: [
      ['Veľká okrúhla hlava.', [p(E(200, 160, 112, 94), '#c98d5b')]],
      ['Dve ušká ako polkruhy.', [p('M104 111C66 82 88 40 125 44C150 47 163 66 158 74', '#c98d5b', { z: -1 }), p(Z('M104 111C66 82 88 40 125 44C150 47 163 66 158 74'), '#c98d5b', { z: -1 }), vyp(E(118, 80, 18), '#ffb9a8', { z: -.5 }), vyp(E(282, 80, 18), '#ffb9a8', { z: -.5 })]],
      ['Ňufáčik: ovál, v ňom noštek a úsmev.', [p(E(200, 190, 42, 31), '#fbe3c6', { w: 5 }), p(E(200, 176, 13, 9), INK), macUsmev(200, 194, 15)]],
      ['Očká ďaleko od seba, hneď vedľa ňufáčika.', [...oci(200, 158, 56, 12), ...lica(200, 188, 78, '#ff9f8f')]],
      ['Bacuľaté telíčko.', [p('M138 238C100 270 102 352 148 356L252 356C298 352 300 270 262 238', '#c98d5b', { z: -1 })]],
      ['V labkách drží srdiečko. Komu ho dáš?', [p(srdce(200, 298, 40), '#ff5470'), p(E(148, 300, 19, 16), '#c98d5b'), p(E(252, 300, 19, 16), '#c98d5b')]]] },
    { id: 'velryba', nazov: 'Veľrybka', t: 2, kroky: [
      ['Chrbát je veľký kopec, ktorý sa zvezie dole a zdvihne k chvostu.', [vyp('M42 232C38 140 110 104 178 108C250 112 268 180 303 186C325 188 334 172 335 152L360 154C368 220 330 318 190 326C98 330 46 298 42 232Z', '#5cb8ee'), p('M42 232C38 140 110 104 178 108C250 112 268 180 303 186C325 188 334 172 335 152')]],
      ['Bruško je dlhý oblúk naspäť.', [vyp('M44 250C110 292 235 294 336 246C310 295 255 324 190 326C108 330 56 306 44 250Z', '#e4f6ff'), p('M360 154C368 220 330 318 190 326C98 330 46 298 42 232')]],
      ['Chvost vyzerá ako srdiečko.', [p('M335 152C306 150 288 128 292 98C316 94 338 104 347 122C354 102 374 90 396 94C396 126 382 150 360 154', '#5cb8ee')]],
      ['Oddeľ bruško čiarou a pridaj plutvičku.', [p('M44 250C110 292 235 294 336 246', 0, { w: 5 }), p('M222 256C226 292 262 304 282 286C284 268 274 254 262 246', '#4aa3da')]],
      ['Očká a úsmev sú vpredu.', [...oci(132, 212, 48), usmev(132, 222), ...lica(132, 238, 72)]],
      ['Hop, a už strieka vodička!', [p('M172 90L172 66C168 34 128 34 126 62M172 66C176 34 216 34 218 62', 0, { c: '#4aa3da', w: 9 })]]] },
    { id: 'liska', nazov: 'Líštička', t: 3, kroky: [
      ['Nakresli hlavu aj s ušami jedným ťahom. Brada je do špičky.', [p('M82 60Q92 48 106 60L155 103Q200 92 245 103L294 60Q308 48 318 60C332 118 342 165 326 202C310 242 246 276 216 290Q200 298 184 290C154 276 90 242 74 202C58 165 68 118 82 60Z', '#ff8a4c')]],
      ['Dva oblúky oddelia biele líca.', [vyp('M70 190C132 182 176 214 188 272L186 291C154 276 90 242 74 202Z', '#fff'), vyp(Z('M70 190C132 182 176 214 188 272L186 291C154 276 90 242 74 202Z'), '#fff'), p('M70 190C132 182 176 214 188 272', 0, { w: 5 }), p(Z('M70 190C132 182 176 214 188 272'), 0, { w: 5 })]],
      ['Noštek na špičku a očká.', [p(E(200, 280, 15, 11), INK), ...oci(200, 196, 56, 13)]],
      ['Do ušiek nakresli malé trojuholníky.', [p('M96 118L98 84L124 108', '#6b3b4f', { w: 5 }), p(Z('M96 118L98 84L124 108'), '#6b3b4f', { w: 5 }), ...lica(200, 222, 92)]],
      ['Na zimu jej uviaž teplý šál.', [p('M128 262C104 282 104 318 134 326C176 338 224 338 266 326C296 318 296 282 272 262', '#4bc0b5', { z: -1 }), p('M226 332L232 380L276 372L262 326', '#4bc0b5', { z: -2 }), p('M150 304L146 326M200 312L200 334M250 304L254 324', 0, { w: 5, c: '#fff' })]]] },
    { id: 'jezko', nazov: 'Ježko', t: 2, kroky: [
      ['Pichliače sú cik-cak čiara dokola. Kresli ju ako slniečko.', [p(obly(lucovy(200, 195, 165, 132, 17), .12), '#9a6a4f')]],
      ['Dnu nakresli tvár: hore dva kopčeky, dole oblúk.', [p('M200 172C176 136 96 146 92 216C90 282 142 312 200 312C258 312 310 282 308 216C304 146 224 136 200 172Z', '#ffe2c2')]],
      ['Očká, noštek a úsmev.', [...oci(200, 218, 50, 12), p(E(200, 230, 13, 10), INK), usmev(200, 250, 12)]],
      ['Dole vykúkajú dve labky.', [...lica(200, 248, 78), p(E(150, 350, 28, 15), '#ffe2c2'), p(E(250, 350, 28, 15), '#ffe2c2')]],
      ['Na chrbátiku si nesie jabĺčko.', [p('M262 66C240 50 214 68 220 96C224 118 246 130 262 122C278 130 300 118 304 96C310 68 284 50 262 66Z', '#ff5470'), p('M262 66C262 52 266 42 276 36'), p('M264 52C250 28 232 32 228 38C236 54 252 58 264 52Z', '#5fc46b', { w: 5 })]]] }] },

  { id: 'fantazia', nazov: 'Kúzelný svet', popis: 'Tu už si skúsená kresliarka!', farba: 'fialova', lekcie: [
    { id: 'duch', nazov: 'Dušík', t: 2, kroky: [
      ['Hore oblúk, po bokoch rovné čiary.', [vyp('M85 335L85 190C85 108 135 62 200 62C265 62 315 108 315 190L315 335Q296 362 277 335Q258 312 238 335Q219 362 200 335Q181 312 162 335Q142 362 123 335Q104 312 85 335Z', '#f4efff'), p('M85 335L85 190C85 108 135 62 200 62C265 62 315 108 315 190L315 335')]],
      ['Dole vlniaca sa plachta.', [p('M85 335Q104 312 123 335Q142 362 162 335Q181 312 200 335Q219 362 238 335Q258 312 277 335Q296 362 315 335')]],
      ['Očká a pusinka, ktorá volá „búú“.', [...oci(200, 178, 48, 14), p(E(200, 208, 11, 14), '#e8476f'), ...lica(200, 208, 78)]],
      ['Rúčky, ktoré ťa chcú objať.', [p('M130 252C112 262 108 286 126 288C142 290 154 272 152 258'), p(Z('M130 252C112 262 108 286 126 288C142 290 154 272 152 258'))]],
      ['Ešte mašľu na hlavu.', [p('M250 78C222 48 208 60 212 84C216 108 232 108 250 84', '#ff6f91'), p('M262 78C290 48 304 60 300 84C296 108 280 108 262 84', '#ff6f91'), p(E(256, 81, 12), '#ff9db3')]]] },
    { id: 'kaktus', nazov: 'Kaktusík', t: 2, kroky: [
      ['Okraj kvetináča je dlhý obdĺžnik so zaoblenými rohmi.', [p('M114 235L286 235Q296 235 296 245L296 260Q296 270 286 270L114 270Q104 270 104 260L104 245Q104 235 114 235Z', '#ff9b6a')]],
      ['Pod ním kvetináč, ktorý sa dole zužuje.', [p('M122 270L136 346Q138 358 150 358L250 358Q262 358 264 346L278 270', '#ff8552', { z: -1 })]],
      ['Kaktus rastie hore ako veľký prst.', [p('M138 235L138 130C138 84 168 60 200 60C232 60 262 84 262 130L262 235', '#6cc58a', { z: -1 })]],
      ['Dve rúčky máva na pozdrav.', [p('M138 202C94 204 78 178 78 142C78 118 110 118 110 142C110 160 118 168 138 168', '#6cc58a', { z: -2 }), p('M262 186C306 188 322 162 322 126C322 102 290 102 290 126C290 144 282 152 262 152', '#6cc58a', { z: -2 })]],
      ['Tvárička.', [...oci(200, 158, 34), usmev(200, 167, 11), ...lica(200, 184, 46, '#ff9fae', 12)]],
      ['Kvietok do vlasov a pár pichliačov.', [p(vlnka(200, 58, 24, 6, 5), '#ff8fc0'), p(E(200, 58, 8), '#ffd23f', { w: 4 }), p('M160 112L168 118M232 118L240 112M164 212L172 206M228 206L236 212M200 108L200 118', 0, { w: 5 })]]] },
    { id: 'raketa', nazov: 'Raketka', t: 2, kroky: [
      ['Telo rakety je ako veľká mrkva špičkou hore.', [p('M200 30C262 78 284 165 266 270L134 270C116 165 138 78 200 30Z', '#f4efff')]],
      ['Oddeľ oblúkom špičku.', [vyp('M200 30C226 50 244 78 256 108Q200 128 144 108C156 78 174 50 200 30Z', '#ff5f7e'), p('M144 108Q200 128 256 108')]],
      ['Okrúhle okienko a v ňom tvárička.', [p(E(200, 188, 52), '#a5e3ff'), ...oci(200, 184, 24, 9), usmev(200, 192, 9), ...lica(200, 204, 34, '#ff8fab', 9)]],
      ['Po stranách krídelká.', [p('M130 200C88 222 72 268 84 312L136 270', '#ff5f7e', { z: -1 }), p(Z('M130 200C88 222 72 268 84 312L136 270'), '#ff5f7e', { z: -1 })]],
      ['Tryska a plamene. Tri, dva, jeden…', [p('M162 270L156 294L244 294L238 270', '#b79ac9', { z: -1 }), p('M166 294C152 326 184 340 200 380C216 340 248 326 234 294', '#ffb02e', { z: -2 }), p('M184 296C178 318 194 326 200 344C206 326 222 318 216 296', '#fff0a8', { w: 4, z: -1.5 })]],
      ['Štart! Okolo sú hviezdy.', [p(hviezda(60, 110, 24), '#ffd23f'), p(hviezda(340, 80, 28), '#ffd23f'), p(E(330, 190, 9), '#ffd23f', { w: 4 }), p(E(70, 200, 7), '#ffd23f', { w: 4 })]]] },
    { id: 'dracik', nazov: 'Dráčik', t: 3, kroky: [
      ['Veľká hlava – ako vajíčko na boku.', [p(E(200, 150, 104, 82), '#7fd6a0')]],
      ['Dva rožky a tri hrbolčeky medzi nimi.', [p('M138 84C126 62 128 44 138 34C154 44 166 58 170 73', '#ffe08a', { z: -1 }), p(Z('M138 84C126 62 128 44 138 34C154 44 166 58 170 73'), '#ffe08a', { z: -1 }), p('M176 71C178 44 190 34 200 34C210 34 222 44 224 71', '#ff8f6b', { z: -1 })]],
      ['Telíčko a svetlé bruško.', [p('M150 221C116 255 112 350 148 356L252 356C288 350 284 255 250 221', '#7fd6a0', { z: -1 }), p('M158 354C146 300 164 254 200 254C236 254 254 300 242 354', '#fff3c4', { w: 5, z: -.5 }), p('M156 298Q200 310 244 298M154 328Q200 340 246 328', 0, { w: 4, z: -.4 })]],
      ['Krídla ako netopier.', [p('M130 258C92 226 56 226 30 246C50 256 54 272 48 290C70 280 86 288 90 306C100 292 110 288 122 294', '#ff8f6b', { z: -2 }), p(Z('M130 258C92 226 56 226 30 246C50 256 54 272 48 290C70 280 86 288 90 306C100 292 110 288 122 294'), '#ff8f6b', { z: -2 })]],
      ['Očká, nozdry a úsmev.', [...oci(200, 146, 54, 13), p('M190 160L190 163M210 160L210 163', 0, { w: 7 }), usmev(200, 178, 16), ...lica(200, 178, 76)]],
      ['Labky a chvostík so srdiečkom.', [p(E(158, 352, 28, 16), '#7fd6a0'), p(E(242, 352, 28, 16), '#7fd6a0'), p('M272 354C330 368 362 344 354 318L334 322C334 336 310 342 282 326', '#7fd6a0', { z: -2 }), p(srdce(344, 308, 20), '#ff8f6b')]]] },
    { id: 'jednorozec', nazov: 'Jednorožec', t: 3, kroky: [
      ['Hlava je veľký ovál.', [p(E(200, 185, 106, 90), '#fff')]],
      ['Uprostred roh a na ňom prúžky.', [p('M176 97L196 22Q200 14 204 22L224 97', '#ffd23f', { z: -1 }), p('M185 66L212 54M179 88L219 72', 0, { w: 5, z: -.9 })]],
      ['Vedľa rohu dve ušká.', [p('M118 128C94 96 98 62 110 52C138 56 160 78 165 100', '#fff', { z: -1 }), p(Z('M118 128C94 96 98 62 110 52C138 56 160 78 165 100'), '#fff', { z: -1 }), vyp('M122 108C112 92 112 78 116 70C130 74 142 84 146 96Z', '#ffb3d1', { z: -.5 }), vyp(Z('M122 108C112 92 112 78 116 70C130 74 142 84 146 96Z'), '#ffb3d1', { z: -.5 })]],
      ['Hriva je ako mráčik po boku a ofina na čelo.', [p('M108 138C66 132 44 172 66 200C38 218 44 262 76 266C76 296 116 306 136 282', '#c59bff', { z: -2 }), p('M200 96C160 96 128 116 124 150C150 152 176 140 188 122C196 140 222 150 246 144C246 116 228 98 200 96Z', '#ff9ec7')]],
      ['Zasnívané zavreté oči s mihalnicami.', [...zav(200, 190, 54, 16), p('M129 196L120 204M144 203L141 214M271 196L280 204M256 203L259 214', 0, { w: 5 })]],
      ['Dve bodky sú ňufáčik a pod nimi je úsmev.', [p('M188 222L188 225M212 222L212 225', 0, { w: 7 }), usmev(200, 236, 13), ...lica(200, 222, 78)]],
      ['Telíčko, kopýtka a modrý chvost.', [p('M146 263C122 290 120 352 146 356L254 356C280 352 278 290 254 263', '#fff', { z: -1 }), p('M148 356L150 336L190 336L192 356M208 356L210 336L250 336L252 356', '#c59bff', { z: -.5, w: 5 }), p('M272 326C300 352 350 340 350 300C350 276 326 268 312 280C318 296 302 312 276 302', '#7ad7f0', { z: -2 })]]] }] }
];
const LEKCIE = KAPITOLY.flatMap(k => k.lekcie.map(l => ({ ...l, kap: k })));

/* --- vykreslenie do SVG --- */
const cesta = (q, farebne, guide) => {
  const w = q.w || 7, sp = 'stroke-linecap="round" stroke-linejoin="round"';
  if (guide) return q.pomoc || q.cerv ? '' : `<path d="${q.d}" fill="none" ${sp}/>`;
  if (q.pomoc) return `<path d="${q.d}" fill="${farebne ? q.f : '#fff'}"${q.eo ? ' fill-rule="evenodd"' : ''}/>`;
  if (q.cerv) return farebne ? `<path d="${q.d}" fill="${q.f}" opacity=".75"/>` : '';
  if (q.oko) { const [x, y, r] = q.oko; return `<path d="${q.d}" fill="${INK}"/><circle cx="${x + r * .3}" cy="${y - r * .42}" r="${r * .36}" fill="#fff"/><circle cx="${x - r * .32}" cy="${y + r * .42}" r="${r * .18}" fill="#fff"/>`; }
  const pod = q.obrys ? `<path d="${q.d}" fill="none" stroke="${INK}" stroke-width="${w + 7}" ${sp}/>` : '';
  return `${pod}<path d="${q.d}" fill="${q.f ? (farebne || q.f === INK ? q.f : '#fff') : 'none'}" stroke="${farebne && q.c || (q.obrys ? '#fff' : INK)}" stroke-width="${w}" ${sp}/>`;
};
const prvky = (l, po = 99) => l.kroky.slice(0, po).flatMap(k => k[1]).map((q, i) => ({ q, i })).sort((a, b) => (a.q.z || 0) - (b.q.z || 0) || a.i - b.i).map(a => a.q);
// hotový obrázok; nálepka = biely okraj ako vystrihnutá samolepka
const obrazok = (l, { farebne = true, nalepka = false, po = 99 } = {}) => {
  const s = prvky(l, po);
  const okraj = nalepka ? `<g class="okraj">${s.filter(q => !q.cerv).map(q => `<path d="${q.d}" fill="${q.f || q.oko ? '#fff' : 'none'}" stroke="#fff" stroke-width="${(q.pomoc ? 0 : q.w || 7) + 22}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</g>` : '';
  return `<svg viewBox="0 0 400 400" aria-hidden="true">${okraj}${s.map(q => cesta(q, farebne)).join('')}</svg>`;
};
