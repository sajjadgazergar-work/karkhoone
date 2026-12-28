// A piece of work inside the talk: who is at it, how far it is, what is being written this second, and in the end what came out of it.
import { Screen, badge, doing, plus, portrait, telling } from './live.js';
import { ago, fa, h, icon, lat, part, span, ticks } from './util.js';
import { who } from './words.js';

const isPic = f => /\.(png|jpe?g|webp|gif)$/i.test(f || '') || /^data:image/.test(f || ''), BUSY = ['building', 'checking'];
/** What was counted for a piece: the live count while it runs, the final one afterwards. */
export const madeOf = (v, N, on) => { const c = N.counts[on], t = v.tasks[on]; return c?.all || (c?.add || c?.del ? c : null) || t?.made || c || null; };
export const pictureOf = (v, on) => v.shots.findLast(s => s.task === on && isPic(s.file))?.file || v.tasks[on]?.criteria?.findLast(c => isPic(c.file))?.file || null;
const lines = c => c && (c.add || c.del) ? h('span.n', plus(c.add, c.del), ' خط') : null, took = x => x.buildMs || x.checkMs ? (x.buildMs || 0) + (x.checkMs || 0) : x.at - x.from;

/** Four stations, each with what really happened there. */
function way(x, t) {
  if (x.job || x.state === 'done') return null; const done = false, s = x.state, small = (t?.size === 'small' || done) && !x.checker, on = [
    ['ساخت', s === 'building' ? 'now' : s === 'back' ? 'bad' : ['shelf', 'waiting', 'dropped'].includes(s) ? '' : 'ok'], ['تست', x.gate === null ? '' : x.gate ? 'ok' : 'bad'],
    !small && ['بازرسی', s === 'checking' ? 'now' : x.verdict === null ? done && x.checker ? 'ok' : '' : x.verdict ? 'ok' : 'bad'], ['تحویل', done ? 'ok' : '']].filter(Boolean);
  return h('ol.way', on.map(([n, k]) => h('li', { class: k }, h('i', k === 'ok' ? icon('check', 11) : k === 'bad' ? icon('x', 10) : null), h('span', n))));
}

