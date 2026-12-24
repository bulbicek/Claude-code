import test from 'node:test';
import assert from 'node:assert/strict';
import { hum, melody } from './synth.js';
import { transcribe, arrange, detectKey } from '../js/transcribe.js';
import { toMidi, toWav, fromWav } from '../js/midi.js';

const TWINKLE = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60], TB = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2];
const pitches = r => r.notes.map(n => n.p);
const cases = {
  'hlboký hlas (–12)': [-12, {}], 'stredný hlas': [0, {}], 'vysoký hlas (+12)': [12, {}],
  'rozladené o 35 centov': [0, { detune: 0.35 }],
  'silné vibrato': [0, { vib: 0.45 }],
  'šum a vietor na ulici': [0, { noise: 0.025, rumble: 1.2 }],
  'pískanie': [24, { harm: [1, 0.03], vib: 0.1 }],
  'mikrofón 48 kHz': [0, { rate: 48000 }],
};
for (const [name, [shift, opt]] of Object.entries(cases)) {
  test(name, async () => {
    const want = TWINKLE.map(p => p + shift);
    const r = await transcribe(hum(melody(want, TB), opt), opt.rate || 22050);
    assert.deepEqual(pitches(r), want);
    assert.equal(r.key, 0);
    assert.ok(Math.abs(r.bpm - 100) <= 3, `tempo ${r.bpm}`);
    const q = arrange(r.notes, { bpm: r.bpm, grid: 2, snap: false, key: 0, shift: 0 });
    let t = 0; const beats = TB.map(b => { const a = t; t += b; return a; });
    assert.deepEqual(q.map(n => Math.round(n.t * r.bpm / 60 * 100) / 100), beats);
  });
}
test('legato bez medzier medzi tónmi', async () => {
  const want = [62, 64, 65, 69, 67, 64, 62];
  assert.deepEqual(pitches(await transcribe(hum(melody(want, [1, 1, 1, 1, 1, 1, 2], 100, 0)), 22050)), want);
});
test('rýchle šestnástiny', async () => {
  const want = [60, 62, 64, 65, 67, 65, 64, 62, 60];
  assert.deepEqual(pitches(await transcribe(hum(melody(want, want.map(() => 0.25), 100, 0.02), { glide: 0.02, vib: 0 }), 22050)), want);
});
test('ticho a samotný šum nedajú žiadne noty', async () => {
  assert.equal((await transcribe(new Float32Array(44100), 22050)).notes.length, 0);
  assert.equal((await transcribe(new Float32Array(0), 22050)).notes.length, 0);
  assert.equal((await transcribe(Float32Array.from({ length: 66150 }, () => (Math.random() - 0.5) * 0.1), 22050)).notes.length, 0);
});
test('doladenie do tóniny a oktáva', () => {
  const n = [60, 61, 64, 66].map((p, i) => ({ t: 5 + i, d: 1, p, v: 90 }));
  const out = arrange(n, { bpm: 60, grid: 0, snap: true, key: 0, shift: 1 });
  assert.deepEqual(out.map(q => q.p), [72, 72, 76, 77]);
  assert.equal(out[0].t, 0);
});
test('a mol', () => assert.equal(detectKey([57, 60, 64, 62, 60, 59, 57, 56, 57].map((p, i) => ({ t: i, d: 0.5, p, v: 90 }))), 21));
test('MIDI a WAV súbor', () => {
  const m = toMidi([{ t: 0, d: 0.5, p: 60, v: 100 }, { t: 0.5, d: 0.5, p: 60, v: 90 }], { bpm: 120, key: 21, name: 'Nápad č. 1' });
  const len = new DataView(m.buffer).getUint32(18);
  assert.equal(len, m.length - 22);
  const hex = Buffer.from(m).toString('hex');
  assert.ok(hex.includes('00903c64' + '8360803c00' + '00903c5a'));   // koniec prvej noty pred začiatkom druhej
  const w = fromWav(toWav(Int16Array.from([0, 16384, -32768]), 44100));
  assert.equal(w.rate, 44100); assert.deepEqual([...w.x], [0, 0.5, -1]);
});
