// The code itself, for whoever reads it: what a piece, a commit or this very second changed, line by line, and every file of the project with its map.
import { Wall, paint, plus, portrait } from './live.js';
import { place } from './places.js';
import { plain } from './smart.js';
import { $, $$, ago, clamp, fa, h, icon, keep, lat, lean, part } from './util.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), base = f => f.split('/').at(-1), dir = f => f.split('/').slice(0, -1).join('/'), big = n => fa(n.toLocaleString('en-US').replace(/,/g, '٬'));
const LOCK = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/, order = (a, b) => dir(a.file) < dir(b.file) ? -1 : dir(a.file) > dir(b.file) ? 1 : base(a.file) < base(b.file) ? -1 : 1;

/** Where exactly a line changed: a removed line and the one that took its place are laid over each other, what both begin and end with is left out. */
export function edits(code) {
  const out = new Map(); for (let i = 0; i < code.length; i++) {
    if (code[i][0] !== '-') continue; let b = i; while (code[b]?.[0] === '-') b++; let c = b; while (code[c]?.[0] === '+') c++; const n = Math.min(b - i, c - b);
    for (let k = 0; k < n; k++) { const x = code[i + k][2], y = code[b + k][2], m = Math.min(x.length, y.length); let p = 0, q = 0; while (p < m && x[p] === y[p]) p++; while (q < m - p && x.at(-1 - q) === y.at(-1 - q)) q++; if (x === y || (p + q) < Math.max(x.length, y.length) * .35 || !x.slice(0, p).trim() && !q) continue; if (x.length - q > p) out.set(i + k, [p, x.length - q]); if (y.length - q > p) out.set(b + k, [p, y.length - q]); } i = c - 1;
  } return out;
}
/** The whole file with its changes in place: removed lines stand where they were. */
export function merge(lines, code) {
  const add = new Set(), gone = new Map(); let wait = [], no = 1; const put = n => { if (wait.length) { gone.set(n, [...gone.get(n) || [], ...wait]); wait = []; } };
  for (const [s, n, t] of code) { if (s === '-') { wait.push(['-', 0, t]); continue; } put(n); if (s === '+') add.add(n); no = s === '@' ? n : n + 1; } put(no);
  return [...lines.flatMap((t, i) => [...gone.get(i + 1) || [], [add.has(i + 1) ? '+' : ' ', i + 1, t]]), ...[...gone].filter(([n]) => n > lines.length).flatMap(([, l]) => l)];
}

