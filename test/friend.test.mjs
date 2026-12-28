// Somebody else's machine: other accounts, T3 missing or off, a taken port. A pretend `t3` stands in for the real one.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MODELS, PRESETS, ROLES, VENDORS, leadSeat, levelsOf, suits } from '../lib/catalog.mjs';
import { adopt, best, byCompany } from '../lib/power.mjs';
import { trouble } from '../lib/trouble.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-friend-')), running = [];
after(() => { for (const p of running) p.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
const company = m => MODELS[m.model].vendor, MIXES = Array.from({ length: 7 }, (_, n) => Object.fromEntries(Object.keys(VENDORS).map((v, i) => [v, (n + 1) >> i & 1 ? `${v}_1` : null])));
const account = (driver, id, plan, used, displayName = id) => ({ id: `this-machine:${id}`, driver, displayName, email: `${id}@example.invalid`, plan, limits: used === null ? null : { windows: [{ id: 'session', kind: 'session', usedPercent: used, resetsAt: null }] } });

const FAKE = `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), home = path.dirname(process.argv[1]), s = JSON.parse(fs.readFileSync(path.join(home, 'state.json'), 'utf8')), a = process.argv.slice(2), text = a.includes('-') ? fs.readFileSync(0, 'utf8') : '';
fs.appendFileSync(path.join(home, 'calls.jsonl'), JSON.stringify({ a, text }) + '\\n');
const say = x => { console.log(JSON.stringify(x)); process.exit(0); }, no = x => { console.error(x); process.exit(1); };
if (a[0] === 'usage') s.off ? no('Usage requires a running T3 Code server. Start t3 or select its --base-dir.') : s.old ? no('ERROR\\n  Unknown subcommand "limits" for "t3 usage"') : say({ accounts: s.accounts });
if (s.off) no('No running T3 Code server uses /home/x/.t3. Start T3 Code, then retry.');
const past = fs.readFileSync(path.join(home, 'calls.jsonl'), 'utf8').trim().split('\\n').map(l => JSON.parse(l).a), who = past.filter(x => ['start', 'configure'].includes(x[1])).map(x => x[x.indexOf('--provider') + 1]).pop() || null, sent = past.filter(x => x[1] === 'send').length, bad = s.error && (!s.errorOn || s.errorOn.includes(who)) ? s.error : null;
if (a[0] === 'thread' && a[1] === 'start') say({ threadId: 'mcp:lead', runId: 'r1' });
if (a[0] === 'thread' && a[1] === 'send') say({ runId: 'r2', delivery: 'started' });
if (a[0] === 'thread' && a[1] === 'show' && s.kids && s.kids[a[2]]) say({ thread: { id: a[2], status: s.kids[a[2]], providerInstanceId: who, link: 'http://localhost/k', runCount: 1 }, messages: [{ role: 'assistant', runId: 'k1', text: 'ساختم.' }] });
if (a[0] === 'thread' && a[1] === 'show') say({ thread: { id: 'mcp:lead', status: bad ? 'failed' : 'completed', providerInstanceId: who, link: 'http://localhost/x', pendingBackgroundTasks: s.pending || [], runCount: 1 + sent }, error: bad, messages: [{ role: 'user', runId: 'r1', text: 'سلام' }, { role: 'assistant', runId: 'r1', text: bad && s.said || 'سلام! بگو چی بسازیم.' }] });
console.log('ok');`;
let n = 0;
/** A machine of its own: accounts, a home folder and a factory. */
async function machine(state, { port, bin = true, settings } = {}) {
  const home = path.join(tmp, `m${++n}`), t3 = path.join(home, 'bin/t3'), data = path.join(home, 'data'); fs.mkdirSync(path.dirname(t3), { recursive: true }); fs.mkdirSync(data); if (bin) fs.writeFileSync(t3, FAKE, { mode: 0o755 });
  const set = s => fs.writeFileSync(path.join(home, 'bin/state.json'), JSON.stringify(s)); set(state); if (settings) fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify(settings));
  const env = { ...process.env, HOME: home, PATH: `${path.dirname(t3)}:${process.env.PATH}`, KARKHOONE_DATA: data, KARKHOONE_FIRST_PORT: String(32000 + n * 100), PORT: '' }, free = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); }); delete env.KARKHOONE_T3; delete env.T3CODE_HOME;
  const start = async () => { const PORT = port === null ? '' : String(port || await free()); return new Promise((ok, no) => { const p = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] }); running.push(p); let out = ''; p.stdout.on('data', d => { out += d; const m = out.match(/localhost:(\d+)/); if (m) ok({ p, port: +m[1], out }); }); p.on('exit', () => no(new Error(`the factory did not start: ${out}`))); }); };
  const one = await start(), at = `http://127.0.0.1:${one.port}`, h = { host: `localhost:${one.port}`, 'content-type': 'application/json', 'x-karkhoone': '1' };
  const boot = async () => (await fetch(`${at}/api/boot`)).json(), post = async (url, body) => { const r = await fetch(`${at}/api/${url}`, { method: 'POST', headers: h, body: JSON.stringify(body) }); return { code: r.status, ...(await r.json()) }; };
  /** What an open page would get now. Looking also makes the factory ask T3 again. */
  const view = id => new Promise((ok, no) => { let got = ''; const r = http.get(`${at}/api/stream?p=${id}`, res => { res.setEncoding('utf8'); res.on('data', d => { got += d; const x = got.match(/event: view\ndata: (.*)\n\n/); if (x) { ok(JSON.parse(x[1])); r.destroy(); } }); res.on('error', () => {}); res.on('end', () => no(new Error('the page got no view'))); }).on('error', no); r.setTimeout(8000, () => r.destroy(new Error('the page got no view in time'))); });
  return { ...one, home, data, set, boot, post, view, start, calls: () => fs.readFileSync(path.join(home, 'bin/calls.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)), saved: () => JSON.parse(fs.readFileSync(path.join(data, 'settings.json'), 'utf8')), state: id => JSON.parse(fs.readFileSync(path.join(data, 'projects', id, 'state.json'), 'utf8')) };
}
const on = b => Object.fromEntries(Object.entries(b.power).map(([v, l]) => [v, l.filter(a => a.state !== 'off').map(a => a.id)]));
const until = async (what, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms;) { const x = await what(); if (x) return x; await new Promise(r => setTimeout(r, 200)); } assert.fail('it never happened'); };

test('whatever companies are plugged in, every ready-made team works, and the checker is as independent as possible', () => {
  for (const a of MIXES) {
    const on = Object.keys(a).filter(v => a[v]), name = on.join('+'); assert.ok(a[company(leadSeat(a))], `lead with ${name}`);
    for (const [k, p] of Object.entries(PRESETS)) {
      const team = p.team(a), builder = team[0]; assert.equal(builder.role, 'builder');
      for (const m of team) { assert.ok(a[company(m)], `${k} with ${name}: ${m.role} has no power`); assert.ok(levelsOf(m.model).includes(m.effort), `${m.model} ${m.effort}`); }
      for (const m of team.filter(x => ROLES[x.role].zone === 'review')) { if (on.length > 1) assert.notEqual(company(m), company(builder), `${k} with ${name}`); else if (Object.values(MODELS).filter(x => x.vendor === on[0]).length > 1 && !(k === 'light' && on[0] === 'claude')) assert.notEqual(m.model, builder.model, `${k} with ${name}`); }
      for (const role of Object.keys(ROLES)) assert.ok(a[company(suits(role, a, team))], `${role} with ${name}`);
    }
  }
});
test('the first start picks the account with the most room; a choice the user made is never touched', () => {
  const list = byCompany([account('claudeAgent', 'c_full', 'Claude Pro Subscription', 98), account('claudeAgent', 'c_ok', 'Claude Pro Subscription', 40), account('codex', 'x_free', 'ChatGPT Free Subscription', 0), account('codex', 'x_plus', 'ChatGPT Plus Subscription', 10), account('codex', 'x_big', 'ChatGPT Pro Subscription', 50), account('antigravity', 'g_dark', 'Google account', null), account('grok', 'other', 'x', 0)]);
  const none = { claude: null, codex: null, gemini: null }, s = extra => ({ accounts: { ...none }, held: {}, ...extra });
  assert.deepEqual(adopt(s(), list).add, { claude: ['c_ok'], codex: ['x_big'], gemini: ['g_dark'] }); assert.deepEqual(adopt(s({ held: { c_ok: {} } }), list).add.claude, ['c_full']); assert.equal(best(list.codex.filter(a => a.free)), null, 'a free account only by hand');
  assert.deepEqual(adopt(s({ accounts: { ...none, claude: ['mine'] } }), list).add, {}, 'somebody has chosen before'); assert.deepEqual(adopt(s({ accounts: { ...none, claude: ['c_ok'] }, auto: { claude: true, codex: true } }), list).add, { codex: ['x_big'] }, 'a company that turns up later'); assert.equal(adopt(s(), byCompany([])), null);
  const all = { accounts: { ...none, codex: ['x_big'] }, auto: {}, seen: ['x_big', 'x_free'] }; assert.deepEqual(adopt(s({ ...all, all: { codex: true } }), list).add, { codex: ['x_big', 'x_plus'] }, 'who wants all of a company gets the new one too'); assert.deepEqual(adopt(s(all), list).add, {});
});
test('someone with only Codex: found, plugged in, and the lead starts on it', async () => {
  const m = await machine({ accounts: [account('codex', 'codex', 'ChatGPT Plus Subscription', 5, 'My Codex')] }), b = await m.boot();
  assert.deepEqual(on(b), { claude: [], codex: ['codex'], gemini: [] }); assert.equal(b.auto.codex, true); assert.equal(b.t3, null); assert.ok(Object.values(b.catalog.PRESETS).every(p => p.team.every(x => company(x) === 'codex')));
  const r = await m.post('projects', { way: 'start', idea: 'یه سایت برای گلدون‌هام' }); assert.equal(r.code, 200, r.error); const start = await until(() => m.calls().find(c => c.a[1] === 'start'));
  const flag = k => start.a[start.a.indexOf(k) + 1]; assert.equal(flag('--provider'), 'codex'); assert.equal(flag('--model'), 'gpt-6.3-astra'); assert.equal(flag('--option'), 'reasoningEffort=max'); assert.match(start.text, /گلدون/);
  assert.ok(fs.existsSync(path.join(m.home, 'projects', r.id, 'README.md'))); assert.ok(m.state(r.id).team.every(x => company(x) === 'codex'));
});
test('a pulled plug: the lead and his people go on with what still has power', async () => {
  const m = await machine({ accounts: [account('claudeAgent', 'claude', 'Claude Max Subscription', 5), account('antigravity', 'antigravity', 'Google account', 5)] }); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' });
  const brains = () => Object.fromEntries(m.state(id).team.map(x => [x.id, x.model])); assert.deepEqual(brains(), { lead: 'claude-opus-5-6', builder: 'claude-sonnet-5-6', reviewer: 'gemini-4-neon' });
  await m.post('power', { op: 'off', who: 'claude' }); assert.deepEqual(new Set(Object.values(brains())), new Set(['gemini-4-neon'])); assert.equal((await m.post('power', { op: 'off', who: 'gemini' })).code, 409); assert.deepEqual(on(await m.boot()).claude, [], 'what a person switches off stays off');
  await m.post('power', { op: 'on', who: 'claude' }); await m.post(`p/${id}/team`, { op: 'teamUndo' }); assert.equal(brains().lead, 'claude-opus-5-6');
});
test('T3 off, missing or too old: the page says so and goes on by itself once it is there', async () => {
  const good = { accounts: [account('claudeAgent', 'claude', 'Claude Pro Subscription', 5)] }, off = await machine({ ...good, off: true }); let b = await off.boot(); assert.equal(b.t3.kind, 'off'); assert.match((await off.post('projects', { way: 'start', idea: 'x' })).error, /اول یه حساب/);
  off.set(good); b = await until(async () => { const x = await off.boot(); return on(x).claude.length && x; }); assert.equal(b.t3, null); assert.deepEqual(on(b).claude, ['claude']);
  assert.equal(trouble('T3 Code پیدا نشد (ENOENT).').kind, 'missing'); assert.equal(trouble('ERROR\n  Unknown subcommand "limits" for "t3 usage"').kind, 'old'); assert.equal(trouble('No running T3 Code server uses /home/x/.t3. Start T3 Code, then retry.').kind, 'off');
});
test('the lead\'s account runs out: another one takes over and he goes on; with no other left he waits and the page offers ways', async () => {
  const two = [account('codex', 'c1', 'ChatGPT Plus Subscription', 5, 'Codex 1'), account('codex', 'c2', 'ChatGPT Plus Subscription', 20, 'Codex 2')], m = await machine({ accounts: two }); await m.boot(); await m.post('power', { op: 'on', who: 'all' });
  const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' }), of = c => c.a[c.a.indexOf('--provider') + 1]; assert.equal(of(await until(() => m.calls().find(c => c.a[1] === 'start'))), 'c1');
  m.set({ accounts: two, error: 'Codex API rate limit reached. Try again later.', said: 'You\'ve hit your usage limit. Try again in 3 hours 10 minutes.', errorOn: ['c1'] }); const wake = async () => { await m.view(id); return m.calls(); };
  const moved = await until(async () => (await wake()).find(c => c.a[1] === 'configure'), 25_000); assert.equal(of(moved), 'c2'); const said = await until(async () => (await wake()).filter(c => c.a[1] === 'send').at(-1), 25_000); assert.match(said.text, /another account/); assert.equal(m.state(id).leader.account, 'c2');
  const tired = m.saved().tired.c1; assert.equal(tired.why, 'limit'); assert.ok(tired.until > Date.now() + 3 * 3_600_000 && tired.until < Date.now() + 3.3 * 3_600_000); assert.equal((await m.boot()).power.codex.find(a => a.id === 'c1').state, 'rest');
});
test('an account its own company stopped: never replaced behind the user\'s back, and never used again until they say so', async () => {
  const two = [account('claudeAgent', 'c1', 'Claude Max Subscription', 5, 'Claude 1'), account('claudeAgent', 'c2', 'Claude Pro Subscription', 5, 'Claude 2')], m = await machine({ accounts: two }); await m.boot(); await m.post('power', { op: 'on', who: 'claude' }); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' }); await until(() => m.calls().find(c => c.a[1] === 'start'));
  m.set({ accounts: two, error: 'Your account has been placed on hold.', errorOn: ['c1'] }); const r = await until(async () => { const x = (await m.view(id)).lead.rescue; return x?.kind === 'held' && x; }, 15_000);
  assert.ok(!m.calls().some(c => c.a[1] === 'configure'), 'not moved by itself'); assert.ok(r.ways.some(w => w.do === 'move' && w.account === 'c2'));
  assert.equal((await m.post(`p/${id}/move`, { account: 'c1' })).code, 409); assert.equal((await m.post(`p/${id}/move`, { account: 'c2' })).code, 200); await until(async () => { await m.view(id); return m.calls().some(c => c.a[1] === 'configure'); }, 15_000); assert.equal((await m.boot()).power.claude.find(a => a.id === 'c1').state, 'held');
});
test('no account has room for a member: the page says when, and the lead is woken once there is room', async () => {
  const m = await machine({ accounts: [account('claudeAgent', 'c1', 'Claude Pro Subscription', 5), account('codex', 'x1', 'ChatGPT Plus Subscription', 5)] }); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' }); await until(() => m.calls().find(c => c.a[1] === 'start'));
  const tired = t => { const f = path.join(m.data, 'settings.json'); fs.writeFileSync(f, JSON.stringify({ ...m.saved(), tired: t })); }; tired({ x1: { at: Date.now(), until: Date.now() + 3_600_000, why: 'limit' } });
  const r = spawnSync(path.join(ROOT, 'bin/factory'), ['--project', id, 'send', 'builder', '--title', 'x'], { input: 'do it', encoding: 'utf8', env: { ...process.env, KARKHOONE_DATA: m.data, KARKHOONE_T3: path.join(m.home, 'bin/t3') } }); assert.notEqual(r.status, 0); assert.match(r.stderr, /No Codex account has room/); assert.equal(m.state(id).dry.member, 'builder');
  const v = await m.view(id); assert.equal(v.dry.vendor, 'codex'); assert.ok(v.dry.opens > Date.now()); assert.ok(!m.calls().some(c => /room again/.test(c.text)), 'not before there is room');
  tired({}); await until(async () => { await m.view(id); return m.calls().some(c => c.a[1] === 'send' && /room again for builder/.test(c.text)); }, 15_000); assert.equal(m.state(id).dry, undefined);
});
test('an account that may not use a brain: said plainly', () => {
  for (const m of ['There\'s an issue with the selected model (claude-opus-5-6). It may not exist or you may not have access to it. Run /model to pick a different model.', 'The \'gpt-6.3-astra\' model is not supported when using Codex with a ChatGPT account.', 'Model not found: gemini-4-neon']) assert.equal(trouble(m).kind, 'model', m);
  assert.equal(trouble('The model is temporarily unavailable. Try again later.').kind, 'other'); assert.equal(trouble('You\'ve hit your Opus limit').kind, 'limit');
});
test('the usual port is taken: the next one, and a second start only points to the first', async () => {
  const block = net.createServer().listen(4747, '127.0.0.1').on('error', () => {}); await new Promise(r => setTimeout(r, 60)); const m = await machine({ accounts: [] }, { port: null }); assert.ok(m.port > 4747 && m.port < 4760, String(m.port)); assert.equal(JSON.parse(fs.readFileSync(path.join(m.data, 'server.json'), 'utf8')).port, m.port);
  const two = await m.start(); assert.equal(two.port, m.port); assert.match(two.out, /از قبل روشنه/); block.close();
});

test('the lead\'s tool finds node by itself in a shell that has none', async () => {
  const m = await machine({ accounts: [account('claudeAgent', 'c1', 'Claude Pro Subscription', 10)] }), few = path.join(m.home, 'few'); fs.mkdirSync(few);
  for (const c of ['sh', 'cat', 'dirname']) fs.symlinkSync(fs.realpathSync(['/bin', '/usr/bin'].map(d => path.join(d, c)).find(f => fs.existsSync(f))), path.join(few, c));
  const call = data => spawnSync(path.join(ROOT, 'bin/factory'), ['help'], { encoding: 'utf8', env: { PATH: few, KARKHOONE_DATA: data } });
  assert.equal(fs.readFileSync(path.join(m.data, 'node'), 'utf8'), process.execPath); const r = call(m.data); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /delegate_task/); assert.notEqual(call(path.join(m.home, 'nowhere')).status, 0);
});
test('a member has only reported when their own thread is over, not when the user writes something in between', async () => {
  const all = { accounts: [account('claudeAgent', 'claude', 'Claude Max Subscription', 5)] }, helper = [{ childThreadId: 'kid-1', description: 'builder/t1 · سبد خرید' }], m = await machine({ ...all, pending: helper, kids: { 'kid-1': 'running' } }); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' });
  const busy = v => v.team.find(x => x.id === 'builder').busy, reports = v => v.timeline.filter(x => x.k === 'report').length, first = await until(async () => { const v = await m.view(id); return busy(v) && v; }); assert.equal(reports(first), 0);
  m.set({ ...all, pending: [], kids: { 'kid-1': 'running' } }); const asked = m.calls().length; await until(async () => { await m.view(id); return m.calls().slice(asked).filter(c => c.a[2] === 'kid-1').length > 1; }); const between = await m.view(id); assert.equal(reports(between), 0, 'still at work'); assert.equal(busy(between)?.at, busy(first).at, 'the clock goes on');
  m.set({ ...all, pending: [], kids: { 'kid-1': 'completed' } }); const end = await until(async () => { const v = await m.view(id); return reports(v) && v; }); assert.equal(reports(end), 1); assert.equal(busy(end), null);
});
test('a piece is where its people are: a checker, or a second pair of hands, sent without a word on the board is still seen at it', async () => {
  const all = { accounts: [account('claudeAgent', 'claude', 'Claude Max Subscription', 5)] }, at = who => ({ ...all, pending: [{ childThreadId: `kid-${who}`, description: `${who}/t1 · سبد خرید` }], kids: { [`kid-${who}`]: 'running' } }), m = await machine(at('reviewer')); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' }), file = path.join(m.data, 'projects', id, 'state.json');
  const s = m.state(id); s.tasks.t1 = { id: 't1', title: 'سبد خرید', status: 'building', by: 'builder', checker: null, tries: 0, fails: [], criteria: [{ text: 'کار می‌کنه', ok: null }], at: Date.now(), gate: null, review: null, milestone: 'm1' }; s.milestones = [{ id: 'm1', title: 'اول', tasks: ['t1'] }]; fs.writeFileSync(file, JSON.stringify(s));
  const seen = who => until(async () => { const v = await m.view(id); return v.team.find(x => x.id === who)?.busy && v; }), one = (await seen('reviewer')).tasks.t1; assert.deepEqual([one.status, one.checker, one.by], ['checking', 'reviewer', 'builder']); assert.equal(m.state(id).tasks.t1.status, 'building', 'only the picture changes, not the board of the lead');
  m.set(at('builder')); const two = (await seen('builder')).tasks.t1; assert.deepEqual([two.status, two.checker, two.hand], ['building', null, undefined]);
});
test('a lead who was already running hears once what the page has learned since, and a message comes back as the one that was sent', async () => {
  const m = await machine({ accounts: [account('claudeAgent', 'c1', 'Claude Max Subscription', 5)] }); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' }), sent = () => m.calls().filter(c => c.a[1] === 'send'), NEW = /What the page makes of your words/, file = path.join(m.data, 'projects', id, 'state.json');
  const first = await until(() => m.calls().find(c => c.a[1] === 'start')); assert.doesNotMatch(first.text, NEW, 'a new lead reads the whole book anyway'); await until(() => m.state(id).leader.thread); assert.equal((await m.post(`p/${id}/say`, { text: 'یک' })).code, 200); assert.doesNotMatch(sent()[0].text, NEW);
  const s = m.state(id); delete s.leader.page; fs.writeFileSync(file, JSON.stringify(s)); for (const text of ['دو', 'سه']) assert.equal((await m.post(`p/${id}/say`, { text })).code, 200); const [, two, three] = sent(); assert.match(two.text, NEW); assert.match(two.text, /دو$/); assert.doesNotMatch(three.text, NEW);
  await m.post(`p/${id}/say`, { text: 'این یکی', cid: 'c-page-1', at: { quote: 'سبد سفارش' } }); assert.match(sent()[3].text, /سبد سفارش/); const mine = await until(async () => (await m.view(id)).timeline.find(x => x.k === 'me' && x.id === 'c-page-1')); assert.deepEqual([mine.text, mine.about], ['این یکی', 'سبد سفارش']);
});
