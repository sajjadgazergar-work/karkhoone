// The accounts that feed the team. T3 knows them and the user switches them on. For every hand-over the factory picks the one that fits
// best: nobody should run dry halfway, nothing that is about to refill should go to waste, and no account should carry the others.
import { MODELS, VENDORS } from './catalog.mjs';

export const COMPANIES = Object.keys(VENDORS);
const HOUR = 3_600_000, BIG = { claude: /max/i, codex: /\bpro\b/i, gemini: /ultra/i }; // the plans that hold several times more
const WEEK = 6; // a long window holds about this many short ones
/** Percent left below which an account rests until it refills: too little for a usual piece (about $2), so whoever started on it would be cut off halfway. */
const floor = (take, weight) => { const now = bound(2.5 * take / weight, 5, 30); return { now, week: Math.max(1.5, now / WEEK) }; };
/** What one dollar of work takes from the short window of a normal plan, in percent. A first guess; `learn` corrects it with real readings. */
export const TAKES = { claude: 10, codex: 6, gemini: 2.5 };
const long = w => w.kind !== 'session', at = w => w.at ? Date.parse(w.at) : 0, bound = (n, a, b) => Math.max(a, Math.min(b, n));
const facts = (model, effort) => MODELS[model]?.facts[effort] || [0, 1.5, 15], share = r => (r.end - r.at) / 60_000 / facts(r.model, r.effort)[2]; // of a usual piece

/** T3's list, cut down to what the factory needs, in the order people count. */
export const byCompany = all => Object.fromEntries(Object.entries(VENDORS).map(([v, x]) => [v, all.filter(a => a.driver === x.driver).map(a => {
  const plan = (a.plan || '').replace(/ Subscription$/, ''), windows = (a.limits?.windows || []).filter(w => !/^3p/.test(w.id)).map(w => ({ kind: w.kind, used: Math.round(w.usedPercent), at: w.resetsAt || null }));
  return { id: String(a.id).split(':').pop(), name: a.displayName || x.en, email: a.email || '', plan, free: /free/i.test(plan), weight: BIG[v].test(plan) ? 5 : 1, windows, checked: Date.parse(a.limits?.checkedAt) || 0 };
}).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))]));

/** What the factory's own work took since T3 last looked, in percent of the short window. T3 can be hours behind, so waiting for its next reading would send everything to the same account. */
function unseen(a, runs, take, now) {
  const refill = Math.max(0, ...a.windows.filter(w => !long(w) && at(w) <= now).map(at)), from = Math.max(a.checked || 0, refill, now - 5 * HOUR); let sum = 0;
  for (const r of runs) {
    const [, dollars, minutes] = facts(r.model, r.effort), end = r.end || Math.max(now, r.at + minutes * 60_000); if (end <= from) continue; // still at it: count the whole piece
    sum += dollars * bound(share({ ...r, end }), .05, 3) * (1 - bound((from - r.at) / (end - r.at || 1), 0, 1));
  }
  return sum * take / a.weight;
}
function left(a, took, now) {
  const out = {}; for (const w of a.windows) { const k = long(w) ? 'week' : 'now', gone = at(w) && at(w) <= now ? 0 : w.used; out[k] = Math.min(out[k] ?? 100, bound(100 - gone - took / (long(w) ? WEEK : 1), 0, 100)); }
  const week = out.week ?? bound(60 - took / WEEK, 0, 100); return { now: Math.round(out.now ?? (a.windows.length ? week : bound(60 - took, 0, 100))), week: Math.round(week) }; // no reading at all counts as "some left"
}
/** Every account with its state: on, rest (empty until `until`), held (stopped by its own company), gone (T3 lost it) or off. */
export function strip(s, all, { runs = [], leads = {} } = {}, now = Date.now()) {
  return Object.fromEntries(COMPANIES.map(v => {
    const on = s.accounts[v] || [], known = all[v] || [], lost = on.filter(id => !known.some(a => a.id === id)).map(id => ({ id, name: id, plan: '', windows: [], weight: 1, lost: true }));
    return [v, [...known, ...lost].map(a => {
      const take = s.takes?.[v] ?? TAKES[v], EMPTY = floor(take, a.weight), mine = runs.filter(r => r.account === a.id), took = unseen(a, mine, take, now), l = left(a, took, now), t = s.tired?.[a.id], low = l.now < EMPTY.now || l.week < EMPTY.week;
      const tired = t && t.until > now && !(a.checked > t.at && (t.why === 'signin' || t.why === 'limit' && !low)), state = s.held?.[a.id] ? 'held' : !on.includes(a.id) ? 'off' : a.lost ? 'gone' : tired || low ? 'rest' : 'on';
      if (tired && t.why === 'limit') l[t.until - now > 5.2 * HOUR ? 'week' : 'now'] = 0; /* its company has just said so; T3's number is older */
      const opens = low ? Math.max(0, ...a.windows.filter(w => at(w) > now && 100 - w.used - took / (long(w) ? WEEK : 1) < (long(w) ? EMPTY.week : EMPTY.now) + .5).map(at)) : 0;
      return { ...a, left: l, state, until: state === 'rest' ? (tired ? t.until : opens) || null : null, why: tired ? t.why : null, cant: s.cant?.[a.id] || [], jobs: mine.filter(r => !r.end && r.on !== 'lead' && now - r.at < 3 * HOUR), today: mine.filter(r => r.on !== 'lead' && now - r.at < 24 * HOUR).length, lead: leads[a.id] || null };
    })];
  }));
}

