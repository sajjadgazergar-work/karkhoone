// Keeps the project itself on, so the user can open it and try it. A finished folder is served as it is; a program is started
// with its own command and watched. Every project gets its own port, so a project can never pass as the factory's page.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { hostOf, ownerOf } from './door.mjs';
import { Refuse, change, ids, read } from './state.mjs';

const FIRST = Number(process.env.KARKHOONE_FIRST_PORT || 4760), HOW_MANY = 100, PATIENCE = 90_000, QUIET = 30 * 60_000;
const nap = ms => new Promise(r => setTimeout(r, ms));
const answers = (port, host) => new Promise(ok => { const s = net.connect({ port, host }); s.setTimeout(700, () => { s.destroy(); ok(false); }); s.once('connect', () => { s.destroy(); ok(true); }).once('error', () => ok(false)); });
/** Some programs listen on 127.0.0.1, some on ::1. */
export const taken = async port => (await Promise.all([answers(port, '127.0.0.1'), answers(port, '::1')])).some(Boolean);

const KIND = { html: 'text/html', htm: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', map: 'application/json', txt: 'text/plain', md: 'text/plain', xml: 'application/xml', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', pdf: 'application/pdf', wasm: 'application/wasm' };
const typeOf = f => { const t = KIND[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream'; return /^text|javascript|json|xml/.test(t) ? `${t}; charset=utf-8` : t; };

/** A folder on its own port: only for the owner's programs, nothing hidden, nothing outside the folder. */
function shelf(root, port) {
  root = fs.realpathSync(root); const within = f => { try { const real = fs.realpathSync(f), st = fs.statSync(real); return real === root || real.startsWith(root + path.sep) ? { real, st } : null; } catch { return null; } };
  return http.createServer((req, res) => {
    const no = (code, text) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text); };
    if (process.platform === 'linux' && (req.socket.owner ??= ownerOf(req.socket.remotePort, port)) !== process.getuid() || !['localhost', '127.0.0.1'].includes(hostOf(req.headers.host || ''))) return no(403, 'این صفحه فقط از کارخونه باز می‌شه.');
    if (!['GET', 'HEAD'].includes(req.method)) return no(405, '');
    let url, want; try { url = new URL(req.url, 'http://localhost'); want = decodeURIComponent(url.pathname); } catch { return no(400, ''); }
    if (want.split(/[\\/]/).some(p => p.startsWith('.') && p !== '.well-known')) return no(404, 'پیدا نشد');
    const at = path.join(root, path.normalize(`/${want}`)); let f = within(at);
    if (f?.st.isDirectory()) { if (!want.endsWith('/')) { res.writeHead(302, { location: `${encodeURI(want)}/${url.search}` }); return res.end(); } f = within(path.join(at, 'index.html')); }
    if (!f && !path.extname(want)) f = within(`${at.replace(/\/$/, '')}.html`) || within(path.join(root, 'index.html')); // addresses that a one-page app makes up itself
    if (!f?.st.isFile()) return no(404, 'پیدا نشد');
    const size = f.st.size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), from = m && (m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))), to = m && Math.min(size - 1, m[1] && m[2] ? Number(m[2]) : size - 1), some = m && (m[1] || m[2]) && from <= to;
    res.writeHead(some ? 206 : 200, { 'content-type': typeOf(f.real), 'content-length': some ? to - from + 1 : size, 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(some ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) });
    if (req.method === 'HEAD' || !size) return res.end(); fs.createReadStream(f.real, some ? { start: from, end: to } : {}).on('error', () => res.destroy()).pipe(res);
  });
}

