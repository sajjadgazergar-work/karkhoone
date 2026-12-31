// Step 2: you see who is doing what, also a member the factory moved to another account by itself, and you can change what you said.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-edit-')), repo = path.join(tmp, 'shop'), DATA = path.join(tmp, 'data'), T3HOME = path.join(tmp, 't3');
process.env.KARKHOONE_DATA = DATA; process.env.KARKHOONE_T3 = path.join(T3HOME, 't3'); process.env.KARKHOONE_T3_STORE = path.join(tmp, 'none.sqlite');
/* A pretend t3 that writes every call down and answers what the lead's loop asks. */
const FAKE = `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), home = path.dirname(process.argv[1]), a = process.argv.slice(2), text = a.includes('-') ? fs.readFileSync(0, 'utf8') : '';
fs.appendFileSync(path.join(home, 'calls.jsonl'), JSON.stringify({ a, text }) + '\\n');
const say = x => { console.log(JSON.stringify(x)); process.exit(0); };
if (a[0] === 'thread' && a[1] === 'send') { if (fs.existsSync(path.join(home, 'down'))) { console.error('No running T3 Code server'); process.exit(1); } say({ runId: 'r9', delivery: 'started' }); }
if (a[0] === 'thread' && a[1] === 'start') say({ threadId: 'lead-1', runId: 'r1' });
console.log('ok');`;
const calls = () => fs.readFileSync(path.join(T3HOME, 'calls.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)), sends = () => calls().filter(c => c.a[1] === 'send');
let S, L, W;

before(async () => {
  fs.mkdirSync(T3HOME, { recursive: true }); fs.writeFileSync(process.env.KARKHOONE_T3, FAKE, { mode: 0o755 }); fs.writeFileSync(path.join(T3HOME, 'calls.jsonl'), '');
  fs.mkdirSync(repo, { recursive: true }); fs.writeFileSync(path.join(repo, 'a.txt'), 'x\n'); execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo });
  fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'settings.json'), JSON.stringify({ accounts: { claude: ['claude_1'], codex: ['codex_1', 'codex_2'], gemini: null }, held: {} }));
  S = await import('../lib/state.mjs'); L = await import('../lib/live.mjs'); W = await import('../lib/work.mjs');
  S.create({ id: 'shop', title: 'فروشگاه', path: repo, origin: 'existing', mode: 'continue' }); S.change('shop', 'system', s => { s.leader.thread = 'lead-1'; s.leader.account = 'claude_1'; s.leader.applied = `claude_1|${S.member(s, 'lead').model}|${S.member(s, 'lead').effort}`; });
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** The lead's talk as T3 keeps it: two things you said, and his answers. */
const talk = live => live.hear({ thread: { status: 'completed' }, messages: [{ role: 'user', runId: 'r1', text: 'یه فروشگاه گل بساز، رنگش آبی باشه' }, { role: 'assistant', runId: 'r1', text: 'باشه، آبی.' }, { role: 'user', runId: 'r2', text: 'صفحهٔ سبد خرید هم بذار' }, { role: 'assistant', runId: 'r2', text: 'چشم.' }] });

