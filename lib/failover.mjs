// When an account really fails a member halfway (used up, stopped by its company, signed out, not allowed that brain, or the
// provider itself erroring), the factory does not wait for the lead: it writes down where the work stood, lets that account rest
// with the reason, and starts the same step again on the next best account. Same company first; another company only when the
// role allows it. A few moves per piece at most: after that the lead and the user decide.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { againBrief } from './briefs.mjs';
import { MODELS, ROLES, VENDORS, suits } from './catalog.mjs';
import { COMPANIES, TAKES, choose, price } from './power.mjs';
import { board as boardNow, change, changeSettings, dirOf, member, over, read, settings, tire, vendorOf, writeJson } from './state.mjs';
import * as T3 from './t3.mjs';

/** Automatic moves of one piece before the lead has to decide. */
export const MAX_MOVES = 3;
/** A provider that errors rests this long; a limit rests until its company says it refills. */
const PROVIDER_REST = 10 * 60_000, SIGNIN_REST = 12 * 3_600_000, HOUR = 3_600_000;
/** What stops a member because of the account, not because of the work. */
export const MOVABLE = ['limit', 'held', 'signin', 'model', 'provider'];
/** The provider itself failed (overloaded, a server error). Only for members: a hiccup on this machine is not the account's fault. */
const PROVIDER = /overloaded|internal server error|server_error|bad gateway|service unavailable|\b(500|502|503|529)\b|api error/i;

/** What stopped a member, as the factory acts on it. `t` comes from trouble()/stopOf(). */
export function fault(t) {
  if (!t) return null; if (MOVABLE.includes(t.kind)) return t.kind;
  if (t.kind === 'other' && PROVIDER.test(t.raw || t.text || '')) return 'provider';
  return null;
}

/** Let the account that failed rest, with the reason, so no hand-over takes it again too soon. */
export function rest(account, kind, t = {}, model) {
  if (!account) return; const now = Date.now();
  if (kind === 'held') return void changeSettings(x => { x.held[account] ||= { at: now, link: t.link || null }; });
  const until = kind === 'provider' ? now + PROVIDER_REST : kind === 'signin' ? now + SIGNIN_REST : t.until || now + HOUR;
  const was = settings().tired?.[account]; if (kind !== 'model' && was?.until > now && was.why === kind) return; tire(account, kind, until, model);
}

/** Automatic moves of this piece since a person (the lead or the user) last handed it over. */
export function movesOf(s, on) { let n = 0; for (const r of (s.runs || []).filter(x => x.on === on)) n = r.auto ? n + 1 : 0; return n; }

/** The next account for the member, or why there is none. Same company first; then another company when the role allows. */
export function next(s, m, failed, board, { builder } = {}) {
  const v = vendorOf(m), take = x => settings().takes?.[x] ?? TAKES[x];
  if (m.account) return { why: 'tied' }; // the user tied them to that account on purpose
  const same = choose((board[v] || []).filter(a => a.id !== failed), { model: m.model, dollars: price(m), take: take(v) });
  if (same) return { account: same, vendor: v, model: m.model, effort: m.effort, cross: false };
  // Another company. A checker never moves to the company of whoever built the piece: an independent look is the point of them.
  const review = ROLES[m.role]?.zone === 'review', keep = builder && vendorOf(builder);
  for (const w of COMPANIES) {
    if (w === v || (review && w === keep)) continue; const list = board[w] || []; if (!list.some(a => a.state === 'on')) continue;
    const brain = suits(m.role, { [w]: true }), x = { model: brain.model, effort: brain.effort };
    const a = choose(list, { model: x.model, dollars: price(x), take: take(w) }); if (a) return { account: a, vendor: w, ...x, cross: true };
  }
  return { why: 'none' };
}