/** A ticket keeps its place on the page while its insides change, so nothing jumps under the finger. */
export class Ticket {
  constructor(chat, row) {
    const app = chat.app; Object.assign(this, { chat, app, row }); this.rail = h('div.rail'); this.head = h('header'); this.way = h('div'); this.line = h('div.doingnow'); this.peek = h('div.peek', { hidden: true }); this.eye = h('span.peep'); this.foot = h('div.foot1');
    this.box = h('div.tk', { role: 'button', tabIndex: 0, onclick: e => { if (!e.target.closest('button,a')) this.go(); }, onkeydown: e => { if (e.key === 'Enter' && e.target === this.box) this.go(); } }, this.head, this.way, this.line, this.peek, this.foot); row.replaceChildren(this.rail, h('div.cell', this.box));
  }
  go() { const x = this.x; if (!x.job) this.app.task(x.on); else if (x.report) this.app.report(x.report); else this.app.live(x.by); }
  sync(x, v) {
    const t = v.tasks[x.on], app = this.app, at = x.closed || !['building', 'built'].includes(x.state) ? null : t?.status === 'checking' && t.checker !== x.checker ? { state: 'checking', checker: t.checker } : t?.hand ? { state: 'building', by: t.hand } : null; if (at) x = { ...x, ...at, sat: v.team.find(m => m.id === (at.checker || at.by))?.busy?.at || x.sat }; this.x = x; /* who really sits at it, also when it was handed over by hand */ const busy = BUSY.includes(x.state), m = x.state === 'checking' || x.state === 'judged' ? x.checker : x.by, done = x.state === 'done' && !x.job; this.row.dataset.s = x.state; this.box.setAttribute('aria-label', x.title); const vendor = v.team.find(a => a.id === m)?.vendor; if (vendor) this.row.style.setProperty('--c', `var(--${vendor})`);
    part(this.rail, [done, m, vendor], () => done ? h('span.stamp', icon('check', 15)) : portrait(v, m, 28)); part(this.head, [x.title, x.tries, done, x.sat, busy, x.job], () => [h('b', x.title), x.tries > 1 && !done && h('em', `بارِ ${fa(x.tries)}`), busy && h('time', { 'data-clock': x.sat }, ticks(Date.now() - x.sat)), busy && this.eye]);
    part(this.way, [x.state, x.gate, x.verdict, x.checker, t?.size, x.job], () => way(x, t)); if (done) this.over(x, v, t); else { part(this.foot, [x.state, x.job, !!x.report, t?.alone], () => t?.alone ? h('div.acts', h('button.small', { type: 'button', onclick: e => app.sheets.run(e.currentTarget, () => app.post('wake'), false) }, 'به سرتیم خبر بده')) : x.job && x.report ? h('div.acts', h('button.small', { type: 'button', onclick: () => app.report(x.report) }, icon('doc', 14), 'متن گزارش')) : null); this.lively(v); }
  }
  /** Delivered: what the user can do now, the picture, and the counted proof. */
  over(x, v, t) {
    const app = this.app, N = app.now, c = madeOf(v, N, x.on), crit = t?.criteria || [], ok = crit.filter(y => y.ok).length, pic = pictureOf(v, x.on), people = [x.by, x.checker].filter((y, i, a) => y && a.indexOf(y) === i), newest = !!x.newest; this.peek.hidden = true;
    part(this.line, [x.say, x.gap, x.milestone], () => [h('p.say1', x.say), x.gap && h('p.gap', `بدونِ بررسیِ کامل: ${x.gap}`)]); part(this.foot, [c && [c.add, c.del, c.files], ok, crit.length, pic, people, newest, !!v.live, x.milestone, x.tries], () => [
      pic && h('button.shot1', { type: 'button', 'aria-label': 'عکسش رو بزرگ ببین', onclick: () => app.gallery(pic) }, h('img', { src: app.file(pic), alt: '', loading: 'lazy' })),
      h('ul.facts1', people.length > 0 && h('li.who1', people.map(p => portrait(v, p, 20)), h('span', people.map(p => who(v, p)).join('، '))), c && (c.add || c.del) > 0 && h('li', lines(c)), c?.files > 0 && h('li', `${fa(c.files)} فایل`), crit.length > 0 && ok > 0 && h('li', `${fa(ok)} از ${fa(crit.length)} شرط ثابت شد`), h('li', span(took(x))), x.tries > 1 && h('li', `بارِ ${fa(x.tries)} درست شد`)),
      x.milestone && h('p.mile', icon('flag', 14), `مرحلهٔ «${x.milestone}» تموم شد`), h('div.acts', newest && v.live && h('button.small.try', { type: 'button', onclick: () => app.result() }, 'امتحانش کن'), h('button.small', { type: 'button', onclick: () => app.task(x.on) }, 'مدرک‌ها'), c && h('button.small.film1', { type: 'button', 'aria-label': 'فیلمِ ساخت', title: 'فیلمِ ساخت: از اولین قدم تا آخرین', onclick: () => app.sheets.replay(x.on) }, icon('film', 16)))]);
  }
  /** The sentence that changes with every step, and the few lines of code behind it. */
  lively(v) {
    const x = this.x, N = this.app.now; if (!x || x.state === 'done' && !x.job) return; const m = x.state === 'checking' ? x.checker : x.by, seat = N.seats[m], mine = BUSY.includes(x.state) && seat?.on === x.on && seat.going, d = mine ? doing(N, m, v.places || {}) : null, c = N.counts[x.on], name = who(v, m);
    const text = { building: `${name} داره آماده می‌شه…`, checking: `${name} داره آماده می‌شه…`, built: x.gate === false ? 'تستش ایراد داشت؛ سرتیم داره نگاه می‌کنه' : `${name} تموم کرد؛ سرتیم داره کارش رو می‌بینه`, judged: x.verdict ? `${name} قبولش کرد؛ نگاهِ آخر با سرتیمه` : `${name} ایراد گرفت: ${x.note || ''}`, back: `برگشت که درست بشه: ${x.why || ''}`, shelf: 'برگشت توی صف', waiting: `منتظره: ${x.why || ''}`, dropped: `از برنامه رفت: ${x.why || ''}`, done: `${name} گزارش داد` }[x.state];
    const cut = x.cut && BUSY.includes(x.state) && !mine ? `${x.cut.label ? lat(x.cut.label) : 'حسابش'} وسطِ کار تموم شد؛ یکی دیگه ادامه می‌ده` : '';
    part(this.line, [d?.text, d?.base, d?.also, d?.step?.n, text, cut, c && [c.add, c.del, c.files]], () => [h('p', { class: `do k-${d?.k || 'none'}` }, d?.step && badge(d.step, 13), h('span', cut || d?.text || text), d?.base && h('bdi', { dir: 'ltr' }, d.base)), c?.add || c?.del ? h('p.sums', lines(c), c.files > 0 && h('span.n', `${fa(c.files)} فایل`)) : null]);
    const seen = mine ? seat.steps.filter(telling).at(-1) : null, s = this.chat.peeks ? seen : null; part(this.eye, [!!seen, this.chat.peeks], () => seen && h('button.quiet', { type: 'button', 'aria-expanded': String(!!this.chat.peeks), 'aria-label': this.chat.peeks ? 'صفحهٔ کارش رو ببند' : 'صفحهٔ کارش رو همین‌جا ببین', title: this.chat.peeks ? 'صفحهٔ کارش رو ببند' : 'صفحهٔ کارش رو همین‌جا ببین', onclick: () => this.chat.peekAll() }, icon(this.chat.peeks ? 'up2' : 'eye', 16))); this.peek.hidden = !s; if (s) { if (!this.screen) { this.screen = new Screen({ file: n => this.app.file(n), small: true, given: () => this.app.v?.places || {} }); this.peek.append(this.screen.el); this.peek.onclick = e => { e.stopPropagation(); this.app.live(m); }; } this.screen.show(s, { live: N.time() - (s.end || s.at) < 9000, rows: 5, past: seat.steps }); }
  }
}

