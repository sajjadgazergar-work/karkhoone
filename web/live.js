// The proof: what is being written, run and looked at, while it happens. Every picture and every number here comes from a real step or from the files.
import { face } from './cast.js';
import { bare } from './md.js';
import { SIGN, TINT, command, folded, heap, kind, line, pathOf, tell, wide } from './now.js';
import { place } from './places.js';
import { ago, clamp, clock, fa, g, h, icon, lat, part, since, span } from './util.js';

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const WORDS = 'import|export|from|const|let|var|function|return|if|else|for|while|of|in|new|class|extends|async|await|try|catch|finally|throw|switch|case|break|default|static|this|null|true|false|undefined|select|insert|into|values|where|update|delete|create|table|def|self|None|True|False|not|and|or|is|elif|with|as|pass|lambda|raise|type|interface|enum|public|private|readonly|void|echo|then|fi|do|done';
const TOKEN = new RegExp(`(\\/\\/.*|\\/\\*.*?(?:\\*\\/|$)|<!--.*?(?:-->|$)|(?:^|(?<=\\s))#\\s.*|^\\s*\\*\\s.*)|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)|((?<![\\w-])\\d+(?:\\.\\d+)?(?:px|ms|rem|em|s|%|vh|vw|fr)?\\b)|\\b(${WORDS})\\b|(<\\/?[A-Za-z][\\w.-]*|\\/?>)`, 'g');
/** Colour for one line of code. Escaped first, so nothing in it can ever run. mark: [from, to], the letters that changed. */
export const paint = (t, mark) => {
  let out = '', at = 0; const put = (x, from) => { if (!mark || from + x.length <= mark[0] || from >= mark[1]) return esc(x); const a = Math.max(0, mark[0] - from), b = mark[1] - from; return `${esc(x.slice(0, a))}<mark>${esc(x.slice(a, b))}</mark>${esc(x.slice(b))}`; };
  for (const m of String(t).matchAll(TOKEN)) { if (m.index > at) out += put(t.slice(at, m.index), at); out += `<i class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : 't'}">${put(m[0], m.index)}</i>`; at = m.index + m[0].length; } return out + put(t.slice(at), at);
};
const WEIGHT = { verdict: 6, write: 5, test: 5, gate: 5, prove: 4, build: 4, edit: 4, pic: 4, see: 4, hand: 3, install: 3, db: 3, serve: 3, web: 3, check: 3, script: 2, run: 2, net: 2, git: 2, tool: 2, read: 1, find: 1, diff: 1, board: 1, files: 1, say: 0 }, STAY = { verdict: 9000, write: 7000, test: 5500, gate: 5500, prove: 4500, pic: 5500, see: 5000, build: 4000 };
/** Worth putting on a screen by itself. */
export const telling = s => s.k in WEIGHT && (s.k === 'see' ? !!s.pic : s.k === 'say' ? !!s.text && (s.last || s.live) : true);
const SHELL = new Set(['test', 'gate', 'build', 'install', 'serve', 'db', 'git', 'edit', 'check', 'script', 'run', 'net', 'wait', 'files', 'diff', 'find', 'board']);
export const tone = s => s.ok === false && !['read', 'find', 'see'].includes(s.k) ? 'bad' : ['test', 'gate', 'prove', 'verdict'].includes(s.k) && s.end && s.ok !== false && s.yes !== false ? 'good' : '';
export const badge = (s, size = 16) => h('span', { class: `sig ${tone(s)}`, style: { '--t': `var(--${TINT[kind(s)] || 'dim'})` } }, icon(SIGN[s.k] || 'dots', size));
const plus = (a, d) => h('span.pm', { dir: 'ltr' }, a > 0 && h('b', `+${fa(a)}`), d > 0 && h('i', `−${fa(d)}`)); export { plus };
export const who = (v, id) => v?.team.find(m => m.id === id) || null;
export const portrait = (v, id, size) => { const m = who(v, id), f = face(m?.role || 'worker', size); f.style.setProperty('--c', `var(--${m?.vendor || 'claude'})`); return f; };

