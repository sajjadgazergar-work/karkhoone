// An account fails a member halfway: the factory writes down where things stood, rests that account, and the same step goes on by
// itself on the next best account. A pretend `t3` stands in for the real one.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-failover-')), repo = path.join(tmp, 'shop'), DATA = path.join(tmp, 'data'), T3HOME = path.join(tmp, 't3');
process.env.KARKHOONE_DATA = DATA; process.env.KARKHOONE_T3 = path.join(T3HOME, 't3'); process.env.KARKHOONE_T3_STORE = path.join(tmp, 'none.sqlite');

/* The pretend t3: `thread show` answers from threads.json, `thread start` makes a new thread, and every call is written down. */
const FAKE = `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), home = path.dirname(process.argv[1]), a = process.argv.slice(2), text = a.includes('-') ? fs.readFileSync(0, 'utf8') : '';
fs.appendFileSync(path.join(home, 'calls.jsonl'), JSON.stringify({ a, text }) + '\\n');
const threads = JSON.parse(fs.readFileSync(path.join(home, 'threads.json'), 'utf8')), say = x => { console.log(JSON.stringify(x)); process.exit(0); };
if (a[0] === 'thread' && a[1] === 'start') { if (threads.refuseStart) { console.error('could not start'); process.exit(1); } const n = Object.keys(threads).length + 1; say({ threadId: 'auto-' + n, runId: 'r' + n }); }
if (a[0] === 'thread' && a[1] === 'show') { const t = threads[a[2]]; if (!t) { console.error('no thread'); process.exit(1); } say({ thread: { id: a[2], status: t.status, providerInstanceId: t.account, link: 'http://localhost/' + a[2], runCount: 1, pendingRequestCount: 0 }, error: t.error || null, messages: t.messages || [] }); }
console.log('ok');`;
const threads = x => fs.writeFileSync(path.join(T3HOME, 'threads.json'), JSON.stringify(x)), calls = () => { try { return fs.readFileSync(path.join(T3HOME, 'calls.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
const starts = () => calls().filter(c => c.a[1] === 'start'), provider = c => c.a[c.a.indexOf('--provider') + 1];

let S, P, F, B, L, T, W;
const H = 3_600_000, now = Date.now(), iso = h => new Date(now + h * H).toISOString();
const acc = (id, used = 0, { driver = 'codex', plan = 'ChatGPT Plus Subscription' } = {}) => ({ id: `m:${id}`, driver, displayName: id, email: `${id}@example.invalid`, plan, limits: { checkedAt: iso(0), windows: [{ id: 's', kind: 'session', usedPercent: used, resetsAt: iso(3) }, { id: 'w', kind: 'weekly', usedPercent: 10, resetsAt: iso(100) }] } });
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b' } }).trim();
const LIMIT = { error: 'Codex API rate limit reached.', messages: [{ role: 'user', runId: 'k1', text: 'go' }, { role: 'assistant', runId: 'k1', text: 'I wrote the cart and half of the checkout.' }, { role: 'assistant', runId: 'k1', text: "You've hit your usage limit · resets 10:10am (UTC)" }] };

/** A fresh project with one piece in the builder's hands on `account`, and the paper they got. */
function project(id, account = 'codex_1') {
  S.create({ id, title: 'فروشگاه', path: repo, origin: 'existing', mode: 'continue' });
  S.act(id, 'plan', { milestones: [{ title: 'اول', tasks: [{ title: 'سبد خرید', plain: 'سبد', done: ['باز می‌شه'] }] }] });
  S.act(id, 'start', { task: 't1', by: 'builder', account }); const s = S.read(id); B.buildBrief(s, s.tasks.t1, 'Build the cart.'); return S.read(id);
}
const kid = (thread = 'kid-1') => ({ thread, member: 'builder', on: 't1', at: Date.now(), title: 'builder/t1 · سبد خرید', line: '' });

before(async () => {
  fs.mkdirSync(T3HOME, { recursive: true }); fs.writeFileSync(process.env.KARKHOONE_T3, FAKE, { mode: 0o755 }); threads({});
  fs.mkdirSync(repo, { recursive: true }); fs.writeFileSync(path.join(repo, 'cart.js'), 'one\n'); git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'x');
  fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'settings.json'), JSON.stringify({ accounts: { claude: ['claude_1'], codex: ['codex_1', 'codex_2'], gemini: ['gem_1'] }, held: {} }));
  S = await import('../lib/state.mjs'); P = await import('../lib/power.mjs'); F = await import('../lib/failover.mjs'); B = await import('../lib/briefs.mjs'); L = await import('../lib/live.mjs'); T = await import('../lib/trouble.mjs'); W = await import('../web/words.js');
  S.heard(P.byCompany([acc('codex_1', 10), acc('codex_2', 20), acc('claude_1', 10, { driver: 'claudeAgent', plan: 'Claude Max Subscription' }), acc('gem_1', 5, { driver: 'antigravity', plan: 'Google AI Pro' })]));
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('a real account error is told apart from a broken piece of work', () => {
  const f = x => F.fault(T.trouble(x)); assert.deepEqual(['Rate limit reached (429)', 'Your account is on hold', 'Not authenticated: please run /login', 'The model gpt-x does not exist or you do not have access', 'API Error: 529 {"type":"overloaded_error"}', 'Internal server error'].map(f), ['limit', 'held', 'signin', 'model', 'provider', 'provider']);
  assert.deepEqual(['ECONNRESET at foo.js:12', 'TypeError: x is undefined', ''].map(f), [null, null, null], 'a hiccup on this machine or a bug in the work is no reason to move');
});

test('the next account: same company first, another company only when the role allows it', () => {
  const s = project('pick'), b = S.board(), m = S.member(s, 'builder');
  assert.equal(F.next(s, m, 'codex_1', b).account.id, 'codex_2', 'another account of the same company');
  const dark = { ...b, codex: b.codex.map(a => ({ ...a, state: 'rest' })) }, x = F.next(s, m, 'codex_1', dark); assert.equal(x.cross, true); assert.notEqual(x.vendor, 'codex'); assert.equal(P.COMPANIES.includes(x.vendor), true);
  assert.deepEqual(F.next(s, { ...m, account: 'codex_1' }, 'codex_1', b), { why: 'tied' }, 'tied to that account by the user: not moved behind their back');
  const r = S.member(s, 'reviewer'), builder = { ...m, model: 'gemini-4-neon' }, onlyGem = { claude: b.claude.map(a => ({ ...a, state: 'rest' })), codex: b.codex.map(a => ({ ...a, state: 'rest' })), gemini: b.gemini };
  assert.deepEqual(F.next(s, { ...r, model: 'claude-opus-5-6', effort: 'low' }, 'claude_1', onlyGem, { builder }), { why: 'none' }, 'a checker never moves to the company of whoever built the piece');
});

test('cut off halfway: the step is written down, the account rests, and the same step goes on on another account', async () => {
  const s = project('shop'); assert.equal(S.lastRun(s, 't1').account, 'codex_1'); fs.writeFileSync(path.join(repo, 'cart.js'), 'one\ntwo\n'); threads({});
  const t3 = { start: async (...a) => { t3.got = a; return { threadId: 'auto-1' }; } }, r = { thread: { providerInstanceId: 'codex_1', status: 'failed' }, ...LIMIT };
  const x = await F.failover('shop', kid(), { t: T.stopOf(r), r, t3 }); assert.ok(x.kid, JSON.stringify(x));
  assert.deepEqual([x.kid.thread, x.kid.member, x.kid.on, x.to.account.id, x.kind], ['auto-1', 'builder', 't1', 'codex_2', 'limit']);
  const [folder, title, text, brain] = t3.got; assert.equal(folder, repo); assert.match(title, /^builder\/t1 · /, 'the crew knows whose and which piece'); assert.equal(brain.instance, 'codex_2'); assert.equal(brain.option, 'reasoningEffort');
  const after = S.read('shop'), runs = after.runs.filter(q => q.on === 't1'); assert.deepEqual([runs[0].cut, runs[0].end > 0, runs[1].auto, runs[1].account, runs[1].thread], ['limit', true, true, 'codex_2', 'auto-1']); assert.equal(after.tasks.t1.status, 'building', 'no failure: still in the same hands'); assert.equal(after.tasks.t1.tries, 0);
  const rest = S.settings().tired.codex_1; assert.equal(rest.why, 'limit'); assert.equal(new Date(rest.until).toISOString().slice(11, 16), '10:10', 'it rests until its company says it refills'); assert.equal(S.board().codex.find(a => a.id === 'codex_1').state, 'rest');
  const paper = JSON.parse(fs.readFileSync(x.handoff, 'utf8')); assert.deepEqual([paper.on, paper.step, paper.member, paper.from.account, paper.to.account, paper.why, paper.move], ['t1', 'build', 'builder', 'codex_1', 'codex_2', 'limit', 1]); assert.match(paper.lastWords, /usage limit|half of the checkout/); assert.ok(paper.touched.includes('cart.js'), 'what was already changed in the folder');
  const brief = fs.readFileSync(text.match(/\/\S+\.md/)[0], 'utf8'); assert.match(brief, /You take over halfway/); assert.match(brief, /moved you here by itself/); assert.match(brief, /Build the cart/, 'the original brief comes with it'); assert.match(brief, /cart\.js/);
  const e = S.events('shop').findLast(q => q.kind === 'again'); assert.deepEqual([e.auto, e.why, e.from, e.label], [true, 'limit', 'codex_1', 'codex_2']);
  assert.match(W.told(e, { team: after.team }), /^سهمیهٔ .*codex_1.* تموم شد؛ سازنده خودکار رفت روی .*codex_2.* و از همون‌جا ادامه می‌ده/u, 'one plain Persian line on the page');
  assert.throws(() => S.act('shop', 'again', { on: 't1' }), /already moved builder/, 'the lead cannot start it a second time');
  fs.writeFileSync(path.join(repo, 'cart.js'), 'one\n');
});

test('a few moves at most, then the lead and the user decide; nothing moves while paused or after the piece is over', async () => {
  S.changeSettings(x => { x.tired = {}; }); const s = project('cap'), t3 = { n: 0, start: async () => ({ threadId: `c-${++t3.n}` }) }, stop = id => ({ t: T.trouble('API Error: 503 Service Unavailable'), r: { thread: { providerInstanceId: id } }, t3 });
  let from = 'codex_1';
  for (let i = 0; i < F.MAX_MOVES; i++) { const x = await F.failover('cap', kid(), stop(from)); assert.ok(x.kid, `move ${i + 1}: ${JSON.stringify(x)}`); from = x.to.account.id; S.changeSettings(q => { q.tired = {}; }); }
  assert.deepEqual(await F.failover('cap', kid(), stop(from)), { why: 'cap' }); assert.equal(F.movesOf(S.read('cap'), 't1'), F.MAX_MOVES);
  assert.equal(S.settings().tired[from]?.why, 'provider', 'even when it does not move, the account that erred rests'); assert.ok(S.settings().tired[from].until - Date.now() < 11 * 60_000, 'a provider error rests only a short while');
  S.change('cap', 'system', st => S.over(st, 't1', { cut: 'provider' })); /* what the crew does when it does not move them */ S.act('cap', 'again', { on: 't1' }); assert.equal(F.movesOf(S.read('cap'), 't1'), 0, 'a hand-over by the lead starts the count again');
  S.act('cap', 'pause', { on: true }); assert.deepEqual(await F.failover('cap', kid(), stop('codex_2')), { why: 'paused' }); S.act('cap', 'pause', { on: false });
  S.act('cap', 'release', { task: 't1' }); assert.deepEqual(await F.failover('cap', kid(), stop('codex_2')), { why: 'done' });
});

test('through the lead\'s crew: the error is seen in T3, the job resumes on another account, and its report reaches the lead', async () => {
  S.changeSettings(x => { x.tired = {}; }); project('live'); threads({ 'kid-1': { status: 'failed', account: 'codex_1', ...LIMIT } });
  const changed = [], live = L.live('live', id => changed.push(id)); live.memo.kids = { 'kid-1': kid() };
  await live.crew([]); const kids = Object.values(live.memo.kids); assert.equal(kids.length, 1); const k = kids[0]; assert.notEqual(k.thread, 'kid-1'); assert.equal(k.auto, true);
  const st = starts().at(-1); assert.equal(provider(st), 'codex_2', 'the new thread runs on the other account'); assert.match(st.text, /handoffs\/t1-build-1-again-\d+\.md/);
  assert.equal(S.events('live').some(e => e.kind === 'report'), false, 'no false "reported" for the cut-off member');
  const v = live.view(), line = v.timeline.find(e => e.k === 'again'); assert.ok(line?.auto); assert.equal(v.team.find(m => m.id === 'builder').busy?.on, 't1', 'the page shows them still at it');
  threads({ 'kid-1': { status: 'failed', account: 'codex_1', ...LIMIT }, [k.thread]: { status: 'completed', account: 'codex_2', messages: [{ role: 'assistant', runId: 'k2', text: 'DONE: the cart and the checkout work.' }] } });
  await live.crew([]); assert.deepEqual(Object.keys(live.memo.kids), []); const rep = S.events('live').findLast(e => e.kind === 'report'); assert.match(rep.text, /checkout work/); assert.equal(rep.cut, undefined);
  assert.equal(live.memo.owed.length, 1, 'the lead is woken for it at the next quiet moment: nobody else would wake him');
});

test('when no account can take over, the lead hears it the way he always did', async () => {
  S.changeSettings(x => { x.tired = { codex_2: { at: Date.now(), until: Date.now() + H, why: 'limit' }, claude_1: { at: Date.now(), until: Date.now() + H, why: 'limit' }, gem_1: { at: Date.now(), until: Date.now() + H, why: 'limit' } }; });
  project('dry'); threads({ 'kid-1': { status: 'failed', account: 'codex_1', ...LIMIT } }); const live = L.live('dry', () => {}); live.memo.kids = { 'kid-1': kid() }; const n = starts().length;
  await live.crew([]); assert.equal(starts().length, n, 'nothing started'); const rep = S.events('dry').findLast(e => e.kind === 'report'); assert.equal(rep.cut, 'limit'); assert.equal(S.lastRun(S.read('dry'), 't1').cut, 'limit');
  S.changeSettings(x => { x.tired = {}; });
});
