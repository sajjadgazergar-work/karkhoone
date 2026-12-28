// What the page understands by itself: orders it can carry out at once, questions the facts already answer, and what the user could say next.
// Nothing here uses quota. What is typed always goes to the lead with Enter; these only stand beside it as a quicker way.
import { sum } from '../lib/power.mjs';
import { doing, plus, portrait } from './live.js';
import { ago, clock, fa, h, icon, lat, part, span, ticks } from './util.js';

export const plain = t => String(t).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u0655]/g, '').replace(/[\u200c\s]+/g, ' ').trim();
const ROLE = { builder: 'سازنده|builder', reviewer: 'بازرس|reviewer', designer: 'طراح|designer', guard: 'نگهبان|guard', researcher: 'پژوهشگر|محقق|researcher', worker: 'کارگر|worker', lead: 'سرتیم|leader' }, BRAIN = { claude: 'کلاد|کلود|claude|اپوس|سونت', codex: 'کدکس|codex|gpt|استرا|سول', gemini: 'جمینای|جمنای|جمینی|gemini|انتی ?گراویتی|antigravity' };
const hit = (map, t) => Object.keys(map).find(k => new RegExp(map[k]).test(t)), NAME = { claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' };

/** Orders in these words that the page can carry out this second: [{ icon, label, run, c }] */
export function reads(text, app) {
  const t = plain(text), v = app.v, out = [], put = (icon, label, run, c) => out.length < 3 && !out.some(x => x.label === label) && out.push({ icon, label, run, c }); if (!v || t.length < 3 || t.length > 140) return out;
  const co = hit(BRAIN, t), role = hit(ROLE, t), m = role && v.team.find(x => x.role === role), on = /روشن|وصل/.test(t), off = /خاموش|قطع کن/.test(t), short = t.length < 60;
  if (co && (on || off)) put('plug', `همهٔ حساب‌های ${NAME[co]} ${off ? 'خاموش' : 'روشن'}`, () => app.flip(off ? 'off' : 'on', co, { more: on }), co); else if (/همه.{0,14}(حساب|اکانت)/.test(t) && on) put('plug', 'همهٔ حساب‌ها روشن', () => app.flip('on', 'all', { more: true }));
  if (m && co && co !== m.vendor && !on && !off && /بذار|ببر|عوض|بشه|بکن|کن|روی|با /.test(t)) put('brain', `${m.name} با ${NAME[co]}`, () => app.sheets.plug(m.id, co), co);
  if (m && role !== 'lead' && /استراحت|بخواب/.test(t) && m.state === 'on') put('team', `${m.name} بره استراحت`, () => app.team({ op: 'teamRest', member: m.id })); if (m && m.state !== 'on' && /برگرد|بیدار|بیاد|بیار/.test(t)) put('team', `${m.name} برگرده سرِ کار`, () => app.team({ op: 'teamWake', member: m.id }));
  if (short && !v.paused && /نگه ?دار|متوقف|دست نگه|وایس(ا|ید)|استپ|\bstop\b|\bpause\b/.test(t)) put('pause', 'همه رو همین الان نگه‌دار', () => app.hold(true)); if (v.paused && /راه بنداز|ادامه|شروع|\bresume\b|\bcontinue\b/.test(t)) put('play', 'راهش بنداز', () => app.hold(false));
  if (v.live && /(نتیجه|سایت|صفحه|برنامه|اپ|خروجی).{0,18}(نشون|ببین|باز ?کن|بیار)|^(نشونم بده|ببینمش|بازش کن)|\bshow me\b/.test(t)) put('eye', 'نتیجه رو باز کن', () => app.result());
  if (/کجاییم|کجا ?ایم|چه خبر|وضعیت|چی شد|چقدر? مونده|پیشرفت|چند درصد|کی تموم|where are we|\bstatus\b|\bprogress\b/.test(t)) put('spark', 'جوابِ فوری: الان کجاییم', () => app.chat.card('status')); if (!co && !on && !off && /سهمیه|اکانت|حساب ?ها|یوزیج|لیمیت|\bquota\b|\blimits?\b/.test(t)) put('plug', 'سهمیه‌ها رو نشون بده', () => app.chat.card('power'));
  if (/چیا? نوشت|چند خط|چه فایل|امروز چی ?کار|چی عوض شد|تغییرات(ش)? (رو|چی)/.test(t)) put('pen', 'کارِ امروز رو نشون بده', () => app.chat.card('today'));
  if (/(صفحه|کارخونه|محیط|تم|پس ?زمینه).{0,16}(تیره|تاریک|دارک|سیاه|مشکی)|\bdark mode\b/.test(t)) put('moon', 'این صفحه تیره بشه', () => app.theme('dark')); if (/(صفحه|کارخونه|محیط|تم).{0,16}(روشن|سفید|لایت)|\blight mode\b/.test(t) && !co) put('sun', 'این صفحه روشن بشه', () => app.theme('light'));
  if (/(نوشته|فونت|متن|حرف|چت|گفتگو).{0,22}(بزرگ|درشت)/.test(t)) put('up2', 'نوشته‌های گفتگو بزرگ‌تر', () => app.chat.scale(1)); if (/(نوشته|فونت|متن|حرف|چت|گفتگو).{0,22}(کوچیک|کوچک|ریز)/.test(t)) put('down', 'نوشته‌های گفتگو کوچیک‌تر', () => app.chat.scale(-1)); if (/(چت|گفتگو).{0,18}(پهن|عریض|باز ?تر|بزرگ|وسیع)/.test(t) && !app.embed) put('wide', 'جای گفتگو بیشتر', () => app.chat.widen(true));
  return out;
}

/** What the user could plausibly say next. The lead's own offers come first; the rest follows from what is true now. */
export function ideas(v, { next = [], text = '', busy }) {
  if (v.lead.rescue || v.asks.some(a => !a.answeredAt)) return []; const out = next.slice(0, 3).map(n => ({ label: n.label, text: n.text, send: true, own: true })), tasks = Object.values(v.tasks), left = tasks.filter(t => t.status === 'todo').length, put = (label, send = true, text = label) => out.length < 3 && out.push({ label, text, send }); if (out.length && busy) return out; if (busy) return [];
  if (v.paused) { put('چرا نگه داشتیم؟ الان کجاییم؟'); return out; } const lone = tasks.find(t => t.alone); if (lone) put(v.team.some(m => m.busy) ? `چرا «${lone.title}» وایساده؟` : 'چرا کار وایساده؟'); if (!tasks.length) { put('خودت تصمیم بگیر و شروع کن'); put('اول یه نسخهٔ خیلی ساده بساز'); return out; }
  const tail = text.trim().split('\n').filter(Boolean).at(-1) || ''; if (!out.length && /[؟?]\s*$/.test(tail)) { if (/(کنم|بذارم|بفرستم|بسازم|برم|بیارم|بشه|باشه|موافقی|خوبه)\s*[؟?]\s*$/.test(tail)) { put('آره، انجامش بده'); put('نه، فعلاً نه'); } put('خودت تصمیم بگیر'); return out; }
  const last = v.timeline.findLast(e => e.k === 'done'), fresh = last && Date.now() - last.at < 20 * 60_000 && v.live; if (fresh) put('امتحانش کردم، خوبه'); put('یه ایراد دیدم: ', false); if (left && !v.team.some(m => m.busy)) put('برو سراغ بعدی'); if (!left && tasks.every(t => ['done', 'dropped'].includes(t.status))) put('بریم سراغ خط پایان'); put('یه چیز تازه می‌خوام: ', false); return out;
}

/* ───── answers the page gives by itself, alive as long as they are the last ones ───── */
const row = (sign, ...kids) => h('li', h('span.s', sign), h('div', kids)), btn = (label, go, cls = '') => h('button.small', { type: 'button', class: `small ${cls}`, onclick: go }, label);
export const CARDS = {
  status: {
    title: 'الان کجاییم', key: (v, N) => [v.paused, Object.values(v.tasks).map(t => [t.id, t.status, t.by, t.checker]), v.team.map(m => [m.id, m.vendor, m.busy?.on, m.busy?.at, N.counts[m.busy?.on]?.add, m.busy && doing(N, m.id, v.places)?.text]), v.asks.filter(a => !a.answeredAt).length, !!v.live, Math.floor(Date.now() / 60_000)],
    draw(v, N, app) {
      const all = Object.values(v.tasks).filter(t => t.status !== 'dropped'), done = all.filter(t => t.status === 'done').sort((a, b) => b.doneAt - a.doneAt), next = v.milestones.flatMap(m => m.tasks).map(i => v.tasks[i]).find(t => t?.status === 'todo'), asks = v.asks.filter(a => !a.answeredAt).length, on = v.team.filter(m => m.busy);
      return [all.length ? h('div.gauge', h('div.cells', all.map(t => h('i', { class: t.status, title: t.title }))), h('p', h('b', fa(done.length)), ` از ${fa(all.length)} کار تحویل شده`)) : h('p.dim', 'هنوز نقشه‌ای کشیده نشده.'), h('ul',
        on.map(m => { const c = N.counts[m.busy.on], d = doing(N, m.id, v.places || {}); return row(portrait(v, m.id, 24), h('p', h('b', m.name), ' سرِ ', app.chat.sign(`task/${m.busy.on}`, m.busy.title), h('time', { 'data-clock': m.busy.at }, ticks(Date.now() - m.busy.at))), h('small', d?.text || 'داره کار می‌کنه', c?.add ? [' · ', plus(c.add, c.del), ' خط'] : '')); }), !on.length && row(icon('clock', 17), h('p', v.paused ? 'کارخونه رو نگه داشتی.' : v.lead.state === 'thinking' ? 'الان فقط سرتیم مشغوله.' : 'الان کسی مشغول نیست.')),
        done[0] && row(icon('check', 17), h('p', 'آخرین تحویل: ', app.chat.sign(`task/${done[0].id}`, done[0].title)), h('small', { 'data-ago': done[0].doneAt }, ago(done[0].doneAt))), next && row(icon('list', 17), h('p', 'بعدی: ', app.chat.sign(`task/${next.id}`, next.title))), asks > 0 && row(icon('flag', 17), h('p.need', `${asks > 1 ? `${fa(asks)} تا` : 'یه'} سؤال منتظرِ جوابِ توئه`)))];
    },
    acts: (v, app) => [v.live && btn('نتیجه رو ببین', () => app.result(), 'try'), btn('نظرِ سرتیم چیه؟', () => app.chat.send('الان کجاییم؟ نظرت چیه و قدم بعدی چیه؟'))],
  },
  power: {
    title: 'چقدر سهمیه مونده', key: v => [Object.entries(v.power || {}).map(([k, l]) => { const x = sum(l); return [k, x.on, x.ready, x.now, x.week]; }), Math.floor(Date.now() / 60_000)],
    draw: (v, N, app) => h('div.fuel', Object.entries(v.power || {}).map(([k, l]) => { const x = sum(l), soon = l.filter(a => a.state === 'rest' && a.until).map(a => a.until).sort()[0]; return h('button', { type: 'button', style: { '--c': `var(--${k})` }, onclick: e => app.sheets.unit(k, e.currentTarget) }, h('b', NAME[k]), h('span', x.on ? `${fa(x.ready)} تا از ${fa(x.on)} حساب جا داره` : 'خاموشه'), h('i', h('u', { style: { width: `${x.on ? x.now : 0}%` } })), h('i.week', h('u', { style: { width: `${x.on ? x.week : 0}%` } })), h('small', x.on ? `الان ${fa(x.now)}٪ · هفته ${fa(x.week)}٪` : '', soon ? ` · اولیش ${clock(soon)} پر می‌شه` : '')); })), acts: (v, app) => [btn('همهٔ حساب‌ها', () => app.go('accounts'))],
  },
  today: {
    title: 'کارِ امروز', key: (v, N) => [N.today(), [...N.files].length, N.last?.at],
    draw(v, N, app) {
      const t = N.today(), list = [...N.files].map(([f, x]) => [f, x.at, x.l]).sort((a, b) => b[1] - a[1]).slice(0, 5), done = Object.values(v.tasks).filter(x => x.doneAt && new Date(x.doneAt).toDateString() === new Date().toDateString()).length;
      return [h('div.three', [[t.lines, 'خط'], [t.files, 'فایل'], [done, 'تحویل']].map(([n, w]) => h('p', h('b', fa(n)), ` ${w}`))), list.length ? h('ul', list.map(([f, at, l]) => row(icon('pen', 15), h('p', app.chat.sign(`file/${f}`, f.split('/').at(-1), true)), h('small', `${fa(l)} خط · `, h('span', { 'data-ago': at }, ago(at)))))) : h('p.dim', 'امروز هنوز خطی نوشته نشده.')];
    }, acts: (v, app) => [btn('زنده ببین', () => app.live())],
  },
};
/** A card of the page: one kind, drawn again whenever its facts change. */
export function pageCard(kind, app) {
  const c = CARDS[kind], body = h('div.cbody'), acts = h('div.acts'), el = h('div', { class: `page p-${kind}` }, h('header', icon('spark', 15), h('b', c.title), h('small', 'از روی مدرک‌ها، بدونِ خرجِ سهمیه'), h('button.quiet', { type: 'button', 'aria-label': 'ببند', onclick: () => app.chat.card(null) }, icon('x', 15))), body, acts);
  return { el, kind, sync() { const v = app.v; if (!v) return; part(body, c.key(v, app.now), () => c.draw(v, app.now, app)); part(acts, [!!v.live], () => c.acts(v, app)); } };
}

/** What happened between two moments, counted. */
export function away(v, N, from, to) {
  const l = v.log.filter(e => e.at > from && e.at <= to), n = k => l.filter(e => e.kind === k), lines = [...N.minutes].reduce((s, [m, [x]]) => s + (m * 60_000 >= from && m * 60_000 <= to ? x : 0), 0), done = n('done'), bad = l.filter(e => e.kind === 'back' || e.kind === 'verdict' && !e.ok).filter((e, i, a) => a.findIndex(y => y.task === e.task && Math.abs(y.at - e.at) < 20 * 60_000) === i), tests = l.filter(e => e.kind === 'gate').length, said = v.timeline.filter(e => e.k === 'lead' && e.at > from && e.at <= to && e.end).length;
  return { ms: to - from, done, bad: bad.length, lines, tests, said, any: done.length || bad.length || lines || tests || said };
}
export { span, lat };
