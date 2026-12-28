// What the page knows about this very moment: the team's steps as they happen, counted lines, and the pulse of the day.
import { place } from './places.js';
import { fa, lat, span } from './util.js';

const MIN = 60_000, DOING = 25_000;
export class Now {
  constructor() { this.hears = new Set(); this.clear(); }
  clear() { Object.assign(this, { v: 0, eyes: false, seats: {}, counts: {}, minutes: new Map(), files: new Map(), last: null, skew: 0 }); }
  on(fn) { this.hears.add(fn); return () => this.hears.delete(fn); }
  /** Lay what is new over what was known. */
  take(d) {
    this.skew = d.now - Date.now(); this.eyes = d.eyes; this.v = d.v; const fresh = [];
    for (const [id, x] of Object.entries(d.seats || {})) { const old = this.seats[id], same = old && old.thread === x.thread && !x.whole, seat = same ? old : { steps: [] }; const { steps, whole, ...rest } = x; Object.assign(seat, rest); for (const s of steps) { const i = seat.steps.findIndex(y => y.n === s.n); if (i >= 0) seat.steps[i] = s; else { let j = seat.steps.length; while (j > 0 && seat.steps[j - 1].n > s.n) j--; seat.steps.splice(j, 0, s); } if (same) fresh.push([id, s]); } if (seat.steps.length > 90) seat.steps.splice(0, seat.steps.length - 90); this.seats[id] = seat; }
    Object.assign(this.counts, d.counts); for (const [m, l, n] of d.minutes || []) this.minutes.set(m, [l, n]); for (const [f, at, l] of d.files || []) this.files.set(f, { at, l }); if (d.last) this.last = d.last; for (const fn of this.hears) fn(this, fresh);
  }
  time() { return Date.now() + this.skew; }
  /** The step somebody is on. Between two steps they think, so the last one stays on the desk for a while. */
  step(id) { const s = this.seats[id]; if (!s?.steps.length) return null; return s.steps.findLast(x => !x.end && x.k !== 'think') || s.steps.findLast(x => !['think', 'say', 'tidy'].includes(x.k)) || s.steps.at(-1); }
  /** What they do at this moment: the step under way, or thinking about the next one. */
  act(id) { const s = this.seats[id], l = s?.steps.at(-1); if (!s?.going) return null; if (!l) return 'think'; if (!l.end) return kind(l); return this.time() - l.end < (l.k === 'write' ? 6000 : 2500) ? kind(l) : 'think'; }
  /** The same for the hands of a figure, a little finer, and since when: { k, since } */
  pose(id) { const s = this.seats[id], l = s?.steps.at(-1); if (!s?.going) return null; if (!l) return { k: 'think', since: 0 }; const on = !l.end || this.time() - l.end < (l.k === 'write' ? 6000 : 2500); return { k: on ? hand(l) : 'think', since: (on ? l.at : l.end) - this.skew }; }
  quiet(id) { const s = this.seats[id]; return s?.steps.length ? this.time() - Math.max(...s.steps.slice(-3).map(x => x.end || (x.live ? this.time() : x.at))) : 0; }
  busy(id) { return !!this.seats[id]?.going; }
  /** Lines per minute, the last `n` minutes, oldest first: [lines, steps]. */
  bars(n = 60) { const m = Math.floor(this.time() / MIN); return Array.from({ length: n }, (_, i) => this.minutes.get(m - n + 1 + i) || [0, 0]); }
  today() { const d = new Date(this.time()); d.setHours(0, 0, 0, 0); const from = d.getTime(); let lines = 0, steps = 0; for (const [m, [l, n]] of this.minutes) if (m * MIN >= from) { lines += l; steps += n; } return { lines, steps, files: [...this.files.values()].filter(f => f.at >= from).length }; }
}
/** Seven ways of being busy, for the characters and the lamps. */
export const kind = s => ({ write: 'write', edit: 'write', files: 'write', git: 'write', db: 'run', test: 'test', gate: 'test', check: 'test', build: 'run', install: 'run', serve: 'run', script: 'run', run: 'run', net: 'run', wait: 'run', tool: 'run', read: 'read', find: 'read', diff: 'read', web: 'read', see: 'see', pic: 'see', prove: 'say', verdict: 'say', say: 'say', hand: 'say', board: 'say', stop: 'think' }[s.k] || 'think');
/** What the hands do with it: searching takes a magnifier, notes take a clipboard. */
const hand = s => ({ find: 'find', check: 'find', web: 'find', board: 'note', hand: 'note', prove: 'note' }[s.k] || kind(s));
/** The same in two words, for a name plate. */
export const SHORT = { write: 'می‌نویسه', edit: 'می‌نویسه', test: 'تست می‌زنه', gate: 'تستِ اصلی', check: 'غلط می‌گیره', build: 'نسخه می‌سازه', install: 'نصب می‌کنه', serve: 'روشنش کرده', db: 'بانکِ داده', git: 'ثبت می‌کنه', diff: 'مرور می‌کنه', find: 'می‌گرده', read: 'می‌خونه', script: 'اجرا می‌کنه', run: 'اجرا می‌کنه', net: 'اجرا می‌کنه', wait: 'صبر می‌کنه', files: 'جابه‌جا می‌کنه', see: 'امتحان می‌کنه', pic: 'نگاه می‌کنه', web: 'توی وب می‌گرده', prove: 'ثابت می‌کنه', verdict: 'رأی می‌ده', say: 'گزارش می‌ده', hand: 'می‌سپره', board: 'روی تخته', think: 'فکر می‌کنه', tool: 'کار می‌کنه' };
/** How somebody feels: the mood of a figure, wherever it sits. */
export const mood = (v, m) => m.role === 'lead' ? { stuck: 'sad', thinking: 'work', asking: 'ask', permission: 'ask' }[v.lead.state] || (v.asks.some(q => !q.answeredAt) ? 'ask' : 'idle') : m.state !== 'on' ? 'sleep' : !m.plugged ? 'sad' : m.busy?.needs ? 'ask' : m.busy ? 'work' : v.paused ? 'sleep' : 'idle';
/** What the plate says while there is no step to tell about. */
export const wordOf = (v, m) => m.role === 'lead' ? { stuck: 'گیر کرده', thinking: 'فکر می‌کنه', asking: 'منتظر توئه', permission: 'اجازه می‌خواد', new: 'تازه رسیده' }[v.lead.state] || (v.asks.some(q => !q.answeredAt) ? 'منتظر توئه' : 'گوش می‌ده') : m.state !== 'on' ? 'استراحت' : !m.plugged ? 'بی‌برق' : m.busy?.needs ? 'اجازه می‌خواد' : m.busy ? '' : 'آماده';
export const TINT = { write: 'ok', test: 'violet', run: 'gemini', read: 'dim', see: 'codex', say: 'talk', think: 'line2' };
export const SIGN = { write: 'pen', edit: 'pen', test: 'flask', gate: 'flask', check: 'check', build: 'box', install: 'box', serve: 'play', db: 'db', git: 'save', diff: 'diff', find: 'search', read: 'doc', script: 'term', run: 'term', net: 'term', wait: 'clock', files: 'card', see: 'hand', pic: 'photo', web: 'globe', prove: 'check', verdict: 'stamp', say: 'chat', think: 'dots', hand: 'send', board: 'list', stop: 'x', tidy: 'spark', tool: 'plug' };

