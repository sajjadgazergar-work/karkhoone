// The factory's own small server. It listens on this machine only, and only to its owner's programs.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import * as Code from './lib/code.mjs';
import * as T3 from './lib/t3.mjs';
import { LEVELS, MODELS, PRESETS, ROLES, SEATS, VENDORS, levelsOf } from './lib/catalog.mjs';
import { folders, forget, gist, slug } from './lib/folders.mjs';
import { live, lives, power as strips, wiring } from './lib/live.mjs';
import { hostOf, ownerOf, sameOrigin } from './lib/door.mjs';
import { byCompany } from './lib/power.mjs';
import { Runner, taken } from './lib/runner.mjs';
import { whole } from './lib/disk.mjs';
import { git, restore, save } from './lib/saves.mjs';
import { DATA, ROOT, Refuse, act, change, changeSettings, create, dirOf, heard, ids, power, read, readJson, settings, writeJson } from './lib/state.mjs';
import { trouble } from './lib/trouble.mjs';

let PORT = Number(process.env.PORT || 4747); // the next free one when this is taken
const WEB = path.join(ROOT, 'web'), HOME = process.env.KARKHOONE_PROJECTS || path.join(os.homedir(), 'projects');
const ROOTS = [...new Set([os.homedir(), HOME])];
const HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', ...(process.env.KARKHOONE_HOSTS || '').split(',').filter(Boolean)]);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json; charset=utf-8' };
const RULES = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src http://localhost:* http://127.0.0.1:* https:; frame-ancestors 'none'" };

/* Who is calling? Other people have accounts on this machine, so ask the kernel which user owns the connection. */
const mine = socket => process.platform !== 'linux' || (socket.mine ??= ownerOf(socket.remotePort, PORT) === process.getuid());

/* the accounts T3 knows and what is left in them, refreshed while somebody is watching */
let accounts = { ...byCompany([]), at: 0, t3: null }, asking = null;
async function refill() {
  if (asking || Date.now() - accounts.at < (accounts.t3 || nobody() ? 4000 : 90_000)) return asking; asking = (async () => {
    try {
      accounts = { ...byCompany((await T3.limits()).accounts), at: Date.now(), t3: null }; heard(accounts);
    } catch (e) { accounts = { ...accounts, at: Date.now(), t3: trouble(e) }; } finally { asking = null; } // what was known stays on the page
    for (const id of ids()) push(id);
  })(); return asking;
}
const nobody = () => !Object.values(settings().accounts).some(Boolean);

const runner = new Runner(id => push(id)); // the projects themselves, so the user can open them
Object.assign(wiring, { all: () => accounts.at && !accounts.t3 ? accounts : undefined, run: (id, s) => runner.status(id, s) });

/* pushing changes to open pages */
const pages = new Set(); const wait = new Map();
function push(id) { if (wait.has(id)) return; wait.set(id, setTimeout(() => { wait.delete(id); for (const p of pages) try { if (p.id === id) p.send('view', live(id, push).view()); p.send('glance', ids().map(i => live(i, push).glance())); } catch (e) { if (!(e instanceof Refuse)) console.error(e); } }, 120)); }
function watch(id) { const dir = dirOf(id); try { fs.watch(dir, (_, f) => { if (f === 'state.json') push(id); }); } catch {} }
/* what is being done this very moment goes out on its own light line, a few times a second */
async function beat(id, seen) { const l = live(id, push); if (l.beating || !seen.length && Date.now() - (l.beatAt || 0) < 5000) return; l.beating = true; l.beatAt = Date.now(); try { await l.beat(seen.length > 0); for (const p of seen) { if (p.v !== l.work.v) { const d = l.work.since(p.v || 0); p.v = d.v; p.send('work', d); } if ((p.words || 0) !== l.wordsV) { p.words = l.wordsV; p.send('words', l.words); } } } catch (e) { if (!(e instanceof Refuse)) console.error(e.message); } finally { l.beating = false; } }
setInterval(() => { const on = [...pages]; for (const id of ids()) { const l = live(id, push), seen = on.filter(p => p.id === id && p.ready); if (seen.length || l.memo.thinkingAt || Object.keys(l.memo.kids).length) beat(id, seen); } }, 250).unref?.();
const watched = new Set(); const watchAll = () => { for (const id of ids()) if (!watched.has(id)) { watched.add(id); watch(id); } };
setInterval(() => { watchAll(); if (pages.size || [...lives.values()].some(l => l.memo.thinkingAt || Object.keys(l.memo.kids).length)) refill(); for (const id of ids()) { const l = live(id, push); l.watchers = [...pages].filter(p => p.id === id).length; if (l.watchers || Object.keys(l.memo.kids).length) runner.look(id); l.tick(); } }, 500).unref?.();
setInterval(() => { runner.tidy(); runner.shelves(); }, 60_000).unref();
setInterval(() => { for (const p of pages) p.res.write(': still here\n\n'); }, 20_000);

