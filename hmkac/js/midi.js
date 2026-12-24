// Zápis štandardného MIDI súboru (formát 0) a WAV.
const PPQ = 480;
const vlq = n => { const b = [n & 127]; while (n >>= 7) b.unshift((n & 127) | 128); return b; };
const str = s => [...new TextEncoder().encode(s)];
// počet krížikov (+) / béčok (−) pre durové tóniny od C
const SHARPS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
export const signature = key => SHARPS[key < 12 ? key : (key - 12 + 3) % 12];

/** @param notes [{t, d, p, v}] v sekundách */
export function toMidi(notes, { bpm, key, name = '' }) {
  const tick = s => Math.round(s * bpm / 60 * PPQ), ev = [];
  for (const q of notes) {
    const on = tick(q.t), off = Math.max(on + 1, tick(q.t + q.d));
    ev.push([on, 1, [0x90, q.p, q.v]], [off, 0, [0x80, q.p, 0]]);
  }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);   // vypnutie pred zapnutím
  const us = Math.round(6e7 / bpm), title = str(name);
  const data = [
    0, 0xff, 0x03, ...vlq(title.length), ...title,
    0, 0xff, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255,
    0, 0xff, 0x58, 4, 4, 2, 24, 8,
    0, 0xff, 0x59, 2, signature(key) & 255, key < 12 ? 0 : 1,
    0, 0xc0, 0,
  ];
  let last = 0;
  for (const [at, , bytes] of ev) { data.push(...vlq(at - last), ...bytes); last = at; }
  data.push(0, 0xff, 0x2f, 0);
  const n = data.length;
  return new Uint8Array([
    ...str('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, PPQ >> 8, PPQ & 255,
    ...str('MTrk'), n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255, ...data,
  ]);
}

export function toWav(pcm16, rate) {
  const b = new ArrayBuffer(44 + pcm16.length * 2), v = new DataView(b);
  const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + pcm16.length * 2, true); s(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  s(36, 'data'); v.setUint32(40, pcm16.length * 2, true);
  new Int16Array(b, 44).set(pcm16);
  return b;
}

/** Číta mono 16-bit WAV s 44-bajtovou hlavičkou. Dĺžku berie zo súboru, nie z hlavičky:
 *  prežije to aj nahrávka, pri ktorej sa vybil telefón. */
export function fromWav(buf) {
  if (buf.byteLength < 46) return { rate: 22050, x: new Float32Array(0) };
  const rate = new DataView(buf).getUint32(24, true) || 22050;
  const p = new Int16Array(buf, 44, (buf.byteLength - 44) >> 1), x = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) x[i] = p[i] / 32768;
  return { rate, x };
}
