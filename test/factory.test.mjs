// The rules of the factory, driven the way an agent drives them: through the command.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-test-')), repo = path.join(tmp, 'shop');
process.env.KARKHOONE_DATA = path.join(tmp, 'data');
const S = await import('../lib/state.mjs'), V = await import('../lib/saves.mjs');
const f = (args, input = '') => { const r = spawnSync(path.join(ROOT, 'bin/factory'), args, { cwd: repo, input, encoding: 'utf8', env: { ...process.env, KARKHOONE_T3: '/bin/false' } }); return { code: r.status, out: r.stdout, err: r.stderr }; };
const ok = (args, input) => { const r = f(args, input); assert.equal(r.code, 0, `${args.join(' ')}\n${r.err}${r.out}`); return r.out; };
const no = (args, input) => { const r = f(args, input); assert.notEqual(r.code, 0, `${args.join(' ')} should be refused, got: ${r.out}`); return r.err; };
const g = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
const PLAN = JSON.stringify({ milestones: [
  { title: 'نسخهٔ اول', why: 'یه چیزی که بشه باز کرد', tasks: [{ title: 'صفحهٔ اول', plain: 'بازش می‌کنی و می‌بینی', done: ['باز می‌شه', 'روی گوشی درسته'] }, { title: 'متن‌ها', size: 'small', done: ['غلط نداره'] }] },
  { title: 'انتشار', tasks: [{ title: 'ورود', size: 'sensitive', done: ['فقط صاحبش وارد می‌شه'] }] }] });