/* what the page can ask for */
const WORDS = { continue: 'می‌خوام این پروژه رو ادامه بدم. ببین الان کجاییم و بگو قدم بعدی چیه.', finish: 'می‌خوام این پروژه رو تموم کنم. بگو تا خط پایان چی مونده و از کجا شروع کنیم.' };
const known = file => ids().map(read).find(s => s.path === file);
async function newProject({ way, title, idea, folder }) {
  if (!['start', 'continue', 'finish'].includes(way)) throw new Refuse('از کدوم در وارد بشیم؟'); if (!Object.values(settings().accounts).some(Boolean)) throw new Refuse('اول یه حساب وصل کن تا سرتیم بیاد سر کار.');
  let dir, id; idea = String(idea || '').trim().slice(0, 8000);
  const unnamed = way === 'start' && !String(title || '').trim();
  if (way === 'start') {
    title = String(title || '').trim() || idea.split(/[\n.؟!،]/)[0].split(' ').slice(0, 5).join(' '); if (!title) throw new Refuse('یه اسم یا یه جمله دربارهٔ ایده‌ت بنویس.');
    const base = slug(unnamed ? gist(title) : title); for (let i = 1; ; i++) { id = i > 1 ? `${base}-${i}` : base; dir = path.join(HOME, id); if (!fs.existsSync(dir) && !fs.existsSync(dirOf(id))) break; }
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'README.md'), `# ${title}\n`); fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\ndist/\n.env\n.env.*\n!.env.example\n*.log\n.DS_Store\n');
    git(dir, ['init', '-q', '-b', 'main']); git(dir, ['add', '-A']); let who = {}; try { git(dir, ['config', 'user.email']); } catch { who = { GIT_AUTHOR_NAME: 'karkhoone', GIT_AUTHOR_EMAIL: 'karkhoone@localhost', GIT_COMMITTER_NAME: 'karkhoone', GIT_COMMITTER_EMAIL: 'karkhoone@localhost' }; } git(dir, ['commit', '-qm', 'شروع پروژه'], who);
    await T3.addProject(dir, title); forget();
  } else {
    dir = fs.realpathSync(String(folder || '')); if (!(await folders(ROOTS)).some(f => f.path === dir)) throw new Refuse('این پوشه بین پروژه‌هات نیست.'); const old = known(dir); if (old) return { id: old.id, known: true };
    title = String(title || '').trim() || path.basename(dir); const base = slug(path.basename(dir)); id = base; for (let i = 2; fs.existsSync(dirOf(id)); i++) id = `${base}-${i}`;
  }
  create({ id, title: title.slice(0, 60), path: dir, origin: way === 'start' ? 'new' : 'existing', mode: way, idea: way === 'start' ? idea || title : idea, unnamed });
  const words = idea || (way === 'start' ? title : WORDS[way]); live(id, push).tell(words).catch(() => {}); return { id };
}
const photo = (id, img) => { const m = String(img || '').match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/); if (!m) throw new Refuse('فقط عکس می‌شه فرستاد.'); const buf = Buffer.from(m[2], 'base64'); if (buf.length > 12e6) throw new Refuse('عکس خیلی بزرگه.'); const name = `me-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; fs.writeFileSync(path.join(dirOf(id), 'files', name), buf, { mode: 0o600 }); return name; };

const one = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n); // what comes from the page, in one line
const TEAM = new Set(['teamSet', 'teamAdd', 'teamRest', 'teamWake', 'teamRemove', 'teamPreset', 'teamUndo']);
const does = {
  async say(id, b) {
    const text = String(b.text || '').trim().slice(0, 12_000), l = live(id, push), pics = (b.images || []).slice(0, 4).map(i => photo(id, i)); if (!text && !pics.length) throw new Refuse('چیزی ننوشتی.');
    const machine = pics.map(p => `The user attached a picture: ${path.join(dirOf(id), 'files', p)}`); if (pics.length) change(id, 'user', (s, emit) => emit('photo', { files: pics }));
    const at = b.at && typeof b.at === 'object' ? b.at : {}, seen = at.task && read(id).tasks[at.task]; if (seen) machine.push(`On the page the user has the card of ${seen.id} «${seen.title}» open, so "this" may mean that piece.`); else if (at.result) { const r = at.result === true ? {} : at.result, on = { phone: 'phone', tablet: 'tablet', desk: 'computer', both: 'computer and phone side by side' }[r.as]; machine.push(`On the page the user is looking at the running result right now${one(r.path, 200) ? `, at ${one(r.path, 200)}` : ''}${on ? `, in the size of a ${on}` : ''}, so "this" means something they see there.`); }
    const c = at.code && typeof at.code === 'object' && one(at.code.file, 300) ? at.code : null, spot = c && `${one(c.file, 300)}${Number(c.from) ? `:${Number(c.from)}${Number(c.to) > Number(c.from) ? `–${Number(c.to)}` : ''}` : ''}`; if (c) machine.push(`The user points at this place in the code: ${spot}${read(id).tasks[c.task] ? `, in the state of ${c.task}` : ''}.${c.text ? ` The lines, as they are on the screen (+ added, - removed):\n${String(c.text).slice(0, 5000)}` : ''}`);
    const quote = one(at.quote, 600); if (quote) machine.push(`The user is talking about this part of the page: «${quote}»`);
    if (b.ask) { const q = act(id, 'answer', { ask: b.ask, text: text || '(عکس)', option: b.option }, 'user'); machine.push(`This answers ${q.id}: «${q.q}»${q.kind === 'approval' ? ' (approval)' : ''}`); } await l.tell(text || 'این عکس رو ببین.', { machine, id: b.cid, about: quote || (c ? path.posix.basename(spot) : at.show && seen?.title), pics });
  },
  /** The user changed one of their own earlier messages. */
  async edit(id, b) { try { return await live(id, push).edit(String(b.run || ''), Number(b.i), b.text); } catch (e) { throw e instanceof Refuse ? e : new Refuse(e.message); } },
  async team(id, b) { if (!TEAM.has(b.op)) throw new Refuse('؟'); act(id, b.op, b, 'user'); const l = live(id, push); l.due = 0; },
  async pause(id, b) { act(id, 'pause', { on: !!b.on }, 'user'); const s = read(id); if (s.leader.thread) await live(id, push).tell('', { machine: [b.on ? 'The user pressed pause. Cancel every running member now with task_cancel, put their pieces back with `factory release`, start nothing new, and say in one Farsi line where things stopped.' : 'The user pressed continue. Run `factory` and go on from where things stopped.'], show: '' }); },
  async wake(id) { live(id, push).memo.hops = []; await live(id, push).tell('', { machine: ['The page noticed that work stands still although pieces are marked as in progress. Run `factory`, compare it with your running members, and get things moving again. Tell the user in one Farsi line what happened.'], show: '' }); },
  async fresh(id) { await live(id, push).tell('', { fresh: true, machine: ['You are taking over with a clear head: the earlier conversation is not in your memory. The card, the road and the notes in `factory` are what is known. Greet the user in one line and say what is next.'], show: '' }); },
  async first(id, b) { act(id, 'first', b, 'user'); }, async drop(id, b) { act(id, 'drop', { task: b.task, why: 'کاربر گفت لازم نیست' }, 'user'); },
  /** The lead goes on with another account of the same company: only on the user's word, after that company stopped the first one. */
  async move(id, b) { const l = live(id, push), v = l.brain(read(id)).vendor; if (!strips()[v].some(a => a.id === b.account && a.state === 'on')) throw new Refuse('این حساب آماده نیست.'); change(id, 'user', s => { s.leader.account = b.account; }); l.memo.hops = []; l.due = 0; },
  async live(id, b) { return runner.start(id, { again: !!b.again }); },
  async save(id, b) { save(id, String(b.title || '').trim().slice(0, 80) || 'ذخیرهٔ دستی', { by: 'user' }); },
  async restore(id, b) { const r = restore(id, b.save), s = read(id); if (s.leader.thread) await live(id, push).tell('', { machine: [`The user went back to save ${b.save} on the page. The files are as they were then; what was there before is saved as ${r.safety}. Run \`factory\`, look at what this means for the road, correct the board if needed, and tell the user in two lines.`], show: '' }).catch(() => {}); return r; },
  async leave(id) { if (Object.keys(live(id, push).memo.kids).length) throw new Refuse('هنوز یکی داره کار می‌کنه. اول نگه‌ش دار.'); await runner.stop(id, true); fs.mkdirSync(path.join(DATA, 'archive'), { recursive: true }); fs.renameSync(dirOf(id), path.join(DATA, 'archive', `${id}-${Date.now()}`)); lives.delete(id); watched.delete(id); },
};
/** The proof behind a piece, asked for when somebody opens it. */
const looks = {
  replay: (id, q) => live(id, push).work.replay(String(q.get('on') || '')).then(list => ({ list })), step: (id, q) => live(id, push).work.detail(q.get('thread'), q.get('n')), tree: async id => ({ files: await Code.files(read(id).path, whole).catch(() => []) }),
  /** What a piece changed, file by file, or one file line by line. */
  made: (id, q) => live(id, push).work.changes(q.get('t'), q.get('file') || undefined),
  /** For whoever reads code: the repository, its commits, one file, a word in all of them, and what changed between two moments. */
  git: id => Code.state(read(id).path).catch(() => ({ none: true })), log: async id => ({ list: await Code.log(read(id).path) }), file: async (id, q) => Code.read(await live(id, push).work.home(q.get('t')), q.get('file')), find: async (id, q) => Code.find(await live(id, push).work.home(q.get('t')), q.get('q')), diff: (id, q) => live(id, push).work.between(q.get('a'), q.get('b') || 'now', q.get('file') || undefined),
};
const build = String(Math.max(...['web', 'lib'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).map(f => fs.statSync(path.join(ROOT, d, f)).mtimeMs)))), boot = () => ({ build, projects: ids().map(i => live(i, push).glance()).sort((a, b) => b.changedAt - a.changedAt), power: strips(), held: settings().held, several: !!settings().several, rules: settings().rules, auto: settings().auto || {}, t3: accounts.t3, catalog: { VENDORS, MODELS: Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, { ...m, levels: levelsOf(k) }])), ROLES, LEVELS, SEATS, PRESETS: Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, { name: p.name, plain: p.plain, team: p.team(settings().accounts) }])) } });