/** The papers that let the next account go on where the last one stopped. */
export function handoff(s, { on, m, from, to, kind, t, said, place, thread }) {
  const dir = path.join(dirOf(s.id), 'handoffs'), task = s.tasks[on], job = !task && s.jobs.find(j => j.id === on), n = movesOf(s, on) + 1, at = Date.now();
  let touched = []; try { touched = execFileSync('git', ['status', '--porcelain'], { cwd: place, encoding: 'utf8', timeout: 5000 }).split('\n').filter(Boolean).map(l => l.slice(3)).slice(0, 40); } catch {}
  const state = { on, kind: task ? 'task' : 'job', title: (task || job)?.title, step: task ? task.status === 'checking' ? 'check' : 'build' : 'job', member: m.id, move: n, at, why: kind, error: String(t?.raw || t?.text || '').slice(0, 400), thread, folder: place,
    from: { account: from.id, label: from.name, model: from.model }, to: { account: to.account.id, label: to.account.name, model: to.model, effort: to.effort, cross: to.cross }, lastWords: String(said || '').slice(-3000), touched,
    criteria: task ? task.criteria.map((c, i) => ({ n: i + 1, text: c.text, ok: c.ok })) : undefined, gate: task?.gate ? { ok: task.gate.ok, cmd: task.gate.cmd } : undefined };
  const json = path.join(dir, `${on}-handoff-${n}.json`); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); writeJson(json, state);
  const notes = [
    `The factory moved you here by itself (move ${n} of at most ${MAX_MOVES}): ${{ limit: 'the account ran out', held: 'its company stopped the account', signin: 'the account was signed out', model: 'the account may not use that brain', provider: 'the provider kept erroring' }[kind]}.`,
    to.cross && `You now think with ${MODELS[to.model].name} (${VENDORS[to.vendor].en}) instead of ${MODELS[from.model]?.name || from.model}; the brief is the same.`,
    touched.length && `Files already touched in the folder: ${touched.join(', ')}.`,
    state.criteria?.some(c => c.ok !== null) && `"Done when" lines already recorded: ${state.criteria.filter(c => c.ok !== null).map(c => `#${c.n} ${c.ok ? 'proven' : 'not met'}`).join(', ')}.`,
    said && `The last words of whoever was on it:\n> ${String(said).trim().slice(-1200).split('\n').join('\n> ')}`,
    `Where things stood, as data: ${json}`,
  ].filter(Boolean).join('\n');
  return { json, brief: againBrief(s, on, notes, kind) };
}

/**
 * One member stopped because of the account. `board`: a function that returns the accounts as they are now. Returns the new kid for the lead's crew, or { why } when the factory does not move it:
 * `paused`, `not-movable`, `unknown`, `done`, `cap`, `tied`, `none`, `brief` (no paper to start from), `t3` (the new thread did not start).
 */
export async function failover(id, k, { t, r, board = () => boardNow(), place, t3 = T3 } = {}) {
  const kind = fault(t), s = read(id); if (!kind) return { why: 'not-movable' };
  const on = k.on, m = k.member && member(s, k.member), task = s.tasks[on], job = !task && s.jobs.find(j => j.id === on), run = (s.runs || []).findLast(x => x.on === on && (!m || x.member === m.id));
  const failedId = r?.thread?.providerInstanceId || run?.account, failed = Object.values(board()).flat().find(a => a.id === failedId);
  rest(failedId, kind, t, run?.model || m?.model); // whatever happens next, that account rests with its reason, so no hand-over takes it too soon
  if (s.paused) return { why: 'paused' }; if (!m || (!task && !job)) return { why: 'unknown' };
  if (task && !(task.status === 'building' && task.by === m.id || task.status === 'checking' && task.checker === m.id)) return { why: 'done' };
  if (job?.endedAt) return { why: 'done' };
  if (movesOf(s, on) >= MAX_MOVES) return { why: 'cap' };
  const to = next(s, m, failedId, board(), { builder: task?.status === 'checking' ? member(s, task.by) : null }); if (!to.account) return { why: to.why };
  const from = { id: failedId, name: failed?.name || run?.label || failedId || '?', model: run?.model || m.model };
  const folder = place && fs.existsSync(place) ? place : s.path, said = (r?.messages || []).filter(x => x.role === 'assistant').map(x => x.text).filter(Boolean).at(-1) || '';
  let papers; try { papers = handoff(s, { on, m, from, to, kind, t, said, place: folder, thread: k.thread }); } catch { return { why: 'brief' }; }
  const title = `${m.id}/${on} · ${(task || job).title}`, text = `Read this brief completely and carry it out: ${papers.brief}\nYour final reply must be the report it asks for.`;
  let started; try { started = await t3.start(folder, title, text, { instance: to.account.id, model: to.model, effort: to.effort, option: VENDORS[to.vendor].option }); } catch { return { why: 't3' }; }
  const thread = started?.threadId; if (!thread) return { why: 't3' }; const at = Date.now();
  change(id, 'system', (st, emit) => {
    over(st, on, { cut: kind, member: m.id, before: k.at ?? Infinity }); const x = st.tasks[on], j = !x && st.jobs.find(q => q.id === on);
    st.runs = [...(st.runs || []), { on, member: m.id, account: to.account.id, label: to.account.name, model: to.model, effort: to.effort, at, auto: true, why: kind, from: from.id, thread, handoff: papers.json }].slice(-200);
    if (x) { x.at = at; if (x.status === 'building') x.gate = null; } else if (j) { j.at = at; delete j.endedAt; }
    emit('again', { [x ? 'task' : 'job']: on, title: (x || j).title, member: m.id, account: to.account.id, label: to.account.name, auto: true, why: kind, from: from.name, cross: to.cross || undefined, brain: to.cross ? MODELS[to.model].name : undefined });
  });
  return { kid: { thread, title, member: m.id, on, at, line: '', auto: true }, to, kind, from, handoff: papers.json };
}
