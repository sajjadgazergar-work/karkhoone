// The talk as a list of rows, worked out from what happened. No drawing here, so it can be tested by itself.
// What was said stays where it was said. A piece of work has one ticket per round, and the ticket stands where the last thing happened to it.
const WORK = new Set(['start', 'send', 'check', 'gate', 'verdict', 'back', 'report', 'again', 'release', 'done', 'block', 'drop']), DAY = 864e5;
const dayOf = t => { const d = new Date(t); return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate(); };

/** One round of one piece: who made it, what the test and the checker said, and how it ended. */
class Ticket {
  constructor(on, round, job) { Object.assign(this, { k: 'work', key: `w|${on}|${round}`, on, job, round, at: 0, from: 0, tries: 1, by: null, checker: null, gate: null, verdict: null, state: 'building', list: [] }); }
  take(e) {
    this.at = e.at; this.from ||= e.at; this.title = e.title || this.title; this.list.push(e); const s = this;
    switch (e.k) {
      case 'start': case 'send': if (s.by) { s.tries++; s.gate = s.verdict = s.checker = null; } s.by = e.member; s.state = 'building'; s.label = e.label; s.sat = e.at; break;
      case 'again': s.state = s.checker && !s.verdict ? 'checking' : 'building'; s.label = e.label; s.sat = e.at; break;
      case 'check': s.checker = e.member; s.state = 'checking'; s.verdict = null; s.sat = e.at; break;
      case 'gate': s.gate = !!e.ok; break; case 'verdict': s.verdict = !!e.ok; s.note = e.note; s.state = 'judged'; break;
      case 'report': if (e.cut || e.failed) s.cut = e; else { s.cut = null; if (e.member === s.checker) s.checkMs = e.ms; else s.buildMs = e.ms; s.report = e; if (s.job) s.state = 'done'; else if (s.state === 'building') s.state = 'built'; } break;
      case 'back': s.state = 'back'; s.why = e.why; s.backs = (s.backs || 0) + 1; break; case 'release': s.state = 'shelf'; break; case 'block': s.state = 'waiting'; s.why = e.why; break; case 'drop': s.state = 'dropped'; s.why = e.why; break;
      case 'done': Object.assign(s, { state: 'done', say: e.say, gap: e.gap, milestone: e.milestone, checker: e.checker || s.checker, by: e.member || s.by, closed: true }); break;
    }
  }
}