async function api(req, res, url) {
  const give = (code, data) => { res.writeHead(code, { ...RULES, 'content-type': TYPES['.json'], 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); }, parts = url.pathname.split('/').slice(2);
  if (req.method === 'GET') {
    if (parts[0] === 'here') return give(200, { karkhoone: true, data: DATA, pid: process.pid });
    if (parts[0] === 'boot') { const news = refill(); if (!accounts.at || accounts.t3 || nobody()) await Promise.race([news, new Promise(r => setTimeout(r, 4000))]); return give(200, boot()); }
    if (parts[0] === 'folders') return give(200, (await folders(ROOTS)).filter(f => f.path !== ROOT).map(f => ({ ...f, id: known(f.path)?.id || null })));
    if (parts[0] === 'stream') {
      const id = url.searchParams.get('p'); if (id) read(id); res.writeHead(200, { ...RULES, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write('retry: 1500\n\n');
      const page = { id, res, send: (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`) }; pages.add(page); req.on('close', () => pages.delete(page)); if (id) { const l = live(id, push); l.watchers = 1; l.due = Math.min(l.due, Date.now()); await l.peek().catch(() => {}); page.send('view', l.view()); page.ready = true; beat(id, [page]); } page.send('glance', ids().map(i => live(i, push).glance())); return;
    }
    if (parts[0] === 'p' && looks[parts[2]]) { read(parts[1]); const r = await looks[parts[2]](parts[1], url.searchParams); return r ? give(200, r) : give(404, { error: 'مدرکی از این پیدا نشد.' }); }
    return give(404, { error: 'پیدا نشد.' });
  }
  if (req.method !== 'POST' || req.headers['x-karkhoone'] !== '1' || !/^application\/json/.test(req.headers['content-type'] || '')) return give(403, { error: 'این درخواست از صفحهٔ کارخونه نیومده.' });
  let raw = '', size = 0; for await (const d of req) { if ((size += d.length) > 60e6) return give(413, { error: 'خیلی بزرگه.' }); raw += d; } const b = raw ? JSON.parse(raw) : {};
  if (parts[0] === 'projects') { const r = await newProject(b); push(r.id); return give(200, r); }
  if (parts[0] === 'power') { power({ op: b.op, who: b.who, why: String(b.why || '').slice(0, 200), project: b.project }, 'user'); if (b.several) changeSettings(s => { s.several = true; }); for (const id of ids()) { live(id, push).due = 0; push(id); } return give(200, boot()); }
  if (parts[0] === 'rules') { changeSettings(s => { s.rules = String(b.text || '').slice(0, 4000); }); return give(200, { ok: true }); }
  if (parts[0] === 'p' && does[parts[2]]) { const id = parts[1]; read(id); const r = await does[parts[2]](id, b); push(id); return give(200, r || { ok: true }); }
  give(404, { error: 'پیدا نشد.' });
}
function file(res, root, name, extra = {}) {
  const full = path.join(root, path.normalize(`/${name}`)); let st; try { st = fs.statSync(full); } catch {} if (!st?.isFile()) { res.writeHead(404, RULES); return res.end('پیدا نشد'); }
  res.writeHead(200, { ...RULES, 'content-type': TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream', 'content-length': st.size, 'cache-control': full.endsWith('.woff2') ? 'max-age=31536000, immutable' : 'no-cache', ...extra }); fs.createReadStream(full).pipe(res);
}
const server = http.createServer(async (req, res) => {
  const deny = (code, text) => { res.writeHead(code, { ...RULES, 'content-type': 'text/plain; charset=utf-8' }); res.end(text); };
  if (!mine(req.socket)) return deny(403, 'این کارخونه مال یه نفر دیگه‌ست.');
  if (!HOSTS.has(hostOf(req.headers.host || '')) || req.headers.origin && !sameOrigin(req.headers)) return deny(403, `کارخونه فقط با آدرس http://localhost:${PORT} باز می‌شه.`);
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET') return deny(405, '');
    const f = url.pathname.match(/^\/files\/([a-z0-9-]+)\/([\w.-]+)$/); if (f) return file(res, path.join(dirOf(f[1]), 'files'), f[2], { 'content-security-policy': "default-src 'none'; sandbox" });
    const shared = url.pathname.match(/^\/lib\/((?:catalog|power)\.mjs)$/); if (shared) return file(res, path.join(ROOT, 'lib'), shared[1]); // practice mode uses the real list of brains and the real way of sharing out
    file(res, WEB, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  } catch (e) { const calm = e instanceof Refuse || e instanceof T3.T3Error || e.name === 'Error'; if (!calm) console.error(e); if (!res.headersSent) { res.writeHead(calm ? 409 : 500, { ...RULES, 'content-type': TYPES['.json'] }); res.end(JSON.stringify({ error: calm ? e.message : 'یه خطای داخلی پیش اومد.' })); } else res.end(); }
});
/* Two factories on the same memory would both wake the same leads, so a second start only says where the first one is. */
const AT = path.join(DATA, 'server.json'), twin = async () => { let was; try { was = readJson(AT, null); } catch {} if (!was?.port || was.pid === process.pid) return null; try { const r = await (await fetch(`http://127.0.0.1:${was.port}/api/here`, { signal: AbortSignal.timeout(1500) })).json(); return r.karkhoone && r.data === DATA ? was.port : null; } catch { return null; } };
const there = await twin(); if (there) { console.log(`کارخونه از قبل روشنه: http://localhost:${there}`); process.exit(0); }
if (!process.env.PORT) for (let p = PORT; p < 4760; p++) if (!(await taken(p))) { PORT = p; break; }
server.on('error', e => { if (e.code === 'EADDRINUSE' && !process.env.PORT && PORT < 4790) return void server.listen(++PORT, '127.0.0.1'); /* somebody took it a moment ago */ console.error(e.code === 'EADDRINUSE' ? `پورت ${PORT} دستِ یه برنامهٔ دیگه‌ست.` : e.message); process.exit(1); });
server.on('listening', () => { fs.mkdirSync(DATA, { recursive: true, mode: 0o700 }); writeJson(AT, { port: PORT, pid: process.pid }); fs.writeFileSync(path.join(DATA, 'node'), process.execPath); console.log(`کارخونه روشنه: http://localhost:${PORT}`); watchAll(); refill(); runner.shelves(); });
server.listen(PORT, '127.0.0.1');
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { runner.close(); for (const p of pages) p.res.end(); server.close(); setTimeout(() => process.exit(0), 100); });
