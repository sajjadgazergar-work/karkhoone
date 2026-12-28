// Ctrl+K: everything on the page by its name. Rooms, orders, pieces, people, files, projects, and words in the code itself; whatever isn't found can be asked of the lead.
import { portrait } from './live.js';
import { place } from './places.js';
import { ROOMS } from './rooms.js';
import { plain } from './smart.js';
import { $, h, icon, lean } from './util.js';
import { STAND, standOf } from './works.js';

const base = f => f.split('/').at(-1), esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const KINDS = { '>': 'do', '#': 'task', '@': 'who', '/': 'text' }, HEADS = { do: 'دستورها', task: 'کارها', who: 'تیم', file: 'فایل‌ها', project: 'پروژه‌ها', text: 'توی کد', ask: 'سرتیم' };
/** How well a name fits what was typed: the start of a word is best, letters in the right order still count. 0: not at all. */
export function fits(name, q) { const s = plain(name); if (!q) return 1; const i = s.indexOf(q); if (i === 0) return 100; if (i > 0) return /[\s/._-]/.test(s[i - 1]) ? 80 : 60 - Math.min(20, i / 4); if (q.length < 3) return 0; let at = -1, gaps = 0; for (const c of q.replace(/\s/g, '')) { const n = s.indexOf(c, at + 1); if (n < 0) return 0; if (at >= 0) gaps += n - at - 1; at = n; } return Math.max(0, 34 - gaps); }