/** How many untouched lines lie between two changed places. */
const skipped = (code, i) => { let k = i - 1; while (k >= 0 && !code[k][1]) k--; const n = code[i][1] - (k < 0 ? 0 : code[k][1]) - 1; return n > 0 ? `${fa(n)} خطِ دست‌نخورده` : 'بقیهٔ فایل'; };
/** How wide a line is, in letters. */
export const columns = t => t.includes('\t') ? [...t].reduce((n, c) => n + (c === '\t' ? 8 - n % 8 : 1), 0) : t.length;
/** The lines in blocks. The browser leaves out every block that is out of sight, each at its right height, so ten thousand lines weigh as much as a hundred. */
export const BLOCK = 48, blocks = (rows, gap) => { let out = ''; for (let i = 0; i < rows.length; i += BLOCK) { const l = rows.slice(i, i + BLOCK), g = l.filter((_, k) => gap(i + k)).length; out += `<div class="c-part" style="--n:${l.length - g};--g:${g}">${l.join('')}</div>`; } return out; };
export class Code {
  constructor(app) {
    this.app = app; this.q = ''; this.parts = new Map(); this.shut = new Set(); this.wide = new Set(); this.ver = 0; this.wall = new Wall(app, { fill: true, pick: f => this.show(f) }); this.wall.told = () => { this.facts(); this.draw(); };
    this.pick = h('button.c-scope', { type: 'button', 'aria-haspopup': 'dialog', title: 'کدوم تغییرها رو ببینم؟', onclick: e => this.scopes(e.currentTarget) }); this.sum = h('div.c-sum'); this.find = h('input', { type: 'search', placeholder: 'فایل یا یه کلمه توی کد…', 'aria-label': 'گشتن توی فایل‌ها و کد', oninput: () => this.seek(), onkeydown: e => { if (e.key === 'Escape' && this.q) { e.stopPropagation(); this.find.value = ''; this.seek(); } else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); $('button', this.side)?.focus(); } } });
    this.side = h('nav.c-side', { 'aria-label': 'فایل‌ها' }); this.view = h('div.c-view', { tabIndex: -1 }); this.lift = h('div.c-lift', { hidden: true }); this.map = h('div.c-map', this.wall.el, this.legend = h('div.c-legend')); this.names = h('button.c-names', { type: 'button', onclick: () => this.el.classList.toggle('c-listed') });
    this.el = h('section.r-room.r-code', { 'aria-label': 'کد' }, h('header.r-head', h('h1.r-sign', 'کد'), this.pick, this.names, this.sum, h('span.r-gap'), h('label.r-find', icon('search', 15), this.find)), h('div.c-two', this.side, this.view));
    this.eyes = new IntersectionObserver(l => { for (const e of l) { const p = this.parts.get(e.target.dataset.file); if (p) { p.near = e.isIntersecting; if (p.near) this.fetch(p); } } }, { root: this.view, rootMargin: '900px 0px' });
    this.view.addEventListener('scroll', () => { this.tick ||= requestAnimationFrame(() => { this.tick = 0; this.whereAmI(); }); }, { passive: true }); this.view.addEventListener('scroll', e => { const c = e.target; if (c.classList?.contains('c-code')) c.classList.toggle('c-slid', c.scrollLeft > 0); }, { passive: true, capture: true }); this.view.addEventListener('pointerdown', e => this.press(e)); this.view.addEventListener('pointerup', () => setTimeout(() => this.chosen())); this.view.addEventListener('click', e => { const g = e.target.closest('.c-gap'); if (g) this.whole(g.closest('[data-file]').dataset.file, true); });
  }

  /* what is being looked at: 'task:t5', 'HEAD' (not committed yet), 'commit:1a2b3c4', 'save:s7' (from there to now), or 'all' */
  /** The first look: what is being written now, else what is not committed, else the last piece that came in. */
  first(v) { const N = this.app.now, on = v.team.map(m => m.busy?.on).find(t => N.counts[t]?.files), done = Object.values(v.tasks).filter(t => t.status === 'done' && t.made?.files).sort((a, b) => b.doneAt - a.doneAt)[0]; return on ? `task:${on}` : done ? `task:${done.id}` : 'HEAD'; }
  go({ scope, task, file, line } = {}) {
    const to = task ? `task:${task}` : scope === 'git' ? 'HEAD' : scope; if (to && to !== this.scope) { this.reset(); this.scope = to; } this.one = file && line ? { file, line } : null; this.want = file && !line ? file : null; this.find.value = this.q = ''; lean(this.find); this.hits = null; this.el.classList.remove('c-listed'); if (scope === 'git') this.openLog = true; this.load(true); this.sync(this.app.v);
  }
  reset() { this.loaded = null; this.list = null; this.fail = null; this.at = 0; this.one = null; for (const p of this.parts.values()) this.eyes.unobserve(p.el); this.parts.clear(); this.clear(); this.view.scrollTop = 0; this.ver++; }
  ask(file) { const [k, x] = this.scope.split(':'), f = file ? { file } : {}; return k === 'task' ? ['made', { t: x, ...f }] : k === 'commit' ? ['diff', { a: `${x}^`, b: x, ...f }] : k === 'save' ? ['diff', { a: x, ...f }] : ['diff', { a: 'HEAD', ...f }]; }
  get piece() { return this.scope?.startsWith('task:') ? this.scope.slice(5) : null; }
  /** Changes whenever the files under this look changed. */
  stamp() { const N = this.app.now, c = N.counts[this.piece]; return this.piece ? c ? [c.add, c.del, c.files].join() : '' : this.scope.startsWith('commit') ? '' : String(N.last?.at || 0); }
  async load(force) {
    const app = this.app, key = `${app.id}|${this.scope}`; if (!this.scope) return; if (this.scope === 'all') { this.wall.load(force); this.loaded = key; return; } const news = this.stamp(), since = Date.now() - this.at; if (this.busy === key || !force && this.loaded === key && (news === this.news || since < 4000)) return; this.busy = key;
    try { const r = await app.api.look(app.id, ...this.ask()); if (key !== `${app.id}|${this.scope}`) return; this.list = (r.list || []).map(f => Array.isArray(f) ? { file: f[0], add: f[1], del: f[2] } : f).sort(order); this.all = { add: r.add, del: r.del }; this.fail = null; } catch (e) { if (key !== `${app.id}|${this.scope}`) return; this.fail = e.message; if (this.loaded !== key) this.list = []; } finally { if (this.busy === key) this.busy = null; }
    this.loaded = key; this.news = news; this.at = Date.now(); this.ver++; for (const p of this.parts.values()) { const f = this.list.find(x => x.file === p.f.file); if (f && (f.add !== p.f.add || f.del !== p.f.del)) { p.f = f; p.old = true; this.heading(p); if (p.near) this.fetch(p); } } this.draw();
  }

  /* the room */
  open(on) { this.on = on; if (on) { this.wall.lay(); this.app.v && this.sync(this.app.v); } else this.clear(); }
  lively(v) { this.sync(v); }
  sync(v) {
    if (!this.on || !v) return; if (this.id !== this.app.id) { this.id = this.app.id; this.reset(); this.scope = null; this.log = null; this.find.value = this.q = ''; lean(this.find); this.hits = null; } if (!this.scope) this.scope = this.first(v); this.load(); this.draw(); if (this.map.isConnected) this.wall.sync();
  }
  title(v) {
    const [k, x] = this.scope.split(':'), t = v.tasks[x], c = this.log?.find(l => l.id === x), s = v.saves.find(l => l.id === x); return k === 'task' ? { ic: 'box', id: x, name: t?.title || x, now: ['building', 'checking'].includes(t?.status) } : k === 'commit' ? { ic: 'save', id: x, name: c?.title || 'یه ثبت' } : k === 'save' ? { ic: 'undo', name: `از «${s?.title || 'یه نسخه'}» تا حالا` } : k === 'all' ? { ic: 'code', name: 'همهٔ پروژه' } : { ic: 'pen', name: 'ثبت‌نشده‌ها' };
  }
  draw() {
    const v = this.app.v; if (!v || !this.scope || this.id !== this.app.id) return; const t = this.title(v), all = this.scope === 'all', files = all ? this.wall.files || [] : this.list || [], seen = all ? 0 : files.filter(f => this.isSeen(f)).length;
    part(this.pick, t, () => [icon(t.ic, 16), t.id && h('em', { dir: 'ltr' }, t.id), h('b', t.name), t.now && h('i.c-now'), icon('down', 15)]); part(this.names, [files.length], () => [icon('list', 16), `${fa(files.length)} فایل`]);
    part(this.sum, [all, this.all, files.length, seen, all && files.reduce((n, f) => n + f.lines, 0)], () => !files.length ? null : all ? h('span', h('b', big(files.reduce((n, f) => n + f.lines, 0))), ' خط') : [plus(this.all?.add, this.all?.del), h('span.c-count', `${fa(files.length)} فایل`), seen > 0 && h('span.c-done', icon('check', 13), `${fa(seen)} تا رو دیدی`)]);
    this.tree(v, files, all); this.stage(v, files, all); if (this.openLog) { this.openLog = false; setTimeout(() => this.scopes(this.pick), 60); }
  }
  /** The names beside the code: folder by folder; with a word typed, also the lines it stands in. */
  tree(v, files, all) {
    const q = plain(this.q), fit = f => !q || plain(f.file).includes(q) || plain(place(f.file, v.places).name || '').includes(q), list = files.filter(fit), now = this.one?.file || this.here || null, given = v.places || {}, N = this.app.now;
    part(this.side, [this.ver, this.q, this.hits, now, all, [...this.shut], !all && list.map(f => this.isSeen(f)), files.length, !this.list && !all, all && [...N.files].length], () => {
      const item = f => { const p = place(f.file, given); return h('button', { type: 'button', class: `c-item${f.file === now ? ' c-at' : ''}${!all && this.isSeen(f) ? ' c-seen' : ''}`, title: f.file, onclick: () => { this.el.classList.remove('c-listed'); all ? this.show(f.file) : this.jump(f.file); } }, h('span', { dir: 'ltr' }, base(f.file)), all ? N.files.get(f.file)?.at > Date.now() - 864e5 && h('i.c-hot') : [this.isSeen(f) && icon('check', 12), plus(f.add, f.del)], p.name && h('small', p.name)); };
      const groups = new Map(); for (const f of list) { const d = dir(f.file); (groups.get(d) || groups.set(d, []).get(d)).push(f); } const wide = all && !q && files.length > 60;
      return [!this.list && !all ? h('p.dim', this.fail || 'دارم میارمش…') : !list.length && !this.hits?.hits.length ? h('p.dim', q ? 'فایلی با این اسم نیست.' : this.fail || '') : null,
        [...groups].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, l]) => { const shut = wide ? !this.wide.has(d) && dir(now || '') !== d : this.shut.has(d); return h('section', h('button.c-dir', { type: 'button', 'aria-expanded': String(!shut), onclick: () => { const s = wide ? this.wide : this.shut; s.has(d) ? s.delete(d) : s.add(d); if (wide && !shut && dir(now || '') === d) this.here = null; this.draw(); } }, icon('down', 12), h('bdi', { dir: 'ltr' }, `\u200e${d || './'}\u200e`), h('small', fa(l.length))), !shut && l.sort(order).map(item)); }),
        this.hits && h('section.c-hits', h('h3', 'توی کد', h('small', this.hits.wait ? '…' : `${fa(this.hits.hits.length)}${this.hits.more ? '+' : ''}`)), this.hits.fail && h('p.dim', this.hits.fail), this.hits.hits.map((x, i, l) => [i === 0 || l[i - 1].file !== x.file ? h('p.c-of', { dir: 'ltr', title: x.file }, base(x.file)) : null, h('button.c-hit', { type: 'button', dir: 'ltr', title: `${x.file}:${x.no}`, onclick: () => { this.el.classList.remove('c-listed'); this.show(x.file, x.no); } }, h('em', String(x.no)), h('code', { html: this.lit(x.text) }))]))];
    });
  }
  lit(text) { const t = text.trim(), q = this.q.trim().replace(/^\/(.+)\/$/, '$1'), i = t.toLowerCase().indexOf(q.toLowerCase()), from = i > 40 ? i - 24 : 0; return i < 0 ? esc(t.slice(0, 160)) : `${from ? '…' : ''}${esc(t.slice(from, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + 160))}`; }
  seek() { lean(this.find); const q = this.q = this.find.value, id = this.app.id; clearTimeout(this.later); if (q.trim().length < 2) { this.hits = null; this.draw(); return; } this.hits = { hits: this.hits?.hits || [], wait: true }; this.draw(); if (innerWidth < 1000) this.el.classList.add('c-listed'); this.later = setTimeout(async () => { try { const r = await this.app.api.look(id, 'find', { q: q.trim(), ...(this.piece ? { t: this.piece } : {}) }); if (this.q === q) this.hits = { hits: r.hits || [], more: r.more }; } catch (e) { if (this.q === q) this.hits = { hits: [], fail: e.message }; } this.draw(); }, 260); }

  /* the big side: the map, one file, or every changed file under the other */
  stage(v, files, all) {
    if (all && !this.one) { if (this.map.parentNode !== this.view) { this.view.replaceChildren(this.map); this.view.dataset.of = 'map'; requestAnimationFrame(() => this.wall.lay()); } this.facts(); return; }
    const want = this.one ? [files.find(f => f.file === this.one.file) || { file: this.one.file, add: 0, del: 0, still: true }] : files, key = JSON.stringify([this.scope, !!this.one, want.map(f => f.file), !this.list && !this.one, this.fail]); if (this.stack === key && this.view.dataset.of === 'files') return; this.stack = key; this.view.dataset.of = 'files';
    if (!want.length) { this.view.replaceChildren(h('div.nothing', !this.list ? h('span.dots', h('i'), h('i'), h('i')) : [icon(this.fail ? 'x' : 'check', 28), h('b', this.fail || (this.scope === 'HEAD' ? 'همه‌چیز ثبت شده' : 'این‌جا خطی عوض نشده')), !this.fail && h('button', { type: 'button', onclick: () => this.go({ scope: 'all' }) }, 'همهٔ پروژه رو ببین')])); return; }
    const was = this.view.scrollTop, els = want.map(f => { let p = this.parts.get(f.file); if (!p) { p = { f, shut: !this.one && (this.isSeen(f) || LOCK.test(f.file)), whole: !!this.one && f.still }; p.el = h('section.c-file', { 'data-file': f.file }, p.head = h('header'), p.body = h('div.c-code', { dir: 'ltr' })); this.parts.set(f.file, p); this.heading(p); this.eyes.observe(p.el); } return p.el; }); this.view.replaceChildren(...els, this.lift); this.view.scrollTop = was;
    if (this.one) { const p = this.parts.get(this.one.file); p.shut = false; p.line = this.one.line; this.view.scrollTop = 0; this.heading(p); if (p.code && p.whole) this.aim(p); else { p.whole = true; p.code = null; this.fetch(p); } } else if (this.want) { const f = this.want; this.want = null; requestAnimationFrame(() => this.jump(f)); } this.whereAmI();
  }
  /** One file by itself, whole, at a line. */
  show(file, line) { this.one = { file, line: line || 0 }; this.here = file; this.clear(); this.draw(); }
  back() { const f = this.one?.file; this.one = null; const p = this.parts.get(f); if (p) { p.whole = false; p.code = null; } this.want = this.scope === 'all' ? null : f; this.draw(); }
  heading(p) {
    const f = p.f, v = this.app.v, given = v?.places || {}, name = place(f.file, given).name, d = dir(f.file), seen = this.isSeen(f), one = this.one?.file === f.file, by = one ? Object.entries(this.app.now.counts).filter(([k, c]) => v?.tasks[k] && k !== this.piece && c.list?.some(x => x[0] === f.file)).slice(-3).map(([k]) => k) : [];
    part(p.head, [f, p.shut, p.whole, p.born, p.gone, seen, one, name, by], () => [one ? h('button.quiet', { type: 'button', title: this.scope === 'all' ? 'برگرد به نقشه' : 'برگرد به همهٔ تغییرها', 'aria-label': 'برگرد', onclick: () => this.back() }, icon('next', 17)) : h('button.quiet.c-fold', { type: 'button', 'aria-expanded': String(!p.shut), 'aria-label': p.shut ? 'بازش کن' : 'ببندش', onclick: () => this.fold(p) }, icon('down', 16)),
      h('div.c-path', h('bdi', { dir: 'ltr', title: f.file }, d && h('span', `\u200e${d}/\u200e`), h('b', base(f.file))), name && h('small', name)), p.born && h('span.c-tag.c-new', 'تازه'), p.gone && h('span.c-tag.c-gone', 'حذف شده'), by.map(k => h('button.c-tag', { type: 'button', title: v.tasks[k].title, onclick: () => this.go({ task: k, file: f.file }) }, k)), !f.still && plus(f.add, f.del), h('span.c-tools', !f.still && h('button.quiet', { type: 'button', 'aria-pressed': String(!!p.whole), title: p.whole ? 'فقط تغییرها' : 'کلِ فایل', 'aria-label': 'کلِ فایل', onclick: () => this.whole(f.file, !p.whole) }, icon('doc', 16)), h('button.quiet', { type: 'button', title: 'کپیِ آدرس', 'aria-label': 'کپیِ آدرس', onclick: () => this.copy(f.file) }, icon('copy', 16)), h('button.quiet', { type: 'button', title: 'دربارهٔ این فایل بگو', 'aria-label': 'دربارهٔ این فایل بگو', onclick: () => this.app.chatAbout({ label: base(f.file), code: { file: f.file, task: this.piece } }) }, icon('chat', 16))),
      !f.still && !one && h('label.c-check', h('input', { type: 'checkbox', checked: seen, onchange: e => this.mark(p, e.currentTarget.checked) }), 'دیدم')]);
  }
  fold(p, shut = !p.shut) { p.shut = shut; p.el.classList.toggle('c-folded', shut); this.heading(p); if (!shut) this.fetch(p); }
  whole(file, on) { const p = this.parts.get(file); if (!p) return; const y = this.view.getBoundingClientRect().top + 50, top = $$('.c-part', p.body).filter(e => e.getBoundingClientRect().bottom > y).slice(0, 2).flatMap(e => $$('.cl', e)).find(e => e.dataset.no && e.getBoundingClientRect().top > y); p.line = Number(top?.dataset.no) || 0; p.still = true; p.whole = on; p.code = null; p.shut = false; this.clear(); this.heading(p); this.fetch(p); }
  async fetch(p) {
    p.el.classList.toggle('c-folded', !!p.shut); if (p.shut || p.wait || p.code && !p.old) return; p.wait = true; const app = this.app, scope = this.scope, id = app.id, f = p.f, fresh = p.old && p.code ? new Set(p.code.filter(l => l[0] === '+').map(l => l[2])) : null; if (!p.code) p.body.replaceChildren(h('p.c-wait', { style: { '--n': clamp(f.add + f.del, 3, 60) } }, 'دارم میارمش…'));
    try {
      const got = f.still ? null : await app.api.look(id, ...this.ask(f.file)), files = got?.files || []; let code = files.flatMap((x, i) => i ? [['@', 0, ''], ...x.code] : x.code); p.born = files.some(x => x.born); p.gone = files.some(x => x.gone); p.more = files.reduce((n, x) => n + (x.more || 0), 0); p.pic = null; p.note = '';
      if (p.whole && !p.gone || !code.length) { const x = await app.api.look(id, 'file', { file: f.file, ...(this.piece ? { t: this.piece } : {}) }).catch(e => ({ fail: e.message })); p.full = x.path; if (x.pic) p.pic = x.pic; else if (x.lines) { if (p.whole || !code.length) { code = merge(x.lines, code); p.whole = true; } } else p.note = x.bin ? 'این فایل متنی نیست.' : x.big ? 'این فایل برای نشون دادن زیادی بزرگه.' : x.gone ? 'این فایل دیگه نیست.' : x.fail || 'چیزی برای نشون دادن نیست.'; }
      if (scope !== this.scope || this.parts.get(f.file) !== p) return; p.code = code; p.old = false; p.fail = null;
    } catch (e) { p.fail = e.message; p.code = []; } finally { p.wait = false; } this.heading(p); this.lines(p, fresh); if (p.line) this.aim(p);
  }
  lines(p, fresh) {
    if (p.pic) { p.body.replaceChildren(h('img', { src: p.pic, alt: base(p.f.file) })); return; } if (!p.code.length) { p.body.replaceChildren(h('p.c-wait', { style: { '--n': 2 } }, p.fail || p.note || 'فقط اسم یا اجازهٔ فایل عوض شده.')); return; } const ed = edits(p.code), wide = String(p.code.reduce((n, l) => Math.max(n, l[1]), 0)).length;
    p.body.style.setProperty('--w', `${Math.max(3, wide)}ch`); p.body.style.setProperty('--long', p.code.reduce((n, l) => Math.max(n, columns(l[2])), 0)); const rows = p.code.map(([s, no, t], i) => s === '@' ? `<button type="button" class="c-gap" title="کلِ فایل رو نشون بده"><span>${skipped(p.code, i)}</span></button>` : `<div class="cl${s === '+' ? ' a' : s === '-' ? ' d' : ''}${fresh && s === '+' && !fresh.has(t) ? ' c-fresh' : ''}" data-i="${i}"${s === '-' ? '' : ` data-no="${no}"`}><em>${s === '-' ? '' : no}</em><code>${paint(t, ed.get(i)) || ' '}</code></div>`); p.body.innerHTML = `<div class="c-lines">${blocks(rows, i => p.code[i][0] === '@')}</div>${p.more ? `<p class="c-wait">${fa(p.more)} خطِ دیگه هم هست</p>` : ''}`; if (this.sel?.file === p.f.file) this.clear();
  }
  /** To a line of a file, and it glows for a moment. */
  aim(p) { const no = p.line, still = p.still; p.line = 0; p.still = false; const e = no && $(`[data-no="${no}"]`, p.body); if (!e) return; requestAnimationFrame(() => { const r = this.view.getBoundingClientRect(), y = e.getBoundingClientRect().top - r.top; if (still || y < 60 || y > r.height * .72) this.view.scrollTop += y - (still ? 60 : r.height * .35); if (!still) { e.classList.add('c-aim'); setTimeout(() => e.classList.remove('c-aim'), 1800); } }); }
  jump(file) { const p = this.parts.get(file); if (this.one) { this.one = null; this.want = file; this.draw(); return; } if (!p) return; if (p.shut) this.fold(p, false); this.here = file; const y = p.el.offsetTop - 6; this.view.scrollTo({ top: y, behavior: this.app.calm || Math.abs(y - this.view.scrollTop) > 2500 ? 'auto' : 'smooth' }); this.hold = Date.now() + 700; this.draw(); }
  whereAmI() { if (this.one || this.view.dataset.of !== 'files' || Date.now() < this.hold) return; const y = this.view.scrollTop + 40, p = [...this.parts.values()].filter(x => x.el.isConnected && x.el.offsetTop <= y).sort((a, b) => b.el.offsetTop - a.el.offsetTop)[0]; if (p && p.f.file !== this.here) { this.here = p.f.file; this.draw(); $('.c-at', this.side)?.scrollIntoView({ block: 'nearest' }); } }

  /* «I have seen this»: remembered until the file changes again */
  book() { if (this.bookOf !== this.app.id) { this.bookOf = this.app.id; try { this.read = JSON.parse(keep.get(`seen.${this.app.id}`)) || {}; } catch { this.read = {}; } } return this.read; }
  isSeen(f) { return this.book()[`${this.scope}|${f.file}`] === `${f.add}:${f.del}`; }
  mark(p, on) { const b = this.book(), k = `${this.scope}|${p.f.file}`; if (on) b[k] = `${p.f.add}:${p.f.del}`; else delete b[k]; const all = Object.keys(b); for (const old of all.slice(0, Math.max(0, all.length - 500))) delete b[old]; keep.set(`seen.${this.app.id}`, JSON.stringify(b)); this.fold(p, on); this.ver++; this.draw(); }

  /* a few lines, chosen by their numbers or by marking the text: to ask about, or to copy */
  press(e) {
    if (e.button || !e.target.closest('.c-lines')) { if (!e.target.closest('.c-lift')) this.clear(); return; } const at = x => x?.closest?.('.cl'), row = at(e.target); if (!row || e.target.tagName !== 'EM') { this.clear(); return; } e.preventDefault(); const file = row.closest('[data-file]').dataset.file, i = Number(row.dataset.i), from = e.shiftKey && this.sel?.file === file ? this.sel.from : i; this.choose(file, from, i); this.dragging = true;
    const move = ev => { const r = at(document.elementFromPoint(ev.clientX, ev.clientY)); if (r && r.closest('[data-file]')?.dataset.file === file) this.choose(file, from, Number(r.dataset.i)); }, up = () => { removeEventListener('pointermove', move); this.dragging = false; this.tool(); }; addEventListener('pointermove', move); addEventListener('pointerup', up, { once: true });
  }
  chosen() { const s = getSelection(); if (this.dragging || !s || s.isCollapsed || !s.toString().trim()) return; const row = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest?.('.cl'), a = row(s.anchorNode), b = row(s.focusNode), fa1 = a?.closest('[data-file]'); if (!a || !b || fa1 !== b.closest('[data-file]') || !this.view.contains(a)) return; this.sel = { file: fa1.dataset.file, from: Math.min(a.dataset.i, b.dataset.i), to: Math.max(a.dataset.i, b.dataset.i), text: s.toString() }; this.tool(); }
  choose(file, a, b) { const p = this.parts.get(file); this.sel = { file, from: Math.min(a, b), to: Math.max(a, b) }; for (const e of $$('.c-on', this.view)) e.classList.remove('c-on'); for (const e of $$('.cl', p.body)) { const i = Number(e.dataset.i); if (i >= this.sel.from && i <= this.sel.to) e.classList.add('c-on'); } }
  clear() { if (!this.sel) return; this.sel = null; this.lift.hidden = true; for (const e of $$('.c-on', this.view)) e.classList.remove('c-on'); }
  tool() {
    const s = this.sel, p = s && this.parts.get(s.file); if (!p?.code) return; const list = p.code.slice(s.from, s.to + 1).filter(l => l[0] !== '@'), nos = list.map(l => l[1]).filter(Boolean), text = s.text || list.map(l => l[2]).join('\n'), span = nos.length ? nos[0] === nos.at(-1) ? String(nos[0]) : `${nos[0]}–${nos.at(-1)}` : '', last = $(`.cl[data-i="${s.to}"]`, p.body); if (!last) return;
    this.lift.replaceChildren(h('button.main', { type: 'button', onclick: () => { this.app.chatAbout({ label: `${base(s.file)}${span && `:${span}`}`, code: { file: s.file, from: nos[0], to: nos.at(-1), text: list.map(l => `${l[0]}${l[2]}`).join('\n').slice(0, 5000), task: this.piece } }); getSelection()?.removeAllRanges(); this.clear(); } }, icon('chat', 15), 'دربارهٔ این بگو'), h('button.quiet', { type: 'button', title: 'کپی', 'aria-label': 'کپی', onclick: () => { this.copy(text, 'کپی شد.'); this.clear(); } }, icon('copy', 16))); this.lift.hidden = false;
    const r = last.getBoundingClientRect(), o = this.view.getBoundingClientRect(); this.lift.style.top = `${Math.min(r.bottom - o.top + this.view.scrollTop + 4, this.view.scrollTop + o.height - 52)}px`;
  }
  async copy(text, say = 'آدرسش کپی شد.') { try { await navigator.clipboard.writeText(text); this.app.toast(say, 'ok'); } catch { this.app.toast('مرورگر اجازهٔ کپی نداد.', 'bad'); } }

  facts() { const l = this.wall.files; if (!l) return; const by = new Map(); for (const f of l) { const x = base(f.file).includes('.') ? base(f.file).split('.').at(-1).toLowerCase() : 'other'; if (f.lines) by.set(x, (by.get(x) || 0) + f.lines); } const all = [...by.values()].reduce((a, b) => a + b, 0) || 1, top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 6), rest = all - top.reduce((n, x) => n + x[1], 0), C = ['gemini', 'codex', 'need', 'claude', 'violet', 'ok']; part(this.legend, top, () => [h('div.c-mix', [...top.map(([, n], i) => h('i', { style: { '--c': `var(--${C[i]})`, '--n': n } })), rest > 0 && h('i', { style: { '--c': 'var(--line2)', '--n': rest } })]), h('p', top.map(([x, n], i) => h('span', h('i', { style: { '--c': `var(--${C[i]})` } }), h('bdi', { dir: 'ltr' }, x), ` ${fa(Math.max(1, Math.round(n / all * 100)))}٪`)), h('span.c-tip', 'هر کاشی یه فایله؛ سبز یعنی امروز عوض شده. روش بزن تا باز بشه.'))]); }

  /* which changes: a menu of everything that can be compared */
  scopes(anchor) {
    const app = this.app, id = app.id; if (!this.log) app.api.look(id, 'log').then(r => { if (app.id === id) { this.log = r.list || []; app.sheets.again(); } }).catch(() => { this.log = []; app.sheets.again(); });
    const row = (scope, ic, name, note, id2) => h('button.wide', { type: 'button', 'aria-current': this.scope === scope ? 'page' : null, onclick: () => { app.sheets.close(); this.go({ scope }); } }, typeof ic === 'string' ? icon(ic, 17) : ic, h('span', h('b', id2 && h('em', { dir: 'ltr' }, id2), name), note && h('small', note)));
    app.sheets.open({ kind: 'menu c-menu', anchor, data: () => { const v = app.v; return v && [this.scope, this.log?.length, Object.values(v.tasks).map(t => [t.id, t.title, t.status, t.by, app.now.counts[t.id]?.all || app.now.counts[t.id] || t.made]), v.saves.length]; }, head: () => h('h2', 'کدوم تغییرها؟'), draw: () => {
      const v = app.v, N = app.now, made = Object.values(v.tasks).map(t => ({ t, c: N.counts[t.id]?.all || N.counts[t.id] || t.made })).filter(x => x.c?.files).sort((a, b) => (['building', 'checking'].includes(b.t.status) - ['building', 'checking'].includes(a.t.status)) || (b.t.doneAt || b.t.at || 0) - (a.t.doneAt || a.t.at || 0)), num = c => [(c.add || c.del) && lat([c.add && `+${fa(c.add)}`, c.del && `−${fa(c.del)}`].filter(Boolean).join(' ')), `${fa(c.files)} فایل`].filter(Boolean).join(' · ');
      return [row('HEAD', 'pen', 'ثبت‌نشده‌ها', 'از آخرین commit تا همین الان'), row('all', 'code', 'همهٔ پروژه', 'نقشه و همهٔ فایل‌ها'), made.length > 0 && h('h3', 'کارها'), made.slice(0, 30).map(({ t, c }) => row(`task:${t.id}`, t.by && v.team.some(m => m.id === t.by) ? portrait(v, t.by, 26) : 'box', t.title, num(c), t.id)), this.log?.length > 0 && h('h3', 'ثبت‌ها (commit)'), !this.log && h('p.dim', 'دارم ثبت‌ها رو میارم…'), (this.log || []).slice(0, 25).map(c => row(`commit:${c.id}`, 'save', c.title, `${c.who} · ${ago(c.at)}`, c.id)), v.saves.length > 0 && h('h3', 'از یه نسخه تا حالا'), [...v.saves].reverse().slice(0, 12).map(s => row(`save:${s.id}`, 'undo', s.title, ago(s.at)))];
    } });
  }
  key(e) {
    const list = (this.list || []).map(f => f.file), i = list.indexOf(this.one?.file || this.here), p = this.parts.get(this.one?.file || this.here); if (e.key === 'f') { this.find.focus(); this.find.select(); return true; } if (e.key === 'Escape') { if (this.sel) this.clear(); else if (this.one) this.back(); else return false; return true; } if (e.key === 's') { this.scopes(this.pick); return true; }
    if (this.scope !== 'all' && (e.key === 'j' || e.key === 'k')) { const n = list[clamp(i + (e.key === 'j' ? 1 : -1), 0, list.length - 1)]; if (n) this.one ? this.show(n) : this.jump(n); return true; } if (!p || p.f.still) return false; if (e.key === 'v') { const next = list[i + 1]; this.mark(p, !this.isSeen(p.f)); if (this.isSeen(p.f) && next) this.jump(next); return true; } if (e.key === 'w') { this.whole(p.f.file, !p.whole); return true; } return false;
  }
}
