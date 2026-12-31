// The factory's memory and its rules. The page, the server and the `factory` command all change it through here.
// One folder per project: state.json (now), events.jsonl (what happened), files/ (proof), handoffs/ (briefs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FINISH, LEAD_BRAINS, LEVELS, MODELS, PRESETS, ROLES, SEATS, VENDORS, leadSeat, levelsOf, suits } from './catalog.mjs';
import { COMPANIES, TAKES, adopt, balance, byCompany, choose, learn, price, strip, sum } from './power.mjs';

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

/* settings shared by all projects: which accounts are switched on, and the user's own rules */
const SETTINGS = path.join(DATA, 'settings.json'), LIST = path.join(DATA, 'accounts.json');
/** accounts[company] is the list of ids that are on, or null: a company without power. (It used to be a single id.) */
export const settings = () => { const s = { held: {}, tired: {}, all: {}, takes: {}, rules: '', ...readJson(SETTINGS, {}) }; s.accounts = Object.fromEntries(COMPANIES.map(v => { const l = [s.accounts?.[v]].flat().filter(Boolean); return [v, l.length ? l : null]; })); return s; };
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

/* the accounts, seen over all projects */
/** What T3 last said about them. The page and the lead's command share it, so both decide with the same numbers. */
export const accountsNow = () => readJson(LIST, byCompany([]));
export function heard(all) {
  const s = settings(), news = adopt(s, all), takes = learn(s.takes, accountsNow(), all, busyNow().runs); fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  writeJson(LIST, Object.fromEntries(COMPANIES.map(v => [v, all[v].map(({ email, ...a }) => a)]))); if (news || takes) changeSettings(x => { if (news) { const now = adopt(x, all); if (now) Object.assign(x, { accounts: now.accounts, auto: now.auto, seen: now.seen }); } if (takes) x.takes = takes; }); return news?.add || {};
}
let looked = 0, busy = null;
/** Who works on which account, and what was done on it before. */
export function busyNow() {
  if (busy && Date.now() - looked < 300) return busy; const runs = [], leads = {};
  for (const id of ids()) { let s; try { s = read(id); } catch { continue; } for (const r of s.runs || []) runs.push({ ...r, project: id, title: s.title, name: member(s, r.member)?.name || r.member }); if (s.leader.account && s.leader.thread) leads[s.leader.account] = s.title; }
  looked = Date.now(); return busy = { runs, leads };
}
export const board = (all = accountsNow()) => strip(settings(), all, busyNow());
export const COMPANY = { claude: 'claude', anthropic: 'claude', codex: 'codex', openai: 'codex', chatgpt: 'codex', gpt: 'codex', gemini: 'gemini', antigravity: 'gemini', google: 'gemini' };
const plain = x => String(x).toLowerCase().replace(/[۰-۹]/g, d => FA.indexOf(d)).replace(/[\s_-]/g, '');
/** An account by its id or by the name T3 shows. `id:codex` means that one account when a company has the same name. */
export function findAccount(b, x) {
  const id = String(x).replace(/^id:/, ''), all = COMPANIES.flatMap(v => b[v].map(a => ({ ...a, vendor: v })));
  return all.find(a => a.id === id) || all.find(a => plain(a.name) === plain(id) || plain(a.id) === plain(id)) || refuse(`No account "${x}". \`factory accounts\` lists them.`);
}
export const handle = a => COMPANY[a.id] ? `id:${a.id}` : a.id;
export const hour = t => Number.isFinite(t) && t ? `${new Date(t).toISOString().slice(0, 16).replace('T', ' ')} UTC` : 'an unknown time';
/** The account for this member's next job, or a refusal that says what to do instead. */
export function pickFor(m, want) {
  const b = board(), v = vendorOf(m), en = VENDORS[v].en, tied = want ? findAccount(b, want) : m.account && b[v].find(a => a.id === m.account), a = choose(b[v], { want: tied?.id, model: m.model, dollars: price(m), take: settings().takes[v] ?? TAKES[v] }); if (a && (!want || tied.vendor === v)) return a;
  if (want && tied.vendor !== v) refuse(`${tied.name} is a ${VENDORS[tied.vendor].en} account, but ${m.id} thinks with ${MODELS[m.model].name}.`);
  const x = balance(b), others = COMPANIES.filter(o => o !== v && x[o].ready).map(o => `${VENDORS[o].en} (${x[o].ready} with room, \`factory team set ${m.id} --provider ${o}\`)`), why = { off: 'is switched off', held: 'was stopped by its own company', gone: 'is no longer signed in to T3', rest: tied?.why === 'signin' ? 'was signed out of T3' : `is used up until ${hour(tied?.until)}` };
  throw Object.assign(new Refuse(`${tied ? `${m.id} is tied to ${tied.name}, and that account ${why[tied.state]}. \`factory team set ${m.id} --account auto\` lets the factory pick another one; if the user tied them on purpose, ask first.` : `No ${en} account has room now. The first one is back at ${hour(x[v].opens)}.`}${others.length ? ` Other companies: ${others.join(', ')}.` : ' No other company has room either: tell the user when it goes on, and end your turn.'}${x[v].off ? ` (${x[v].off} more ${en} accounts are switched off; only the user decides about those.)` : ''}`), { dry: { member: m.id, vendor: v } });
}
/** Switch accounts on or off, for all projects at once. `who`: ids, names, companies or "all". */
export function power({ op, who, why = '', project }, by = 'lead') {
  const b = board(), list = [who].flat().filter(Boolean), mine = by === 'user', done = { on: [], off: [] }; if (!['on', 'off', 'only'].includes(op) || !list.length) refuse('Say what: factory accounts on|off|only <account, company or all>.');
  const whole = list.flatMap(w => w === 'all' ? COMPANIES : COMPANY[String(w).toLowerCase()] || []), ones = list.filter(w => w !== 'all' && !COMPANY[String(w).toLowerCase()]).map(w => findAccount(b, w)); if (op === 'only' && whole.length) refuse('`only` takes accounts, not a company.');
  const stopped = ones.find(a => a.state === 'held'); if (stopped && op !== 'off' && !mine) refuse(`${stopped.name} was stopped by its own company. Only the user can switch it on again, on the page.`);
  changeSettings(s => {
    const was = new Set(COMPANIES.flatMap(v => s.accounts[v] || [])), set = (v, l) => { s.accounts[v] = l.length ? [...new Set(l)] : null; if (s.auto) delete s.auto[v]; };
    for (const v of whole) { set(v, op === 'on' ? [...(s.accounts[v] || []), ...b[v].filter(a => !a.free && a.state !== 'held').map(a => a.id)] : []); s.all[v] = op === 'on'; }
    if (op === 'only') for (const v of new Set(ones.map(a => a.vendor))) { set(v, []); s.all[v] = false; }
    for (const a of ones) { const l = s.accounts[a.vendor] || []; set(a.vendor, op === 'off' ? l.filter(x => x !== a.id) : [...l, a.id]); if (op !== 'off') { delete s.held[a.id]; delete s.tired[a.id]; } }
    if (!COMPANIES.some(v => s.accounts[v])) refuse(mine ? 'این آخرین حسابیه که روشنه. اول یکی دیگه رو روشن کن.' : 'That would leave the factory without any account. Switch another one on first.');
    const now = new Set(COMPANIES.flatMap(v => s.accounts[v] || [])), name = id => COMPANIES.flatMap(v => b[v]).find(a => a.id === id)?.name || id; done.on = [...now].filter(x => !was.has(x)).map(name); done.off = [...was].filter(x => !now.has(x)).map(name);
  });
  busy = null; if (done.on.length || done.off.length) for (const id of ids()) change(id, by, (s, emit) => { if (!project || project === id) emit('power', { ...done, why }); acts.teamPower(s, { why }, emit, { accounts: settings().accounts }); });
  const x = balance(board()), first = !mine && done.on.length && !settings().several && COMPANIES.some(v => x[v].on > 1); if (first) changeSettings(s => { s.several = true; });
  return `${[done.on.length && `Switched on: ${done.on.join(', ')}.`, done.off.length && `Switched off: ${done.off.join(', ')}.`].filter(Boolean).join(' ') || 'Nothing changed.'} On now: ${COMPANIES.map(v => `${VENDORS[v].en} ${x[v].on}`).join(', ')}.${first ? '\nThis is the first time several accounts of one company work together. Tell the user once, in one or two plain sentences: OpenAI\'s terms forbid getting around usage limits and Google\'s forbid rotating personal accounts automatically, so a company may close an account; they can go back to one each at any time.' : ''}`;
}
/** An account that stopped somebody rests, so the next hand-over takes another one. */
export const tire = (id, why, until, model) => { if (id) changeSettings(s => { if (why === 'model') { (s.cant ||= {})[id] = [...new Set([...(s.cant[id] || []), model])]; return; } s.tired[id] = { at: Date.now(), until: until || Date.now() + 3_600_000, why }; for (const k in s.tired) if (s.tired[k].until < Date.now()) delete s.tired[k]; }); };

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
  if (!accounts[m.vendor]) refuse(`No ${VENDORS[m.vendor].en} account is switched on, so ${m.name} can't work. With power now: ${Object.keys(accounts).filter(v => accounts[v]).join(', ')}. When the user wants ${VENDORS[m.vendor].en}: \`factory accounts on ${m.vendor}\`.`);
}
const keep = s => { s.teamLog.push(structuredClone(s.team)); s.teamLog = s.teamLog.slice(-12); };
const brain = m => `${MODELS[m.model].name}|${m.effort}`;
/** Note who works on which account from now on. */
function hand(s, m, on, x, want) { const a = (x.pick || pickFor)(m, want); delete s.dry; s.runs = [...(s.runs || []), { on, member: m.id, account: a.id, label: a.name, model: m.model, effort: m.effort, at: Date.now() }].slice(-200); busy = null; return { account: a.id, label: a.name }; }
/** That work is over. `cut` says what stopped it when it was not finished. `member` and `before` keep a newer hand-over of the same piece out of it. */
export const over = (s, on, { cut, member: who, before = Infinity } = {}) => { for (const r of s.runs || []) if (r.on === on && !r.end && r.at <= before && (!who || r.member === who)) Object.assign(r, { end: Date.now() }, cut && { cut }); busy = null; };
export const lastRun = (s, on) => (s.runs || []).findLast(r => r.on === on);
export const buildersNow = s => Object.values(s.tasks).filter(t => t.status === 'building');

/** Kinds of question and how many options each takes. The page draws every kind its own way. */
export const ASKS = { choice: [2, 4], many: [2, 8], order: [2, 8], color: [2, 6], scale: [0, 0], number: [0, 0], open: [0, 0], approval: [0, 4] };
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
    emit('start', { task: t.id, title: t.title, member: m.id, again: t.tries || undefined, ...hand(s, m, t.id, x, a.account) });
    return '';
  },
  send(s, a, emit, x) {
    if (s.paused) refuse('The user has paused the factory. Do not start anything. End your turn.');
    const m = needMember(s, a.to); if (m.state !== 'on') refuse(`${m.id} is resting. Wake them first: \`factory team wake ${m.id}\`.`); fits(m.model, m.effort, x.accounts);
    const job = { id: `j${++s.seq.j}`, member: m.id, title: text(a.title, 'title', 90), at: Date.now() };
    s.jobs = [...s.jobs, job].slice(-30); emit('send', { job: job.id, title: job.title, member: m.id, ...hand(s, m, job.id, x, a.account) }); return job.id;
  },
  /** Somebody was cut off halfway (their account ran out): the same job goes on with the same member on another account. */
  again(s, a, emit, x) {
    if (s.paused) refuse('The user has paused the factory. Do not start anything. End your turn.');
    const t = s.tasks[a.on], j = !t && s.jobs.find(q => q.id === a.on); if (!t && !j) needTask(s, a.on); if (t && !['building', 'checking'].includes(t.status)) refuse(`${t.id} is not in anyone's hands. Use \`start\` or \`check\`.`);
    const m = needMember(s, t ? t.status === 'checking' ? t.checker : t.by : j.member), auto = lastRun(s, a.on); if (auto?.auto && !auto.end) refuse(`The factory already moved ${m.id} to ${auto.label} by itself after the last account stopped. Do not start it again: wait for their report, the factory wakes you.`); fits(m.model, m.effort, x.accounts); over(s, a.on); if (t) { t.at = Date.now(); if (t.status === 'building') t.gate = null; } else { j.at = Date.now(); delete j.endedAt; }
    emit('again', { [t ? 'task' : 'job']: a.on, title: (t || j).title, member: m.id, ...hand(s, m, a.on, x, a.account) }); return m.id;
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
    over(s, t.id); emit('check', { task: t.id, title: t.title, member: m.id, ...hand(s, m, t.id, x, a.account) });
    const b = member(s, t.by); return b && vendorOf(b) === vendorOf(m) ? `Note: ${m.id} and ${b.id} are both ${VENDORS[vendorOf(m)].en}. A checker from another vendor catches more; use one if it is plugged in.` : '';
  },
  verdict(s, a, emit) {
    const t = needTask(s, a.task), as = a.as || refuse('Say who you are: --as <your member id>.');
    if (as === t.by || as === 'lead') refuse('Only an independent checker gives the verdict.');
    t.review = { ok: !!a.pass, by: as, note: text(a.note, 'note', 900), at: Date.now() };
    emit('verdict', { task: t.id, title: t.title, member: as, ok: t.review.ok, note: t.review.note }); return `Verdict recorded: ${t.review.ok ? 'pass' : 'not yet'}.`;
  },
  release(s, a, emit) { const t = needTask(s, a.task); if (!['building', 'checking'].includes(t.status)) refuse(`${t.id} is not in anyone's hands.`); over(s, t.id); Object.assign(t, { status: 'todo', checker: null, at: Date.now() }); emit('release', { task: t.id, title: t.title }); return `${t.id} is back on the shelf, not counted as a failure.`; },
  /** Which saves stand before and after a piece, and how much it changed: `base` is before the first try, `from` before this one. */
  mark(s, a) { const t = needTask(s, a.task); if (a.base) t.base ||= a.base; for (const k of ['from', 'after', 'made']) if (a[k]) t[k] = a[k]; return ''; },
  /** Plain names for folders and files, so the page can say «ویترین فروشگاه» instead of store-front/src. */
  places(s, a, emit) {
    const all = { ...(a.replace ? {} : s.places) }; for (const [k, v] of Object.entries(a.names || {})) { const p = String(k).replace(/^\.?\/+|\/+$/g, ''); if (!p || p.includes('..')) refuse(`"${k}" is not a folder or file of this project.`); if (v === null || v === '') delete all[p]; else all[p] = text(v, `The name for ${p}`, 40); }
    if (!Object.keys(all).length) refuse('Send JSON like {"store-front":"ویترین فروشگاه","store-front/src/pages/checkout.jsx":"صفحهٔ پرداخت"}.'); if (Object.keys(all).length > 80) refuse('At most 80 names: the main folders, and the files people will hear about.'); s.places = all; emit('places', { n: Object.keys(all).length }); return `${Object.keys(all).length} places have a plain name now.`;
  },
  back(s, a, emit) {
    const t = needTask(s, a.task), why = text(a.why, 'why', 600); if (t.status === 'done') refuse(`${t.id} is done. For changes add a new piece.`);
    over(s, t.id); t.tries++; (t.fails ||= []).push({ why, by: t.by, at: Date.now() }); Object.assign(t, { status: 'todo', checker: null, at: Date.now() });
    if (t.by && s.stats[t.by]) s.stats[t.by].back++;
    emit('back', { task: t.id, title: t.title, member: t.by, why, tries: t.tries });
    return t.tries >= 3 ? `${t.id} has now come back ${t.tries} times. Change something before the next try: split it, use a stronger member, research it, or ask the user.` : `${t.id} is back on the shelf (try ${t.tries}). When you start it again, say exactly what to fix.`;
  },
  done(s, a, emit) {
    const t = needTask(s, a.task), say = text(a.say, 'say (one plain Farsi sentence: what the user can do now)', 260), gaps = gapsOf(t);
    if (t.status === 'todo') refuse(`${t.id} hasn't been built yet.`);
    if (gaps.length && !a.gap) refuse(`${t.id} is not proven yet:\n- ${gaps.join('\n- ')}\nClose these first. If one can't be closed, be honest with the user: add --gap "what wasn't checked and why" and it is shown on the page.`);
    Object.assign(t, { status: 'done', doneAt: Date.now(), at: Date.now(), say, gap: gaps.length ? text(a.gap, 'gap', 260) : undefined });
    over(s, t.id); const st = s.stats[t.by] ||= { done: 0, back: 0, ms: 0 }; st.done++; st.ms += t.doneAt - t.startedAt;
    const ms = s.milestones.find(m => m.tasks.includes(t.id)), whole = ms && ms.tasks.every(id => isOver(s.tasks[id]));
    emit('done', { task: t.id, title: t.title, member: t.by, checker: t.review?.by, say, gap: t.gap, milestone: whole ? ms.title : undefined });
    const left = Object.values(s.tasks).filter(x => !isOver(x)).length;
    return `${t.id} is delivered. ${whole ? `Milestone "${ms.title}" is complete: show the user the result and what comes next. ` : ''}${left ? `${left} pieces left.` : 'The board is empty: walk the finish line with the user (`factory finish`).'}`;
  },
  block(s, a, emit) { const t = needTask(s, a.task); t.status = 'blocked'; t.why = text(a.why, 'why', 300); t.at = Date.now(); emit('block', { task: t.id, title: t.title, why: t.why }); return `${t.id} is waiting: ${t.why}`; },
  unblock(s, a, emit) { const t = needTask(s, a.task); t.status = 'todo'; delete t.why; t.at = Date.now(); emit('unblock', { task: t.id, title: t.title }); return `${t.id} is back on the shelf.`; },
  drop(s, a, emit) { const t = needTask(s, a.task); over(s, t.id); t.status = 'dropped'; t.why = text(a.why, 'why', 300); t.at = Date.now(); emit('drop', { task: t.id, title: t.title, why: t.why }); return `${t.id} is off the road.`; },
  first(s, a, emit) { // the user moves a piece to the front of its milestone
    const t = needTask(s, a.task), m = s.milestones.find(x => x.tasks.includes(t.id)); if (t.status !== 'todo') refuse('این کار دیگه توی صف نیست.');
    const at = m.tasks.findIndex(id => s.tasks[id].status === 'todo'); m.tasks.splice(m.tasks.indexOf(t.id), 1); m.tasks.splice(at, 0, t.id); emit('first', { task: t.id, title: t.title }); return `${t.id} is next.`;
  },

  ask(s, a, emit) {
    const open = s.asks.filter(q => !q.answeredAt); if (open.length >= 3) refuse(`There are already ${open.length} open questions. Nobody likes a queue of questions: wait for the answers.`);
    const options = (a.options || []).map(o => { const [label, ...hint] = String(o).split('|'); const pic = /^\s*files:([\w.-]+)\s*$/.exec(hint.at(-1) || '')?.[1]; if (pic) hint.pop(); const colors = (hint.at(-1) || '').match(/#[0-9a-f]{6}\b/gi)?.slice(0, 6); if (colors) hint.pop(); return { label: text(label, 'option', 60), hint: hint.join('|').trim().slice(0, 160), ...(pic && { pic }), ...(colors && { colors }) }; });
    if (a.kind === 'approval' && !a.risk) refuse('An approval needs --risk: publish, spend, delete, contact or access.');
    const kind = a.kind || (options.length ? 'choice' : 'open'), room = ASKS[kind] || refuse(`Kinds of question: ${Object.keys(ASKS).join(', ')}.`); if (options.length < room[0] || options.length > room[1] || options.length === 1) refuse(room[1] ? `Give ${Math.max(2, room[0])} to ${room[1]} options${room[0] ? '' : ', or none for an open question'}.` : `A ${kind} question has no options.`);
    if (kind === 'color' && options.some(o => !o.colors)) refuse('Give every option its colours: --option "نارنجی گرم | #e2553f #ffc83d #f3f1f6".');
    const span = {}; if (kind === 'number' || kind === 'scale') { const n = (x, d) => Number.isFinite(Number(x)) && x !== undefined && x !== null && x !== '' ? Number(x) : d; Object.assign(span, { min: n(a.min, kind === 'scale' ? 1 : 0), max: n(a.max, kind === 'scale' ? 5 : 100), step: n(a.step, 1), start: n(a.best, null), unit: String(a.unit || '').slice(0, 24), low: String(a.low || '').slice(0, 40), high: String(a.high || '').slice(0, 40) }); if (!(span.max > span.min) || !(span.step > 0) || kind === 'scale' && (span.max - span.min) / span.step > 10) refuse(kind === 'scale' ? 'A scale has at most 11 steps: --min 1 --max 5 --low "ساده" --high "پر از جزئیات".' : '--max must be more than --min, and --step more than 0.'); }
    const best = span.max === undefined && Number(a.best) || null; if (best && !options[best - 1]) refuse(`--best ${best} is not one of the options.`);
    const q = { id: `q${++s.seq.q}`, q: text(a.q, 'question', 240), why: a.why ? text(a.why, 'why', 300) : '', options, best, kind, ...span, risk: a.risk || null, task: a.task || null, at: Date.now() };
    s.asks.push(q); emit('ask', { ask: q.id }); return `${q.id} is in front of the user now. Do whatever doesn't depend on it, then end your turn. The answer arrives as a message.`;
  },
  answer(s, a, emit) {
    const q = s.asks.find(x => x.id === a.ask) || refuse('این سؤال پیدا نشد.'); if (q.answeredAt) refuse('این سؤال قبلاً جواب گرفته.');
    q.answer = text(a.text, 'answer', 4000); q.option = Array.isArray(a.option) ? a.option.map(Number).filter(n => q.options[n - 1]).slice(0, 8) : a.option || null; q.answeredAt = Date.now(); emit('answer', { ask: q.id, text: q.answer }); return q;
  },
  withdraw(s, a, emit) { const q = s.asks.find(x => x.id === a.ask) || refuse(`No question "${a.ask}".`); q.answeredAt = Date.now(); q.answer = null; emit('withdraw', { ask: q.id }); return `${q.id} is taken back.`; },

  say(s, a, emit) { s.line = { text: text(a.text, 'line', 120), at: Date.now() }; emit('say', { text: s.line.text }); return 'It is on your sign over the hall.'; },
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
    const m = needMember(s, a.member), free = a.account === 'auto' || a.account === null, tie = a.account && !free ? findAccount(board(), a.account) : null, to = a.provider ? COMPANY[String(a.provider).toLowerCase()] || refuse(`Companies: ${COMPANIES.join(', ')}.`) : tie?.vendor;
    if (tie && ['off', 'held'].includes(tie.state)) refuse(tie.state === 'held' ? `${tie.name} was stopped by its own company.` : `${tie.name} is switched off. First: \`factory accounts on ${handle(tie)}\`.`);
    const seat = !a.model && to && to !== vendorOf(m) && x.accounts[to] ? m.role === 'lead' ? { model: LEAD_BRAINS[to][0], effort: LEAD_BRAINS[to][1] } : suits(m.role, { [to]: true }, s.team.filter(y => y !== m)) : null;
    if (to && !a.model && !x.accounts[to]) fits(Object.keys(MODELS).find(k => MODELS[k].vendor === to), MODELS[Object.keys(MODELS).find(k => MODELS[k].vendor === to)].base, x.accounts);
    const model = a.model || seat?.model || m.model, effort = a.effort || seat?.effort || (a.model && !levelsOf(model).includes(m.effort) ? MODELS[model]?.base : m.effort);
    fits(model, effort, x.accounts); if (m.role === 'lead' && MODELS[model].lead === false) refuse(`${MODELS[model].name} is too small to lead.`); if (tie && tie.vendor !== MODELS[model].vendor) refuse(`${tie.name} is a ${VENDORS[tie.vendor].en} account; ${MODELS[model].name} runs on ${VENDORS[MODELS[model].vendor].en}.`);
    const account = tie ? tie.id : free || MODELS[model].vendor !== vendorOf(m) ? undefined : m.account, tied = account !== m.account;
    if (model === m.model && effort === m.effort && !tied) return `${m.id} already works like that: ${MODELS[model].name}, ${effort}${m.account ? `, tied to ${m.account}` : ''}.`;
    keep(s); const from = brain(m); Object.assign(m, { model, effort }); if (account) m.account = account; else delete m.account; emit('team', { op: 'set', member: m.id, name: m.name, from, to: brain(m), ...(tied && { tied: tie?.name || null }), why: a.why || '' });
    return `${m.id} now thinks with ${MODELS[model].name}, ${effort}${account ? `, and only on ${tie?.name || account}` : ''}.${Object.values(s.tasks).some(t => t.status === 'building' && t.by === m.id) ? ' The piece in their hands finishes with the old one.' : ''}`;
  },
  teamAdd(s, a, emit, x) {
    if (!ROLES[a.role] || a.role === 'lead') refuse(`role must be one of ${Object.keys(ROLES).filter(r => r !== 'lead').join(', ')}.`);
    if (!seatsLeft(s, a.role)) refuse(`No free seat for a ${a.role}. Rest or remove someone in that room first.`);
    const to = a.provider && (COMPANY[String(a.provider).toLowerCase()] || refuse(`Companies: ${COMPANIES.join(', ')}.`)), fit = suits(a.role, to && x.accounts[to] ? { [to]: true } : x.accounts, s.team), model = a.model || fit.model, effort = a.effort || (model === fit.model ? fit.effort : MODELS[model]?.base); fits(model, effort, x.accounts); keep(s);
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
      if (MODELS[w.model].vendor !== (MODELS[m.model]?.vendor)) delete m.account; Object.assign(m, { model: w.model, effort: w.effort, state: 'on' }); used.add(m.id);
    }
    s.team.forEach(m => { if (m.role !== 'lead' && !used.has(m.id)) m.state = 'rest'; });
    emit('team', { op: 'preset', name: p.name, why: a.why || '' }); return `The team is now "${a.name}": ${want.map(w => `${w.role} ${MODELS[w.model].name} ${w.effort}`).join(', ')}. The others rest.`;
  },
  /** A plug was pulled: whoever ran on it goes on with the best brain that still has power. Builders first, so a checker can pick another company. */
  teamPower(s, a, emit, x) {
    for (const m of s.team) if (m.account && !(x.accounts[vendorOf(m)] || []).includes(m.account)) delete m.account;
    const dark = s.team.filter(m => !x.accounts[vendorOf(m)]).sort((m, n) => (ROLES[m.role].zone === 'review') - (ROLES[n.role].zone === 'review')); if (!dark.length || !Object.values(x.accounts).some(Boolean)) return ''; keep(s);
    for (const m of dark) { const from = brain(m), { model, effort } = m.role === 'lead' ? leadSeat(x.accounts) : suits(m.role, x.accounts, s.team.filter(y => y !== m)); Object.assign(m, { model, effort }); delete m.account; emit('team', { op: 'set', member: m.id, name: m.name, from, to: brain(m), why: a.why || '' }); }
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
    seq: { n: 0, t: 0, m: 0, q: 0, j: 0, s: 0 }, runs: [], leader: { thread: null, applied: null, account: null }, paused: false, line: null, live: null,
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
