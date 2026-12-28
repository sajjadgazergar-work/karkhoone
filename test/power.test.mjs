// Many accounts, one team: who gets the next job, and what happens when an account runs dry.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-power-')), repo = path.join(tmp, 'shop'); process.env.KARKHOONE_DATA = path.join(tmp, 'data');
const P = await import('../lib/power.mjs'), S = await import('../lib/state.mjs'), { refillAt, stopOf } = await import('../lib/trouble.mjs');
const H = 3_600_000, now = Date.now(), iso = h => new Date(now + h * H).toISOString();
/** An account the way T3 lists it: percent used now and this week, hours until each refills, hours since T3 looked. */
const acc = (id, used = 0, week = 0, { h = 3, d = 100, ago = 0, plan = 'ChatGPT Plus Subscription', driver = 'codex' } = {}) => ({ id: `m:${id}`, driver, displayName: id, email: `${id}@example.invalid`, plan, limits: { checkedAt: iso(-ago), windows: [{ id: 's', kind: 'session', usedPercent: used, resetsAt: iso(h) }, { id: 'w', kind: 'weekly', usedPercent: week, resetsAt: iso(d) }] } });
const job = (account, on, x = {}) => ({ on, member: 'builder', account, model: 'gpt-6.3-astra', effort: 'xhigh', at: now, ...x }), only = (list, extra) => ({ accounts: { claude: null, codex: list, gemini: null }, held: {}, tired: {}, ...extra });
const codex = (list, s, runs = [], leads = {}) => P.strip(s || only(list.map(a => a.id.slice(2))), P.byCompany(list), { runs, leads }, now).codex, next = (...a) => P.choose(codex(...a), { dollars: 2, take: 6 }, now)?.id;

