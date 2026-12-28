// The factory's memory and its rules. The page, the server and the `factory` command all change it through here.
// One folder per project: state.json (now), events.jsonl (what happened), files/ (proof), handoffs/ (briefs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FINISH, LEVELS, MODELS, PRESETS, ROLES, SEATS, VENDORS, leadSeat, levelsOf, suits } from './catalog.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = process.env.KARKHOONE_DATA || path.join(ROOT, 'data');
export const dirOf = id => path.join(DATA, 'projects', id);

/** A rule said no. The message tells the agent what to do instead. */
export class Refuse extends Error {}
const refuse = message => { throw new Refuse(message); };

const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
export const writeJson = (file, value) => {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1), { mode: 0o600 }); fs.renameSync(tmp, file);
};
/** Several agents and the page can write at once, so every change happens under a lock. */
export function locked(dir, fn) {
  const lock = path.join(dir, '.lock'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let age = 0; try { age = Date.now() - fs.statSync(lock).mtimeMs; } catch { continue; }
      if (age > 10_000) { try { fs.rmdirSync(lock); } catch {} continue; }
      if (i > 400) throw new Error('The factory state is busy. Try again.');
      nap(15);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(lock); } catch {} }
}

/* settings shared by all projects: which account sits in each socket, and the user's own rules */
const SETTINGS = path.join(DATA, 'settings.json');
export const settings = () => ({ accounts: { claude: null, codex: null, gemini: null }, held: {}, rules: '', ...readJson(SETTINGS, {}) });
export const changeSettings = fn => locked(DATA, () => { const s = settings(); fn(s); writeJson(SETTINGS, s); return s; });

