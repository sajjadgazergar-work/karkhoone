// The accounts, company by company: what is left in each, who works on it, and a switch. The same rows show on the shelf and on a socket's card.
import { choose, sum } from '../lib/power.mjs';
import { ago, clock, fa, h, icon } from './util.js';

const pct = n => `${fa(Math.round(n))}٪`, midnight = t => new Date(t).setHours(0, 0, 0, 0);
export const LIVE = ['on', 'rest', 'gone'];
export const when = t => { const days = Math.round((midnight(t) - midnight(Date.now())) / 864e5); return `${!days ? '' : days === 1 ? 'فردا ' : `${new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(t)} `}${clock(t)}`; };
/** What an account is doing right now, in a few words. */
function doing(a, app) {
  const at = j => j.project && j.project !== app.id ? `پروژهٔ «${app.glances.find(g => g.id === j.project)?.title || 'دیگه'}»` : app.v?.team.find(m => m.id === j.member)?.name || 'یکی از تیم';
  if (a.state === 'held') return ['bad', 'خودِ شرکتش متوقفش کرده']; if (a.state === 'gone') return ['bad', 'دیگه توی T3 نیست']; if (a.state === 'off') return ['', a.free ? 'خاموش؛ رایگان و کوچیکه' : 'خاموش'];
  if (a.state === 'rest') return ['wait', a.why === 'signin' ? 'از T3 بیرون افتاده؛ دوباره واردش شو' : a.until ? `${a.windows.length && a.left.now >= 10 && a.until - Date.now() > 5.2 * 36e5 ? 'سهمیهٔ هفته‌ش تموم شده' : 'تموم شده'}؛ ${when(a.until)} پر می‌شه` : 'تموم شده؛ تا پر بشه استراحت']; if (a.jobs.length) return ['go', `${[...new Set(a.jobs.map(at))].join(' و ')} مشغولِ کاره`];
  return a.lead ? ['go', 'سرتیم با این کار می‌کنه'] : ['', a.today ? `آماده · امروز ${fa(a.today)} کار` : 'آماده'];
}
const bar = (name, n, low) => h('div', h('span', name), h('i', { class: n < low ? 'low' : '' }, h('b', { style: { width: `${n}%` } })), h('em', pct(n)));
export function bank(app, vendor, list, bare) {
  const name = app.cat.VENDORS[vendor].name, x = sum(list), next = x.ready > 1 ? choose(list)?.id : null, rest = list.filter(a => a.state === 'off' && !a.free), seen = list.filter(a => LIVE.includes(a.state) && a.checked), old = seen.length ? Math.min(...seen.map(a => a.checked)) : 0, twice = new Set(list.map(a => a.name).filter((n, i, all) => all.indexOf(n) !== i));
  return h('section.bank', { style: { '--c': `var(--${vendor})` } },
    h('header', !bare && [h('i.vdot'), h('h3', name)], h('span', !list.length ? 'توی T3 حسابی ازش نیست' : !x.on ? 'همه خاموشن' : `${fa(x.on)} حساب روشن${x.ready === x.on ? '' : x.ready ? `، ${fa(x.ready)} تا جا داره` : '، همه تموم شدن'}`), rest.length > 0 && h('button.small', { type: 'button', onclick: () => app.flip('on', vendor, { more: x.on + rest.length > 1 }) }, rest.length > 1 || x.on ? `همه رو روشن کن (${fa(rest.length)})` : 'روشنش کن')),
    x.on > 1 && h('div.duo.sum', bar('الان', x.now, 25), bar('این هفته', x.week, 20)),
    h('div.accts', list.map(a => {
      const on = a.state !== 'off' && a.state !== 'held', [tone, text] = doing(a, app), others = list.some(o => o !== a && LIVE.includes(o.state));
      return h('div', { class: `acct ${a.state}${a.jobs.length ? ' work' : ''}`, title: [a.email, a.plan].filter(Boolean).join(' · ') }, h('div.top', h('b', { dir: 'auto' }, a.name), h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': `حساب ${a.name}`, onclick: () => app.flip(on ? 'off' : 'on', `id:${a.id}`, { name: a.name, held: a.state === 'held', free: a.free, more: others }) }, h('i'))),
        twice.has(a.name) && a.email && h('small.mail', { dir: 'ltr' }, a.email), h('small', { class: tone }, text), a.windows.length ? h('div.duo', a.windows.some(w => w.kind === 'session') && bar('الان', a.left.now, 12), a.windows.some(w => w.kind !== 'session') && bar('هفته', a.left.week, 12)) : h('small', 'T3 سهمیه‌ش رو نشون نمی‌ده'), next === a.id && h('em.next', 'کارِ بعدی این‌جاست'));
    })), old > 0 && Date.now() - old > 45 * 60_000 && h('p.dim', `T3 بعضی از این عددها رو ${ago(old)} دیده. کارهای بعدش رو خودم ازش کم کردم.`));
}
