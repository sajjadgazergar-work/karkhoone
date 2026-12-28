// The rooms of the factory. One at a time, each at its full height; the signpost beside the talk leads to them, on a small screen the bar at the bottom does.
import { Code } from './code.js';
import { Crew } from './crew.js';
import { Live } from './live.js';
import { Pages } from './pages.js';
import { Result } from './result.js';
import { fa, h, icon, part } from './util.js';
import { Works } from './works.js';

export const ROOMS = [['hall', 'factory', 'سالن'], ['live', 'pulse', 'زنده'], ['code', 'code', 'کد'], ['work', 'list', 'کارها'], ['result', 'eye', 'نتیجه'], ['team', 'team', 'تیم'], ['power', 'plug', 'حساب‌ها'], ['finish', 'flag', 'پایان'], ['saves', 'save', 'نسخه‌ها'], ['book', 'card', 'دفتر']];
export const nameOf = k => ROOMS.find(r => r[0] === k)?.[2];
const WIDE = matchMedia('(min-width:1000px)'), MID = matchMedia('(min-width:600px)');

/** The hall as a room: the sentence of the moment, the road, and the hall in the size that fits. */
class Hall {
  constructor(app) { this.app = app; this.hold = h('div.r-stage', app.hall); this.el = h('section.r-room.r-hall', { 'aria-label': 'سالن' }, app.sillbox, this.hold); new ResizeObserver(() => this.fit()).observe(this.hold); }
  fit() { const s = getComputedStyle(this.hold), w = this.hold.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), hh = this.hold.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom); this.app.stage.size(w, hh); }
  open(on) { this.app.stage.open(on); if (on) this.fit(); } sync() {} lively() {}
}

export class Rooms {
  constructor(app) {
    this.app = app; this.at = 'hall'; this.made = {}; this.pages = new Pages(app); this.box = h('div.r-box'); this.crew = new Crew(app); this.slim = new Crew(app, { small: true }); this.el = h('div.r-work', this.box, this.crew.el); this.post = h('nav.r-post', { 'aria-label': 'اتاق‌های کارخونه' }); this.foot = h('nav.r-foot', { 'aria-label': 'اتاق‌های کارخونه' });
    for (const q of [WIDE, MID]) q.addEventListener('change', () => { this.wake(); this.signs(); });
  }
  get wide() { return WIDE.matches; }
  /** Is a room in sight, or does the talk cover it? */
  get seen() { return this.wide || this.app.root.dataset.view === 'room'; }
  room(k) { return this.made[k] ||= k === 'hall' ? new Hall(this.app) : k === 'live' ? new Live(this.app) : k === 'code' ? new Code(this.app) : k === 'work' ? new Works(this.app) : k === 'result' ? new Result(this.app) : this.pages.page(k); }
  open(k) {
    const r = this.room(k), was = this.at; this.at = k; this.app.root.dataset.room = k; if (r.el.parentNode !== this.box || this.box.childNodes.length > 1) this.box.replaceChildren(r.el); this.wake(); if (this.app.v) r.sync(this.app.v); this.signs();
    if (was !== k && !this.app.calm) this.box.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  /** Only what is in sight moves. */
  wake() { const on = this.seen && !!this.app.v; for (const [k, r] of Object.entries(this.made)) r.open?.(on && k === this.at); this.crew.open(on && !['hall', 'team'].includes(this.at)); this.slim.open(!!this.app.v && !this.wide && !this.seen); }
  sync(v) { this.wake(); this.room(this.at).sync(v); this.crew.sync(v); this.slim.sync(v); this.signs(); }
  lively(v) { if (this.seen) this.made[this.at]?.lively?.(v); this.crew.lively(v); this.slim.lively(v); this.signs(); }
  /** The signpost, and the bar of a small screen. A dot says why it is worth going there. */
  signs() {
    const app = this.app, v = app.v; if (!v) { this.post._k = this.foot._k = null; this.post.replaceChildren(); this.foot.replaceChildren(); return; }
    const all = Object.values(v.tasks).filter(t => t.status !== 'dropped'), dot = { live: v.team.some(m => app.now.busy(m.id)) ? 'go' : '', result: v.live?.state === 'up' ? 'go' : '', work: all.some(t => t.alone) ? 'need' : '' };
    const btn = ([k, ic, t], at) => h('button', { type: 'button', 'aria-current': at === k ? 'page' : null, onclick: () => app.open(k) }, icon(ic, 21), h('span', t), dot[k] && h('i', { class: dot[k] }));
    this.crew.mark(this.at === 'live' ? this.made.live?.id : null); part(this.post, [this.at, dot], () => ROOMS.flatMap((r, i) => [i === 5 && h('hr'), btn(r, this.at)]));
    const last = v.timeline.findLast(e => e.k === 'lead')?.at || 0, chat = app.root.dataset.view === 'chat'; if (chat || this.readId !== app.id) this.read = last; this.readId = app.id; const asks = v.asks.filter(a => !a.answeredAt).length, news = last > this.read, few = MID.matches ? ['hall', 'live', 'code', 'work', 'result'] : ['hall', 'work', 'result'], now = chat ? 'chat' : few.includes(this.at) ? this.at : 'more', here = !chat && now === 'more' && ROOMS.find(r => r[0] === this.at);
    part(this.foot, [now, this.at, dot, asks, news, few.length], () => [h('button', { type: 'button', 'aria-current': chat ? 'page' : null, onclick: () => app.see('chat') }, icon('chat', 21), h('span', 'سرتیم'), asks > 0 ? h('b', fa(asks)) : news && h('i.news')), ...ROOMS.filter(r => few.includes(r[0])).map(r => btn(r, now)), h('button', { type: 'button', 'aria-current': here ? 'page' : null, 'aria-haspopup': 'dialog', onclick: e => this.more(e.currentTarget, few) }, icon(here ? here[1] : 'more', 21), h('span', here ? here[2] : 'بیشتر'))]);
  }
  more(anchor, few) { const app = this.app; app.sheets.open({ kind: 'menu', anchor, data: () => [this.at], head: () => h('h2', 'بقیهٔ اتاق‌ها'), draw: () => h('div.r-more', ROOMS.filter(r => !few.includes(r[0])).map(([k, ic, t]) => h('button', { type: 'button', 'aria-current': this.at === k && this.seen ? 'page' : null, onclick: () => { app.sheets.close(); app.open(k); } }, icon(ic, 22), h('span', t)))) }); }
}
