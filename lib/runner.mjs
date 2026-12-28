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
/** Nobody answers there, and it can really be opened: a port can also be busy without answering, as the near end of somebody's connection. */
const free = async port => !(await taken(port)) && new Promise(ok => { const s = net.createServer().once('error', () => ok(false)).listen(port, '127.0.0.1', () => s.close(() => ok(true))); });

const KIND = { html: 'text/html', htm: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', map: 'application/json', txt: 'text/plain', md: 'text/plain', xml: 'application/xml', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', pdf: 'application/pdf', wasm: 'application/wasm' };
const typeOf = f => { const t = KIND[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream'; return /^text|javascript|json|xml/.test(t) ? `${t}; charset=utf-8` : t; };

const mayEnter = (req, port) => (process.platform !== 'linux' || (req.socket.owner ??= ownerOf(req.socket.remotePort, port)) === process.getuid()) && ['localhost', '127.0.0.1'].includes(hostOf(req.headers.host || ''));
const listen = (server, port) => new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
const shut = h => h.has('x-frame-options') || /frame-ancestors/i.test(h.get('content-security-policy') || '');
/** Many sites forbid being shown inside another page. That rule protects their visitors, but here the owner looks at their own site.
 *  So a thin door beside the running program passes everything on and leaves out that one rule. The site itself stays as it is,
 *  and hears its own address, because some sites answer to nothing else. */
function door(to, port) {
  const its = v => String(v).replaceAll(`localhost:${port}`, `localhost:${to}`).replaceAll(`127.0.0.1:${port}`, `localhost:${to}`), ours = v => String(v).replaceAll(`localhost:${to}`, `localhost:${port}`), OWN = /^(host|origin|referer)$/i;
  const open = h => { const out = { ...h }; delete out['x-frame-options']; const k = 'content-security-policy'; if (out[k]) out[k] = String(out[k]).replace(/\bframe-ancestors[^;,]*;?\s*/gi, ''); if (out.location) out.location = ours(out.location); return out; };
  const server = http.createServer((req, res) => {
    if (!mayEnter(req, port)) { res.writeHead(403); return res.end(); }
    const on = http.request({ host: 'localhost', port: to, path: req.url, method: req.method, headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, OWN.test(k) ? its(v) : v])) }, r => { res.writeHead(r.statusCode, r.statusMessage, open(r.headers)); r.on('error', () => res.destroy()).pipe(res); });
    on.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); }); res.on('close', () => on.destroy()); req.pipe(on);
  });
  server.on('upgrade', (req, a, head) => { // live reload and chats talk over the same line
    if (!mayEnter(req, port)) return a.destroy(); const b = net.connect({ host: 'localhost', port: to }, () => { b.write(`${req.method} ${req.url} HTTP/1.1\r\n${req.rawHeaders.map((x, i, all) => i % 2 ? `${OWN.test(all[i - 1]) ? its(x) : x}\r\n` : `${x}: `).join('')}\r\n`); b.write(head); a.pipe(b).pipe(a); }); for (const [x, y] of [[a, b], [b, a]]) x.on('error', () => y.destroy()).on('close', () => y.destroy());
  });
  return listen(server, port);
}

/** A folder on its own port: only for the owner's programs, nothing hidden, nothing outside the folder. */
function shelf(root, port) {
  root = fs.realpathSync(root); const within = f => { try { const real = fs.realpathSync(f), st = fs.statSync(real); return real === root || real.startsWith(root + path.sep) ? { real, st } : null; } catch { return null; } };
  return http.createServer((req, res) => {
    const no = (code, text) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text); };
    if (!mayEnter(req, port)) return no(403, 'این صفحه فقط از کارخونه باز می‌شه.');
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
  constructor(changed) { this.changed = changed; this.on = new Map(); this.away = new Map(); this.line = Promise.resolve(); }
  /** What the page shows. `state`: up, starting, off, failed. */
  status(id, s = read(id)) {
    const l = s.live; if (!l) return null; if (l.kind === 'url') return { kind: 'url', state: 'up', url: l.url, at: l.at, shut: this.outside(id, l.url) };
    const r = this.on.get(id), state = r?.state || 'off';
    return { kind: l.kind, state, url: r?.port ? `http://localhost:${r.port}${l.path}` : null, inside: r?.inside ? `http://localhost:${r.inside}${l.path}` : undefined, at: r?.at || l.at, why: r?.why, tail: state === 'failed' ? r.tail.slice(-30).join('\n') : undefined };
  }
  /** An address elsewhere that may not be shown inside this page: then the page offers to open it by itself. */
  outside(id, url) { const w = this.away.get(id); if (w?.url === url) return w.shut; const now = { url, shut: false }; this.away.set(id, now); fetch(url, { signal: AbortSignal.timeout(8000) }).then(r => { r.body?.cancel(); if (shut(r.headers)) { now.shut = true; this.changed(id); } }).catch(() => {}); return false; }
  /** Turn it on (or do nothing when it already is). Resolves when it answers, or when it is clear that it won't. */
  async start(id, { again = false } = {}) {
    const s = read(id), l = s.live; if (!l) throw new Refuse('هنوز چیزی برای روشن کردن نیست.'); if (l.kind === 'url') return this.status(id, s);
    const key = JSON.stringify([l.kind, l.dir, l.cmd, s.path]), was = this.on.get(id);
    if (was && !again && was.key === key && ['up', 'starting'].includes(was.state)) { was.seen = Date.now(); await was.ready; return this.status(id); }
    const r = { key, state: 'starting', at: Date.now(), seen: Date.now(), tail: [], port: null }; this.on.set(id, r); this.changed(id); // known at once: whoever asks next joins this start
    r.ready = (async () => { try { if (was) { was.over = true; await this.kill(was); if (r.over) return; } const turn = this.line.catch(() => {}).then(() => this.portFor(id, s)); this.line = turn; r.port = await turn; if (r.over) return; if (l.kind === 'folder') r.server = await listen(shelf(path.join(s.path, l.dir), r.port), r.port); else { await this.launch(r, s, l, id); if (!r.over) await this.allow(r, l, id); } if (r.over) return void this.kill(r); r.state = 'up'; } catch (e) { if (!r.over) { r.state = 'failed'; r.why = e.message; this.kill(r); } } finally { if (!r.over) { r.at = Date.now(); this.changed(id); } } })();
    await r.ready; return this.status(id);
  }
  /** The same port every time, so what a site keeps in the browser survives. */
  async portFor(id, s, key = 'port') {
    if (s[key] && await free(s[key])) return s[key]; const others = new Set(ids().map(read).flatMap(x => [x.port, x.inside]));
    for (let p = FIRST; p < FIRST + HOW_MANY; p++) if (!others.has(p) && await free(p)) { change(id, 'system', st => { st[key] = p; }); return p; }
    throw new Error('جای خالی برای نسخهٔ زنده پیدا نشد.');
  }
  /** Does the site let itself be shown inside the factory? If not, open the door beside it. */
  async allow(r, l, id) {
    const no = await fetch(`http://localhost:${r.port}${l.path}`, { redirect: 'manual', signal: AbortSignal.timeout(25_000) }).then(x => { x.body?.cancel(); return shut(x.headers); }).catch(() => false); if (!no || r.over) return;
    const turn = this.line.catch(() => {}).then(async () => { const p = await this.portFor(id, read(id), 'inside'); r.server = await door(r.port, p); r.inside = p; }); this.line = turn; await turn.catch(() => {});
  }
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