test('equal accounts share the work: nobody gets a second job while another one is free', () => {
  const list = ['a', 'b', 'c', 'd'].map(id => acc(id)), runs = []; for (let i = 0; i < 4; i++) runs.push(job(next(list, null, runs), `t${i}`)); assert.equal(new Set(runs.map(r => r.account)).size, 4);
  const done = runs.map(r => ({ ...r, at: now - H, end: now - 60_000 })), more = []; for (let i = 0; i < 4; i++) more.push(job(next(list, null, [...done, ...more]), `t${i + 4}`)); assert.equal(new Set(more.map(r => r.account)).size, 4);
});
test('what refills soon is used first, but never an account that would run dry halfway', () => {
  assert.equal(next([acc('later', 0, 40, { d: 150 }), acc('soon', 0, 40, { d: 12 })]), 'soon'); assert.equal(next([acc('tight', 85, 40, { d: 12 }), acc('roomy', 30, 40, { d: 150 })]), 'roomy'); assert.equal(next([acc('week_out', 0, 96, { d: 12 }), acc('roomy', 60, 60, { d: 150 })]), 'roomy');
  assert.equal(next([acc('small'), acc('big', 0, 0, { plan: 'ChatGPT Pro Subscription' })]), 'big'); assert.equal(next([acc('free', 0, 0, { plan: 'ChatGPT Free Subscription' }), acc('plus', 70, 50)]), 'plus');
});
test('old numbers: a window that has refilled counts as full, and the factory counts its own work since T3 last looked', () => {
  assert.equal(codex([acc('a', 95, 10, { h: -.5 })])[0].left.now, 100); const [a, b] = codex([acc('a', 0, 0, { ago: 2 }), acc('b', 0, 0, { ago: 2 })], null, [job('a', 't1', { at: now - H, end: now - H / 2 })]); assert.ok(a.left.now < 95 && b.left.now === 100, JSON.stringify([a.left, b.left]));
  assert.equal(codex([acc('a', 20, 0, { ago: 0 })], null, [job('a', 't1', { at: now - 2 * H, end: now - H })])[0].left.now, 80, 'work T3 has already seen is not counted twice');
});
test('resting, stopped and switched-off accounts are never picked, not even by name', () => {
  const list = [acc('empty', 97), acc('stopped'), acc('off'), acc('tired'), acc('ok', 60, 60)], s = only(['empty', 'stopped', 'tired', 'ok'], { held: { stopped: { at: now } }, tired: { tired: { at: now, until: now + H, why: 'limit' } } }), b = codex(list, s), by = id => b.find(a => a.id === id);
  assert.deepEqual(Object.fromEntries(b.map(a => [a.id, a.state])), { empty: 'rest', off: 'off', ok: 'on', stopped: 'held', tired: 'rest' }); assert.ok(Math.abs(by('empty').until - now - 3 * H) < 2000); assert.ok(Math.abs(codex([acc('short', 95, 94, { h: 1, d: 60 })])[0].until - now - H) < 2000, 'it waits for the window that is really empty, not for the week'); assert.ok(Math.abs(codex([acc('week', 95, 99, { h: 1, d: 60 })])[0].until - now - 60 * H) < 2000); assert.equal(next(list, s), 'ok'); for (const want of ['empty', 'stopped', 'off', 'tired']) assert.equal(P.choose(b, { want }, now), null, want);
  assert.equal(P.choose([{ ...by('ok'), cant: ['gpt-6.3-astra'] }], { model: 'gpt-6.3-astra' }, now), null, 'an account that may not use that brain');
  const spent = (until, why = 'limit') => codex([acc('a', 40, 30)], only(['a'], { tired: { a: { at: now, until: now + until * H, why } } }))[0].left; assert.deepEqual([spent(2), spent(40), spent(2, 'signin')], [{ now: 0, week: 70 }, { now: 60, week: 0 }, { now: 60, week: 70 }], 'its company says it is used up: then it shows nothing left, whatever T3 read before');
});
test('the lead keeps away from the crew\'s accounts, and short and rich companies are named', () => {
  assert.equal(next([acc('a'), acc('b')], null, [], { a: 'shop' }), 'b'); const all = P.byCompany([acc('c1', 70, 50, { driver: 'claudeAgent' }), acc('c2', 97, 50, { driver: 'claudeAgent' }), ...['a', 'b', 'c'].map(id => acc(id))]), x = P.balance(P.strip({ accounts: { claude: ['c1', 'c2'], codex: ['a', 'b', 'c'], gemini: null } }, all, {}, now)); assert.deepEqual([x.short, x.rich], [['claude'], ['codex']]); assert.equal(x.claude.ready, 1);
  const one = P.balance(P.strip({ accounts: { claude: null, codex: null, gemini: ['g'] } }, P.byCompany([acc('g', 41, 12, { driver: 'antigravity' })]), {}, now)); assert.deepEqual(one.short, [], 'a single account that is half full is not short when its work is cheap');
});
test('it learns what a job really takes from two readings', () => {
  const runs = [job('a', 't1', { at: now - 2 * H, end: now - 1.5 * H })], t = P.learn({}, P.byCompany([acc('a', 0, 0, { ago: 3 })]), P.byCompany([acc('a', 90, 7)]), runs); assert.ok(t.codex > P.TAKES.codex, JSON.stringify(t)); assert.equal(P.learn({}, P.byCompany([acc('a', 0, 0, { ago: 3 })]), P.byCompany([acc('a', 40, 7, { h: 5 })]), runs), null, 'another window says nothing');
});
test('when an account opens again is read from what its company says', () => {
  const t = Date.UTC(2026, 11, 28, 9, 0); assert.equal(refillAt('You\'ve hit your session limit · resets 10:10am (UTC)', t), Date.UTC(2026, 11, 28, 10, 10)); assert.equal(refillAt('Try again in 2 hours 5 minutes.', t), t + 125 * 60_000);
  assert.equal(refillAt('You\'ve hit your weekly limit · resets Dec 30, 10am (UTC)', t), Date.UTC(2026, 11, 30, 10)); assert.equal(refillAt('resets Jan 2 at 8:30pm (UTC)', t), Date.UTC(2027, 0, 2, 20, 30));
  const real = stopOf({ error: 'Claude API rate limit reached. Try again later.', messages: [{ role: 'user', text: 'x' }, { role: 'assistant', text: 'You\'ve hit your 5-hour limit · resets 10:10am (UTC)' }] }); assert.equal(real.kind, 'limit'); assert.equal(new Date(real.until).toISOString().slice(11, 16), '10:10', 'T3 puts the time in the last words, not in the error');
});

