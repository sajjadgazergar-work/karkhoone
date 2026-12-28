// Which account feeds which company. T3 knows the accounts and the user decides. On a first start nobody has decided yet,
// so the factory fills the sockets itself with whatever is signed in, and says so on the page.
import { VENDORS } from './catalog.mjs';

const BIG = { claude: /max/i, codex: /\bpro\b/i, gemini: /ultra/i }; // the plans that hold several times more
const used = a => a.windows.length ? Math.max(...a.windows.map(w => w.used)) : 60; // T3 can't always say; then it counts as "some left"
/** T3's list, cut down to what the page needs. `room` only serves to compare accounts of one company. */
export const byCompany = all => Object.fromEntries(Object.entries(VENDORS).map(([v, x]) => [v, all.filter(a => a.driver === x.driver).map(a => {
  const one = { id: String(a.id).split(':').pop(), name: a.displayName || x.en, email: a.email || '', plan: (a.plan || '').replace(/ Subscription$/, ''), free: /free/i.test(a.plan || ''), windows: (a.limits?.windows || []).filter(w => !/^3p/.test(w.id)).map(w => ({ kind: w.kind, used: Math.round(w.usedPercent), at: w.resetsAt || null })) };
  return { ...one, room: (BIG[v].test(one.plan) ? 5 : 1) * (100 - used(one)) };
})]));
export const best = (list, held = {}) => list.filter(a => !a.free && !held[a.id]).sort((a, b) => b.room - a.room)[0] || null;
/** What to plug in by itself: empty sockets the user has never touched. `auto` lists the sockets that are still the factory's to fill. */
export function fill(s, accounts) {
  const auto = s.auto || (Object.values(s.accounts).some(Boolean) ? {} : Object.fromEntries(Object.keys(VENDORS).map(v => [v, true]))), add = {};
  for (const v of Object.keys(VENDORS)) if (auto[v] && !s.accounts[v]) { const a = best(accounts[v] || [], s.held); if (a) add[v] = a.id; }
  return Object.keys(add).length ? { add, auto } : null;
}
