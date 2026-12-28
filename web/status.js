// The line at the foot of the page, for whoever knows what a branch is: where the code stands, what today came to, the last test, the power. Every part leads to its room.
import { sum } from '../lib/power.mjs';
import { kind } from './now.js';
import { ago, fa, h, icon, part } from './util.js';

const big = n => fa(n.toLocaleString('en-US').replace(/,/g, '٬'));
export class Status {
  constructor(app) { this.app = app; this.el = h('footer.r-bar', { 'aria-label': 'وضعیت' }); this.git = null; }
  /** Asked again now and then, and soon after somebody wrote something. */
  async look() {
    const app = this.app, id = app.id; if (!id || !app.v || document.hidden || this.busy || !this.el.offsetParent) return; const last = app.now.last?.at || 0; if (this.id === id && Date.now() - this.at < (last !== this.last ? 4000 : 30_000)) return; this.busy = true;
    try { const g = await app.api.look(id, 'git'); if (app.id === id) { this.git = g; this.id = id; } } catch { if (this.id !== id) this.git = null; this.id = id; } finally { this.at = Date.now(); this.last = last; this.busy = false; if (app.v) this.sync(app.v); }
  }
  sync(v) {
    this.look(); const app = this.app, N = app.now, g = this.id === app.id && !this.git?.none ? this.git : null, t = N.today(), open = g ? g.changed + g.fresh : 0, tests = Object.values(N.seats).flatMap(s => s.steps.filter(x => kind(x) === 'test' && x.end && x.pass !== undefined).map(x => ({ ...x, by: s.member }))).sort((a, b) => b.end - a.end)[0], lines = N.minutes.size || N.last ? t.lines : null;
    const power = Object.entries(v.power || {}).map(([k, l]) => [k, sum(l)]).filter(([, x]) => x.on).map(([k, x]) => [k, x.now, x.ready]), VN = { claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' }, off = app.root.classList.contains('offline'), it = (cls, title, go, ...kids) => h('button', { type: 'button', class: cls, title, onclick: go }, kids);
    part(this.el, [off, g, lines, t.files, tests && [tests.n, tests.pass, tests.fail], power, app.practice], () => [
      h('span', { class: `r-net${off ? ' off' : ''}`, title: off ? 'ارتباط قطع شده' : app.practice ? 'تیمِ نمایشی' : 'به کارخونه وصله' }, h('i')),
      g && it('', g.head ? `آخرین ثبت: ${g.head.title} (${ago(g.head.at)})` : 'هنوز چیزی ثبت نشده', () => app.code({ scope: 'git' }), icon('branch', 14), h('bdi', { dir: 'ltr' }, g.branch || g.head?.id || '—'), g.ahead > 0 && h('small', { title: 'ثبتِ فرستاده‌نشده' }, `↑${fa(g.ahead)}`), g.behind > 0 && h('small', `↓${fa(g.behind)}`)),
      g && it(open ? 'r-open' : '', 'از آخرین ثبت تا حالا چی عوض شده؟', () => app.code({ scope: 'HEAD' }), open ? [h('b', fa(open)), 'فایلِ ثبت‌نشده'] : [icon('check', 13), 'همه‌چیز ثبت شده']),
      lines !== null && it('', `${fa(t.files)} فایل امروز دست خورده`, () => app.live(), icon('pen', 13), h('b', big(lines)), 'خط امروز'),
      tests && it(tests.fail ? 'r-bad' : 'r-ok', `آخرین تست، ${ago(tests.end)}`, () => { app.live(tests.by); app.rooms.room('live').pick?.(tests, true); }, icon('flask', 13), tests.fail ? `${fa(tests.fail)} تست خطا داد` : `${fa(tests.pass)} تست درست`),
      h('span.r-gap'), power.map(([k, now, ready]) => it('r-pow', `${VN[k]}: ${fa(now)} درصد از سهمیهٔ الان مونده${ready ? '' : '؛ فعلاً جا نداره'}`, () => app.open('power'), h('i', { style: { '--c': `var(--${k})`, '--p': `${now}%` } }), `${fa(now)}٪`)),
      it('r-key', 'جستجو و دستورها', () => app.find.open(), h('kbd', { dir: 'ltr' }, 'Ctrl K')), it('r-key', 'همهٔ کلیدها', () => app.sheets.keys(), h('kbd', '؟'))]);
  }
}