before(() => {
  fs.mkdirSync(repo, { recursive: true }); g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't');
  fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n'); g('add', '-A'); g('commit', '-qm', 'first');
  S.changeSettings(s => { s.accounts = { claude: 'claude_x', codex: null, gemini: 'gem_x' }; s.rules = 'همیشه قبل از انتشار بپرس.'; });
  S.create({ id: 'shop', title: 'فروشگاه', path: repo, origin: 'existing', mode: 'continue' });
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('status tells the lead where things stand, and the user\'s own rules', () => {
  const out = ok([]); assert.match(out, /PROJECT shop/); assert.match(out, /همیشه قبل از انتشار بپرس/); assert.match(out, /No card yet/); assert.match(out, /Sonnet 5\.6 · high/); assert.match(out, /Gemini Neon/);
  ok(['card'], JSON.stringify({ goal: 'فروش', who: 'مشتری‌ها', works: ['خرید'] })); assert.match(ok([]), /No road yet/);
});
test('a plan makes a road, and a new plan never loses started work', () => {
  ok(['plan'], PLAN); let s = S.read('shop'); assert.deepEqual(Object.keys(s.tasks), ['t1', 't2', 't3']);
  assert.match(no(['plan'], JSON.stringify({ milestones: [{ title: 'x', tasks: [{ title: 'y' }] }] })), /done when/);
  assert.match(no(['plan'], '{oops'), /valid JSON/);
});
test('hand-over: the brief carries everything and the call carries the exact brain', () => {
  assert.match(no(['start', 't1', '--by', 'builder']), /Write the brief on stdin/); assert.match(no(['start', 't1', '--by', 'reviewer'], 'x'), /doesn't build/);
  const out = ok(['start', 't1', '--by', 'builder'], 'کاربر گفت آبی باشه. به فوتر دست نزن.');
  const call = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); assert.equal(call.title, 'builder/t1 · صفحهٔ اول'); assert.deepEqual(call.target, { providerInstanceId: 'claude_x', model: 'claude-sonnet-5-6', options: { effort: 'high' } }); assert.equal(call.isolation, 'shared');
  const brief = fs.readFileSync(call.task.match(/\/\S+\.md/)[0], 'utf8'); for (const bit of ['آبی', 'به فوتر دست نزن', 'باز می‌شه', 'gate t1', 'همیشه قبل از انتشار بپرس', 'مشتری‌ها']) assert.ok(brief.includes(bit), bit);
  assert.match(no(['start', 't2', '--by', 'builder']), /still on t1/); ok(['team', 'add', 'worker', '--why', 'تست']); assert.match(no(['start', 't2', '--by', 'worker']), /One writer at a time/);
  assert.match(ok(['start', 't2', '--by', 'worker', '--apart']), /"isolation": "worktree"/);
});
test('done needs proof: a real check, every line proven, and an independent yes', () => {
  assert.match(no(['done', 't1', '--say', 'حالا باز می‌شه']), /not proven yet/);
  const bad = f(['gate', 't1', '--', 'echo broken; exit 3']); assert.equal(bad.code, 1); assert.equal(S.read('shop').tasks.t1.gate.code, 3); assert.doesNotMatch(ok([]), /cannot open the result yet/);
  ok(['gate', 't1', '--', 'test', '-f', 'a.txt']); assert.match(ok([]), /cannot open the result yet/); assert.match(no(['done', 't1', '--say', 'x']), /nobody independent/);
  assert.match(no(['check', 't1', '--by', 'builder']), /doesn't check/); const out = ok(['check', 't1', '--by', 'reviewer'], 'دوبار کلیک کن'); assert.match(out, /gemini-4-neon/); assert.match(out, /"thought_level": "high"/);
  assert.match(no(['verdict', 't1', '--pass', '--as', 'builder', '--note', 'عالیه']), /independent/); assert.match(no(['criterion', 't1', '1', '--ok', '--as', 'reviewer']), /how you know/);
  ok(['criterion', 't1', '1', '--ok', '--as', 'reviewer', '--note', 'باز کردم']); ok(['verdict', 't1', '--pass', '--as', 'reviewer', '--note', 'خوبه']); assert.match(no(['done', 't1', '--say', 'x']), /#2/);
  ok(['criterion', 't1', '2', '--ok', '--as', 'reviewer', '--note', 'روی ۳۶۰ دیدم']); assert.match(ok(['done', 't1', '--say', 'حالا صفحهٔ اول باز می‌شه']), /delivered/); assert.equal(S.read('shop').tasks.t1.gap, undefined);
});
test('three failures in a row stop the loop', () => {
  ok(['back', 't2', '--why', 'یک']); for (const w of ['دو', 'سه']) { ok(['start', 't2', '--by', 'worker'], 'x'); ok(['back', 't2', '--why', w]); }
  assert.match(no(['start', 't2', '--by', 'worker'], 'x'), /come back 3 times/); const out = ok(['start', 't2', '--by', 'worker', '--anyway', 'مدل عوض شد'], 'x'); assert.match(fs.readFileSync(out.match(/\/\S+\.md/)[0], 'utf8'), /سه/);
  ok(['back', 't2', '--why', 'چهار']); ok(['drop', 't2', '--why', 'لازم نیست']);
});
test('a plan made later keeps delivered pieces', () => {
  ok(['plan'], JSON.stringify({ milestones: [{ title: 'فقط این', tasks: [{ title: 'ورود', size: 'sensitive', done: ['الف', 'ب'] }] }] })); const s = S.read('shop');
  assert.equal(s.tasks.t1.status, 'done'); assert.equal(s.tasks.t3.criteria.length, 2); assert.ok(s.milestones.some(m => m.tasks.includes('t1'))); assert.ok(Object.values(s.tasks).every(t => s.milestones.some(m => m.tasks.includes(t.id))));
});
test('the team can be changed, but only with what is plugged in', () => {
  assert.match(no(['team', 'set', 'builder', '--model', 'gpt-6.3-astra']), /No Codex account/); assert.match(no(['team', 'set', 'reviewer', '--effort', 'max']), /no level/); assert.match(no(['team', 'remove', 'lead']), /stays/);
  ok(['team', 'set', 'builder', '--model', 'claude-opus-5-6', '--effort', 'low', '--why', 'سریع‌تر']); assert.equal(S.member(S.read('shop'), 'builder').model, 'claude-opus-5-6'); S.act('shop', 'teamUndo', {}, 'user'); assert.equal(S.member(S.read('shop'), 'builder').model, 'claude-sonnet-5-6');
  ok(['team', 'preset', 'light']); const s = S.read('shop'); assert.equal(S.member(s, 'worker').state, 'rest'); assert.match(no(['start', 't3', '--by', 'worker'], 'x'), /resting/); ok(['team', 'add', 'guard']); assert.match(no(['team', 'add', 'guard']), /No free seat/);
});
test('questions: buttons, a limit, and a risk for approvals', () => {
  assert.match(no(['ask', 'منتشر کنم؟', '--kind', 'approval', '--option', 'آره', '--option', 'نه']), /--risk/); assert.match(no(['ask', 'x', '--option', 'تک']), /2 to 4/);
  ok(['ask', 'رنگ؟', '--option', 'آبی | آروم‌تره', '--option', 'قرمز', '--best', '1']); const q = S.read('shop').asks[0]; assert.deepEqual(q.options[0], { label: 'آبی', hint: 'آروم‌تره' }); S.act('shop', 'answer', { ask: 'q1', text: 'آبی', option: 1 }, 'user'); assert.throws(() => S.act('shop', 'answer', { ask: 'q1', text: 'x' }, 'user'));
});
test('pause stops new work', () => { S.act('shop', 'pause', { on: true }, 'user'); assert.match(no(['start', 't3', '--by', 'builder'], 'x'), /paused/); S.act('shop', 'pause', { on: false }, 'user'); });

test('save and restore: nothing is lost, the branch and staging area are untouched, secrets stay out', () => {
  fs.writeFileSync(path.join(repo, 'staged.txt'), 's'); g('add', 'staged.txt'); fs.writeFileSync(path.join(repo, '.env'), 'KEY=1'); const head = g('rev-parse', 'HEAD'), staged = g('diff', '--cached', '--name-only');
  const a = V.save('shop', 'خوب'); assert.ok(!g('ls-tree', '-r', '--name-only', `refs/karkhoone/shop/${a.id}`).includes('.env'));
  fs.writeFileSync(path.join(repo, 'a.txt'), 'broken\n'); fs.writeFileSync(path.join(repo, 'new.txt'), 'n'); fs.mkdirSync(path.join(repo, 'deep/er'), { recursive: true }); fs.writeFileSync(path.join(repo, 'deep/er/x.txt'), 'x'); fs.rmSync(path.join(repo, 'staged.txt'));
  const r = V.restore('shop', a.id); assert.equal(fs.readFileSync(path.join(repo, 'a.txt'), 'utf8'), 'one\n'); assert.ok(!fs.existsSync(path.join(repo, 'new.txt'))); assert.ok(!fs.existsSync(path.join(repo, 'deep'))); assert.ok(fs.existsSync(path.join(repo, 'staged.txt'))); assert.ok(fs.existsSync(path.join(repo, '.env')));
  assert.equal(g('rev-parse', 'HEAD'), head); assert.equal(g('diff', '--cached', '--name-only'), staged); V.restore('shop', r.safety); assert.equal(fs.readFileSync(path.join(repo, 'a.txt'), 'utf8'), 'broken\n'); assert.ok(fs.existsSync(path.join(repo, 'new.txt')));
});
test('diff shows new files too', () => { ok(['start', 't3', '--by', 'builder'], 'x'); fs.writeFileSync(path.join(repo, 'login.js'), 'let a=1\n'); assert.match(ok(['diff', 't3']), /login\.js/); });
test('twenty writers at once lose nothing', async () => {
  const before = S.read('shop').notes.length; const { spawn } = await import('node:child_process');
  await Promise.all(Array.from({ length: 20 }, (_, i) => new Promise(done => spawn(path.join(ROOT, 'bin/factory'), ['note', `یادداشت ${i}`], { cwd: repo }).on('close', done)))); const s = S.read('shop'); assert.equal(s.notes.length, before + 20); const n = S.events('shop').map(e => e.n); assert.equal(new Set(n).size, n.length);
});
test('finish line has twelve items and wants a reason', () => { assert.equal(ok(['finish']).trim().split('\n').length, 12); assert.match(no(['finish', 'phone', 'pass']), /how you know/); ok(['finish', 'phone', 'pass', '--note', 'روی ۳۶۰ دیدم']); });
test('the lead can use any company\'s strong brain, and one undo brings the old one back', () => {
  const lead = () => S.read('shop').team.find(m => m.role === 'lead'), was = lead().model; S.act('shop', 'teamSet', { member: 'lead', model: 'gemini-4-neon', effort: 'xhigh' }, 'user'); assert.equal(lead().model, 'gemini-4-neon');
  assert.throws(() => S.act('shop', 'teamSet', { member: 'lead', model: 'gpt-6.2-sol', effort: 'high' }, 'user'), S.Refuse); S.act('shop', 'teamUndo', {}, 'user'); assert.equal(lead().model, was);
});
test('a piece nobody is working on any more goes back in the queue', () => { assert.equal(S.read('shop').tasks.t3.status, 'building'); ok(['release', 't3']); assert.equal(S.read('shop').tasks.t3.status, 'todo'); assert.match(no(['release', 't3']), /not in anyone's hands/); });
test('what the lead mutters to himself in English stays out of a Farsi chat', async () => {
  const { Live } = await import('../lib/live.mjs'), l = new Live('shop', () => {}), said = () => l.memo.messages.filter(m => m.role === 'assistant').map(m => m.text);
  const u = (runId, text) => ({ role: 'user', runId, text }), a = (runId, text) => ({ role: 'assistant', runId, text }), hear = (status, ...messages) => { l.hear({ thread: { status }, messages }); return said(); };
  const first = [u('r1', '[karkhoone] You are the lead\nیه صفحهٔ ساده می‌خوام'), a('r1', 'فهمیدم؛ یه صفحهٔ ساده.'), a('r1', 'The hang was my own mistake: a stray `cat`.')];
  assert.deepEqual(hear('running', ...first), ['فهمیدم؛ یه صفحهٔ ساده.'], 'halfway through a turn');
  assert.deepEqual(hear('completed', ...first, a('r1', 'ساختنش شروع شد.')), ['فهمیدم؛ یه صفحهٔ ساده.', 'ساختنش شروع شد.'], 'and still after the turn');
  assert.equal(hear('completed', ...first).length, 2, 'the last words of a turn are never lost');
  assert.deepEqual(hear('running', u('r1', 'make me a page'), a('r1', 'Got it: one page.'), a('r1', 'Next')), ['Got it: one page.', 'Next'], 'someone who writes English reads English');
  assert.deepEqual(hear('running', u('r1', 'یه صفحه'), a('r1', 'باشه'), u('r2', '[karkhoone] A member reported.'), a('r2', 'Let me look at the diff.')), ['باشه'], 'a wake-up call does not change the language');
});
test('a project that began as one sentence gets a real name', async () => {
  const { gist, slug } = await import('../lib/folders.mjs'), where = path.join(tmp, 'greeting'); fs.mkdirSync(where);
  assert.equal(slug(gist('یه سایت برای کافه‌م که مشتری از روی میز سفارش بده')), 'sait-kafe-mshtri'); assert.equal(slug(gist('می‌خوام یه فروشگاه گل داشته باشم')).split('-')[0], 'froshgah'); assert.equal(slug('کافه نارنج'), 'kafe-narnj'); assert.equal(slug(gist('A landing page for my cafe')), 'landing-page-cafe'); assert.equal(slug(gist('؟')), 'project');
  S.create({ id: 'greeting', title: 'یه صفحهٔ ساده که اسمم', path: where, origin: 'new', mode: 'start', idea: 'x', unnamed: true }); const p = ['--project', 'greeting'];
  assert.match(ok([...p, 'card'], JSON.stringify({ goal: 'سلام' })), /no name of its own/); assert.doesNotMatch(ok([...p, 'card'], JSON.stringify({ title: 'سلام به اسم' })), /no name/); const s = S.read('greeting'); assert.equal(s.title, 'سلام به اسم'); assert.equal(s.unnamed, undefined); assert.equal(s.card.goal, 'سلام');
});
