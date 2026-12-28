// Every piece of work, and where it really stands. As a board: the same stations as on the belt in the hall. As a road: stage after stage, the way it was planned.
import { doing, plus, portrait } from './live.js';
import { $$, fa, h, icon, keep, lately, part, since } from './util.js';
import { plain } from './smart.js';

/* A piece that was built and sent back is not simply «waiting», and one that waits for an answer is in nobody's hands. */
export const STAND = { back: ['برگشته', 'undo'], wait: ['توی صف', 'box'], build: ['ساخت', 'pen'], check: ['بازرسی', 'search'], stuck: ['وایساده', 'hand'], done: ['تحویل', 'check'], gone: ['کنار گذاشته', 'x'] };
export const standOf = t => t.status === 'todo' ? t.tries > 0 ? 'back' : 'wait' : { building: 'build', checking: 'check', blocked: 'stuck', done: 'done', dropped: 'gone' }[t.status];
const COLS = [['wait', 'صف کار', ['back', 'wait'], 'صف خالیه.'], ['build', 'ساخت', ['build'], 'الان چیزی ساخته نمی‌شه.'], ['check', 'بازرسی', ['check'], 'چیزی برای بازرسی نیست.'], ['stuck', 'وایساده', ['stuck'], 'هیچی گیر نکرده.'], ['done', 'تحویل', ['done'], 'اولین تیکه که آماده بشه می‌آد این‌جا.']];