/** A search pattern as words a person can read: `walletOnly|open(Funding)?|\\.includes\\(` becomes the first of its words. */
export function terms(pattern) {
  const all = [...new Set(String(pattern).split(/\\?\||\.[*+]\??|\\n/).map(x => x.replace(/\\[bBsSwWdD]/g, ' ').replace(/\\(.)/g, '$1').replace(/^[.^\s]+|[(){}[\]*+?^$]/g, ' ').replace(/\s+/g, ' ').trim()).filter(x => /[\p{L}\d]{2}/u.test(x)))], out = []; let n = 0;
  for (const x of all) { if (out.length && n + x.length > 32) break; out.push(x.length > 34 ? `${x.slice(0, 33).trim()}…` : x); n += x.length; } return out.length ? `${out.map(lat).join('، ')}${out.length < all.length ? ' و…' : ''}` : '';
}
/** A command as [what only prepares it, what is run]: names for folders, `cd`, `set -e`. Long paths keep their end; where a scratch folder lies tells nobody anything. */
const AHEAD = /^\s*(?:(?:export\s+)?\w+=(?:"[^"\n]*"|'[^'\n]*'|[^\s;&|()`]*)(?:\s+\w+=(?:"[^"\n]*"|'[^'\n]*'|[^\s;&|()`]*))*|export(?:\s+\w+)+|(?:cd|source|\.|mkdir -p|set|unset|ulimit|umask)\s[^;&|\n]*|date(?: -u)?|uptime|pwd)\s*(?:;|&&|\n)\s*/, short = t => t.replace(/(?<![\w.~…:/-])\/(?:[^\s/'"`;&|()<>$]+\/){3,}[^\s/'"`;&|()<>$]*/g, p => p.length < 36 ? p : `…/${p.replace(/\/$/, '').split('/').slice(-2).join('/')}`);
export function command(cmd) { let rest = String(cmd || ''); for (let m; (m = rest.match(AHEAD)) && m[0].length < rest.length;) rest = rest.slice(m[0].length); return [short(String(cmd || '').slice(0, String(cmd || '').length - rest.length)), short(rest)]; }
const q = t => `«${t}»`, LIST = { look: 'به تختهٔ کار نگاه می‌کنه', card: 'شناسنامهٔ پروژه رو می‌نویسه', plan: 'نقشهٔ راه رو می‌چینه', add: 'یه کار به نقشه اضافه می‌کنه', criteria: 'می‌نویسه کی «تموم شده» حساب می‌شه', start: 'برای سازنده برگهٔ کار می‌نویسه', check: 'کار رو می‌سپره به بازرس', send: 'یکی رو می‌فرسته دنبالِ یه کار', again: 'کارِ نیمه‌تموم رو دوباره می‌سپره', release: 'یه کار رو برمی‌گردونه توی صف', back: 'می‌گه چی باید درست بشه', done: 'یه کار رو تحویل می‌ده', block: 'یه کار رو منتظر می‌ذاره', unblock: 'یه کار رو راه می‌ندازه', drop: 'یه کار رو کنار می‌ذاره', diff: 'تغییرات رو خط‌به‌خط می‌خونه', ask: 'یه سؤال برات می‌نویسه', withdraw: 'سؤالش رو پس می‌گیره', live: 'نتیجه رو برات روشن می‌کنه', show: 'یه عکس برات می‌ذاره', say: 'یه جمله می‌گه', note: 'یه چیز رو یادداشت می‌کنه', team: 'تیم رو می‌چینه', accounts: 'حساب‌ها رو نگاه می‌کنه', limits: 'حساب‌ها رو نگاه می‌کنه', finish: 'خط پایان رو بررسی می‌کنه', save: 'یه نسخه نگه می‌داره', places: 'برای پوشه‌ها اسمِ ساده می‌ذاره', help: 'دستورهاش رو مرور می‌کنه' };
const ACT = { click: 'روی صفحه می‌زنه', type: 'توی صفحه می‌نویسه', fill: 'توی صفحه می‌نویسه', press: 'با صفحه‌کلید جلو می‌ره', scroll: 'صفحه رو بالا و پایین می‌کنه', hover: 'موس رو می‌بره روی یه چیز', select: 'یه گزینه انتخاب می‌کنه', drag: 'یه چیز رو می‌کشه' }, SEE = { open: 'صفحه رو باز می‌کنه', size: 'اندازهٔ صفحه رو عوض می‌کنه', look: 'به صفحه نگاه می‌کنه', ask: 'یه چیز رو توی صفحه اندازه می‌گیره', wait: 'منتظرِ صفحه‌ست' };
export const wide = w => !w ? '' : w < 620 ? `گوشی (${fa(w)})` : w < 1000 ? `تبلت (${fa(w)})` : 'کامپیوتر';
export const pathOf = url => { try { const u = new URL(url); return decodeURIComponent((u.pathname + (u.hash.length > 1 ? u.hash : '')).replace(/^\/#?\/?/, '/')) || '/'; } catch { return url || ''; } };
/** One step in plain Farsi. `now`: what is being done; otherwise what came out of it. where: file and place, shown beside the sentence. */
export function tell(s, given = {}, { now = !s.end } = {}) {
  const p = s.file ? place(s.file, given) : null, at = p?.name || null, lines = [s.add && `${fa(s.add)} خطِ تازه`, s.del && `${fa(s.del)} خط برداشته`, s.files?.length > 1 && `توی ${fa(s.files.length)} فایل`].filter(Boolean).join('، ') || (s.blind && s.code?.length ? 'متنِ الانِ فایل' : ''), score = s.pass !== undefined ? s.fail ? `${fa(s.fail)} تا از ${fa(s.pass + s.fail)} تا خطا داد` : `هر ${fa(s.pass)} تا درست بود` : ''; let t, also = '';
  switch (s.k) {
    case 'write': t = now ? s.born ? 'یه فایلِ تازه می‌سازه' : 'داره می‌نویسه' : s.gone ? 'یه فایل رو برداشت' : s.born ? 'یه فایلِ تازه ساخت' : 'نوشت'; also = lines; break; case 'edit': t = now ? 'فایل رو عوض می‌کنه' : 'فایل رو عوض کرد'; break;
    case 'test': t = now ? 'داره تست‌ها رو می‌زنه' : s.ok === false ? 'تست زد و خطا دید' : 'تست زد'; also = score; break; case 'gate': t = now ? 'تستِ اصلی رو می‌زنه' : s.ok === false ? 'تستِ اصلی خطا داد' : 'تستِ اصلی درست بود'; also = score; break;
    case 'check': t = now ? 'کد رو از نظرِ غلط می‌گرده' : s.ok === false ? 'توی کد غلط پیدا شد' : 'کد غلطی نداشت'; break; case 'build': t = now ? 'نسخهٔ آمادهٔ اجرا رو می‌سازه' : s.ok === false ? 'ساختنِ نسخه خطا داد' : 'نسخهٔ آمادهٔ اجرا رو ساخت'; break; case 'install': t = now ? 'ابزارهای لازم رو نصب می‌کنه' : 'ابزارهای لازم رو نصب کرد'; break; case 'serve': t = now ? 'برنامه رو روشن نگه داشته' : 'برنامه رو روشن کرد'; break;
    case 'db': t = now ? 'با بانکِ داده کار می‌کنه' : 'با بانکِ داده کار کرد'; break; case 'git': t = { commit: 'تغییرات رو ثبت', merge: 'دو نسخه رو یکی', push: 'تغییرات رو ارسال' }[s.word] || 'نسخه‌ها رو مرتب'; t += now ? ' می‌کنه' : ' کرد'; break; case 'diff': t = now ? 'تغییرات رو مرور می‌کنه' : 'تغییرات رو مرور کرد'; break;
    case 'find': t = now ? 'توی کد می‌گرده' : 'توی کد گشت'; { const w = s.q && terms(s.q); if (w) also = `دنبالِ ${w}`; } break; case 'read': t = now ? 'داره می‌خونه' : 'خوند'; break; case 'script': t = now ? 'یه برنامهٔ کوچیک اجرا می‌کنه' : 'یه برنامهٔ کوچیک اجرا کرد'; break; case 'net': t = now ? 'با سرور حرف می‌زنه' : 'از سرور جواب گرفت'; break; case 'wait': t = now ? 'منتظره یه کار تموم بشه' : 'یه کم صبر کرد'; break; case 'files': t = now ? 'فایل‌ها رو جابه‌جا می‌کنه' : 'فایل‌ها رو جابه‌جا کرد'; break; case 'run': t = now ? 'یه دستور اجرا می‌کنه' : 'یه دستور اجرا کرد'; break;
    case 'see': { const w = s.what === 'act' ? ACT[s.act] || 'با صفحه کار می‌کنه' : SEE[s.what] || 'با صفحه کار می‌کنه'; t = now ? w : w.replace(/می‌زنه$/, 'زد').replace(/می‌نویسه$/, 'نوشت').replace(/می‌کنه$/, 'کرد').replace(/می‌ره$/, 'رفت').replace(/می‌گیره$/, 'گرفت').replace(/می‌کشه$/, 'کشید').replace(/می‌بره روی/, 'برد روی'); also = [s.what === 'size' && wide(s.w), s.url && lat(pathOf(s.url).slice(0, 40)), !now && s.ok === false && 'نشد'].filter(Boolean).join(' · '); break; }
    case 'pic': t = now ? 'به عکسِ صفحه نگاه می‌کنه' : 'عکسِ صفحه رو نگاه کرد'; break; case 'web': t = now ? 'توی اینترنت می‌گرده' : 'توی اینترنت گشت'; also = s.q ? lat(s.q.slice(0, 60)) : ''; break; case 'prove': t = s.nth ? `شرطِ ${fa(s.nth)}${s.yes ? ' رو ثابت کرد' : ': هنوز نه'}` : now ? 'شرط‌ها رو ثبت می‌کنه' : 'شرط‌ها رو ثبت کرد'; break; case 'verdict': t = s.yes ? 'رأی داد: قبوله' : 'رأی داد: هنوز نه'; break;
    case 'hand': { const m = String(s.title || '').match(/^\w+\/\w+\s*·\s*(.*)$/); t = now ? 'کار رو سپرده دستِ تیم' : 'کار رو سپرد دستِ تیم'; also = m ? q(m[1]) : ''; break; } case 'board': t = LIST[s.word] || LIST.look; break; case 'say': t = now ? 'داره می‌نویسه' : 'گفت'; break; case 'think': t = now ? 'داره فکر می‌کنه' : 'فکر کرد'; break; case 'tidy': t = 'حافظه‌ش رو مرتب کرد'; break; case 'stop': t = 'یه خطا وسطش اومد'; break; default: t = now ? 'با یه ابزار کار می‌کنه' : 'از یه ابزار کمک گرفت'; also = s.title ? lat(s.title) : '';
  }
  return { t, also, at, base: s.k === 'pic' ? '' : p?.base || '', took: s.end && s.end - s.at > 4000 ? span(s.end - s.at) : '' };
}
/** The same thing in one string, for small places. */
export const line = (s, given, o) => { const x = tell(s, given, o); return [x.t, x.at || (x.base && lat(x.base)), x.also].filter(Boolean).join(' · '); };
/** Neighbouring small steps become one line: «۵ فایل رو خوند». Writing, testing, words and proof always stand alone. */
export function folded(steps) {
  const out = [], soft = { read: 'r', find: 'r', diff: 'r', see: 's', pic: 's', script: 'x', run: 'x', net: 'x', wait: 'x', files: 'x', board: 'b' };
  for (const s of steps) { if (s.k === 'think' || s.k === 'tidy') continue; const g = soft[s.k], l = out.at(-1); if (g && l?.g === g && s.end) l.list.push(s); else out.push({ g, list: [s] }); } return out;
}
export const heap = (g, list) => { const n = new Set(list.map(s => s.file).filter(Boolean)).size, tries = list.filter(s => s.what === 'act').length, pics = list.filter(s => s.pic).length; return g === 'r' ? n > 1 ? `${fa(n)} فایل رو خوند و گشت` : `${fa(list.length)} بار توی کد گشت` : g === 's' ? [tries && `${fa(tries)} کار روی صفحه کرد`, pics && `${fa(pics)} عکس دید`].filter(Boolean).join(' و ') || `${fa(list.length)} بار صفحه رو نگاه کرد` : g === 'b' ? `${fa(list.length)} کار روی تخته کرد` : `${fa(list.length)} دستور اجرا کرد`; };
export { DOING };