export class Find {
  constructor(app) {
    this.app = app; this.list = []; this.at = 0; this.input = h('input', { type: 'text', spellcheck: false, autocomplete: 'off', placeholder: 'هر چی می‌خوای: یه کار، یه فایل، یه دستور، یه کلمه توی کد…', role: 'combobox', 'aria-expanded': 'true', 'aria-label': 'جستجو و دستورها', oninput: () => this.look(), onkeydown: e => this.key(e) }); this.out = h('div.f-list', { role: 'listbox' });
    this.box = h('dialog.sheet.f-box', { 'aria-label': 'جستجو و دستورها', onclick: e => { if (e.target === this.box) this.close(); } }, h('label.f-top', icon('search', 20), this.input, h('kbd', 'Esc')), this.out, h('p.f-tips', [['>', 'دستورها'], ['#', 'کارها'], ['@', 'تیم'], ['/', 'توی کد']].map(([k, t]) => h('button', { type: 'button', onclick: () => { this.input.value = k + this.input.value.replace(/^[>#@/]/, ''); this.input.focus(); this.look(); } }, h('kbd', { dir: 'ltr' }, k), t)))); app.root.append(this.box);
  }
  open(text = '') { this.app.sheets.close(); if (this.box.open) return this.close(); this.input.value = text; this.files = this.app.rooms.made.code?.wall.files || this.files; if (this.of !== this.app.id) { this.of = this.app.id; this.files = null; this.hits = null; } this.box.showModal(); this.look(); this.input.focus(); this.input.select(); if (!this.files && this.app.v) { const id = this.app.id; this.app.api.look(id, 'tree').then(r => { if (this.app.id === id) { this.files = r.files; if (this.box.open) this.look(); } }).catch(() => {}); } }
  close() { if (this.box.open) this.box.close(); }

  /** Everything that can be done from here, with other words people may use for it. */
  orders() {
    const app = this.app, v = app.v, t = document.documentElement, dark = t.dataset.theme ? t.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; return [
      ...v ? ROOMS.map(([k, ic, name], i) => ({ kind: 'do', ic, name: `برو به ${k === 'hall' ? 'سالن' : `«${name}»`}`, more: `${k} ${name} اتاق`, key: String((i + 1) % 10), run: () => app.open(k) })) : [],
      v && { kind: 'do', ic: 'chat', name: 'با سرتیم حرف بزن', more: 'chat talk پیام', key: '/', run: () => app.speak() }, v && { kind: 'do', ic: v.paused ? 'play' : 'pause', name: v.paused ? 'کارخونه رو راه بنداز' : 'کارخونه رو نگه دار', more: 'pause resume stop توقف', run: () => app.hold(!v.paused) }, v && { kind: 'do', ic: 'save', name: 'همین حالا یه نسخه نگه دار', more: 'save snapshot ذخیره', run: () => app.post('save', { title: '' }).then(() => app.toast('از همین حالا یه نسخه نگه داشتم.', 'ok')).catch(e => app.toast(e.message, 'bad')) },
      v && { kind: 'do', ic: 'pen', name: 'تغییرهای ثبت‌نشده', more: 'git diff uncommitted changes', run: () => app.code({ scope: 'HEAD' }) }, v && { kind: 'do', ic: 'branch', name: 'ثبت‌ها (commit)', more: 'git log history', run: () => app.code({ scope: 'git' }) }, v && { kind: 'do', ic: 'code', name: 'همهٔ فایل‌های پروژه', more: 'files explorer tree نقشه', run: () => app.code({ scope: 'all' }) }, v?.live?.url && { kind: 'do', ic: 'out', name: 'نتیجه رو جدا باز کن', more: 'preview open browser', run: () => window.open(v.live.url, '_blank', 'noopener') },
      { kind: 'do', ic: 'plus', name: 'پروژهٔ تازه', more: 'new project', run: () => app.sheets.fresh() }, v && { kind: 'do', ic: 'team', name: 'یه نفر به تیم اضافه کن', more: 'hire add member', run: () => app.sheets.hire() }, { kind: 'do', ic: dark ? 'sun' : 'moon', name: dark ? 'روشنش کن' : 'تیره‌ش کن', more: 'theme dark light تم رنگ', run: () => app.theme(dark ? 'light' : 'dark') }, { kind: 'do', ic: 'keys', name: 'همهٔ کلیدها', more: 'keyboard shortcuts help میان‌بر', key: '?', run: () => app.sheets.keys() }, { kind: 'do', ic: 'eye', name: 'توی سالن چه خبره؟', more: 'help راهنما', run: () => app.sheets.help() }].filter(Boolean);
  }
  all() {
    const app = this.app, v = app.v, given = v?.places || {}, tasks = v ? Object.values(v.tasks).filter(t => t.status !== 'dropped') : [], rank = { building: 0, checking: 0, blocked: 1, todo: 2, done: 3 };
    return { do: this.orders(), task: tasks.sort((a, b) => rank[a.status] - rank[b.status] || (b.doneAt || 0) - (a.doneAt || 0)).map(t => ({ kind: 'task', ic: STAND[standOf(t)][1], id: t.id, name: t.title, more: `${t.id} ${t.plain || ''}`, note: STAND[standOf(t)][0], run: () => app.sheets.task(t.id), other: app.now.counts[t.id] || t.made ? ['کدش', () => app.code({ task: t.id })] : null })), who: v ? v.team.map(m => ({ kind: 'who', face: m.id, name: m.name, more: `${m.role} ${m.brain}`, note: m.busy ? `سرِ «${m.busy.title}»` : m.brain, run: () => app.now.seats[m.id]?.steps.length ? app.live(m.id) : app.sheets.member(m.id) })) : [], file: v && this.files ? this.files.map(f => ({ kind: 'file', ic: 'doc', ltr: true, name: base(f.file), path: f.file, more: `${f.file} ${place(f.file, given).name || ''}`, note: f.file.split('/').slice(0, -1).join('/'), run: () => app.code({ scope: 'all', file: f.file }) })) : [], project: app.glances.filter(g => g.id !== app.id).map(g => ({ kind: 'project', ic: 'factory', name: g.title, more: g.id, note: g.asks ? 'منتظر توئه' : g.busy ? 'مشغوله' : '', run: () => app.enter(g.id) })) };
  }
  look() {
    lean(this.input); const raw = this.input.value, only = KINDS[raw[0]], text = (only ? raw.slice(1) : raw).trim(), q = plain(text), v = this.app.v; let out = [];
    if (only !== 'text') { const all = this.all(), kinds = only ? [only] : q ? ['task', 'who', 'do', 'file', 'project'] : ['task', 'do', 'project'], most = only ? 40 : q ? 6 : { task: 4, do: 10, project: 3 };
      for (const k of kinds) { const l = q ? all[k].map(x => [Math.max(fits(x.name, q) * 1.1, fits(x.more, q) * .9), x]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length) : all[k].map(x => [1, x]); if (l.length) out.push({ k, best: l[0][0], list: l.slice(0, most[k] || most).map(x => x[1]) }); } if (q && !only) out.sort((a, b) => b.best - a.best); }
    const deep = v && text.length > 2 && (!only || only === 'text'); clearTimeout(this.later); if (deep && this.hits?.q !== text) { const id = this.app.id; this.later = setTimeout(() => this.app.api.look(id, 'find', { q: text }).then(r => { if (this.app.id === id) { this.hits = { q: text, list: r.hits || [] }; if (this.box.open) this.look(); } }).catch(() => {}), 240); }
    if (deep && this.hits?.q === text && this.hits.list.length) out.push({ k: 'text', list: this.hits.list.slice(0, only ? 60 : 6).map(x => ({ kind: 'text', ic: 'search', ltr: true, html: this.lit(x.text, text), name: '', note: `${base(x.file)}:${x.no}`, run: () => this.app.code({ scope: 'all', file: x.file, line: x.no }) })) });
    if (v && text && !only) out.push({ k: 'ask', list: [{ kind: 'ask', ic: 'chat', name: `«${text}»`, note: 'از سرتیم بپرس', run: () => this.app.speak(text) }] });
    this.list = out.flatMap(g => g.list); this.at = this.was === raw ? Math.min(this.at, Math.max(0, this.list.length - 1)) : 0; this.was = raw; this.draw(out);
  }
  lit(t, q) { t = t.trim(); const i = t.toLowerCase().indexOf(q.toLowerCase()), from = i > 34 ? i - 22 : 0; return i < 0 ? esc(t.slice(0, 120)) : `${from ? '…' : ''}${esc(t.slice(from, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + 120))}`; }
  draw(groups) {
    let i = 0; this.out.replaceChildren(...(groups.length ? groups.map(g => h('section', h('h3', HEADS[g.k]), g.list.map(x => { const n = i++; return h('div', { class: `f-item${x.ltr ? ' f-ltr' : ''}`, role: 'option', id: `f-${n}`, 'aria-selected': String(n === this.at), onpointermove: () => n !== this.at && this.mark(n), onclick: e => this.run(x, !!e.target.closest('.f-other')) }, x.face ? portrait(this.app.v, x.face, 24) : icon(x.ic, 17), x.id && h('em', { dir: 'ltr' }, x.id), x.html ? h('code', { dir: 'ltr', html: x.html }) : h('b', { dir: x.ltr ? 'ltr' : 'auto' }, x.name), x.note && h('small', { dir: x.ltr ? 'ltr' : 'auto' }, x.note), x.other && h('button.f-other', { type: 'button', tabIndex: -1 }, x.other[0]), x.key && h('kbd', { dir: 'ltr' }, x.key)); }))) : [h('p.dim', this.app.v || this.input.value ? 'چیزی با این اسم نیست.' : 'یه پروژه باز کن تا همه‌چیزش رو از این‌جا پیدا کنی.')])); this.mark(this.at);
  }
  mark(n) { this.at = n; for (const e of this.out.querySelectorAll('[aria-selected=true]')) e.setAttribute('aria-selected', 'false'); const e = $(`#f-${n}`, this.out); if (e) { e.setAttribute('aria-selected', 'true'); this.input.setAttribute('aria-activedescendant', e.id); } }
  run(x, other) { if (!x) return; this.close(); (other && x.other ? x.other[1] : x.run)(); }
  key(e) {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key] || (e.ctrlKey && { n: 1, p: -1 }[e.key]); if (d && this.list.length) { e.preventDefault(); this.mark((this.at + d + this.list.length) % this.list.length); $(`#f-${this.at}`, this.out)?.scrollIntoView({ block: 'nearest' }); return; } if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.run(this.list[this.at], e.shiftKey); }
  }
}
