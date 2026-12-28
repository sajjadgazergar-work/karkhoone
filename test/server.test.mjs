// The door: who may come in, what a page may ask, and what the user reads when a brain can't answer.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ownerOf } from '../lib/door.mjs';
import { isNotice, opensAt, trouble } from '../lib/trouble.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-door-')), PORT = 20000 + Math.floor(Math.random() * 20000), LIVE = 41000 + Math.floor(Math.random() * 200) * 100; let server, S;
const ask = (url, { method = 'GET', headers = {}, body, port = PORT } = {}) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, path: url, method, headers: { host: `localhost:${port}`, ...headers } }, res => { let t = ''; res.on('data', d => { t += d; }); res.on('end', () => ok({ code: res.statusCode, text: t, headers: res.headers })); }); r.on('error', no); r.end(body); });
const post = (url, body, headers = {}) => ask(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-karkhoone': '1', ...headers } });

before(async () => {
  fs.mkdirSync(path.join(tmp, 'data')); fs.writeFileSync(path.join(tmp, 'data/settings.json'), JSON.stringify({ accounts: { claude: 'claude_x', codex: null, gemini: null } }));
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), KARKHOONE_DATA: path.join(tmp, 'data'), KARKHOONE_PROJECTS: path.join(tmp, 'projects'), KARKHOONE_T3: '/bin/false', KARKHOONE_FIRST_PORT: String(LIVE) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => server.stdout.once('data', ok)); process.env.KARKHOONE_DATA = path.join(tmp, 'data'); S = await import('../lib/state.mjs');
});
const factory = (id, ...args) => new Promise(ok => { const p = spawn(path.join(ROOT, 'bin/factory'), ['--project', id, ...args], { env: { ...process.env, KARKHOONE_T3: '/bin/false' }, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); p.on('close', code => ok({ code, out })); });
const project = (id, files) => { const dir = path.join(tmp, id); for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); } S.create({ id, title: id, path: dir, origin: 'new', mode: 'start' }); return dir; };
const portIn = out => Number(out.match(/localhost:(\d+)/)?.[1]);
const view = id => new Promise((ok, no) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: `/api/stream?p=${id}`, headers: { host: `localhost:${PORT}` } }, res => { let t = ''; res.on('data', d => { t += d; const m = t.match(/event: view\ndata: (.*)\n\n/); if (m) { r.destroy(); ok(JSON.parse(m[1])); } }); }); r.on('error', e => e.code === 'ECONNRESET' || no(e)); });
after(() => { server.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('only the owner of the machine account comes in', () => {
  const row = (from, to, uid) => `   1: 0100007F:${from.toString(16).toUpperCase().padStart(4, '0')} 0100007F:${to.toString(16).toUpperCase().padStart(4, '0')} 01 00000000:00000000 00:00000000 00000000  ${uid}        0 12345 1`;
  const table = ['  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode', row(50001, 4747, 1000), row(50002, 4747, 1001), row(4747, 50002, 1001)].join('\n');
  assert.equal(ownerOf(50001, 4747, table), 1000); assert.equal(ownerOf(50002, 4747, table), 1001); assert.equal(ownerOf(50003, 4747, table), null);
});
test('the page opens for its own address and nobody else\'s', async () => {
  const page = await ask('/'); assert.equal(page.code, 200); assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.equal((await ask('/', { headers: { host: 'evil.example' } })).code, 403); assert.equal((await ask('/api/boot', { headers: { origin: 'http://localhost:3000' } })).code, 403);
  assert.equal((await post('/api/rules', { text: 'x' }, { origin: 'https://evil.example' })).code, 403); assert.equal((await post('/api/rules', { text: 'x' }, { 'x-karkhoone': '' })).code, 403);
  assert.equal((await post('/api/rules', { text: 'x' }, { 'content-type': 'text/plain' })).code, 403); assert.equal((await post('/api/rules', { text: 'سلام' }, { origin: `http://localhost:${PORT}` })).code, 200);
  for (const p of ['/files/shop/../../settings.json', '/files/shop/..%2f..%2fsettings.json', '/../server.mjs', '/%2e%2e/server.mjs', '/..%2fdata%2fsettings.json']) assert.equal((await ask(p)).code, 404, p);
});
test('refusals are sentences a person can act on', async () => {
  const last = await post('/api/plug', { vendor: 'claude', account: null }); assert.equal(last.code, 409); assert.match(last.text, /آخرین حسابیه/);
  assert.match((await post('/api/projects', { way: 'start', idea: '' })).text, /یه اسم یا یه جمله/); assert.match((await post('/api/projects', { way: 'continue', folder: tmp })).text, /بین پروژه‌هات نیست/);
});
test('a brain that can\'t answer: the reason is recognised', () => {
  assert.equal(trouble('Your account is on hold and can\'t use Claude Code. View details or appeal: https://claude.ai/restricted').kind, 'held'); assert.equal(trouble('Your account is on hold. https://claude.ai/restricted').link, 'https://claude.ai/restricted');
  assert.equal(trouble('You\'ve hit your session limit · resets 10:10am (UTC)').kind, 'limit'); assert.equal(trouble('401 Unauthorized').kind, 'signin'); assert.equal(trouble('Claude has background or scheduled work that this change would cancel').kind, 'busy');
  const odd = trouble('ECONNRESET at foo.js:12'); assert.equal(odd.kind, 'other'); assert.doesNotMatch(odd.text, /ECONNRESET/); assert.equal(trouble(''), null);
  assert.ok(isNotice('You\'ve hit your session limit · resets 10:10am (UTC)')); assert.ok(!isNotice('سلام! نقشه آماده‌ست.'));
  const now = Date.parse('2026-12-28T07:00:00Z'), w = (kind, used, at) => ({ kind, used, at }); assert.equal(opensAt({ windows: [w('session', 99, '2026-12-28T10:10:00Z'), w('weekly', 26, '2026-12-31T00:00:00Z')] }, now), Date.parse('2026-12-28T10:10:00Z')); assert.equal(opensAt({ windows: [w('session', 40, '2026-12-28T10:10:00Z')] }, now), null);
});
test('a finished page opens on its own port, with nothing hidden and nothing from outside the folder', async () => {
  const dir = project('site', { 'dist/index.html': '<h1>سلام</h1>', 'dist/about.html': 'about', 'dist/app.js': 'let a=1', 'dist/film.mp4': '0123456789', 'dist/.env': 'KEY=1', 'secret.txt': 'private' }); fs.symlinkSync(path.join(dir, 'secret.txt'), path.join(dir, 'dist/link.txt'));
  assert.equal((await view('site')).live, null); assert.match((await factory('site', 'live', 'nowhere')).out, /no index\.html/); assert.match((await factory('site', 'live', '../..')).out, /no index\.html|inside the project/);
  const r = await factory('site', 'live', 'dist'), port = portIn(r.out), get = (p, o) => ask(p, { port, ...o }); assert.equal(r.code, 0, r.out); assert.match(r.out, /It is on/); assert.notEqual(port, PORT);
  const page = await get('/'); assert.equal(page.code, 200); assert.match(page.text, /سلام/); assert.match(page.headers['content-type'], /text\/html; charset=utf-8/); assert.match((await get('/app.js')).headers['content-type'], /javascript/); assert.equal((await get('/about')).text, 'about'); assert.match((await get('/some/page/of/the/app')).text, /سلام/);
  const cut = await get('/film.mp4', { headers: { range: 'bytes=2-4' } }); assert.equal(cut.code, 206); assert.equal(cut.text, '234'); assert.equal(cut.headers['content-range'], 'bytes 2-4/10');
  for (const p of ['/.env', '/link.txt', '/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/none.js']) assert.equal((await get(p)).code, 404, p); assert.equal((await get('/', { headers: { host: 'evil.example' } })).code, 403); assert.equal((await get('/', { method: 'POST' })).code, 405);
  const v = await view('site'); assert.equal(v.live.state, 'up'); assert.equal(v.live.url, `http://localhost:${port}/`); assert.equal(portIn((await factory('site', 'live')).out), port, 'the same address every time');
});
test('a program is started, watched and stopped; when it fails the lead reads why', async () => {
  project('shop', { 'server.mjs': "import http from 'node:http'; http.createServer((q, r) => r.end(`shop ${process.env.PORT} ${q.url}`)).listen(process.env.PORT, '127.0.0.1');" });
  const r = await factory('shop', 'live', '--run', 'node server.mjs', '--path', '/admin'), port = portIn(r.out); assert.equal(r.code, 0, r.out); assert.match(r.out, new RegExp(`localhost:${port}/admin`)); assert.equal((await ask('/x', { port })).text, `shop ${port} /x`);
  const again = await factory('shop', 'live', '--again'); assert.equal(portIn(again.out), port); assert.equal((await ask('/', { port })).code, 200);
  const bad = await factory('shop', 'live', '--run', 'echo no database here; exit 3'); assert.equal(bad.code, 1); assert.match(bad.out, /no database here/); const v = await view('shop'); assert.equal(v.live.state, 'failed'); assert.match(v.live.tail, /no database/); await assert.rejects(ask('/', { port }), /ECONNREFUSED/, 'the old one is gone');
  assert.equal((await post('/api/p/shop/live', {}, { origin: `http://localhost:${port}` })).code, 403, 'a project cannot act as the factory page');
});
test('a site that forbids being shown inside another page still opens in the factory, and the site itself is not changed', async () => {
  project('strict', { 'server.mjs': `import http from 'node:http'; const s = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => { r.writeHead(q.url === '/go' ? 302 : 200, { 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'; img-src data:", 'set-cookie': ['a=1', 'b=2'], location: 'http://' + q.headers.host + '/x' }); r.end([q.method, q.url, q.headers.host, q.headers.origin, b].join(' ')); }); });
    s.on('upgrade', (q, c) => { c.write('HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: echo\\r\\nConnection: Upgrade\\r\\n\\r\\n'); c.pipe(c); }); s.listen(process.env.PORT, '127.0.0.1');` });
  const r = await factory('strict', 'live', '--run', 'node server.mjs'); assert.equal(r.code, 0, r.out); const v = (await view('strict')).live, port = portIn(v.inside), own = portIn(v.url); assert.ok(port && port !== own);
  const page = await ask('/x', { port, method: 'POST', body: 'hello', headers: { origin: `http://localhost:${port}` } }); assert.equal(page.text, `POST /x localhost:${own} http://localhost:${own} hello`, 'it hears its own address'); assert.equal(page.headers['x-frame-options'], undefined); assert.equal(page.headers['content-security-policy'], "default-src 'self'; img-src data:"); assert.deepEqual(page.headers['set-cookie'], ['a=1', 'b=2']);
  const go = await ask('/go', { port }); assert.equal(go.code, 302); assert.equal(go.headers.location, `http://localhost:${port}/x`); assert.equal((await ask('/', { port: own })).headers['x-frame-options'], 'DENY'); assert.equal((await ask('/', { port, headers: { host: 'evil.example' } })).code, 403);
  const said = await new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: '/live', headers: { host: `localhost:${port}`, connection: 'Upgrade', upgrade: 'echo' } }); q.on('upgrade', (_, c) => { c.on('data', d => { c.destroy(); ok(String(d)); }); c.write('ping'); }).on('error', no).end(); }); assert.equal(said, 'ping');
  await factory('strict', 'live', '--again'); assert.equal(portIn((await view('strict')).live.inside), port, 'the same door every time'); await factory('strict', 'live', '--run', 'exit 1'); await assert.rejects(ask('/', { port }), /ECONNREFUSED/);
});
test('many starts at once still mean one running program, and nothing is left behind', async () => {
  const dir = project('busy', { 'server.mjs': "import http from 'node:http'; import fs from 'node:fs'; fs.appendFileSync('pids', process.pid + '\\n'); http.createServer((q, r) => r.end('x')).listen(process.env.PORT, '127.0.0.1');" }), alive = () => fs.readFileSync(path.join(dir, 'pids'), 'utf8').trim().split('\n').filter(p => { try { process.kill(Number(p), 0); return true; } catch { return false; } }).length;
  await factory('busy', 'live', '--run', 'node server.mjs'); await Promise.all([post('/api/p/busy/live', { again: true }), post('/api/p/busy/live', {}), post('/api/p/busy/live', { again: true }), post('/api/p/busy/live', {}), factory('busy', 'live', '--run', 'node server.mjs # again')]);
  assert.equal((await post('/api/p/busy/live', {})).code, 200); assert.equal((await view('busy')).live.state, 'up'); await new Promise(ok => setTimeout(ok, 400)); assert.equal(alive(), 1);
});