test('you change something you said: the page shows the new words, and the lead hears what changed', async () => {
  const live = L.live('shop', () => {}); talk(live); const n = sends().length;
  await live.edit('r1', 1, 'یه فروشگاه گل بساز، رنگش سبز باشه');
  const me = live.view().timeline.filter(e => e.k === 'me'); assert.deepEqual(me.map(e => e.text), ['یه فروشگاه گل بساز، رنگش سبز باشه', 'صفحهٔ سبد خرید هم بذار']); assert.ok(me[0].edited > 0); assert.equal(me[0].was, 'یه فروشگاه گل بساز، رنگش آبی باشه'); assert.equal(me[1].edited, undefined);
  const sent = sends().slice(n); assert.equal(sent.length, 1, 'one message to the lead'); const text = sent[0].text; assert.match(text, /edited an earlier message/); assert.match(text, /آبی/); assert.match(text, /سبز/); assert.match(text, /change only that/);
  assert.ok(text.split('\n').every(l => l.startsWith('[karkhoone]')), 'only for the lead: nothing of it shows as a new message of yours');
  talk(live); assert.equal(live.view().timeline.find(e => e.k === 'me').text, 'یه فروشگاه گل بساز، رنگش سبز باشه', 'T3 cannot rewrite its record, so the edit stays over it');
  await live.edit('r1', 1, 'رنگش قرمز باشه'); const again = live.view().timeline.find(e => e.k === 'me'); assert.equal(again.text, 'رنگش قرمز باشه'); assert.equal(again.was, 'یه فروشگاه گل بساز، رنگش آبی باشه', 'the first words are kept'); assert.match(sends().at(-1).text, /It said: «یه فروشگاه گل بساز، رنگش سبز باشه»/, 'the lead hears the step from the last words');
  await live.edit('r2', 1, 'صفحهٔ سبد خرید و پرداخت هم بذار'); assert.match(sends().at(-1).text, /last message/, 'the last one is called the last one');
});

test('an edit that cannot be kept is refused in plain words, and a lead who could not hear it is said to the page', async () => {
  const live = L.live('shop', () => {}); talk(live); const n = sends().length;
  await assert.rejects(live.edit('r1', 1, '   '), /خالی/); await assert.rejects(live.edit('nope', 1, 'x'), /پیدا نکردم/); assert.deepEqual(await live.edit('r1', 1, 'رنگش قرمز باشه'), { same: true }); assert.equal(sends().length, n, 'nothing new for the lead');
  fs.writeFileSync(path.join(T3HOME, 'down'), ''); await assert.rejects(live.edit('r1', 1, 'رنگش زرد باشه'), /خاموش/); fs.rmSync(path.join(T3HOME, 'down')); assert.equal(live.memo.edits['r1|1'].failed, true);
});

test('a member the factory moved by itself keeps their place on the live screen', () => {
  S.act('shop', 'plan', { milestones: [{ title: 'اول', tasks: [{ title: 'سبد خرید', plain: 'سبد', done: ['باز می‌شه'] }] }] }); S.act('shop', 'start', { task: 't1', by: 'builder', account: 'codex_1' });
  S.change('shop', 'system', s => { S.over(s, 't1', { cut: 'limit' }); s.runs.push({ on: 't1', member: 'builder', account: 'codex_2', label: 'codex_2', at: Date.now(), auto: true, why: 'limit', thread: 'auto-1' }); });
  const w = new W.Work('shop'), s = S.read('shop'), crew = [{ thread: 'kid-1', member: 'builder', on: 't1', going: false, end: Date.now() - 5, at: Date.now() - 60_000 }];
  const k = w.moved(s, crew); assert.equal(k.length, 1); assert.deepEqual([k[0].thread, k[0].member, k[0].on, k[0].going, k[0].account, k[0].title], ['auto-1', 'builder', 't1', true, 'codex_2', 'سبد خرید']);
  assert.deepEqual(w.moved(s, [...crew, { thread: 'auto-1' }]), [], 'never twice'); S.change('shop', 'system', st => S.over(st, 't1')); assert.equal(w.moved(S.read('shop'), crew)[0].going, false, 'its report ends it'); w.close();
});

test('the page has the pieces: a line for everybody at work above where you write, and an edit on your own messages', () => {
  const chat = fs.readFileSync(new URL('../web/chat.js', import.meta.url), 'utf8'); assert.match(chat, /crewnow/); assert.match(chat, /this\.app\.live\(m\.id\)/); assert.match(chat, /post\('edit'/); assert.match(chat, /ویرایش شد/);
  const server = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8'); assert.match(server, /async edit\(id, b\)/);
});