export const ids = () => { try { return fs.readdirSync(path.join(DATA, 'projects')).filter(id => fs.existsSync(path.join(dirOf(id), 'state.json'))); } catch { return []; } };
export const read = id => readJson(path.join(dirOf(id), 'state.json'), null) || refuse(`No project "${id}". Known projects: ${ids().join(', ') || 'none'}.`);
export const events = id => { try { return fs.readFileSync(path.join(dirOf(id), 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };

/** Run fn(state, emit) under the lock, then save the state and append what happened. */
export function change(id, by, fn) {
  return locked(dirOf(id), () => {
    const s = read(id), out = [];
    const emit = (kind, data = {}) => out.push({ n: ++s.seq.n, at: Date.now(), kind, by, ...data });
    const result = fn(s, emit);
    s.rev++; s.changedAt = Date.now();
    writeJson(path.join(dirOf(id), 'state.json'), s);
    if (out.length) fs.appendFileSync(path.join(dirOf(id), 'events.jsonl'), out.map(e => JSON.stringify(e) + '\n').join(''), { mode: 0o600 });
    return result;
  });
}

export const member = (s, id) => s.team.find(m => m.id === id);
const needMember = (s, id) => member(s, id) || refuse(`No member "${id}". On the team: ${s.team.map(m => m.id).join(', ')}.`);
const needTask = (s, id) => s.tasks[id] || refuse(`No piece "${id}". On the board: ${Object.keys(s.tasks).join(', ') || 'nothing yet, use `factory plan`'}.`);
const text = (v, name, max = 400) => { const t = String(v ?? '').trim(); if (!t) refuse(`${name} is empty.`); return t.length > max ? refuse(`${name} is too long (${t.length} characters, at most ${max}). Say it shorter.`) : t; };
const FA = '۰۱۲۳۴۵۶۷۸۹';
export const fa = n => String(n).replace(/\d/g, d => FA[d]);
export const vendorOf = m => MODELS[m.model].vendor;
export const isOver = t => t.status === 'done' || t.status === 'dropped';
export const nowMilestone = s => s.milestones.find(m => m.tasks.some(t => !isOver(s.tasks[t]))) || s.milestones.at(-1);

const SIZES = ['small', 'normal', 'sensitive'];
const criteriaOf = list => (list || []).map(c => ({ text: text(c, 'A "done when" line', 220), ok: null }));
function newTask(s, t, milestone) {
  const size = t.size || 'normal'; if (!SIZES.includes(size)) refuse(`size must be one of ${SIZES.join(', ')}.`);
  if (size !== 'small' && !(t.done || []).length) refuse(`"${t.title}" needs at least one "done when" line: something a person can see or do.`);
  const id = `t${++s.seq.t}`;
  s.tasks[id] = { id, title: text(t.title, 'title', 90), plain: t.plain ? text(t.plain, 'plain', 260) : '', size, milestone, status: 'todo', by: null, checker: null, criteria: criteriaOf(t.done), tries: 0, gate: null, review: null, createdAt: Date.now(), startedAt: null, doneAt: null };
  return id;
}

/** What is still unproven about a piece. An empty list means it may be called done. */
export function gapsOf(t) {
  const open = t.criteria.map((c, i) => [c, i + 1]).filter(([c]) => c.ok !== true);
  const out = [];
  if (!t.gate?.ok && (t.size !== 'small' || !t.criteria.length || open.length)) out.push(t.gate ? 'the last automatic check failed' : 'no automatic check was recorded (`factory gate`)');
  if (open.length && t.size !== 'small') out.push(`not proven: ${open.map(([c, i]) => `#${i} ${c.text}`).join(' | ')}`);
  if (t.size !== 'small' && !t.review?.ok) out.push(t.review ? 'the checker said no' : 'nobody independent has checked it (`factory check`)');
  return out;
}

const seatsLeft = (s, role) => SEATS[ROLES[role].zone] - s.team.filter(m => m.role !== 'lead' && ROLES[m.role].zone === ROLES[role].zone).length;
const freshId = (s, role) => { for (let i = 1; ; i++) { const id = i > 1 ? role + i : role; if (!member(s, id)) return id; } };
const nameFor = id => { const [, role, n] = id.match(/^([a-z]+)(\d*)$/); return ROLES[role].name + (n ? (role === 'builder' ? 'ٔ ' : ' ') + fa(n) : ''); };
function fits(model, effort, accounts) {
  const m = MODELS[model] || refuse(`Unknown model "${model}". Known: ${Object.keys(MODELS).join(', ')}.`);
  if (!levelsOf(model).includes(effort)) refuse(`${m.name} has no level "${effort}". Levels: ${levelsOf(model).join(', ')}.`);
  if (!accounts[m.vendor]) refuse(`No ${VENDORS[m.vendor].en} account is plugged in, so ${m.name} can't work. Only the user can plug one in, on the page under «تیم». Plugged in now: ${Object.keys(accounts).filter(v => accounts[v]).join(', ')}.`);
}
const keep = s => { s.teamLog.push(structuredClone(s.team)); s.teamLog = s.teamLog.slice(-12); };
const brain = m => `${MODELS[m.model].name}|${m.effort}`;
export const buildersNow = s => Object.values(s.tasks).filter(t => t.status === 'building');

/** Everything that can happen to a project. Each returns one short text for the agent that asked. */
export const acts = {
  plan(s, a, emit) {
    const list = a.milestones; if (!Array.isArray(list) || !list.length) refuse('Send JSON like {"milestones":[{"title":"…","why":"…","tasks":[{"title":"…","plain":"…","size":"normal","done":["…"]}]}]}.');
    if (list.length > 8) refuse(`${list.length} milestones is too many for one person to follow. Use at most 8; put later ideas in the last one.`);
    const old = s.tasks, started = t => t.status !== 'todo' || t.tries > 0, byTitle = new Map(Object.values(old).map(t => [t.title, t]));
    const had = Object.keys(old).length, next = [], used = new Set();
    for (const m of list) {
      const title = text(m.title, 'milestone title', 70), same = s.milestones.find(x => x.title === title);
      if (!Array.isArray(m.tasks) || !m.tasks.length) refuse(`Milestone "${title}" has no pieces.`);
      if (m.tasks.length > 12) refuse(`Milestone "${title}" has ${m.tasks.length} pieces. Split it: at most 12.`);
      const ms = { id: same?.id || `m${++s.seq.m}`, title, why: m.why ? text(m.why, 'why', 260) : '', tasks: [] };
      for (const t of m.tasks) {
        const known = byTitle.get(String(t.title || '').trim());
        if (known && !used.has(known.id)) {
          used.add(known.id); known.milestone = ms.id; ms.tasks.push(known.id);
          if (!started(known)) Object.assign(known, { plain: t.plain || known.plain, size: t.size || known.size, criteria: t.done?.length ? criteriaOf(t.done) : known.criteria });
        } else { const id = newTask(s, t, ms.id); used.add(id); ms.tasks.push(id); }
      }
      next.push(ms);
    }
    for (const m of s.milestones) { // finished or running work never disappears from the board
      const left = m.tasks.filter(id => !used.has(id) && started(old[id])); if (!left.length) continue;
      const same = next.find(x => x.id === m.id); if (same) same.tasks.unshift(...left); else next.splice(next.findIndex(x => !x.tasks.some(id => started(s.tasks[id]))) + 1 || next.length, 0, { ...m, tasks: left });
      left.forEach(id => used.add(id));
    }
    for (const id of Object.keys(s.tasks)) if (!used.has(id)) delete s.tasks[id];
    s.milestones = next;
    emit('plan', { first: !had, milestones: next.length, tasks: Object.keys(s.tasks).length });
    return `The road is on the page.\n${next.map(m => `${m.id} ${m.title}\n${m.tasks.map(id => `   ${id} [${s.tasks[id].size}] ${s.tasks[id].title}`).join('\n')}`).join('\n')}`;
  },
  add(s, a, emit) {
    let ms = a.milestone ? s.milestones.find(m => m.id === a.milestone) || refuse(`No milestone "${a.milestone}".`) : nowMilestone(s);
    if (!ms) { ms = { id: `m${++s.seq.m}`, title: 'کارهای تازه', why: '', tasks: [] }; s.milestones.push(ms); }
    const id = newTask(s, a, ms.id); ms.tasks.push(id); emit('add', { task: id, title: s.tasks[id].title });
    return `Added ${id} to ${ms.id}.`;
  },
  criteria(s, a) {
    const t = needTask(s, a.task); if (!a.done?.length) refuse('Give at least one --done "…".');
    t.criteria = [...(a.replace ? [] : t.criteria), ...criteriaOf(a.done)]; return `${t.id} is done when:\n${t.criteria.map((c, i) => `  #${i + 1} ${c.text}`).join('\n')}`;
  },
  start(s, a, emit, x) {
    if (s.paused) refuse('The user has paused the factory. Do not start anything. End your turn.');
    const t = needTask(s, a.task), m = needMember(s, a.by);
    if (!ROLES[m.role].can.includes('build')) refuse(`${m.id} doesn't build. Builders: ${s.team.filter(x => x.state === 'on' && ROLES[x.role].can.includes('build')).map(x => x.id).join(', ') || 'none, add one with `factory team add builder`'}.`);
    if (m.state !== 'on') refuse(`${m.id} is resting. Wake them first: \`factory team wake ${m.id}\`.`);
    fits(m.model, m.effort, x.accounts); if (t.status === 'building') refuse(`${t.id} is already being built by ${t.by}.`); if (t.status === 'done') refuse(`${t.id} is done. For changes add a new piece.`);
    const mine = buildersNow(s).find(x => x.by === m.id); if (mine) refuse(`${m.id} is still on ${mine.id}. One piece per member at a time.`);
    const others = buildersNow(s).filter(x => !x.apart);
    if (others.length && !a.apart) refuse(`One writer at a time in the same folder: ${others[0].by} is building ${others[0].id}. Wait for it, or, only if the two pieces touch different files, run this again with --apart (separate copy, you merge it afterwards).`);
    if (t.size !== 'small' && !t.criteria.length) refuse(`First write how we'll know it's done: \`factory criteria ${t.id} --done "…"\`.`);
    if (t.tries >= 3 && !a.anyway) refuse(`${t.id} has come back ${t.tries} times. Sending it again as it is won't help. Split it, give it to a stronger member (\`factory team set\`), have someone research it, or ask the user. If you did change something, add --anyway "what changed".`);
    Object.assign(t, { status: 'building', by: m.id, checker: null, startedAt: t.startedAt || Date.now(), at: Date.now(), gate: null, review: null, apart: !!a.apart });
    t.criteria.forEach(c => { c.ok = null; delete c.note; delete c.file; });
    emit('start', { task: t.id, title: t.title, member: m.id, again: t.tries || undefined });
    return '';
  },
  send(s, a, emit, x) {
    if (s.paused) refuse('The user has paused the factory. Do not start anything. End your turn.');
    const m = needMember(s, a.to); if (m.state !== 'on') refuse(`${m.id} is resting. Wake them first: \`factory team wake ${m.id}\`.`); fits(m.model, m.effort, x.accounts);
    const job = { id: `j${++s.seq.j}`, member: m.id, title: text(a.title, 'title', 90), at: Date.now() };
    s.jobs = [...s.jobs, job].slice(-30); emit('send', { job: job.id, title: job.title, member: m.id }); return job.id;
  },
  gate(s, a, emit) {
    const t = needTask(s, a.task); t.gate = { ok: !!a.ok, code: a.code, cmd: String(a.cmd).slice(0, 300), ms: a.ms, tail: String(a.tail || '').slice(-1800), at: Date.now() };
    emit('gate', { task: t.id, title: t.title, ok: t.gate.ok }); return t.gate.ok ? `Recorded: the check passed for ${t.id}.` : `Recorded: the check FAILED for ${t.id} (exit ${a.code}). Fix it and run the gate again; never weaken the check.`;
  },
  criterion(s, a, emit) {
    const t = needTask(s, a.task), c = t.criteria[a.n - 1] || refuse(`${t.id} has ${t.criteria.length} "done when" lines.`);
    if (a.ok && !a.note && !a.file) refuse('Say how you know: --note "what you did and saw", or --file screenshot.png.');
    Object.assign(c, { ok: !!a.ok, note: a.note ? text(a.note, 'note', 300) : undefined, file: a.file || undefined, by: a.as || 'lead', at: Date.now() });
    emit('criterion', { task: t.id, title: t.title, text: c.text, ok: c.ok, note: c.note, file: c.file }); return `${t.id} #${a.n}: ${c.ok ? 'proven' : 'not met'}.`;
  },
  check(s, a, emit, x) {
    if (s.paused) refuse('The user has paused the factory. Do not start anything. End your turn.');
    const t = needTask(s, a.task), m = needMember(s, a.by);
    if (!ROLES[m.role].can.includes('check')) refuse(`${m.id} doesn't check. Checkers: ${s.team.filter(x => ROLES[x.role].can.includes('check')).map(x => x.id).join(', ') || 'none, add one with `factory team add reviewer`'}.`);
    if (m.state !== 'on') refuse(`${m.id} is resting. Wake them first: \`factory team wake ${m.id}\`.`);
    fits(m.model, m.effort, x.accounts); if (t.by === m.id) refuse('Nobody checks their own work.'); if (!t.by) refuse(`${t.id} hasn't been built yet.`);
    Object.assign(t, { status: 'checking', checker: m.id, at: Date.now(), review: null });
    emit('check', { task: t.id, title: t.title, member: m.id });
    const b = member(s, t.by); return b && vendorOf(b) === vendorOf(m) ? `Note: ${m.id} and ${b.id} are both ${VENDORS[vendorOf(m)].en}. A checker from another vendor catches more; use one if it is plugged in.` : '';
  },
  verdict(s, a, emit) {
    const t = needTask(s, a.task), as = a.as || refuse('Say who you are: --as <your member id>.');
    if (as === t.by || as === 'lead') refuse('Only an independent checker gives the verdict.');
    t.review = { ok: !!a.pass, by: as, note: text(a.note, 'note', 900), at: Date.now() };
    emit('verdict', { task: t.id, title: t.title, member: as, ok: t.review.ok, note: t.review.note }); return `Verdict recorded: ${t.review.ok ? 'pass' : 'not yet'}.`;
  },
  release(s, a, emit) { const t = needTask(s, a.task); if (!['building', 'checking'].includes(t.status)) refuse(`${t.id} is not in anyone's hands.`); Object.assign(t, { status: 'todo', checker: null, at: Date.now() }); emit('release', { task: t.id, title: t.title }); return `${t.id} is back on the shelf, not counted as a failure.`; },
  mark(s, a) { needTask(s, a.task).base ||= a.base; return ''; },
  back(s, a, emit) {
    const t = needTask(s, a.task), why = text(a.why, 'why', 600); if (t.status === 'done') refuse(`${t.id} is done. For changes add a new piece.`);
    t.tries++; (t.fails ||= []).push({ why, by: t.by, at: Date.now() }); Object.assign(t, { status: 'todo', checker: null, at: Date.now() });
    if (t.by && s.stats[t.by]) s.stats[t.by].back++;
    emit('back', { task: t.id, title: t.title, member: t.by, why, tries: t.tries });
    return t.tries >= 3 ? `${t.id} has now come back ${t.tries} times. Change something before the next try: split it, use a stronger member, research it, or ask the user.` : `${t.id} is back on the shelf (try ${t.tries}). When you start it again, say exactly what to fix.`;
  },
  done(s, a, emit) {
    const t = needTask(s, a.task), say = text(a.say, 'say (one plain Farsi sentence: what the user can do now)', 260), gaps = gapsOf(t);
    if (t.status === 'todo') refuse(`${t.id} hasn't been built yet.`);
    if (gaps.length && !a.gap) refuse(`${t.id} is not proven yet:\n- ${gaps.join('\n- ')}\nClose these first. If one can't be closed, be honest with the user: add --gap "what wasn't checked and why" and it is shown on the page.`);
    Object.assign(t, { status: 'done', doneAt: Date.now(), at: Date.now(), say, gap: gaps.length ? text(a.gap, 'gap', 260) : undefined });
    const st = s.stats[t.by] ||= { done: 0, back: 0, ms: 0 }; st.done++; st.ms += t.doneAt - t.startedAt;
    const ms = s.milestones.find(m => m.tasks.includes(t.id)), whole = ms && ms.tasks.every(id => isOver(s.tasks[id]));
    emit('done', { task: t.id, title: t.title, member: t.by, checker: t.review?.by, say, gap: t.gap, milestone: whole ? ms.title : undefined });
    const left = Object.values(s.tasks).filter(x => !isOver(x)).length;
    return `${t.id} is delivered. ${whole ? `Milestone "${ms.title}" is complete: show the user the result and what comes next. ` : ''}${left ? `${left} pieces left.` : 'The board is empty: walk the finish line with the user (`factory finish`).'}`;
  },
  block(s, a, emit) { const t = needTask(s, a.task); t.status = 'blocked'; t.why = text(a.why, 'why', 300); t.at = Date.now(); emit('block', { task: t.id, title: t.title, why: t.why }); return `${t.id} is waiting: ${t.why}`; },
  unblock(s, a, emit) { const t = needTask(s, a.task); t.status = 'todo'; delete t.why; t.at = Date.now(); emit('unblock', { task: t.id, title: t.title }); return `${t.id} is back on the shelf.`; },
  drop(s, a, emit) { const t = needTask(s, a.task); t.status = 'dropped'; t.why = text(a.why, 'why', 300); t.at = Date.now(); emit('drop', { task: t.id, title: t.title, why: t.why }); return `${t.id} is off the road.`; },
  first(s, a, emit) { // the user moves a piece to the front of its milestone
    const t = needTask(s, a.task), m = s.milestones.find(x => x.tasks.includes(t.id)); if (t.status !== 'todo') refuse('این کار دیگه توی صف نیست.');
    const at = m.tasks.findIndex(id => s.tasks[id].status === 'todo'); m.tasks.splice(m.tasks.indexOf(t.id), 1); m.tasks.splice(at, 0, t.id); emit('first', { task: t.id, title: t.title }); return `${t.id} is next.`;
  },

  ask(s, a, emit) {
    const open = s.asks.filter(q => !q.answeredAt); if (open.length >= 3) refuse(`There are already ${open.length} open questions. Nobody likes a queue of questions: wait for the answers.`);
    const options = (a.options || []).map(o => { const [label, ...hint] = String(o).split('|'); return { label: text(label, 'option', 60), hint: hint.join('|').trim().slice(0, 160) }; });
    if (a.kind === 'approval' && !a.risk) refuse('An approval needs --risk: publish, spend, delete, contact or access.');
    if (options.length === 1 || options.length > 4) refuse('Give 2 to 4 options, or none for an open question.');
    const best = Number(a.best) || null; if (best && !options[best - 1]) refuse(`--best ${best} is not one of the options.`);
    const q = { id: `q${++s.seq.q}`, q: text(a.q, 'question', 240), why: a.why ? text(a.why, 'why', 300) : '', options, best, kind: a.kind || (options.length ? 'choice' : 'open'), risk: a.risk || null, task: a.task || null, at: Date.now() };
    s.asks.push(q); emit('ask', { ask: q.id }); return `${q.id} is in front of the user now. Do whatever doesn't depend on it, then end your turn. The answer arrives as a message.`;
  },
  answer(s, a, emit) {
    const q = s.asks.find(x => x.id === a.ask) || refuse('این سؤال پیدا نشد.'); if (q.answeredAt) refuse('این سؤال قبلاً جواب گرفته.');
    q.answer = text(a.text, 'answer', 4000); q.option = a.option || null; q.answeredAt = Date.now(); emit('answer', { ask: q.id, text: q.answer }); return q;
  },
  withdraw(s, a, emit) { const q = s.asks.find(x => x.id === a.ask) || refuse(`No question "${a.ask}".`); q.answeredAt = Date.now(); q.answer = null; emit('withdraw', { ask: q.id }); return `${q.id} is taken back.`; },

  say(s, a, emit) { s.line = { text: text(a.text, 'line', 120), at: Date.now() }; emit('say', { text: s.line.text }); return 'It is in your speech bubble.'; },
  note(s, a, emit) { s.notes = [...s.notes, { text: text(a.text, 'note', 400), at: Date.now() }].slice(-60); emit('note', { text: s.notes.at(-1).text }); return 'Written down. A fresh lead will see it.'; },
  card(s, a, emit) {
    const list = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => String(x).trim()).filter(Boolean).slice(0, 14);
    for (const k of ['goal', 'who', 'run', 'check', 'kind']) if (a[k] !== undefined) s.card[k] = String(a[k]).trim().slice(0, 600);
    for (const k of ['works', 'left', 'rules', 'no']) if (a[k] !== undefined) s.card[k] = list(a[k]);
    s.card.at = Date.now(); if (a.title) { s.title = text(a.title, 'title', 60); delete s.unnamed; } emit('card', {}); return `The project card is updated.${s.unnamed ? ' The project still has no name of its own: send `card` again with a short "title" (1 to 4 words in their language).' : ''}`;
  },
  /** What the user opens to try the thing: a folder with a page, a program the factory keeps on, or an address elsewhere. */
  live(s, a, emit) {
    let where = a.path ?? '/', l; if (!/^\/[^\s"'<>\\]*$/.test(where)) refuse('--path must look like /admin.');
    if (a.run) l = { kind: 'run', cmd: text(a.run, 'The command', 400) };
    else if (/^https?:\/\/[^\s"'<>]+$/.test(a.url || '')) l = { kind: 'url', url: a.url };
    else if (a.url) {
      let dir = path.resolve(s.path, a.url); if (/\.html?$/i.test(dir) && fs.existsSync(dir)) { if (path.basename(dir) !== 'index.html') where = `/${encodeURIComponent(path.basename(dir))}`; dir = path.dirname(dir); } else if (!fs.existsSync(path.join(dir, 'index.html'))) refuse(`There is no index.html in ${a.url}. Give the folder that holds the finished page, or start a program: factory live --run "npm run dev -- --port {port}".`);
      const rel = path.relative(s.path, dir); if (rel.startsWith('..') || path.isAbsolute(rel)) refuse('Give a folder inside the project.'); l = { kind: 'folder', dir: rel || '.' };
    } else refuse('Say what to open: a folder with index.html (factory live dist), a program (factory live --run "npm run dev -- --port {port}"), or an address (factory live https://…).');
    const was = s.live; s.live = { ...l, path: where, at: Date.now() }; if (!was || was.kind !== l.kind || was.url !== l.url) emit('live', { url: l.url }); return null;
  },
  show(s, a, emit) { const shot = { file: a.file || null, url: a.url || null, say: text(a.say, 'say', 260), task: a.task || null, at: Date.now() }; s.shots = [...s.shots, shot].slice(-60); emit('show', shot); return 'Shown to the user.'; },

  teamSet(s, a, emit, x) {
    const m = needMember(s, a.member), model = a.model || m.model, effort = a.effort || (a.model && !levelsOf(model).includes(m.effort) ? MODELS[model]?.base : m.effort);
    fits(model, effort, x.accounts); if (m.role === 'lead' && MODELS[model].lead === false) refuse(`${MODELS[model].name} is too small to lead.`);
    if (model === m.model && effort === m.effort) return `${m.id} already works with ${MODELS[model].name}, ${effort}.`;
    keep(s); const from = brain(m); Object.assign(m, { model, effort }); emit('team', { op: 'set', member: m.id, name: m.name, from, to: brain(m), why: a.why || '' });
    return `${m.id} now thinks with ${MODELS[model].name}, ${effort}.${Object.values(s.tasks).some(t => t.status === 'building' && t.by === m.id) ? ' The piece in their hands finishes with the old one.' : ''}`;
  },
  teamAdd(s, a, emit, x) {
    if (!ROLES[a.role] || a.role === 'lead') refuse(`role must be one of ${Object.keys(ROLES).filter(r => r !== 'lead').join(', ')}.`);
    if (!seatsLeft(s, a.role)) refuse(`No free seat for a ${a.role}. Rest or remove someone in that room first.`);
    const fit = suits(a.role, x.accounts, s.team), model = a.model || fit.model, effort = a.effort || (model === fit.model ? fit.effort : MODELS[model]?.base); fits(model, effort, x.accounts); keep(s);
    const id = freshId(s, a.role), m = { id, role: a.role, name: a.name ? text(a.name, 'name', 24) : nameFor(id), model, effort, state: 'on' }; s.team.push(m); s.stats[id] ||= { done: 0, back: 0, ms: 0 };
    emit('team', { op: 'add', member: id, name: m.name, to: brain(m), why: a.why || '' }); return `${id} joined: ${MODELS[model].name}, ${effort}.`;
  },
  teamRest(s, a, emit) { const m = needMember(s, a.member); if (m.role === 'lead') refuse('The lead never rests.'); if (m.state === 'rest') return `${m.id} is already resting.`; keep(s); m.state = 'rest'; emit('team', { op: 'rest', member: m.id, name: m.name, why: a.why || '' }); return `${m.id} is resting.`; },
  teamWake(s, a, emit, x) { const m = needMember(s, a.member); fits(m.model, m.effort, x.accounts); if (m.state === 'on') return `${m.id} is already awake.`; keep(s); m.state = 'on'; emit('team', { op: 'wake', member: m.id, name: m.name, why: a.why || '' }); return `${m.id} is back.`; },
  teamRemove(s, a, emit) {
    const m = needMember(s, a.member); if (m.role === 'lead') refuse('The lead stays.'); if (Object.values(s.tasks).some(t => ['building', 'checking'].includes(t.status) && (t.by === m.id && t.status === 'building' || t.checker === m.id))) refuse(`${m.id} is in the middle of a piece. Wait for it, or cancel it first.`);
    keep(s); s.team = s.team.filter(x => x !== m); emit('team', { op: 'remove', member: m.id, name: m.name, why: a.why || '' }); return `${m.id} left the team.`;
  },
  teamPreset(s, a, emit, x) {
    const p = PRESETS[a.name] || refuse(`Ready-made teams: ${Object.keys(PRESETS).join(', ')}.`), want = p.team(x.accounts); want.forEach(w => fits(w.model, w.effort, x.accounts)); keep(s);
    const used = new Set();
    for (const w of want) {
      let m = s.team.find(y => y.role === w.role && !used.has(y.id));
      if (!m) { const id = freshId(s, w.role); m = { id, role: w.role, name: nameFor(id) }; s.team.push(m); s.stats[id] ||= { done: 0, back: 0, ms: 0 }; }
      Object.assign(m, { model: w.model, effort: w.effort, state: 'on' }); used.add(m.id);
    }
    s.team.forEach(m => { if (m.role !== 'lead' && !used.has(m.id)) m.state = 'rest'; });
    emit('team', { op: 'preset', name: p.name, why: a.why || '' }); return `The team is now "${a.name}": ${want.map(w => `${w.role} ${MODELS[w.model].name} ${w.effort}`).join(', ')}. The others rest.`;
  },
  /** A plug was pulled: whoever ran on it goes on with the best brain that still has power. Builders first, so a checker can pick another company. */
  teamPower(s, a, emit, x) {
    const dark = s.team.filter(m => !x.accounts[vendorOf(m)]).sort((m, n) => (ROLES[m.role].zone === 'review') - (ROLES[n.role].zone === 'review')); if (!dark.length || !Object.values(x.accounts).some(Boolean)) return ''; keep(s);
    for (const m of dark) { const from = brain(m), { model, effort } = m.role === 'lead' ? leadSeat(x.accounts) : suits(m.role, x.accounts, s.team.filter(y => y !== m)); Object.assign(m, { model, effort }); emit('team', { op: 'set', member: m.id, name: m.name, from, to: brain(m), why: a.why || '' }); }
    return `New brains for ${dark.map(m => m.id).join(', ')}.`;
  },
  teamUndo(s, a, emit) { const last = s.teamLog.pop() || refuse('چیزی برای برگردوندن نیست.'); const busy = new Set(Object.values(s.tasks).flatMap(t => t.status === 'building' ? [t.by] : t.status === 'checking' ? [t.checker] : [])); s.team = [...last, ...s.team.filter(m => busy.has(m.id) && !last.some(l => l.id === m.id))]; emit('team', { op: 'undo' }); return 'The team is back to how it was.'; },

  finish(s, a, emit) {
    if (!s.finish.length) { s.finish = FINISH.map(([id, group, title]) => ({ id, group, title, state: 'open' })); emit('finish', { op: 'open' }); }
    if (a.id) {
      const f = s.finish.find(x => x.id === a.id) || refuse(`Items: ${s.finish.map(x => x.id).join(', ')}.`); if (!['pass', 'fail', 'skip', 'open'].includes(a.state)) refuse('State must be pass, fail, skip or open.');
      if (a.state !== 'open' && !a.note) refuse('Say how you know, in plain Farsi: --note "…".');
      Object.assign(f, { state: a.state, note: a.note ? text(a.note, 'note', 300) : undefined, file: a.file || undefined, at: Date.now() }); emit('finish', { op: 'item', item: f.id, title: f.title, state: f.state, note: f.note });
    }
    return s.finish.map(f => `${{ pass: '[x]', fail: '[!]', skip: '[-]', open: '[ ]' }[f.state]} ${f.id}: ${f.title}${f.note ? ` (${f.note})` : ''}`).join('\n');
  },
  saved(s, a, emit) { s.saves = [...s.saves, { id: a.id, title: a.title, at: Date.now(), auto: !!a.auto, files: a.files }].slice(-60); if (!a.auto) emit('save', { save: a.id, title: a.title }); return `Saved as ${a.id}.`; },
  restored(s, a, emit) { emit('restore', { save: a.id, title: a.title, safety: a.safety }); return `The files are back at ${a.id}. What was there before is saved as ${a.safety}.`; },
  pause(s, a, emit) { if (s.paused === !!a.on) return ''; s.paused = !!a.on; emit(a.on ? 'pause' : 'resume'); return a.on ? 'Paused.' : 'Going again.'; },
};
export const act = (id, name, args = {}, by = 'lead') => change(id, by, (s, emit) => acts[name](s, args, emit, { accounts: settings().accounts }));

export function create({ id, title, path: folder, origin, mode, idea, unnamed }) {
  const dir = dirOf(id); if (fs.existsSync(path.join(dir, 'state.json'))) refuse('این پروژه قبلاً توی کارخونه هست.');
  const { accounts } = settings(), team = [{ id: 'lead', ...leadSeat(accounts), name: 'سرتیم', state: 'on' }, ...PRESETS.balanced.team(accounts).map(t => ({ id: t.role, ...t, name: ROLES[t.role].name, state: 'on' }))];
  fs.mkdirSync(path.join(dir, 'files'), { recursive: true, mode: 0o700 }); fs.mkdirSync(path.join(dir, 'handoffs'), { recursive: true, mode: 0o700 });
  writeJson(path.join(dir, 'state.json'), {
    v: 1, rev: 0, id, title: text(title, 'title', 60), path: folder, origin, mode, idea: idea || '', unnamed: unnamed || undefined, createdAt: Date.now(), changedAt: Date.now(),
    seq: { n: 0, t: 0, m: 0, q: 0, j: 0, s: 0 }, leader: { thread: null, applied: null }, paused: false, line: null, live: null,
    card: {}, notes: [], milestones: [], tasks: {}, jobs: [], asks: [], shots: [], finish: [], saves: [], team, teamLog: [], stats: Object.fromEntries(team.map(m => [m.id, { done: 0, back: 0, ms: 0 }])),
  });
  return read(id);
}

/** Copy a proof into the factory, so it stays even if the agent's folder is cleaned. */
const KINDS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4', '.webm']);
export function stash(id, file) {
  const from = path.resolve(file), ext = path.extname(from).toLowerCase(); if (!KINDS.has(ext)) refuse(`Only pictures and videos can be shown (${[...KINDS].join(' ')}).`);
  let size; try { size = fs.statSync(from).size; } catch { refuse(`No file at ${from}.`); } if (size > 40e6) refuse('The file is over 40 MB. Make it smaller.');
  const name = `${Date.now().toString(36)}-${path.basename(from, ext).replace(/[^\w-]+/g, '-').slice(0, 40)}${ext}`; fs.copyFileSync(from, path.join(dirOf(id), 'files', name)); return name;
}
export { LEVELS };