export class Runner {
  constructor(changed) { this.changed = changed; this.on = new Map(); this.line = Promise.resolve(); }
  /** What the page shows. `state`: up, starting, off, failed. */
  status(id, s = read(id)) {
    const l = s.live; if (!l) return null; if (l.kind === 'url') return { kind: 'url', state: 'up', url: l.url, at: l.at };
    const r = this.on.get(id), state = r?.state || 'off';
    return { kind: l.kind, state, url: r?.port ? `http://localhost:${r.port}${l.path}` : null, at: r?.at || l.at, why: r?.why, tail: state === 'failed' ? r.tail.slice(-30).join('\n') : undefined };
  }
  /** Turn it on (or do nothing when it already is). Resolves when it answers, or when it is clear that it won't. */
  async start(id, { again = false } = {}) {
    const s = read(id), l = s.live; if (!l) throw new Refuse('هنوز چیزی برای روشن کردن نیست.'); if (l.kind === 'url') return this.status(id, s);
    const key = JSON.stringify([l.kind, l.dir, l.cmd, s.path]), was = this.on.get(id);
    if (was && !again && was.key === key && ['up', 'starting'].includes(was.state)) { was.seen = Date.now(); await was.ready; return this.status(id); }
    const r = { key, state: 'starting', at: Date.now(), seen: Date.now(), tail: [], port: null }; this.on.set(id, r); this.changed(id); // known at once: whoever asks next joins this start
    r.ready = (async () => { try { if (was) { was.over = true; await this.kill(was); if (r.over) return; } const turn = this.line.catch(() => {}).then(() => this.portFor(id, s)); this.line = turn; r.port = await turn; if (r.over) return; await (l.kind === 'folder' ? this.serve(r, path.join(s.path, l.dir)) : this.launch(r, s, l, id)); if (!r.over) r.state = 'up'; } catch (e) { if (!r.over) { r.state = 'failed'; r.why = e.message; this.kill(r); } } finally { if (!r.over) { r.at = Date.now(); this.changed(id); } } })();
    await r.ready; return this.status(id);
  }
  /** The same port every time, so what a site keeps in the browser survives. */
  async portFor(id, s) {
    if (s.port && !(await taken(s.port))) return s.port; const others = new Set(ids().filter(x => x !== id).map(x => read(x).port));
    for (let p = FIRST; p < FIRST + HOW_MANY; p++) if (!others.has(p) && !(await taken(p))) { change(id, 'system', st => { st.port = p; }); return p; }
    throw new Error('جای خالی برای نسخهٔ زنده پیدا نشد.');
  }
  serve(r, dir) { return new Promise((ok, no) => { r.server = shelf(dir, r.port); r.server.once('error', no); r.server.listen(r.port, '127.0.0.1', ok); }); }
  async launch(r, s, l, id) {
    const p = r.child = spawn('bash', ['-lc', l.cmd.replaceAll('{port}', r.port)], { cwd: s.path, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(r.port), BROWSER: 'none', NO_COLOR: '1' } });
    const hear = d => { for (const x of String(d).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').split(/\r?\n|\r/)) if (x.trim()) r.tail.push(x.trimEnd().slice(0, 300)); r.tail.splice(0, r.tail.length - 60); }; p.stdout.on('data', hear); p.stderr.on('data', hear);
    let gone = null; p.once('error', e => { gone = e.message; }); p.once('exit', (code, sig) => { gone = `ended with ${sig || `code ${code}`}`; if (r.state === 'up' && !r.over) { Object.assign(r, { state: 'failed', why: 'روشن بود، ولی خودش خاموش شد.', at: Date.now() }); this.changed(id); } });
    for (const t0 = Date.now(); Date.now() - t0 < PATIENCE;) {
      if (r.over) return; if (gone) throw new Error('روشن نشد.'); if (await taken(r.port)) return;
      const said = Date.now() - t0 > 6000 && r.tail.join('\n').match(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d+)/); if (said && await taken(+said[1])) { r.port = +said[1]; return; } // it chose its own port
      await nap(250);
    }
    throw new Error('یه دقیقه و نیم صبر کردم، ولی بالا نیومد.');
  }
  kill(r) { if (r.server) { r.server.close(); r.server.closeAllConnections(); } const p = r.child; if (!p?.pid) return Promise.resolve(); const hit = sig => { try { process.kill(-p.pid, sig); return true; } catch { return false; } }; if (!hit('SIGTERM')) return Promise.resolve(); return (async () => { for (let i = 0; i < 16; i++) { await nap(250); if (!hit(0)) return; } hit('SIGKILL'); })(); }
  async stop(id, quiet = false) { const r = this.on.get(id); if (!r) return; r.over = true; this.on.delete(id); if (!quiet) this.changed(id); await this.kill(r); }
  /** Somebody is looking at the project, or the team is at work on it. */
  look(id) { const r = this.on.get(id); if (r) r.seen = Date.now(); }
  /** A program nobody has looked at for half an hour goes to sleep; opening the result wakes it. */
  tidy(now = Date.now()) { for (const [id, r] of this.on) if (r.child && r.state === 'up' && now - r.seen > QUIET) this.stop(id); }
  /** A served folder costs nothing, so it is simply always on. */
  shelves() { for (const id of ids()) try { if (read(id).live?.kind === 'folder' && !this.on.has(id)) this.start(id).catch(() => {}); } catch {} }
  close() { for (const [id, r] of this.on) { r.over = true; this.on.delete(id); if (r.child?.pid) try { process.kill(-r.child.pid, 'SIGTERM'); } catch {} } }
}