/** Somebody's words without the marks that only the talk can draw; a long text may have been cut in the middle of a link. */
const words = t => bare(t || '…').replace(/!?\[([^\]]*)\]\([^)]*$/, '$1…').replace(/^#+\s*/gm, '').replace(/^[|:\s-]{3,}$/gm, '').replace(/\n\s*\n+/g, '\n').trim();

/** One step, as big as the room allows: code, a terminal, a picture, or a plain sentence. */
export class Screen {
  constructor({ file, small = false, given = () => ({}) }) { Object.assign(this, { file, small, given }); this.el = h('div', { class: `scr${small ? ' mini' : ''}`, dir: 'ltr' }); }
  /** live: it happened just now, so it may be typed out. */
  show(s, { live = false, rows = this.small ? 5 : Math.max(6, Math.floor(((this.el.clientHeight || 590) - 24) / 22)), past = [] } = {}) {
    const key = s && `${s.n}|${!!s.end}|${s.add || 0}|${s.del || 0}|${s.cmd?.length || 0}|${s.pic || ''}|${Array.isArray(s.code) ? s.code.length : (s.out || '').length}|${s.text?.length || 0}|${rows}`; if (this.key === key && s?.k !== 'say') return false; const same = this.key?.split('|')[0] === key?.split('|')[0]; this.key = key; if (!s) { this.el.replaceChildren(); this.el.className = `scr${this.small ? ' mini' : ''} off`; return true; }
    const put = ([type, ...body]) => { this.el.className = `scr${this.small ? ' mini' : ''} ${type}${live && !same ? ' just' : ''}${s.end ? '' : ' busy'}`; this.el.replaceChildren(...body.flat(9).filter(Boolean)); }, d = this.draw(s, live, rows, past); if (d[0] === 'pic') this.wait(key, d, put); else put(d); return true;
  }
  /** A picture takes the screen when it is there. Until then what was on it stays; if it takes long the screen says so, so it is never just black. */
  wait(key, d, put) {
    const img = d[1][0], mine = f => () => { if (this.key === key) f(); }, say = t => put(['word', h('div.big', { dir: 'rtl' }, icon('photo', this.small ? 24 : 34), h('b', t))]); if (img.complete && img.naturalWidth) return put(d);
    const slow = setTimeout(mine(() => say('عکسش داره می‌رسه…')), this.el.firstChild ? 450 : 0); img.decode().then(mine(() => put(d)), mine(() => say('عکسش دیگه نیست'))).finally(() => clearTimeout(slow));
  }
  draw(s, live, rows, past) {
    if (Array.isArray(s.code) && s.code.length) return ['code', this.code(s, live, rows)]; if (s.pic) return ['pic', this.pic(s)];
    if (s.k === 'prove' || s.k === 'verdict') return ['word', h('div.big', { class: `big ${s.yes ? 'yes' : 'no'}`, dir: 'rtl' }, icon(s.yes ? 'check' : 'x', this.small ? 26 : 40), h('b', tell(s, this.given(), { now: false }).t), s.why && h('p', s.why))]; if (s.k === 'say') return ['word', h('p.told', { dir: 'auto' }, this.small ? words(s.text).replace(/\s+/g, ' ') : words(s.text))];
    if (SHELL.has(s.k) || s.cmd) return ['term', this.term(s, rows, past)]; const x = tell(s, this.given()); return ['word', h('div.big', { dir: 'rtl' }, icon(SIGN[s.k] || 'dots', this.small ? 24 : 34), h('b', x.at || x.t), h('p', { dir: 'auto' }, x.base || x.also || (s.url ? pathOf(s.url) : '')))];
  }
  code(s, live, rows) {
    const all = s.code, first = all.findIndex(l => l[0] !== ' '), from = live || this.small ? clamp(first - 1, 0, Math.max(0, all.length - 1)) : 0, list = all.slice(from, from + (this.small ? 40 : 1200)), over = Math.max(0, list.length - rows), fresh = live && s.k === 'write'; let j = 0;
    const box = h('div.lines', { style: { '--over': over, '--n': list.length } }, list.map(([sign, no, text]) => { const e = h('div', { class: `cl ${sign === '+' ? 'a' : sign === '-' ? 'd' : ''}`, html: `<em>${sign === '-' ? '' : no ?? ''}</em><code>${paint(text) || ' '}</code>` }); if (fresh && sign !== ' ') e.style.setProperty('--i', j++); return e; })); if (fresh) { box.classList.add('typed'); box.style.setProperty('--j', j); } return [box, s.more === true && !this.small && h('p.cut', 'بقیه‌ش بلند بود')];
  }
  term(s, rows, past) {
    const done = !!s.end, [ahead, main] = command(s.cmd), out = String(s.out ?? '').split('\n').filter(l => l.trim()).slice(this.small ? -(rows - (done ? 1 : 2)) : -400), score = s.pass !== undefined && done, cols = Math.max(24, Math.floor(((this.el.clientWidth || 900) - 62) / 7.75)), tall = l => l.reduce((n, x) => n + Math.max(1, Math.ceil(x.length / cols)), 0), spare = this.small ? rows - 1 - out.length - (done ? 0 : 1) : Math.min(18, rows - tall((ahead + main).split('\n').slice(0, 30)) - tall(out) - (done ? 1 : 2) - (score ? 2 : 0)), old = spare > 0 ? past.filter(p => p.n < s.n && p.end && (p.cmd || p.file || p.url)).slice(-spare) : [];
    return [h('div.lines', old.map(p => h('div.cl.old', h('em', p.cmd ? '$' : '›'), h('code', p.cmd ? command(p.cmd)[1].split('\n')[0] : `${p.k === 'write' ? 'write' : p.k === 'see' || p.k === 'pic' ? 'open' : 'read'} ${p.file || pathOf(p.url)}`), p.pass !== undefined ? h('b', { class: p.fail ? 'no' : 'yes' }, p.fail ? `${p.fail} ✗` : `${p.pass} ✓`) : p.add ? h('b.yes', `+${p.add}`) : null)), h('div.cl.cmd', { style: this.small ? { '--c': Math.max(1, rows - old.length - out.length - (done ? 0 : 1)) } : {}, html: `<em>$</em><code>${this.small ? esc(main.split('\n')[0]) : `${ahead && `<span class="prep">${esc(ahead)}</span>`}${esc(main.split('\n').slice(0, 30).join('\n'))}`}</code>` }), out.map(l => h('div', { class: `cl ${/^\s*(✔|✓|√|ok\b|PASS|ℹ pass)/.test(l) ? 'a' : /^\s*(✖|✗|×|not ok|FAIL|Error|error)/.test(l) ? 'd' : ''}` }, h('em'), h('code', l))), !done && h('div.cl', h('em'), h('code', h('u.caret')))),
      score && h('div', { class: `scored ${s.fail ? 'no' : 'yes'}`, dir: 'rtl' }, icon(s.fail ? 'x' : 'check', this.small ? 15 : 20), s.fail ? `${fa(s.fail)} تا از ${fa(s.pass + s.fail)} تا خطا داد` : `هر ${fa(s.pass)} تا درست بود`)];
  }
  pic(s) { const x = tell(s, this.given(), { now: false }); return [h('img', { src: this.file(s.pic), alt: x.t, draggable: false }), this.small && h('div.beside', { dir: 'rtl' }, h('b', s.k === 'pic' ? 'عکسی که خودش گرفته' : 'چیزی که الان می‌بینه'), s.url && h('p', { dir: 'ltr' }, pathOf(s.url)), s.w && h('p', wide(s.w)))]; }
}

/** Decides whom and what to show: somebody who does something worth seeing, long enough to be seen. */
export class Director {
  constructor(now) { this.now = now; this.cur = null; this.pin = null; }
  cast(v) { const N = this.now, on = v.team.filter(m => N.busy(m.id) && (m.role === 'lead' || m.busy)).map(m => m.id), team = on.filter(id => id !== 'lead'); return team.length ? team : on; }
  /** { id, s, idle } : the member, the step on the screen, and whether anybody works at all */
  look(v) {
    const N = this.now, t = N.time(), on = this.cast(v), best = id => { const l = N.seats[id]?.steps || []; return l.findLast(telling) || l.findLast(s => s.k === 'say' && s.text) || null; }; if (!on.length) { this.cur = null; return { id: null, s: null, idle: true }; } if (this.pin && !on.includes(this.pin)) this.pin = null;
    const last = id => { const s = best(id); return s ? s.end || t : 0; }, c = this.cur, stay = c && on.includes(c.id) && (!this.pin || this.pin === c.id); let id = this.pin || (stay && t - c.since < 9000 ? c.id : on.map(x => [x, (WEIGHT[best(x)?.k] || 0) * 2500 + last(x)]).sort((a, b) => b[1] - a[1])[0][0]);
    const s = best(id); if (stay && c.id === id) { const now = N.seats[id].steps.find(x => x.n === c.n); if (now && telling(now) && s && s.n !== c.n && t - c.at < (STAY[now.k] || 2200) && WEIGHT[s.k] <= WEIGHT[now.k]) return { id, s: now }; if (s && s.n !== c.n) Object.assign(c, { n: s.n, at: t }); return { id, s }; }
    this.cur = { id, n: s?.n, at: t, since: t }; return { id, s };
  }
}

/** The lines of the piece somebody builds. Who checks a piece looks at its lines, and did not write them. */
export const lines = (v, N, id) => { const on = N.seats[id]?.on; return on && v.tasks[on]?.by === id ? N.counts[on] || null : null; };
/** What somebody does this second, for a line of text: { text, since, k, step } */
export function doing(N, id, given) { const seat = N.seats[id]; if (!seat?.going) return null; const act = N.act(id), l = seat.steps.at(-1), told = l?.k === 'say' && l.end && /[\u0600-\u06ff]/.test(l.text || '') ? l.text.replace(/[*`#>]/g, '').replace(/\s+/g, ' ').trim() : ''; if (told && N.time() - l.end < 9000) return { k: 'say', step: l, text: told.length > 96 ? `${told.slice(0, 96).replace(/\s\S*$/, '')}…` : told, since: l.at }; if (act === 'think' || !l || l.k === 'say' && l.end) { const quiet = N.quiet(id); return { k: 'think', text: quiet > 90_000 ? 'مدتیه داره فکر می‌کنه' : 'داره فکر می‌کنه', since: l ? l.end || l.at : seat.at }; } const x = tell(l, given); return { k: kind(l), step: l, text: [x.t, x.at].filter(Boolean).join(': '), base: x.base, also: x.also, since: l.at }; }

/** The words over a screen belong to what is on it: written code stays up long enough to be read, and meanwhile he may already be at the next file. */
export function caption(N, id, s, given) { const d = doing(N, id, given); if (!d?.step || d.k === 'say' || !s || s.k === 'say' || d.step.n === s.n) return d; const x = tell(s, given); return { k: kind(s), step: s, text: [x.t, x.at].filter(Boolean).join(': '), base: x.base, also: x.also, since: s.at, end: s.end }; }

/** The big screen on the wall of the hall. */
export class Board {
  constructor(app, { small = true } = {}) {
    this.app = app; this.small = small; this.dir = app.director; this.head = h('div.bhead', { dir: 'rtl' }); this.screen = new Screen({ file: n => app.file(n), small, given: () => app.v?.places || {} });
    this.el = h('div.board2', { role: 'button', tabIndex: 0, 'aria-label': 'ببین الان دقیقاً چی کار می‌کنه', onclick: e => { const b = e.target.closest('[data-who]'); if (b) { this.dir.pin = this.dir.pin === b.dataset.who ? null : b.dataset.who; this.sync(app.v); } else app.live(this.at); }, onkeydown: e => { if (e.key === 'Enter' && e.target === this.el) app.live(this.at); } }, this.head, this.screen.el);
  }
  sync(v) {
    if (!v) return; const N = this.app.now, given = v.places || {}, { id, s, idle } = this.dir.look(v), last = N.last, fresh = !!s && this.was !== undefined && N.time() - (s.end || s.at) < 9000; this.at = id; this.was = id;
    if (idle) { const m = last && who(v, last.member), t = last && v.tasks[last.on], x = last && place(last.file, given); this.el.dataset.state = last ? 'rest' : 'empty'; part(this.head, ['rest', last?.at, last?.file, m?.name], () => last ? [icon('pen', 14), h('b', 'آخرین خطی که نوشته شد'), h('span', [x.name, m?.name || 'تیم', t && `«${t.title}»`].filter(Boolean).join(' · ')), plus(last.add, last.del), h('time', { 'data-ago': last.at }, ago(last.at))] : null); this.screen.show(last ? { n: `last${last.at}`, k: 'write', end: last.at, code: last.code } : null); return; }
    const m = who(v, id), d = caption(N, id, s, given), c = lines(v, N, id), others = this.dir.cast(v).filter(x => x !== id); this.el.dataset.state = 'live';
    part(this.head, [id, m?.name, d?.text, d?.base, d?.since, d?.end, s?.k === 'say', c && [c.add, c.del], others, this.dir.pin], () => [h('span.doer', portrait(v, id, 24)), h('b', m?.name || ''), h('span.what', { class: `what k-${d?.k || ''}` }, h('span', d?.k === 'say' && s?.k === 'say' ? 'گفت' : d?.text || 'تازه نشست سرِ کار'), d?.base && h('bdi', { dir: 'ltr' }, d.base)), others.map(x => h('button', { type: 'button', 'data-who': x, title: `${who(v, x)?.name} رو نشون بده` }, portrait(v, x, 20))), c && plus(c.add, c.del), d && (d.end ? h('time', { 'data-ago': d.end }, ago(d.end)) : since(d.since, N.time()))]); this.screen.show(s, { live: fresh, past: this.small ? N.seats[id]?.steps : [] });
  }
}

/** Lines per minute over the last hour, and what today came to. Nothing is drawn that was not counted. */
export class Pulse {
  constructor(app) { this.app = app; this.bars = g('svg', { class: 'bars', viewBox: '0 0 240 34', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); this.nums = h('div.hournums'); this.tip = h('div.tiptext', { hidden: true }); this.el = h('button.hourly', { type: 'button', 'aria-label': 'کارِ یک ساعتِ گذشته، دقیقه به دقیقه', onclick: () => app.live() }, this.nums, h('div.barbox', { dir: 'ltr' }, this.bars, this.tip)); this.el.addEventListener('pointermove', e => this.hint(e)); this.el.addEventListener('pointerleave', () => { this.tip.hidden = true; }); }
  hint(e) { const r = this.bars.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * 60); if (i < 0 || i > 59 || !this.list) { this.tip.hidden = true; return; } const [l, n] = this.list[i], at = this.app.now.time() - (59 - i) * 60_000; this.tip.hidden = false; this.tip.dir = 'rtl'; this.tip.textContent = `${clock(at)} · ${l ? `${fa(l)} خط` : 'بدونِ خطِ تازه'}${n ? ` · ${fa(n)} قدم` : ''}`; this.tip.style.left = `${clamp((i + .5) / 60 * 100, 14, 86)}%`; }
  sync(v) {
    const N = this.app.now, list = this.list = N.bars(60), top = Math.max(12, ...list.map(x => x[0])), key = JSON.stringify(list), t = N.today(), mid = new Date(N.time()); mid.setHours(0, 0, 0, 0); const done = Object.values(v.tasks).filter(x => x.status === 'done' && x.doneAt >= mid.getTime()).length; this.el.hidden = !N.minutes.size && !N.last;
    if (this.key !== key) { this.key = key; this.bars.innerHTML = list.map(([l, n], i) => `${n ? `<rect class="st" x="${i * 4 + .6}" y="31.500" width="2.800" height="2" rx="1"/>` : ''}${l ? (hgt => `<rect class="${i === 59 ? 'now' : ''}" x="${i * 4 + .6}" y="${(29 - hgt).toFixed(1)}" width="2.800" height="${hgt.toFixed(1)}" rx="1.2"/>`)(2.5 + 26 * Math.sqrt(l / top)) : ''}`).join(''); }
    part(this.nums, [t.lines, t.files, done, N.last?.at], () => [h('span', h('b', fa(t.lines.toLocaleString('en-US').replace(/,/g, '٬'))), 'خط امروز'), h('span', h('b', fa(t.files)), 'فایل'), done > 0 && h('span', h('b', fa(done)), 'تحویل'), N.last && h('span.last', 'آخرین خط ', h('time', { 'data-ago': N.last.at }, ago(N.last.at)))]);
  }
}

/** The project as a wall: every file a tile, as big as its content; what is being worked on lights up. fill: as high as the room, with the names on it. */
export class Wall {
  constructor(app, { fill = false, pick } = {}) { this.app = app; this.fill = fill; this.c = h('canvas'); this.tip = h('div.tiptext', { hidden: true, dir: 'rtl' }); this.el = h('div.wallbox', this.c, this.tip); this.c.addEventListener('pointermove', e => this.over(e)); this.c.addEventListener('pointerleave', () => { this.tip.hidden = true; }); if (pick) { this.c.style.cursor = 'pointer'; this.c.addEventListener('click', e => { const c = this.hit(e); if (c) pick(c.f.file); }); } new ResizeObserver(() => this.lay()).observe(this.el); }
  async load(force) { const id = this.app.id; if (this.id !== id) { this.id = id; this.files = null; this.at = 0; } if (this.busy || !force && Date.now() - (this.at || 0) < 60_000) return; this.busy = true; try { const r = await this.app.api.look(id, 'tree'); if (this.app.id === id) { this.files = r.files.filter(f => !/(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(f.file)); this.at = Date.now(); this.lay(); this.told?.(this.files); } } catch { this.at = Date.now() - 45_000; } finally { this.busy = false; } }
  /** Folders keep together; inside them tiles are laid row by row, the way a wall is tiled. */
  lay() {
    const W = this.el.clientWidth; if (!W || !this.files) return; const groups = new Map(); for (const f of this.files) { const p = f.file.split('/'), k = p.length > 1 ? p.slice(0, Math.min(2, p.length - 1)).join('/') : ''; (groups.get(k) || groups.set(k, []).get(k)).push(f); } const area = l => 26 + Math.sqrt(Math.max(1, l)) * 9;
    const cells = [], G = [...groups].map(([k, l]) => ({ k, l: l.sort((a, b) => b.lines - a.lines), s: l.reduce((n, f) => n + area(f.lines), 0) })).sort((a, b) => b.s - a.s), total = G.reduce((n, x) => n + x.s, 0), H = this.fill ? Math.max(220, this.el.clientHeight) : clamp(total * 5.2 / W * 14, 130, 330), split = (list, x, y, w, hh, size, put) => { if (!list.length) return; if (list.length === 1) { put(list[0], x, y, w, hh); return; } const all = list.reduce((n, i) => n + size(i), 0); let sum = 0, i = 0; while (i < list.length - 1 && sum + size(list[i]) / 2 < all / 2) sum += size(list[i++]); i = Math.max(1, i); sum = list.slice(0, i).reduce((n, q) => n + size(q), 0); const r = sum / all; if (w >= hh) { split(list.slice(0, i), x, y, w * r, hh, size, put); split(list.slice(i), x + w * r, y, w * (1 - r), hh, size, put); } else { split(list.slice(0, i), x, y, w, hh * r, size, put); split(list.slice(i), x, y + hh * r, w, hh * (1 - r), size, put); } };
    split(G, 0, 0, W, H, x => x.s, (q, x, y, w, hh) => { const top = this.fill && q.k && w > 74 && hh > 52 ? 17 : 0; cells.push({ group: q, top, x, y, w, h: hh }); split(q.l, x + 2, y + 2 + top, w - 4, hh - 4 - top, f => area(f.lines), (f, a, b, c, d) => cells.push({ f, x: a, y: b, w: c, h: d })); }); this.cells = cells; const r = Math.min(2, devicePixelRatio || 1); this.c.width = W * r; this.c.height = H * r; this.c.style.height = `${H}px`; this.r = r; this.paint();
  }
  paint() {
    if (!this.cells) return; const x = this.c.getContext('2d'), css = getComputedStyle(this.el), col = k => css.getPropertyValue(k).trim(), N = this.app.now, t = N.time(), base = col('--tile'), base2 = col('--tile2'), ok = col('--ok'), hot = col('--lamp'); x.setTransform(this.r, 0, 0, this.r, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); const act = new Set(this.app.v?.team.map(m => N.step(m.id)).filter(s => s && !s.end && s.file).map(s => s.file));
    for (const c of this.cells) if (c.f) { const w = N.files.get(c.f.file), age = w ? t - w.at : Infinity, k = age < 36e5 ? 1 - age / 36e5 * .62 : age < 864e5 ? .26 : 0; x.beginPath(); x.roundRect(c.x + .8, c.y + .8, Math.max(1, c.w - 1.6), Math.max(1, c.h - 1.6), Math.min(4, c.w / 4, c.h / 4)); x.globalAlpha = 1; x.fillStyle = base; x.fill(); x.globalAlpha = .1; x.fillStyle = base2; x.fill(); if (k) { x.globalAlpha = k; x.fillStyle = age < 60_000 ? hot : ok; x.fill(); } if (act.has(c.f.file)) { x.globalAlpha = 1; x.strokeStyle = hot; x.lineWidth = 2; x.stroke(); } if (c.w > 24 && c.h > 24) { const s = Math.min(c.w, c.h) * .17, cx = c.x + c.w / 2, cy = c.y + c.h / 2; x.globalAlpha = this.fill && c.w > 58 ? .1 : .2; x.strokeStyle = base2; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < 16; i++) { const a = Math.PI * i / 8, q = i % 2 ? s * .62 : s; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.stroke(); } } x.globalAlpha = 1;
    if (this.fill) { x.textBaseline = 'top'; x.direction = 'ltr'; x.textAlign = 'left'; const ink = col('--ink'), put = (t, a, b, w, font, alpha) => { x.font = font; if (x.measureText(t).width > w) { while (t.length > 2 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); if (t.length < 4) return; t += '…'; } x.globalAlpha = alpha; x.fillStyle = ink; x.fillText(t, a, b); }; for (const c of this.cells) if (c.top) put(c.group.k, c.x + 5, c.y + 4, c.w - 10, '600 11px ui-monospace,Menlo,Consolas,monospace', .78); else if (c.f && c.w > 46 && c.h > 20) put(c.f.file.split('/').at(-1), c.x + 6, c.y + 5, c.w - 11, '10.5px ui-monospace,Menlo,Consolas,monospace', .82); x.globalAlpha = 1; }
  }
  hit(e) { const r = this.c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return this.cells?.find(q => q.f && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h); }
  over(e) { const r = this.c.getBoundingClientRect(), x = e.clientX - r.left, c = this.hit(e); this.tip.hidden = !c; if (!c) return; const p = place(c.f.file, this.app.v?.places), w = this.app.now.files.get(c.f.file); this.tip.replaceChildren(h('b', p.name || lat(p.base)), ' ', h('bdi', { dir: 'ltr' }, c.f.file), ` · ${c.f.lines ? `${fa(c.f.lines)} خط` : 'عکس یا فایل'}${w ? ` · ${ago(w.at)} ${fa(w.l)} خطش عوض شد` : ''}`); this.tip.style.left = `${clamp(x, 120, r.width - 120)}px`; this.tip.style.top = `${c.y - 6}px`; }
  sync() { this.load(); this.paint(); }
}

const row = (s, given, pick, on) => { const x = tell(s, given, { now: !s.end }); return h('button', { type: 'button', class: `stp ${tone(s)}${s.end ? '' : ' busy'}`, 'aria-pressed': String(!!on), onclick: () => pick(s) }, badge(s), h('span', h('b', x.t, x.at && [': ', x.at]), h('small', [x.base && h('bdi', { dir: 'ltr' }, x.base), x.also, x.took].filter(Boolean).flatMap((y, i) => i ? [' · ', y] : [y]))), h('time', clock(s.at))); };
/** The steps of one run, newest first. The last few always stand open: that is the very work somebody came to see. Before them, small ones in a row are folded together. */
const NOW = 6;
export function steps(list, given, { open, toggle, pick, at }) {
  const l = list.filter(s => s.k !== 'think' && s.k !== 'tidy'), rows = l => l.slice().reverse().map(s => s.k === 'say' ? h('div.stp.spoke', badge(s), h('p', { dir: 'auto' }, words(s.text)), h('time', clock(s.at))) : row(s, given, pick, at === s.n));
  return [rows(l.slice(-NOW)), folded(l.slice(0, -NOW)).reverse().map(f => {
    if (!f.g || f.list.length < 3) return rows(f.list); const on = f.list.some(s => open.has(s.n));
    return [h('button', { type: 'button', class: 'stp heap', 'aria-expanded': String(on), onclick: () => toggle(f.list) }, badge(f.list.at(-1)), h('span', h('b', heap(f.g, f.list))), icon(on ? 'up2' : 'down', 15), h('time', clock(f.list.at(-1).at))), on && rows(f.list)];
  })];
}

/** Which steps a filter lets through. */
const SIFT = { all: ['همه', () => true], code: ['کد', s => ['write', 'edit', 'files', 'git'].includes(s.k)], run: ['دستور', s => !!s.cmd || SHELL.has(s.k)], test: ['تست', s => ['test', 'gate', 'check', 'prove', 'verdict'].includes(s.k)], bad: ['خطا', s => tone(s) === 'bad'] };
/** Over the shoulder of whoever works: the big screen, every step beside it, and the files under his hands. */
export class Live {
  constructor(app) {
    this.app = app; this.open1 = new Set(); this.at = null; this.who = null; this.sift = 'all'; this.screen = new Screen({ file: n => app.file(n), given: () => app.v?.places || {} });
    this.tabs = h('div.crew', { role: 'tablist', 'aria-label': 'عضوها' }); this.sum = h('div.sumup'); this.cap = h('div.capt', { dir: 'rtl' }); this.list = h('div.stps', { 'aria-label': 'قدم‌ها، تازه‌ترین بالا', tabIndex: -1 }); this.files = h('div.touched'); this.sifts = h('div.sifts', { role: 'radiogroup', 'aria-label': 'کدوم قدم‌ها؟' });
    this.none = h('div.nothing'); this.el = h('section.r-room.r-live', { 'aria-label': 'زنده' }, h('header.r-head', h('h1.r-sign', 'زنده'), this.tabs, this.sum), h('div.watch', h('div.watched', h('div.mon', this.cap, this.screen.el), this.files), h('div.steplist', this.sifts, this.list)), this.none);
  }
  open(on) { this.on = on; if (on && this.app.v) this.sync(this.app.v); } lively(v) { this.sync(v); }
  watch(id) { if (this.who !== id) this.open1.clear(); this.who = id; this.at = null; if (this.app.v) this.sync(this.app.v); }
  async pick(s) { this.at = s.n; this.sync(this.app.v); if (s.more && !s.full) { const seat = this.app.now.seats[this.id]; try { const x = await this.app.api.look(this.app.id, 'step', { thread: seat.thread, n: s.n }); if (x) { Object.assign(s, x, { full: true, more: false }); if (this.at === s.n) this.sync(this.app.v); } } catch (e) { this.app.toast(e.message, 'bad'); } } }
  back() { this.at = null; this.sync(this.app.v); }
  async copy(text) { try { await navigator.clipboard.writeText(text); this.app.toast('کپی شد.', 'ok'); } catch { this.app.toast('مرورگر اجازهٔ کپی نداد.', 'bad'); } }
  sync(v) {
    if (!v || !this.on) return; const app = this.app, N = app.now, given = v.places || {}, all = v.team.filter(m => N.seats[m.id]?.steps.length || N.busy(m.id)), on = app.director.cast(v), auto = on.includes(app.director.cur?.id) ? app.director.cur.id : on[0] || all.map(m => [m.id, N.seats[m.id].end || 0]).sort((a, b) => b[1] - a[1])[0]?.[0]; if (this.of !== app.id) { this.of = app.id; this.who = this.at = null; } const id = this.id = all.some(m => m.id === this.who) ? this.who : auto, seat = N.seats[id]; this.el.classList.toggle('none', !seat);
    if (!seat) { part(this.none, [N.eyes, !N.v], () => [icon('eye', 30), h('b', N.eyes || !N.v ? 'هنوز کسی کاری نکرده' : 'این‌جا به گزارشِ زندهٔ T3 دسترسی ندارم'), h('p', N.eyes || !N.v ? 'اولین کار که شروع بشه، همین‌جا خط‌به‌خط می‌بینیش.' : 'کارخونه و T3 باید روی یه دستگاه باشن تا بشه قدم‌ها رو زنده دید. عددها و نتیجه‌ها سر جاشونه.')]); return; }
    part(this.tabs, [id, all.map(m => [m.id, m.name, m.vendor, N.busy(m.id)])], () => all.map(m => h('button', { type: 'button', role: 'tab', title: m.name, 'aria-label': m.name, 'aria-selected': String(m.id === id), onclick: () => this.watch(m.id) }, portrait(v, m.id, 26), h('span', m.name), N.busy(m.id) && h('i.on'))));
    const t = v.tasks[seat.on], c = N.counts[seat.on], going = N.busy(id), acc = Object.values(v.power || {}).flat().find(a => a.id === seat.account)?.name, cur = this.at === null ? null : seat.steps.find(s => s.n === this.at); if (this.at !== null && !cur) this.at = null;
    part(this.sum, [id, t?.title, t?.id, seat.title, acc, going, seat.at, seat.end, c && id !== 'lead' && [c.add, c.del, c.files, c.all], t?.by, seat.steps.at(-1)?.n], () => { const n = Math.floor((seat.steps.at(-1)?.n || 0) % 1e6), title = id === 'lead' ? 'گفتگو با تو و کارهای تیم' : t?.title || seat.title || 'یه کار'; return [t ? h('button.ofwhat', { type: 'button', title: 'کارتِ این کار', onclick: e => app.sheets.task(t.id, e.currentTarget) }, h('em', { dir: 'ltr' }, t.id), h('b', title)) : h('b', title), c && id !== 'lead' && h('span', plus(c.add, c.del), t && t.by !== id ? 'خط برای بررسی' : 'خط', c.all && c.all.add > c.add ? h('small', `از اول ${fa(c.all.add)}`) : null), id !== 'lead' && n > 0 && h('span', h('b', fa(n)), 'قدم'), seat.at && h('span', h('b', going ? since(seat.at, N.time()) : span((seat.end || N.time()) - seat.at)), going ? 'تا حالا' : 'طول کشید'), acc && h('span.withacc', lat(acc)), t && h('button.small', { type: 'button', title: 'فیلمِ این کار از قدمِ اول', onclick: () => app.sheets.replay(t.id) }, icon('film', 14), 'از اول ببین')]; });
    const scene = going ? app.director.look(v) : null, tell1 = l => l.filter(telling).at(-1), live = cur || (scene?.id === id && scene.s) || tell1(seat.steps), d = !cur && doing(N, id, given), said = live && tell(live, given, { now: !live.end && going }), other = d && d.step?.n !== live?.n && d.text !== [said?.t, said?.at].filter(Boolean).join(': '); part(this.cap, [this.at, live?.n, !!live?.end, live?.ok, said?.also, other && d.text, d?.since, going], () => { const x = said, text = live?.cmd || ''; return [live && badge(live), h('b', x ? [x.t, x.at && `: ${x.at}`] : ''), h('bdi', { dir: 'ltr' }, x?.base), x?.also && h('span.dim', x.also), other && h('span.dim', `الان ${d.text}`), h('span.capgap'), live?.file && seat.on && id !== 'lead' && c?.list?.some(f => f[0] === live.file) && h('button.quiet', { type: 'button', title: 'همهٔ تغییرهای این فایل', 'aria-label': 'همهٔ تغییرهای این فایل', onclick: () => app.code({ task: seat.on, file: live.file }) }, icon('code', 16)), text && h('button.quiet', { type: 'button', title: 'کپیِ دستور', 'aria-label': 'کپیِ دستور', onclick: () => this.copy(text) }, icon('copy', 15)), this.at !== null ? [x?.took && h('time', x.took), h('button.small', { type: 'button', onclick: () => this.back() }, icon('eye', 14), going ? 'برگرد به زنده' : 'آخرین قدم')] : d && since(d.since, N.time())]; });
    this.screen.show(live || { n: `new${seat.thread}`, k: 'say', end: 1, text: 'تازه نشست سرِ کار. اولین قدمش همین‌جا پیدا می‌شه.' }, { past: seat.steps, live: !cur && going && !!live && N.time() - (live.end || live.at) < 6000 }); const count = Object.fromEntries(Object.entries(SIFT).map(([k, [, fit]]) => [k, seat.steps.filter(fit).length])); if (!count[this.sift]) this.sift = 'all'; const seen = this.sift === 'all' ? seat.steps : seat.steps.filter(SIFT[this.sift][1]);
    part(this.sifts, [this.sift, Object.entries(count).map(([k, n]) => k === 'all' ? 0 : n)], () => Object.entries(SIFT).filter(([k]) => k === 'all' || count[k]).map(([k, [name]]) => h('button', { type: 'button', role: 'radio', class: k === 'bad' ? 'hurt' : '', 'aria-checked': String(this.sift === k), onclick: () => { this.sift = k; this.sync(app.v); this.list.scrollTop = 0; } }, name, k !== 'all' && h('small', fa(count[k])))));
    part(this.list, [id, seat.thread, this.at, this.sift, [...this.open1], seen.map(s => [s.n, !!s.end, s.text?.length, s.ok, s.add, s.del])], () => steps(seen, given, { open: this.open1, toggle: l => { if (l.some(s => this.open1.has(s.n))) for (const s of l) this.open1.delete(s.n); else this.open1.add(l.at(-1).n); this.sync(app.v); }, pick: s => this.pick(s), at: this.at }));
    part(this.files, [id, seat.on, c?.list, live?.file, given], () => id !== 'lead' && c?.list?.length ? [h('h3', 'فایل‌های این کار', h('small', fa(c.files))), h('div', [...c.list].sort((a, b) => (b[0] === live?.file) - (a[0] === live?.file)).slice(0, 40).map(([f, a, d2]) => { const p = place(f, given); return h('button', { type: 'button', class: f === live?.file ? 'here' : '', title: f, onclick: () => app.code({ task: seat.on, file: f }) }, h('bdi', { dir: 'ltr' }, p.base), p.name && h('small', p.name), plus(a, d2)); }))] : null);
  }
  key(e) {
    const seat = this.app.now.seats[this.id], fit = SIFT[this.sift][1], l = (seat?.steps || []).filter(s => fit(s) && s.k !== 'think' && s.k !== 'tidy' && s.k !== 'say'); if (e.key === 'Escape' && this.at !== null) { this.back(); return true; } const d = { j: -1, ArrowDown: -1, k: 1, ArrowUp: 1 }[e.key]; if (!d || !l.length) return false; const i = this.at === null ? l.length : l.findIndex(s => s.n === this.at), n = i + d; if (n >= l.length) { this.back(); return true; } if (n < 0) return true; const f = folded(l).find(f => f.list.includes(l[n])); if (f.list.length > 2) this.open1.add(l[n].n); this.pick(l[n]); requestAnimationFrame(() => this.list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })); return true;
  }
}

/** A finished piece from its first step to its last, like a film. */
export class Replay {
  constructor(app, on) {
    this.app = app; this.on = on; this.i = 0; this.screen = new Screen({ file: n => app.file(n), given: () => app.v?.places || {} }); this.cap = h('div.capt'); this.bar = h('input', { type: 'range', min: 0, max: 0, value: 0, 'aria-label': 'جای فیلم', oninput: () => { this.stop(); this.go(Number(this.bar.value)); } }); this.marks = g('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' }); this.btn = h('button.main', { type: 'button', 'aria-label': 'پخش', onclick: () => this.timer ? this.stop() : this.play() }, icon('play', 18)); this.when = h('small');
    this.el = h('div.film', h('p.dim', 'دارم فیلمش رو آماده می‌کنم…')); this.ready = this.load();
  }
  async load() {
    try { const { list } = await this.app.api.look(this.app.id, 'replay', { on: this.on }); this.runs = list; this.all = list.flatMap((r, k) => r.steps.filter(telling).map(s => ({ ...s, who: r.member, run: k, thread: r.thread }))); } catch (e) { this.el.replaceChildren(h('p', e.message)); return; }
    if (!this.all.length) { this.el.replaceChildren(h('p.dim', 'از این کار قدمی ثبت نشده.')); return; } const n = this.all.length; this.bar.max = n - 1; this.marks.setAttribute('viewBox', `0 0 ${n} 10`); this.marks.innerHTML = this.all.map((s, i) => `<rect x="${i}" y="${['write', 'edit'].includes(s.k) ? 0 : tone(s) ? 1 : 5}" width=".82" height="${['write', 'edit'].includes(s.k) ? 10 : tone(s) ? 9 : 5}" style="fill:var(--${tone(s) === 'bad' ? 'bad' : tone(s) === 'good' ? 'ok' : TINT[kind(s)] || 'line2'})"/>`).join('');
    this.el.replaceChildren(this.cap, this.screen.el, h('div.scrub', this.btn, h('div', { dir: 'ltr' }, this.marks, this.bar), this.when)); this.go(0); this.play();
  }
  go(i) { this.i = clamp(i, 0, this.all.length - 1); const s = this.all[this.i], v = this.app.v, x = tell(s, v?.places, { now: false }); this.bar.value = this.i; this.when.textContent = `${fa(this.i + 1)} از ${fa(this.all.length)}`; part(this.cap, [s.thread, s.n], () => [portrait(v, s.who, 26), h('b', x.t, x.at && `: ${x.at}`), h('bdi', { dir: 'ltr' }, x.base), x.also && h('span.dim', x.also), h('time', clock(s.at))]); this.screen.show({ ...s, n: `${s.run}.${s.n}` }, { live: !!this.timer }); }
  play() { if (this.i >= this.all.length - 1) this.go(0); this.btn.replaceChildren(icon('pause', 18)); const step = () => { if (!this.el.isConnected && this.shown) { this.stop(); return; } this.shown = this.el.isConnected; if (this.i >= this.all.length - 1) { this.stop(); return; } this.go(this.i + 1); const s = this.all[this.i]; this.timer = setTimeout(step, { 5: 2300, 6: 2300, 4: 1500, 3: 1100, 2: 800 }[WEIGHT[s.k]] || 420); }; this.timer = setTimeout(step, 1200); }
  stop() { clearTimeout(this.timer); this.timer = null; this.btn?.replaceChildren(icon('play', 18)); }
}
export { line };
