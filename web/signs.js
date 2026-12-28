// Living words: a name in the lead's text that belongs to something real, a piece, a member, an account, a file, is a sign that shows how that thing stands now and leads to it.
import { face } from './cast.js';
import { place } from './places.js';
import { STATUS } from './words.js';
import { fa, lat } from './util.js';

const flex = { 'ی': '[یيى]', 'ک': '[کك]', 'ه': '[هۀة]', 'ا': '[اآأإ]', 'آ': '[آا]' }, MARKS = '[\\u064b-\\u0655\\u200c\\u2066-\\u2069]*', esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The same words however they are typed: other letters for the same sound, with or without the small signs and half spaces. */
const loose = t => [...t.replace(/[\u064b-\u0655\u2066-\u2069]/g, '').replace(/[\s\u200c]+/g, ' ').trim()].map(c => c === ' ' ? '[\\s\\u200c]*' : (flex[c] || esc(c)) + MARKS).join('');
const flat = t => t.replace(/[\u064b-\u0655\u200c\u2066-\u2069\s]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).toLowerCase();
export const TABS = { 'سالن': 'hall', 'زنده': 'live', 'کد': 'code', 'نتیجه': 'result', 'کارها': 'plan', 'تیم': 'team', 'حساب‌ها': 'accounts', 'پایان': 'finish', 'خط پایان': 'finish', 'نسخه‌ها': 'saves', 'دفتر': 'book' };
const COMPANY = { claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' };

export class Signs {
  constructor(app) { this.app = app; this.re = null; this.map = new Map(); }
  /** Learn the names this project knows today. */
  sync(v) {
    this.v = v; const list = [], add = (name, go, quoted) => { const k = flat(name); if (k.length > 1 && !this.next.has(k + (quoted ? '"' : ''))) { this.next.set(k + (quoted ? '"' : ''), go); list.push([name, quoted]); } }; this.next = new Map();
    for (const t of Object.values(v.tasks)) { if (t.status !== 'dropped') add(t.title, `task/${t.id}`, t.title.trim().split(/\s+/).length < 2 || t.title.length < 8); } for (const m of v.team) add(m.name, `member/${m.id}`); for (const l of Object.values(v.power || {})) for (const a of l) add(a.name, `account/${a.id}`); for (const [n, go] of Object.entries(TABS)) add(n, go, true);
    const key = JSON.stringify([...this.next]); if (key === this.key) return false; this.key = key; this.map = this.next; const words = list.sort((a, b) => b[0].length - a[0].length).map(([n, q]) => q ? `«${loose(n)}»` : loose(n)); this.re = words.length ? new RegExp(`(?<![\\p{L}\\p{N}_])(${words.join('|')})(?![\\p{L}\\p{N}_])`, 'gu') : null; return true;
  }
  /** Plain text with the first mention of each thing turned into a sign. Never more than one or two in a sentence: a sign should help the eye, not fill the page. */
  mark(text, safe, ink) {
    if (!this.re) return safe(text); const c = ink.c, row = ink.row, all = [], RANK = { task: 0, account: 2, member: 3 };
    for (const m of text.matchAll(this.re)) {
      const quoted = m[0].startsWith('«'), k = flat(m[0].replace(/[«»]/g, '')), go = this.map.get(k) || (quoted ? this.map.get(`${k}"`) : null), end = m.index + m[0].length; if (!go || !row && c.used.has(go)) continue; const kind = go.split('/')[0]; if (kind === 'member' && !/^(?:[\s،.:؛!؟)«»]|$)/.test(text.slice(end))) continue;
      all.push({ at: m.index, end, go, quoted, rank: RANK[kind] ?? 1, part: (text.slice(0, m.index).match(/[.!؟?؛\n]/g) || []).length });
    }
    const kept = all.filter(x => all.filter(y => y.part === x.part && (y.rank < x.rank || y.rank === x.rank && y.at < x.at)).length < (row ? 1 : 2) && (row || all.find(y => y.go === x.go) === x)); let out = '', at = 0;
    for (const x of kept) { const name = text.slice(x.at, x.end).replace(/^«|»$/g, ''); const tail = text.slice(x.quoted ? x.end : x.end + 1); if (/^\p{L}/u.test(tail)) { if (x.quoted) { x.at++; x.end--; } } else if (!x.quoted && text[x.at - 1] === '«' && text[x.end] === '»') { x.at--; x.end++; } /* a sign needs no quotation marks, unless a letter hangs on them */ c.used.add(x.go); if (row && x.rank === 0 && flat(name).length > row.words * .45) row.hit = x.go.slice(5); out += safe(text.slice(at, x.at)) + this.sign(x.go, name, safe); at = x.end; } return out + safe(text.slice(at));
  }
  sign(go, label, safe) { const [kind] = go.split('/'), s = this.state(go); if (!s) return safe(label); return `<a class="sign of-${kind}${String(label).length < 25 ? ' short' : ''}" role="button" tabindex="0" data-go="${safe(go)}"${s.s ? ` data-s="${s.s}"` : ''}${s.c ? ` style="--c:var(--${s.c})"` : ''} title="${safe(s.title || '')}">${kind === 'member' ? `<i class="mug" data-keep="${safe(go)}" data-role="${s.role}"></i>` : `<i></i>`}<span>${safe(label)}</span></a>`; }
  /** How the thing behind a sign stands at this moment; null when it no longer exists. */
  state(go) {
    const v = this.v, [kind, ...rest] = go.split('/'), id = rest.join('/'); if (!v) return null;
    if (kind === 'task') { const t = v.tasks[id]; if (!t) return null; const m = v.team.find(x => x.id === (t.status === 'checking' ? t.checker : t.by)); return { s: t.status, c: ['building', 'checking'].includes(t.status) ? m?.vendor : null, title: `${STATUS[t.status]}${['building', 'checking'].includes(t.status) && m ? ` · ${m.name}` : ''}` }; }
    if (kind === 'member') { const m = v.team.find(x => x.id === id); return m ? { s: m.busy ? 'busy' : m.state, c: m.vendor, role: m.role, title: [lat(m.brain), m.busy ? `سرِ «${m.busy.title}»` : m.state === 'on' ? 'آماده' : 'استراحت'].join(' · ') } : null; }
    if (kind === 'account') { const a = Object.values(v.power || {}).flat().find(x => x.id === id), c = Object.keys(v.power || {}).find(k => v.power[k].includes(a)); return a ? { s: a.state, c, title: a.windows?.length ? `الان ${fa(a.left.now)}٪ و هفته ${fa(a.left.week)}٪ مونده` : '' } : null; }
    if (kind === 'accounts') return { s: id ? 'one' : '', c: COMPANY[id] ? id : null, title: 'حساب‌ها رو ببین' }; if (kind === 'file') return { title: place(id, v.places || {}).name || 'ببین توش چی نوشته شد' };
    return { result: { s: v.live?.state || 'off', title: v.live ? 'بازش کن و امتحانش کن' : 'هنوز چیزی برای باز کردن نیست' }, live: { title: 'ببین الان دقیقاً چی کار می‌کنن' }, code: { title: 'خودِ کد رو ببین' }, hall: { title: 'سالن' }, plan: { title: 'همهٔ کارها' }, team: { title: 'تیم' }, finish: { title: 'خط پایان' }, saves: { title: 'نسخه‌ها' }, book: { title: 'دفتر' } }[kind] || null;
  }
  /** A file is only a sign when somebody really touched it here. */
  fileOf(name) { const N = this.app.now, n = name.trim(); if (!/\.[a-z]\w{0,6}$/i.test(n)) return null; const hit = N.files.has(n) ? n : [...N.files.keys()].find(f => f.endsWith(`/${n}`)); return hit ? `file/${hit}` : null; }
  /** What was written an hour ago keeps telling the truth: every sign on the page wears today's state. */
  refresh(root) {
    for (const e of root.querySelectorAll('.sign[data-go]')) { const s = this.state(e.dataset.go); if (!s) { e.removeAttribute('data-s'); continue; } if ((e.dataset.s || '') !== (s.s || '')) e.dataset.s = s.s || ''; if (s.c) e.style.setProperty('--c', `var(--${s.c})`); if (e.title !== (s.title || '')) e.title = s.title || ''; }
    for (const i of root.querySelectorAll('.mug:empty')) { const f = face(i.dataset.role || 'worker', 17); i.append(f); }
    for (const e of root.querySelectorAll('[data-task]')) { const t = this.v.tasks[e.dataset.task], s = t?.status || ''; if ((e.dataset.s || '') !== s) e.dataset.s = s; }
    for (const e of root.querySelectorAll('.sect')) { const l = e.querySelectorAll('[data-task]'), all = e.querySelectorAll('li,tbody tr').length, done = [...l].filter(x => x.dataset.s === 'done').length, out = e.querySelector('.tot'), w = l.length > 1 && l.length > all * .5 ? `${fa(done)} از ${fa(all)}` : ''; if (out && out.textContent !== w) out.textContent = w; }
  }
}
