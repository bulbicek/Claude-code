// Jedno rozhranie pre Android aplikáciu (window.HM z MainActivity.java) aj pre obyčajný prehliadač.
import { fromWav, toWav } from './midi.js';

const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
const pcm = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Float32Array.from(new Int16Array(u.buffer), v => v / 32768); };

function androidPlatform(HM) {
  return {
    native: true,
    list: async () => JSON.parse(HM.list()),               // [{id, audio, meta|null}]
    save: async meta => { if (!HM.save(meta.id, JSON.stringify(meta))) throw new Error('save'); },
    remove: async id => HM.remove(id),
    audio: async id => { const r = await fetch(`/ideas/${id}.wav`); if (!r.ok) throw new Error('audio'); return fromWav(await r.arrayBuffer()); },
    start: async () => HM.start(),
    stop: async () => HM.stop(),
    status: () => JSON.parse(HM.status()),                 // {id|null, ms}
    live: () => { const { rate, data } = JSON.parse(HM.live()); return { rate, x: pcm(data) }; },
    share: async files => HM.share(JSON.stringify(files.map(f => ({ name: f.name, mime: f.mime, id: f.id, data: f.id ? undefined : b64(f.bytes) })))),
    download: async f => HM.download(f.name, f.mime, b64(f.bytes)),
    copy: async t => HM.copy(t),
    bars: (top, bottom, dark) => HM.bars(top, bottom, dark),
  };
}

function webPlatform(emit) {
  const db = new Promise((ok, no) => {
    const r = indexedDB.open('hmkac', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('wav'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const run = async (store, mode, fn) => {
    const tx = (await db).transaction(store, mode), rq = fn(tx.objectStore(store));
    return new Promise((ok, no) => { tx.oncomplete = () => ok(rq.result); tx.onerror = tx.onabort = () => no(tx.error); });
  };
  let cur = null;
  const wav = async id => run('wav', 'readonly', s => s.get(id));
  const save = (bytes, name, mime) => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([bytes], { type: mime })), download: name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  return {
    native: false,
    async list() {
      const metas = new Map((await run('meta', 'readonly', s => s.getAll())).map(m => [m.id, m]));
      const ids = await run('wav', 'readonly', s => s.getAllKeys());
      return [...new Set([...metas.keys(), ...ids])].map(id => ({ id, audio: ids.includes(id), meta: metas.get(id) || null }));
    },
    save: meta => run('meta', 'readwrite', s => s.put(meta)),
    async remove(id) { await run('meta', 'readwrite', s => s.delete(id)); await run('wav', 'readwrite', s => s.delete(id)); },
    audio: async id => fromWav(await wav(id)),
    async start() {
      if (cur) return;
      cur = { id: null };
      let stream, ctx;
      try {
        // spracovanie na hovory by hmkanie považovalo za šum a potlačilo ho
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        ctx = new AudioContext();
        await ctx.audioWorklet.addModule('js/worklet.js');
      } catch (e) { stream?.getTracks().forEach(t => t.stop()); ctx?.close(); cur = null; emit(e.name === 'NotAllowedError' ? 'denied' : 'error'); return; }
      const src = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, 'tap'), an = ctx.createAnalyser(), chunks = [];
      an.fftSize = 8192; tap.port.onmessage = e => chunks.push(e.data);
      src.connect(an); src.connect(tap); tap.connect(ctx.destination);
      const d = new Date(), p = n => String(n).padStart(2, '0');
      const id = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
      cur = { id, stream, ctx, an, chunks, at: Date.now(), lock: await navigator.wakeLock?.request('screen').catch(() => null) };
      emit('started');
    },
    async stop() {
      const c = cur; if (!c?.id) return;
      cur = null;
      c.stream.getTracks().forEach(t => t.stop()); c.lock?.release();
      const all = new Int16Array(c.chunks.reduce((n, x) => n + x.length, 0));
      let o = 0; for (const x of c.chunks) { all.set(x, o); o += x.length; }
      try { await run('wav', 'readwrite', s => s.put(toWav(all, c.ctx.sampleRate), c.id)); emit('stopped', c.id); } catch { emit('error'); }
      c.ctx.close();
    },
    status: () => ({ id: cur?.id || null, ms: cur?.id ? Date.now() - cur.at : 0 }),
    live() { const x = new Float32Array(cur.an.fftSize); cur.an.getFloatTimeDomainData(x); return { rate: cur.ctx.sampleRate, x }; },
    async share(files) {
      const list = await Promise.all(files.map(async f => new File([f.id ? await wav(f.id) : f.bytes], f.name, { type: f.mime })));
      if (navigator.canShare?.({ files: list })) { try { await navigator.share({ files: list }); } catch (e) { if (e.name !== 'AbortError') throw e; } } else for (const f of list) save(f, f.name, f.type);
    },
    download: async f => { save(f.bytes, f.name, f.mime); return true; },
    copy: t => navigator.clipboard.writeText(t),
    bars() {},
  };
}
/** emit(udalosť, id): started | stopped | denied | error */
export function createPlatform(emit) {
  window.hmkacEvent = emit;
  return window.HM ? androidPlatform(window.HM) : webPlatform(emit);
}
