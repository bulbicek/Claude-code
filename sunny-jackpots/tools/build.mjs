// Zabalí celú hru do jedného HTML súboru, ktorý sa dá otvoriť aj bez servera a bez internetu:
//   node tools/build.mjs   ->  dist/sunny-jackpots.html
import { readFileSync as rd, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), txt = f => rd(new URL(f, root), 'utf8');
const data = n => `data:${n.endsWith('.woff2') ? 'font/woff2' : 'image/webp'};base64,${rd(new URL('assets/' + n, root)).toString('base64')}`;
const inline = s => s.replace(/assets\/([\w.-]+\.(?:webp|woff2))/g, (_, n) => data(n));

// Každý modul sa zmení na funkciu, ktorá vráti svoje exporty. Poradie je podľa závislostí.
const mod = name => {
  const names = []; let s = txt(`js/${name}.js`);
  s = s.replace(/^import \* as (\w+) from '\.\/(\w+)\.js';$/gm, 'const $1 = M.$2;').replace(/^import (\{[^}]+\}) from '\.\/(\w+)\.js';$/gm, 'const $1 = M.$2;');
  s = s.replace(/^export (const|function|class) (\w+)/gm, (_, k, n) => (names.push(n), `${k} ${n}`));
  if (/^\s*(import|export)\b/m.test(s)) throw new Error('neznámy import/export v ' + name);
  return `M.${name} = (() => {\n${s}\nreturn { ${names.join(', ')} };\n})();\n`;
};
const js = ['engine', 'i18n', 'audio', 'coins', 'gl', 'scene', 'main'].map(mod).join('\n').replace(/<\/script/g, '<\\/script');
// Písma a symboly sú už v CSS, obrázky pre skript idú do SUNNY_ASSETS.
const pics = Object.fromEntries(readdirSync(new URL('assets/', root)).filter(n => n.endsWith('.webp') && n !== 'logo.webp').map(n => [n, data(n)]));
let html = txt('index.html');
const put = (a, b) => { if (html.split(a).length !== 2) throw new Error('chýba: ' + a); html = html.replace(a, () => b); };
put('<link rel="stylesheet" href="style.css">', `<style>\n${inline(txt('style.css'))}</style>`);
put('<script type="module" src="js/main.js" onerror="loadFailed()"></script>', `<script>\nwindow.SUNNY_ASSETS = ${JSON.stringify(pics)};\n</script>\n<script>\n(() => {\nconst M = {};\n${js}})();\n</script>`);
html = html.replace(/(href|src)="assets\/([\w.-]+)"/g, (_, a, n) => `${a}="${data(n)}"`);
if (/["'(]assets\/[\w-]+\.(webp|woff2)/.test(html)) throw new Error('zostal odkaz na súbor');
mkdirSync(new URL('dist/', root), { recursive: true }); writeFileSync(new URL('dist/sunny-jackpots.html', root), html);
console.log(`dist/sunny-jackpots.html ${(html.length / 1048576).toFixed(2)} MB`);
