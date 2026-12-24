// Názvy tónov a tónin; slovenské H/B alebo medzinárodné B/B♭.
import { signature } from './midi.js';
const SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'];
const FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B', 'H'];
const intl = n => n === 'H' ? 'B' : n === 'B' ? 'B♭' : n;
export const tone = (p, key, style) => { const n = (signature(key) < 0 ? FL : SH)[p % 12]; return style === 'b' ? intl(n) : n; };
export const toneOct = (p, key, style) => tone(p, key, style) + (Math.floor(p / 12) - 1);
export const keyName = (k, style) => { const n = tone(k % 12, k, style); return k < 12 ? `${n} dur` : `${n.toLowerCase()} mol`; };