/** Percent per hour that would be lost at the next long refill if nobody used it. */
const rush = (a, now) => { const w = a.windows.find(x => long(x) && at(x) > now); return Math.round(a.left.week * a.weight / Math.max(6, w ? (at(w) - now) / HOUR : 168) * 10) / 10; };
/** The account for the next job. `want`: the member is tied to this one. `dollars`: what such a job costs. `stay`: for the lead, who keeps his account as long as it lasts. */
export function choose(list = [], { want, model, dollars = 2, take = 6, stay = false } = {}, now = Date.now()) {
  const never = list.length > 0 && list.every(a => a.state === 'off' || a.lost), usable = a => (a.state === 'on' || never && a.state === 'gone') && !a.cant.includes(model); // T3 has not said anything yet: trust what is switched on
  if (want) return list.find(a => a.id === want && usable(a)) || null;
  const rank = a => { const need = dollars * take / a.weight; return [+!!a.free, +(a.left.now < need * 1.5 + 8 || a.left.week < need * 1.5 / WEEK + 3), a.jobs.length, +!!a.lead, stay ? -Math.min(a.left.now, a.left.week * 2) * a.weight : -rush(a, now), -a.left.now * a.weight, a.today]; };
  return list.filter(usable).map(a => [rank(a), a]).sort(([x], [y]) => { for (const i in x) if (x[i] !== y[i]) return x[i] - y[i]; return 0; })[0]?.[1] || null;
}
export const price = m => facts(m.model, m.effort)[1];
/** One company in a few numbers. `room` 100 means one whole account's worth of the short window. */
export function sum(list = []) {
  const on = list.filter(a => ['on', 'rest', 'gone'].includes(a.state)), ready = on.filter(a => a.state === 'on'), weight = on.reduce((n, a) => n + a.weight, 0) || 1, mean = f => Math.round(on.reduce((n, a) => n + f(a) * a.weight, 0) / weight);
  return { on: on.length, ready: ready.length, now: mean(a => a.state === 'on' ? a.left.now : 0), week: mean(a => a.state === 'gone' ? 0 : a.left.week), room: Math.round(ready.reduce((n, a) => n + Math.min(a.left.now, a.left.week * WEEK) * a.weight, 0)), opens: Math.min(...on.filter(a => a.until).map(a => a.until), Infinity), off: list.filter(a => a.state === 'off' && !a.free).length, today: list.reduce((n, a) => n + a.today, 0) };
}
/** Which companies are short and which have plenty, counted in usual pieces of work (about $2), so work can move before anyone stops. */
export function balance(board, takes = {}) { const x = Object.fromEntries(COMPANIES.map(v => { const y = sum(board[v]); return [v, { ...y, pieces: Math.floor(y.room / (2 * (takes[v] ?? TAKES[v]))) }]; })); return { ...x, short: COMPANIES.filter(v => x[v].on && x[v].pieces < 3), rich: COMPANIES.filter(v => x[v].pieces >= 8) }; }

/** Two readings of the same window show what the work in between really took. */
export function learn(takes = {}, before, after, runs) {
  const out = {}, short = a => a?.windows.find(w => !long(w));
  for (const v of COMPANIES) for (const a of after[v] || []) {
    const b = (before[v] || []).find(x => x.id === a.id), w = short(a), o = short(b); if (!b?.checked || !w || !o || a.checked <= b.checked || Math.abs(at(w) - at(o)) > 600_000) continue; let paid = 0;
    for (const r of runs) if (r.account === a.id) { const end = r.end || a.checked, seen = Math.min(end, a.checked) - Math.max(r.at, b.checked); if (seen > 0) paid += facts(r.model, r.effort)[1] * Math.min(3, share({ ...r, end })) * seen / (end - r.at); }
    const rose = w.used - o.used; if (paid < .4 || rose < 1) continue; out[v] = Math.round(((out[v] ?? takes[v] ?? TAKES[v]) * .7 + bound(rose * a.weight / paid, .3, 40) * .3) * 100) / 100;
  }
  return Object.keys(out).length ? { ...takes, ...out } : null;
}

/* who is switched on */
export const best = (list, held = {}) => list.filter(a => !a.free && !held[a.id]).map(a => [a.weight * (a.windows.length ? 100 - Math.max(...a.windows.map(w => w.used)) : 40), a]).sort((x, y) => y[0] - x[0])[0]?.[1] || null;
/** Fresh news from T3. On a first start the factory switches on the best account of every company by itself (`auto`); where the user wants all of a company, an account that turns up later joins too. */
export function adopt(s, all) {
  const auto = s.auto || (COMPANIES.some(v => s.accounts[v]) ? {} : Object.fromEntries(COMPANIES.map(v => [v, true]))), add = {}, seen = new Set(s.seen || []), fresh = COMPANIES.flatMap(v => all[v] || []).filter(a => !seen.has(a.id)).map(a => a.id);
  for (const v of COMPANIES) {
    const list = all[v] || [], a = auto[v] && !s.accounts[v] && best(list, s.held); if (a) add[v] = [a.id];
    if (s.all?.[v]) { const more = list.filter(x => !seen.has(x.id) && !x.free && !s.held?.[x.id] && !(s.accounts[v] || []).includes(x.id)).map(x => x.id); if (more.length) add[v] = [...(s.accounts[v] || []), ...more]; }
  }
  return fresh.length || Object.keys(add).length ? { accounts: { ...s.accounts, ...add }, auto, seen: [...seen, ...fresh], add } : null;
}
