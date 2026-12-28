// Somebody else's machine: other accounts, T3 missing or off, a taken port. A pretend `t3` stands in for the real one.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MODELS, PRESETS, ROLES, VENDORS, leadSeat, levelsOf, suits } from '../lib/catalog.mjs';
import { best, byCompany, fill } from '../lib/power.mjs';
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
if (a[0] === 'thread' && a[1] === 'start') say({ threadId: 'mcp:lead', runId: 'r1' });
if (a[0] === 'thread' && a[1] === 'send') say({ runId: 'r2', delivery: 'started' });
if (a[0] === 'thread' && a[1] === 'show') say({ thread: { id: 'mcp:lead', status: s.error ? 'failed' : 'completed', link: 'http://localhost/x', pendingBackgroundTasks: [], runCount: 1 }, error: s.error || null, messages: [{ role: 'user', runId: 'r1', text: 'سلام' }, { role: 'assistant', runId: 'r1', text: 'سلام! بگو چی بسازیم.' }] });
console.log('ok');`;
let n = 0;
/** A machine of its own: accounts, a home folder and a factory. */
async function machine(state, { port, bin = true, settings } = {}) {
  const home = path.join(tmp, `m${++n}`), t3 = path.join(home, 'bin/t3'), data = path.join(home, 'data'); fs.mkdirSync(path.dirname(t3), { recursive: true }); fs.mkdirSync(data); if (bin) fs.writeFileSync(t3, FAKE, { mode: 0o755 });
  const set = s => fs.writeFileSync(path.join(home, 'bin/state.json'), JSON.stringify(s)); set(state); if (settings) fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify(settings));
  const env = { ...process.env, HOME: home, PATH: `${path.dirname(t3)}:${process.env.PATH}`, KARKHOONE_DATA: data, KARKHOONE_FIRST_PORT: String(45000 + n * 100), PORT: port === null ? '' : String(port || 22000 + Math.floor(Math.random() * 20000)) }; delete env.KARKHOONE_T3; delete env.T3CODE_HOME;
  const start = () => new Promise(ok => { const p = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'inherit'] }); running.push(p); let out = ''; p.stdout.on('data', d => { out += d; const m = out.match(/localhost:(\d+)/); if (m) ok({ p, port: +m[1], out }); }); });
  const one = await start(), at = `http://127.0.0.1:${one.port}`, h = { host: `localhost:${one.port}`, 'content-type': 'application/json', 'x-karkhoone': '1' };
  const boot = async () => (await fetch(`${at}/api/boot`)).json(), post = async (url, body) => { const r = await fetch(`${at}/api/${url}`, { method: 'POST', headers: h, body: JSON.stringify(body) }); return { code: r.status, ...(await r.json()) }; };
  return { ...one, home, data, set, boot, post, start, calls: () => fs.readFileSync(path.join(home, 'bin/calls.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)), saved: () => JSON.parse(fs.readFileSync(path.join(data, 'settings.json'), 'utf8')), state: id => JSON.parse(fs.readFileSync(path.join(data, 'projects', id, 'state.json'), 'utf8')) };
}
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
  assert.deepEqual(fill(s(), list).add, { claude: 'c_ok', codex: 'x_big', gemini: 'g_dark' }); assert.equal(fill(s({ held: { c_ok: {} } }), list).add.claude, 'c_full'); assert.equal(best(list.codex.filter(a => a.free)), null, 'a free account only by hand');
  assert.equal(fill(s({ accounts: { ...none, claude: 'mine' } }), list), null, 'somebody has chosen before'); assert.deepEqual(fill(s({ accounts: { ...none, claude: 'c_ok' }, auto: { claude: true, codex: true } }), list).add, { codex: 'x_big' }, 'a company that turns up later'); assert.equal(fill(s(), byCompany([])), null);
});
test('someone with only Codex: found, plugged in, and the lead starts on it', async () => {
  const m = await machine({ accounts: [account('codex', 'codex', 'ChatGPT Plus Subscription', 5, 'My Codex')] }), b = await m.boot();
  assert.deepEqual(b.plugged, { claude: null, codex: 'codex', gemini: null }); assert.equal(b.auto.codex, true); assert.equal(b.t3, null); assert.ok(Object.values(b.catalog.PRESETS).every(p => p.team.every(x => company(x) === 'codex')));
  const r = await m.post('projects', { way: 'start', idea: 'یه سایت برای گلدون‌هام' }); assert.equal(r.code, 200, r.error); const start = await until(() => m.calls().find(c => c.a[1] === 'start'));
  const flag = k => start.a[start.a.indexOf(k) + 1]; assert.equal(flag('--provider'), 'codex'); assert.equal(flag('--model'), 'gpt-6.3-astra'); assert.equal(flag('--option'), 'reasoningEffort=max'); assert.match(start.text, /گلدون/);
  assert.ok(fs.existsSync(path.join(m.home, 'projects', r.id, 'README.md'))); assert.ok(m.state(r.id).team.every(x => company(x) === 'codex'));
});
test('a pulled plug: the lead and his people go on with what still has power', async () => {
  const m = await machine({ accounts: [account('claudeAgent', 'claude', 'Claude Max Subscription', 5), account('antigravity', 'antigravity', 'Google account', 5)] }); await m.boot(); const { id } = await m.post('projects', { way: 'start', title: 'x', idea: 'y' });
  const brains = () => Object.fromEntries(m.state(id).team.map(x => [x.id, x.model])); assert.deepEqual(brains(), { lead: 'claude-opus-5-6', builder: 'claude-sonnet-5-6', reviewer: 'gemini-4-neon' });
  await m.post('plug', { vendor: 'claude', account: null }); assert.deepEqual(new Set(Object.values(brains())), new Set(['gemini-4-neon'])); assert.equal((await m.post('plug', { vendor: 'gemini', account: null })).code, 409); assert.equal((await m.boot()).plugged.claude, null, 'what a person unplugs stays unplugged');
  await m.post('plug', { vendor: 'claude', account: 'claude' }); await m.post(`p/${id}/team`, { op: 'teamUndo' }); assert.equal(brains().lead, 'claude-opus-5-6');
});
test('T3 off, missing or too old: the page says so and goes on by itself once it is there', async () => {
  const good = { accounts: [account('claudeAgent', 'claude', 'Claude Pro Subscription', 5)] }, off = await machine({ ...good, off: true }); let b = await off.boot(); assert.equal(b.t3.kind, 'off'); assert.match((await off.post('projects', { way: 'start', idea: 'x' })).error, /اول یه حساب/);
  off.set(good); b = await until(async () => { const x = await off.boot(); return x.plugged.claude && x; }); assert.equal(b.t3, null); assert.equal(b.plugged.claude, 'claude');
  assert.equal(trouble('T3 Code پیدا نشد (ENOENT).').kind, 'missing'); assert.equal(trouble('ERROR\n  Unknown subcommand "limits" for "t3 usage"').kind, 'old'); assert.equal(trouble('No running T3 Code server uses /home/x/.t3. Start T3 Code, then retry.').kind, 'off');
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