/* through the lead's own command */
const f = (args, input = '') => { const r = spawnSync(path.join(ROOT, 'bin/factory'), args, { cwd: repo, input, encoding: 'utf8', env: { ...process.env, KARKHOONE_T3: '/bin/false' } }); return { code: r.status, out: r.stdout, err: r.stderr }; };
const ok = (args, input) => { const r = f(args, input); assert.equal(r.code, 0, `${args.join(' ')}\n${r.err}${r.out}`); return r.out; }, no = (args, input) => { const r = f(args, input); assert.notEqual(r.code, 0, `${args.join(' ')} should be refused, got: ${r.out}`); return r.err; };
const used = out => out.match(/"?providerInstanceId"?: ?"([^"]+)"/)?.[1], g = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
before(() => {
  fs.mkdirSync(repo, { recursive: true }); g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n'); g('add', '-A'); g('commit', '-qm', 'first');
  fs.mkdirSync(process.env.KARKHOONE_DATA, { recursive: true }); fs.writeFileSync(path.join(process.env.KARKHOONE_DATA, 'settings.json'), JSON.stringify({ accounts: { claude: 'claude_1', codex: 'codex', gemini: null }, held: {} }));
  S.heard(P.byCompany([acc('claude_1', 10, 10, { driver: 'claudeAgent' }), acc('claude_2', 20, 10, { driver: 'claudeAgent' }), acc('codex'), acc('codex_2', 5), acc('codex_3', 9), acc('codex_9', 0, 0, { plan: 'ChatGPT Free Subscription' }), acc('gem_1', 0, 0, { driver: 'antigravity' })]));
  S.create({ id: 'shop', title: 'فروشگاه', path: repo, origin: 'existing', mode: 'continue' });
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('a choice from the older version stays: one account per company until the user switches on the rest', () => {
  assert.deepEqual(S.settings().accounts, { claude: ['claude_1'], codex: ['codex'], gemini: null }); const said = ok(['accounts', 'on', 'all', '--why', 'همه']); assert.match(said, /Switched on: .*codex_2/); assert.match(said, /Tell the user once/); assert.doesNotMatch(ok(['accounts', 'on', 'codex']), /Tell the user once/); assert.deepEqual(S.settings().accounts.codex, ['codex', 'codex_2', 'codex_3']); assert.deepEqual(S.settings().accounts.gemini, ['gem_1']);
  S.heard(P.byCompany([...['codex', 'codex_2', 'codex_3', 'codex_4'].map((id, i) => acc(id, i * 3)), acc('claude_1', 10, 10, { driver: 'claudeAgent' }), acc('claude_2', 20, 10, { driver: 'claudeAgent' }), acc('gem_1', 0, 0, { driver: 'antigravity' })])); assert.ok(S.settings().accounts.codex.includes('codex_4'), 'an account added later joins by itself');
  assert.ok(!fs.readFileSync(path.join(process.env.KARKHOONE_DATA, 'accounts.json'), 'utf8').includes('@'), 'no mail addresses in the list the lead reads');
});
test('the lead does what the user says: provider, account, on and off', () => {
  assert.match(ok(['team', 'set', 'builder', '--provider', 'codex', '--why', 'گفتی']), /Codex|gpt|Astra/i); assert.equal(S.member(S.read('shop'), 'builder').model.startsWith('gpt'), true); ok(['team', 'set', 'builder', '--account', 'codex_3']); assert.equal(S.member(S.read('shop'), 'builder').account, 'codex_3');
  ok(['team', 'set', 'reviewer', '--account', 'claude_2']); assert.ok(S.member(S.read('shop'), 'reviewer').model.startsWith('claude'), 'an account of another company brings its brain'); ok(['team', 'set', 'builder', '--account', 'auto']); assert.equal(S.member(S.read('shop'), 'builder').account || null, null);
  ok(['accounts', 'off', 'codex_4', '--why', 'x']); assert.ok(!S.settings().accounts.codex.includes('codex_4')); assert.match(no(['team', 'set', 'builder', '--account', 'codex_77']), /No account/); S.changeSettings(s => { s.held.claude_2 = { at: now }; }); assert.match(no(['accounts', 'on', 'claude_2']), /Only the user/); S.changeSettings(s => { delete s.held.claude_2; });
  const list = ok(['accounts']); assert.match(list, /id:codex /); assert.doesNotMatch(list, /@example/);
});
test('each hand-over carries its account; cut off halfway, the same member goes on with another one and it is no failure', () => {
  ok(['card'], JSON.stringify({ goal: 'فروش', who: 'مشتری‌ها', works: ['خرید'] })); ok(['plan'], JSON.stringify({ milestones: [{ title: 'اول', why: 'x', tasks: ['یک', 'دو', 'سه'].map(title => ({ title, plain: title, done: ['باز می‌شه'] })) }] }));
  ok(['team', 'add', 'builder', '--provider', 'codex']); const a = used(ok(['start', 't1', '--by', 'builder'], 'Do it.')), b = used(ok(['start', 't2', '--by', 'builder2', '--apart'], 'Do it.')); assert.ok(S.settings().accounts.codex.includes(a)); assert.notEqual(a, b, 'two pieces at once go to two accounts');
  S.change('shop', 'system', s => S.over(s, 't1', { cut: 'limit' })); S.tire(a, 'limit', now + 2 * H); assert.match(ok([]), /factory again t1/); const out = ok(['again', 't1'], 'Mind the menu.'), c = used(out); assert.ok(c && c !== a, `${a} → ${c}`);
  const s = S.read('shop'), brief = fs.readFileSync(out.match(/\/[^\s"'`]+\.md/)[0], 'utf8'); assert.match(brief, /halfway/); assert.match(brief, /Mind the menu/); assert.equal(s.tasks.t1.status, 'building'); assert.equal(s.tasks.t1.fails || 0, 0); assert.equal(S.lastRun(s, 't1').account, c);
  assert.match(ok([]), /POWER \(/); assert.match(ok(['accounts']), /RESTS until/);
});
test('nobody left: said with numbers and a way out, not a dead end', () => {
  for (const id of S.settings().accounts.codex) S.tire(id, 'limit', now + 2 * H); assert.match(no(['send', 'builder', '--title', 'x'], 'y'), /--provider/); assert.match(ok([]), /Codex is short/);
});