/** sent: words on their way that the factory has not confirmed yet. cards: answers of the page itself. since: the user's last visit. */
export function rows(v, { sent = [], cards = [], since = null, live = null } = {}) {
  const out = [], T = v.timeline, tickets = new Map(), rounds = {}, lastRun = T.findLast(e => e.k === 'lead' || e.k === 'me')?.run, ended = new Set(T.filter(e => e.k === 'lead' && e.end).map(e => e.run)), last = k => T.findLast(e => e.k === k)?.n, lastOf = { plan: last('plan'), team: last('team'), show: last('show') }, asks = new Map(v.asks.map(a => [a.id, a])), folds = new Map();
  const answers = new Map(v.asks.filter(a => a.answeredAt && a.answer !== null).map(a => [a.id, a])), taken = new Set();
  for (const e of T) {
    if (WORK.has(e.k)) {
      const on = e.task || e.job; if (!on) continue; let t = tickets.get(on); if (!t || t.closed && e.k !== 'done') { const r = rounds[on] = (rounds[on] || 0) + 1; t = new Ticket(on, r, !e.task); tickets.set(on, t); out.push(t); } t.take(e); if (e.k === 'done' || e.k === 'drop') t.closed = true; continue;
    }
    if (e.k === 'me') {
      const a = [...answers.values()].find(q => !taken.has(q.id) && Math.abs(e.at - q.answeredAt) < 90_000 && e.text.trim() === String(q.answer).trim()); if (a) { taken.add(a.id); out.push({ k: 'chosen', key: `q|${a.id}`, at: e.at, q: a, waiting: e.waiting, id: e.id }); continue; }
      out.push({ ...e, key: `m|${e.id || `${e.run}|${e.i || e.at}`}`, state: e.waiting ? e.queued || v.lead.state === 'thinking' ? 'queued' : 'going' : 'read' }); continue;
    }
    if (e.k === 'lead') {
      const x = { ...e, key: `l|${e.run}|${e.i ?? e.at}` }; if (e.end || !ended.has(e.run) || e.i === undefined) { out.push(x); continue; } if (e.run === lastRun) { out.push({ ...x, note: true }); continue; }
      let f = folds.get(e.run); if (!f) { f = { k: 'notes', key: `n|${e.run}`, at: e.at, list: [] }; folds.set(e.run, f); out.push(f); } f.list.push(x); continue;
    }
    if (e.k === 'ask') { const a = asks.get(e.ask); if (a?.answeredAt) out.push(a.answer === null ? { k: 'small', key: `e|${e.n}`, at: e.at, list: [e] } : { k: 'asked', key: `a|${e.n}`, at: e.at, id: a.id }); continue; }
    if (e.k === 'plan' && e.n === lastOf.plan || e.k === 'show' || e.k === 'team' && e.n === lastOf.team) { out.push({ ...e, key: `e|${e.n}`, last: true }); continue; }
    out.push({ k: 'small', key: `e|${e.n}`, at: e.at, list: [e] });
  }
  for (let i = out.length - 1; i >= 0; i--) if (out[i].k === 'asked') { if (!taken.has(out[i].id)) out[i] = { k: 'chosen', key: `q|${out[i].id}`, at: asks.get(out[i].id).answeredAt, q: asks.get(out[i].id) }; else out.splice(i, 1); } // the question and what was chosen are one thing
  const known = new Set(T.map(e => e.id).filter(Boolean)); for (const m of sent) if (!known.has(m.id)) out.push({ k: 'me', key: `m|${m.id}`, ...m }); for (const c of cards) out.push({ k: 'card', key: `c|${c.kind}|${c.at}`, ...c });
  if (live && !T.some(e => e.k === 'lead' && e.run === live.run && e.i === live.i)) out.push({ k: 'lead', key: `l|${live.run}|${live.i}`, run: live.run, i: live.i, at: Infinity, text: live.text, live: true });
  out.sort((a, b) => a.at - b.at); return dress(join(out), since, v);
}
/** Small things and finished pieces that follow each other become one row. */
function join(list) {
  const out = []; for (const x of list) {
    const l = out.at(-1); if (x.k === 'small' && l?.k === 'small') { l.list = [...l.list, ...x.list]; l.at = x.at; continue; }
    if (x.k === 'work' && x.state === 'done' && l && (l.k === 'shelf' || l.k === 'work' && l.state === 'done')) { if (l.k === 'shelf') { l.list.push(x); l.at = x.at; } else out[out.length - 1] = { k: 'shelf', key: `s|${l.key}`, at: x.at, list: [l, x] }; continue; }
    if (x.k === 'show' && l?.k === 'show') { l.more = [...(l.more || []), x]; l.at = x.at; continue; } out.push(x.k === 'small' ? { ...x } : x);
  }
  const end = out.findLast(x => x.k === 'shelf' || x.k === 'work' && x.state === 'done'); if (end) end.newest = true; return out;
}
/** Days, the line where the news begins, and who speaks after whom. */
function dress(list, since, v) {
  const out = []; let day = null, side = null, marked = !since; const today = dayOf(v.now || Date.now());
  for (const x of list) {
    const at = Number.isFinite(x.at) ? x.at : v.now || Date.now(), d = dayOf(at); if (d !== day) { if (day !== null || d !== today) { out.push({ k: 'day', key: `d|${d}`, at, today: d === today, yesterday: d === dayOf((v.now || Date.now()) - DAY) }); side = null; } day = d; }
    if (!marked && at > since && x.k !== 'me') { marked = true; out.push({ k: 'since', key: `z|${since}`, at: since }); side = null; }
    const s = ['me', 'chosen'].includes(x.k) ? 'me' : ['lead', 'notes'].includes(x.k) ? 'lead' : x.k; out.push({ ...x, first: s !== side, ...(x instanceof Ticket && { k: 'work' }) }); side = s;
  } return out;
}
export { Ticket };