export class Works {
  constructor(app) {
    this.app = app; this.mode = keep.get('works') === 'road' ? 'road' : 'board'; this.q = ''; this.things = new Map(); this.sum = h('div.w-sum'); this.kinds = h('div'); this.search = h('input', { type: 'search', placeholder: 'پیدا کن…', 'aria-label': 'پیدا کردنِ یه کار', oninput: () => { this.q = this.search.value; this.sync(app.v); }, onkeydown: e => { if (e.key === 'Escape' && this.q) { e.stopPropagation(); this.search.value = this.q = ''; this.sync(app.v); } } });
    this.body = h('div.r-body', { tabIndex: -1 }); this.el = h('section.r-room.r-works', { 'aria-label': 'کارها' }, h('header.r-head', h('h1.r-sign', 'کارها'), this.sum, h('span.r-gap'), h('label.r-find', icon('search', 15), this.search), this.kinds), this.body);
  }
  /** Everything a card says, counted, not claimed. */
  facts(v, t) {
    const N = this.app.now, s = standOf(t), m = v.team.find(x => x.id === (s === 'check' ? t.checker : t.hand || t.by)) || null, c = N.counts[t.id], made = c?.all || c || t.made || null, on = ['build', 'check'].includes(s) && m?.busy?.on === t.id && N.busy(m.id) ? doing(N, m.id, v.places || {}) : null;
    const note = s === 'back' ? t.fails?.at(-1)?.why || (typeof t.fails?.at(-1) === 'string' ? t.fails.at(-1) : 'باید یه بارِ دیگه درست بشه') : s === 'stuck' ? t.why || 'منتظره' : s === 'done' ? t.gap ? `بررسی‌نشده: ${t.gap}` : '' : t.alone ? 'کسی بالا سرش نیست' : on ? on.text : s === 'build' && t.gate?.ok ? 'تستش قبول شد؛ منتظرِ بازرسه' : '';
    return { t, s, m, made: made && (made.add || made.del) ? { add: made.add, del: made.del, files: made.files } : null, ok: t.criteria.filter(x => x.ok).length, bad: t.criteria.filter(x => x.ok === false && x.note).length, all: t.criteria.length, note, busy: !!on, base: on?.base };
  }
  fits(v, f) { const q = plain(this.q); return !q || plain([f.t.id, f.t.title, f.t.plain, f.m?.name, STAND[f.s][0], v.milestones.find(m => m.id === f.t.milestone)?.title].join(' ')).includes(q); }
  sync(v) {
    if (this.id !== this.app.id) { this.id = this.app.id; this.things.clear(); this.body._k = null; this.search.value = this.q = ''; }
    const list = v.milestones.flatMap(m => m.tasks.map(id => v.tasks[id])).filter(Boolean).map(t => this.facts(v, t)), live = list.filter(f => f.s !== 'gone'), done = live.filter(f => f.s === 'done').length, shown = list.filter(f => this.fits(v, f)); this.v = v;
    part(this.sum, [done, live.length], () => live.length > 0 && [h('p', h('b', `${fa(done)} از ${fa(live.length)}`), ' تحویل شده'), h('i.w-bar', { style: { '--p': `${done / live.length * 100}%` } })]);
    part(this.kinds, [this.mode, live.length > 0], () => h('div.seg', { role: 'radiogroup', 'aria-label': 'چه جوری ببینم؟' }, [['board', 'تخته'], ['road', 'نقشه']].map(([k, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(this.mode === k), onclick: () => { this.mode = k; keep.set('works', k); this.sync(this.app.v); } }, t))));
    part(this.body, [this.mode, this.q, shown.map(f => [f.t.id, f.s, f.t.milestone, f.t.doneAt]), v.jobs, v.milestones.map(m => [m.title, m.why, m.now])], () => !list.length ? h('div.nothing', icon('list', 30), h('b', 'هنوز نقشه‌ای نیست'), h('p', 'به سرتیم بگو چی می‌خوای. اول چند تا سؤالِ کوچیک می‌پرسه، بعد کار رو این‌جا تیکه‌تیکه می‌چینه.')) : !shown.length ? h('div.nothing', icon('search', 28), h('b', 'کاری با این اسم نیست'), h('button', { type: 'button', onclick: () => { this.search.value = this.q = ''; this.sync(this.app.v); } }, 'همه رو نشون بده')) : this.mode === 'road' ? this.road(v, shown) : this.board(v, shown)); for (const f of shown) this.thing(f);
  }
  /** A card stays the same thing while its words change, so a finger, the keyboard or a scrolled list never loses it. */
  thing(f) {
    const road = this.mode === 'road', k = `${this.mode}|${f.t.id}`; let b = this.things.get(k); if (!b) this.things.set(k, b = h('button', { type: 'button', 'data-task': f.t.id, onclick: () => this.app.sheets.task(f.t.id, b) }));
    const look = `${road ? 'w-row' : 'w-card'} is-${f.s}${f.busy ? ' w-busy' : ''}${f.t.alone ? ' w-alone' : ''}`; if (b.className !== look) b.className = look; part(b, f, () => road ? this.row(f) : this.card(f)); return b;
  }
  board(v, shown) {
    const gone = shown.filter(f => f.s === 'gone'), jobs = this.jobs(v); return [h('div.w-board', COLS.map(([k, t, of, none]) => { const l = shown.filter(f => of.includes(f.s)); if (k === 'wait') l.sort((a, b) => (b.s === 'back') - (a.s === 'back')); if (k === 'done') l.sort((a, b) => b.t.doneAt - a.t.doneAt); return h('section', { class: `w-col w-${k}${l.length ? '' : ' w-none'}` }, h('h2', h('span.r-sign', t), h('small', fa(l.length))), l.length ? l.map(f => this.thing(f)) : h('p.dim', this.q ? 'این‌جا نیست.' : none)); })), jobs, gone.length > 0 && h('details.w-gone', h('summary', `${fa(gone.length)} کار کنار گذاشته شده`), h('div', gone.map(f => this.thing(f))))];
  }
  /** The plan, in its own order. */
  road(v, shown) { return [v.milestones.map(m => { const l = shown.filter(f => f.t.milestone === m.id || m.tasks.includes(f.t.id)); if (!l.length) return null; const real = l.filter(f => f.s !== 'gone'), n = real.filter(f => f.s === 'done').length; return h('section', { class: `w-stage${real.length && n === real.length ? ' w-over' : m.now ? ' w-now' : ''}` }, h('h2', h('i', n === real.length ? icon('check', 12) : null), h('b', m.title), h('small', `${fa(n)}/${fa(real.length)}`), m.why && h('p', m.why)), l.map(f => this.thing(f))); }), this.jobs(v)]; }
  jobs(v) { return v.jobs.length > 0 && h('section.w-jobs', h('h3', 'پرس‌وجوها'), v.jobs.map(j => { const m = v.team.find(x => x.id === j.by || x.id === j.member); return h('div', m && portrait(v, m.id, 30), h('span', h('b', j.title), h('small', `${m?.name || 'یکی'} دنبالشه`))); })); }
  open(on) { this.on = on; } lively(v) { this.sync(v); }
  who(f, size) { return f.m && f.s !== 'wait' && f.s !== 'stuck' ? portrait(this.v, f.m.id, size) : null; }
  proofs(f) { return f.all > 0 && f.s !== 'gone' && h('span.w-proof', { title: `${fa(f.ok)} از ${fa(f.all)} شرط ثابت شده` }, h('i', f.t.criteria.map(c => h('u', { class: c.ok ? 'ok' : c.ok === false && c.note ? 'bad' : '' }))), h('small', `${fa(f.ok)}/${fa(f.all)}`)); }
  time(f) { return f.s === 'done' ? h('time', { 'data-ago': f.t.doneAt, 'data-short': '1' }, lately(f.t.doneAt)) : ['build', 'check'].includes(f.s) && f.t.at ? since(f.t.at) : null; }
  card(f) {
    const t = f.t; return [
      h('span.w-top', h('em', { dir: 'ltr' }, t.id), f.s === 'back' && h('mark', `${fa(t.tries)} بار برگشته`), t.size === 'sensitive' && h('mark.w-hot', 'حساس'), this.time(f)), h('b', t.title), f.note && h('span.w-note', f.busy && h('i.w-beat'), f.note, f.base && h('bdi', { dir: 'ltr' }, f.base)), (f.all > 0 || f.made || f.m) && h('span.w-feet', this.who(f, 26), this.proofs(f), f.made && plus(f.made.add, f.made.del))];
  }
  row(f) {
    const t = f.t, [word, ic] = STAND[f.s]; return [h('em', { dir: 'ltr' }, t.id), h('span.w-what', h('b', t.title), (f.note || t.plain) && h('small', f.note || t.plain)), h('span.w-stand', this.who(f, 24) || icon(ic, 14), word), this.proofs(f) || h('span'), f.made ? plus(f.made.add, f.made.del) : h('span'), this.time(f) || h('time')];
  }
  /** Up and down through the pieces. */
  key(e) {
    if (e.key === 'v') { this.mode = this.mode === 'road' ? 'board' : 'road'; keep.set('works', this.mode); this.sync(this.app.v); return true; } if (e.key === 'f') { this.search.focus(); return true; } const d = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]; if (!d) return false; const l = $$('[data-task]', this.body), at = l.indexOf(document.activeElement); if (!l.length) return false; const n = l[at < 0 ? 0 : (at + d + l.length) % l.length]; n.focus(); n.scrollIntoView({ block: 'nearest' }); return true;
  }
}