/** Finished pieces in a row: a short list, and the newest one in full underneath. */
export class Shelf {
  constructor(chat, row) { this.chat = chat; this.row = row; this.list = h('ul.dids'); this.last = h('div.row.t-work'); this.ticket = null; row.replaceChildren(h('div.row.t-work.old', h('div.rail', h('span.stamp.tiny', icon('check', 11))), h('div.cell', this.list)), this.last); }
  sync(x, v) {
    const app = this.chat.app, full = x.newest ? x.list.at(-1) : null, rest = full ? x.list.slice(0, -1) : x.list, open = this.chat.open.has(x.key), few = open || rest.length < 5 ? rest : rest.slice(-3);
    part(this.list, [open, rest.map(t => { const c = madeOf(v, app.now, t.on); return [t.key, t.title, c?.add, c?.del, t.say]; })], () => [few.length < rest.length && h('li.fold', h('button.link', { type: 'button', onclick: () => { this.chat.open.add(x.key); this.chat.paint(); } }, `${fa(rest.length - few.length)} کارِ دیگه که تحویل شده`)), few.map(t => did(this.chat, t, v))]);
    this.last.hidden = !full; if (full) { this.ticket ||= new Ticket(this.chat, this.last); this.ticket.sync({ ...full, newest: true }, v); }
  }
  lively() {}
}
export const did = (chat, x, v) => { const c = madeOf(v, chat.app.now, x.on); return h('li', h('button.did', { type: 'button', title: x.say || '', onclick: () => x.job ? chat.app.report(x.report) : chat.app.task(x.on) }, h('b', x.title), h('small', c && (c.add || c.del) > 0 && plus(c.add, c.del), h('span', span(took(x))), h('time', { 'data-ago': x.at }, ago(x.at))))); };
