// The talk with the lead. What the factory says and does hangs on one thread at the side; what you say is pressed into the paper beside it.
// His words appear while he writes them, a name in them is a sign that leads to the thing itself, and every piece of work has one living ticket.
import { chosen, question, rescue } from './asks.js';
import { face } from './cast.js';
import { Composer } from './compose.js';
import { badge, doing, portrait } from './live.js';
import { Ink, bare, gist, morph } from './md.js';
import { folded, heap, line } from './now.js';
import { rows } from './rows.js';
import { Signs } from './signs.js';
import { away, pageCard } from './smart.js';
import { Shelf, Ticket } from './ticket.js';
import { $, $$, clamp, clock, fa, h, icon, keep, part, settle, span, ticks } from './util.js';
import { teamWords, told } from './words.js';

const ROWS = 70, AWAY = 10 * 60_000, SIZES = [13.5, 14.5, 15.5, 17, 19], FARSI = /[\u0600-\u06ff]/, dirOf = t => FARSI.test(t) || !/[a-z]/i.test(t) ? 'rtl' : 'ltr', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MARK = { power: 'plug', again: 'plug', live: 'eye', finish: 'flag', save: 'save', pause: 'pause', resume: 'play', restore: 'undo', team: 'team', plan: 'flag', ask: 'chat', drop: 'x' };
const PIC = f => /\.(mp4|webm)$/i.test(f), copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = h('textarea', { value: t, style: { position: 'fixed', opacity: 0 } }); document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } };

export class Chat {
  constructor(app) {
    Object.assign(this, { app, signs: new Signs(app), open: new Set(), sent: [], cards: [], at: new Map(), things: new Map(), did: new Map(), pages: 1, pinned: true, pen: null, since: null, peeks: (keep.get('peek') ?? (matchMedia('(max-width:999px)').matches ? '1' : '0')) === '1' });
    this.more = h('button.older', { type: 'button', hidden: true, onclick: () => this.older() }, icon('up2', 15), 'قبلی‌ها'); this.list = h('div.rows'); this.now = h('div.row.t-think', { hidden: true }); this.asks = h('div.asks'); this.lane = h('div.lane', this.more, this.list, this.now, this.asks);
    this.feed = h('div.feed', { role: 'log', 'aria-label': 'گفتگو با سرتیم', 'aria-live': 'off', tabIndex: 0 }, this.lane); this.fresh = h('button.fresh', { type: 'button', hidden: true, onclick: () => { this.chase = true; this.down(true); } }); this.heard = h('div.sr', { 'aria-live': 'polite' });
    this.lift = h('button.lift', { type: 'button', hidden: true, onpointerdown: e => e.preventDefault(), onclick: () => { const t = this.lifted; getSelection()?.removeAllRanges(); this.lift.hidden = true; if (t) this.composer.point({ quote: t, label: gist(t, 60) }); } }, icon('chat', 14), 'دربارهٔ همین بگو');
    this.composer = new Composer(this); this.crew = h('div.crewnow', { hidden: true, 'aria-label': 'تیم همین الان' }); this.el = h('section.talk', { 'aria-label': 'سرتیم' }, h('div.feedbox', this.feed, this.fresh), this.heard, this.crew, this.composer.el, this.lift); this.composer.drops(this.el); this.resize(Number(keep.get('talk')) || 14.5);
    const hand = () => { this.hand = performance.now(); }; for (const k of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'focusin']) this.feed.addEventListener(k, hand, { passive: true }); this.feed.addEventListener('pointermove', e => { if (e.buttons) hand(); }, { passive: true });
    this.feed.addEventListener('scroll', () => this.scrolled(), { passive: true }); const hold = () => this.follow(); this.feed.addEventListener('load', hold, true); const watch = new ResizeObserver(hold); watch.observe(this.feed); watch.observe(this.lane);
    this.feed.addEventListener('click', e => this.tap(e)); this.feed.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-go]')) { e.preventDefault(); this.app.go(e.target.dataset.go, e.target); } }); this.feed.addEventListener('input', e => { const x = e.target.closest('.versus'); if (x) x.style.setProperty('--at', `${e.target.value}%`); });
    this.feed.addEventListener('pointerover', e => { const x = e.target.closest('[data-go]'); if (x && e.pointerType !== 'touch') this.app.stage.point?.(x.dataset.go, true); }); this.feed.addEventListener('pointerout', e => { if (e.target.closest('[data-go]') && !e.relatedTarget?.closest?.('[data-go]')) this.app.stage.point?.(null); });
    document.addEventListener('selectionchange', () => { clearTimeout(this.sel); this.sel = setTimeout(() => this.selected(), 140); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.left = Date.now(); this.mark(true); } else if (this.v && this.left && Date.now() - this.left > AWAY && this.v.timeline.some(e => e.at > this.left && e.k !== 'me')) { const at = this.pinned; this.since = this.left; this.until = Date.now(); this.paint(); if (at) this.news(); } });
  }
  get box() { return this.composer.box; }
  fill(text) { this.composer.fill(text); }

  /* where the page stands */
  atEnd() { const f = this.feed; return f.scrollHeight - f.scrollTop - f.clientHeight < 60; }
  /** Only the reader says where the reader wants to be; what the page does by itself never counts. Going up, even a little, means: let me read. */
  scrolled() { const f = this.feed, now = performance.now(), hand = now - (this.hand ?? -1e9) < 900, up = f.scrollTop < this.was - 1; this.was = f.scrollTop; if (Math.abs(f.scrollTop - this.auto) < 2 || !hand && now < (this.glide || 0)) return this.buoy(); if (hand) { this.hand = now; this.landing = false; } this.pinned = !(hand && up) && this.atEnd(); if (this.pinned) this.chase = true; this.buoy(); if (this.feed.scrollTop < 160 && !this.more.hidden && !this.growing) this.older(); this.lift.hidden = true; }
  down(soft) { const f = this.feed; this.pinned = true; if (soft && !this.app.calm) { this.glide = performance.now() + 900; f.scrollTo({ top: f.scrollHeight, behavior: 'smooth' }); } else { f.scrollTop = f.scrollHeight; this.auto = f.scrollTop; } this.buoy(); }
  /** Stay with the talk, but never push the first line of what he is saying out of sight: you read from its beginning. */
  follow() {
    const f = this.feed; if (!this.pinned || !f.clientHeight || performance.now() < (this.glide || 0)) { this.auto = f.scrollTop; return this.buoy(); } const end = f.scrollHeight - f.clientHeight, row = !this.chase && this.at.get(this.reading), to = row?.isConnected ? Math.min(end, row.offsetTop - 12) : end; if (this.landing ? Math.abs(to - f.scrollTop) > .5 : to > f.scrollTop + .5) f.scrollTop = to; this.auto = f.scrollTop; this.buoy();
  }
  buoy() { const f = this.feed, far = f.scrollHeight - f.scrollTop - f.clientHeight, news = this.unread, on = far > 60; this.fresh.hidden = !on; if (!on) this.unread = 0; part(this.fresh, [!!this.pen, !!news], () => [icon('down', 15), this.pen ? 'ادامه‌ش پایینه' : news ? 'پیام تازه' : 'آخرِ گفتگو']); }
  older() { this.growing = true; const f = this.feed, was = f.scrollHeight - f.scrollTop; this.pages++; this.paint(); f.scrollTop = f.scrollHeight - was; this.auto = f.scrollTop; setTimeout(() => { this.growing = false; }, 120); }
  /** Coming back after a while: the page opens where the news begins, not at its end. */
  news() { const k = `z|${this.since}`; if (!this.since || !this.at.has(k)) return false; Object.assign(this, { reading: k, chase: false, pinned: true, glide: 0, landing: true }); this.follow(); setTimeout(() => { this.landing = false; if (this.reading === k && !this.atEnd()) this.pinned = false; }, 1600); return true; }
  /** Letters and pictures have taken their size. */
  settle() { if (this.pinned) this.landing ? this.follow() : this.down(); }
  find(key) { const r = this.at.get(key); if (r) { this.pinned = false; this.glide = performance.now() + 700; r.scrollIntoView({ block: 'center', behavior: this.app.calm ? 'auto' : 'smooth' }); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } return !!r; }

  /* what arrives */
  enter(v) {
    this.id = v.project.id; for (const m of [this.at, this.things, this.did, this.open]) m.clear(); this.list.replaceChildren(); Object.assign(this, { sent: [], cards: [], pen: null, pages: 1, painted: false, pinned: true, chase: true, reading: null, unread: 0, came: Date.now(), asked: null });
    const seen = Number(keep.get(`seen.${this.id}`)); this.since = seen && Date.now() - seen > AWAY && v.timeline.some(e => e.at > seen && e.k !== 'me') ? seen : null; this.until = Date.now(); this.composer.enter(this.id);
  }
  mark(now) { if (this.id && this.v && !this.app.practice && (now || !document.hidden && Date.now() - (this.seenAt || 0) > 8000)) { this.seenAt = Date.now(); keep.set(`seen.${this.id}`, this.seenAt); } }
  tick() { this.mark(); }
  sync(v) {
    const fresh = this.id !== v.project.id; this.v = v; if (fresh) this.enter(v); const has = new Set(v.timeline.map(e => e.id).filter(Boolean)); this.sent = this.sent.filter(m => !has.has(m.id));
    this.paint(this.signs.sync(v)); this.signs.refresh(this.list); this.questions(); this.lively(v); this.composer.sync(v); if (fresh) this.news() || this.down(); else this.follow();
  }
  /** Everything that moves with the team's steps, several times a second. */
  lively(v = this.v) {
    if (!v || this.id !== v.project.id) return; this.team(v); this.proofs(); this.thinking(); for (const t of this.things.values()) if (t instanceof Ticket) t.lively(v); else if (t.kind) t.sync(); if (this.sinceRow) this.drawSince(); for (const [k, s] of this.things) if (s.words && s.x?.end) this.under(k, s); this.follow();
  }
  /** Everybody who is at work right now, one line each, always in sight above where you write: what they are doing this moment and on which account. A tap opens their live screen. */
  team(v) {
    const N = this.app.now, on = v.team.filter(m => m.id !== 'lead' && m.busy), list = on.map(m => { const d = doing(N, m.id, v.places || {}); return { m, text: m.busy.failed ? `گیر کرد: ${m.busy.failed}` : d?.text || 'داره شروع می‌کنه…', bad: !!m.busy.failed, k: d?.step?.k || 'think' }; });
    this.crew.hidden = !list.length; part(this.crew, list.map(x => [x.m.id, x.text, x.m.busy.on, x.m.busy.account, x.m.busy.at, x.bad]), () => list.map(({ m, text, bad }) => h('button', { type: 'button', class: bad ? 'bad' : '', title: `${m.name} سرِ «${m.busy.title}»${m.busy.account ? ` · ${m.busy.account}` : ''}`, onclick: () => this.app.live(m.id) }, portrait(v, m.id, 22), h('b', m.name), h('span', { dir: 'auto' }, text), m.busy.account && h('small.acc', { dir: 'ltr' }, m.busy.account), h('time', { 'data-clock': m.busy.at }, ticks(Date.now() - m.busy.at)))));
  }
  /** A half-written answer from the factory: { run, i, text }, or null when the pen is lifted. */
  hear(w) {
    if (!this.v) return; if (!w) { if (this.pen) this.pen.gone ||= Date.now(); this.thinking(); return; } if (!w.text) return this.thinking(); const key = `l|${w.run}|${w.i}`; if (this.v.timeline.some(e => e.k === 'lead' && e.run === w.run && e.i === w.i)) return; if (this.pen && this.pen.key !== key) this.lay();
    if (this.pen) { this.pen.goal = w.text; this.pen.gone = 0; return; } this.pen = { key, run: w.run, i: w.i, goal: w.text, shown: Date.now() - this.came < 1800 ? w.text.length : 0, cut: -1, at: performance.now(), since: performance.now() }; this.reading = key; this.chase = this.chase && !this.pinned; this.paint(); this.write(this.pen);
  }
  /** The pen: whole words, quicker when much is waiting, calm when little is. */
  write(p) {
    const step = now => {
      if (this.pen !== p) return; const dt = Math.min(120, now - p.at), left = p.goal.length - p.shown; p.at = now; if (left > 0) p.shown = this.app.calm ? p.goal.length : Math.min(p.goal.length, p.shown + Math.max(dt * .05, left * dt / (p.final ? 380 : 850)));
      let cut = Math.floor(p.shown); if (cut < p.goal.length) cut = Math.max(p.goal.lastIndexOf(' ', cut), p.goal.lastIndexOf('\n', cut), 0); const s = this.things.get(p.key);
      if (s && (cut !== p.cut || p.goal !== p.drawn) && now - (p.last || 0) > 28) { p.last = now; const first = !(p.cut > 0) && cut > 0; p.cut = cut; p.drawn = p.goal; this.ink(s, p.goal.slice(0, cut), true); if (first) this.thinking(); this.follow(); }
      if (p.final && p.cut >= p.goal.length) return this.lay(); if (!p.final && p.gone && Date.now() - p.gone > 7000) { this.pen = null; return this.paint(); } requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
  /** The pen is put down: the message stands as it is. */
  lay() { const p = this.pen; if (!p) return; this.pen = null; const s = this.things.get(p.key); if (s) { s.text = p.goal; this.ink(s, p.goal); } if (this.pinned && !this.atEnd()) this.pinned = false; /* he reads; what comes next waits below */ this.paint(); this.heard.textContent = bare(p.goal).slice(0, 600); this.composer.think(); }

  /* the rows */
  paint(named) {
    const v = this.v; if (!v) return; const p = this.pen, all = rows(v, { sent: this.sent, cards: this.cards, since: this.since, live: p && { run: p.run, i: p.i, text: p.goal } }), list = all.slice(-ROWS * this.pages), first = !this.painted, calm = this.app.calm, was = new Map(), stay = new Set(list.map(x => x.key)), born = []; this.more.hidden = all.length <= list.length; let prev = null;
    this.last = { lead: list.findLast(x => x.k === 'lead' && !x.live), me: list.findLast(x => x.k === 'me') }; if (!first && !calm) for (const [k, r] of this.at) if (r.classList.contains('t-work')) was.set(k, r.getBoundingClientRect().top); this.sinceRow = null; /* first out with the old, so nothing that stays has to move */ for (const [k, r] of this.at) if (!stay.has(k)) { r.remove(); this.at.delete(k); this.things.delete(k); }
    for (const x of list) {
      let row = this.at.get(x.key); if (!row) { row = h('div'); row.dataset.key = x.key; this.at.set(x.key, row); born.push([row, x]); } const c = `row t-${x.k}${x.first ? ' first' : ''}${x.note ? ' note' : ''}${p?.key === x.key ? ' writing' : ''}${x.key === this.last.lead?.key ? ' newest' : ''}`; if (row.className !== c) row.className = c;
      if (prev ? prev.nextSibling !== row : this.list.firstChild !== row) prev ? prev.after(row) : this.list.prepend(row); prev = row; this.draw(row, x, v, named);
    }
    this.painted = true; if (first) return; const news = born.filter(([, x]) => x.k !== 'me' && x.k !== 'day'); if (news.length && !this.pinned) this.unread = (this.unread || 0) + news.length; this.follow();
    if (!calm) { for (const [r, x] of born) r.animate([{ opacity: 0, transform: x.k === 'me' ? 'translateY(14px) scale(.97)' : 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: x.k === 'me' ? 210 : 280, easing: 'cubic-bezier(.2,.8,.3,1)' }); for (const [k, top] of was) { const r = this.at.get(k), d = r ? top - r.getBoundingClientRect().top : 0; if (Math.abs(d) > 6 && Math.abs(d) < 1400) r.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.3,.8,.3,1)' }); } }
  }
  draw(row, x, v, named) {
    const app = this.app; let t = this.things.get(x.key);
    switch (x.k) {
      case 'me': return part(row, [x.text, x.state, x.about, x.label, x.pics, x.images?.length, x.key === this.last.me?.key && v.lead.state === 'thinking', x.edited, this.editing === x.key], () => this.mine(x, v));
      case 'chosen': return part(row, [x.q, x.state], () => chosen(this, x.q)); case 'lead': return this.says(row, x, v, named); case 'notes': return this.notes(row, x, named);
      case 'work': if (!t) this.things.set(x.key, t = new Ticket(this, row)); return t.sync(x, v); case 'shelf': if (!t) this.things.set(x.key, t = new Shelf(this, row)); return t.sync(x, v);
      case 'card': if (!t) { this.things.set(x.key, t = pageCard(x.kind, app)); row.replaceChildren(h('div.rail', h('span.stamp.spark', icon('spark', 14))), h('div.cell', t.el)); } t.sync(); return this.signs.refresh(row);
      case 'day': return part(row, [x.today, x.yesterday, x.key], () => h('span', x.today ? 'امروز' : x.yesterday ? 'دیروز' : new Intl.DateTimeFormat('fa-IR', { weekday: 'long', month: 'long', day: 'numeric' }).format(x.at))); case 'since': this.sinceRow = row; return this.drawSince();
      case 'plan': if (part(row, [v.milestones, Object.values(v.tasks).map(q => [q.id, q.title, q.status]), $$('li.open', row).length], () => [h('div.rail', h('span.stamp.plain', icon('flag', 14))), h('div.cell', this.road(x, v))])) this.signs.refresh(row); return;
      case 'show': return part(row, [x.file, x.say, x.url, x.more?.map(m => m.file)], () => [h('div.rail', h('span.stamp.plain', icon('photo', 14))), h('div.cell', this.pictures([x, ...(x.more || [])]))]);
      case 'team': return part(row, [x.n, v.canUndo], () => [h('div.rail', h('span.stamp.plain', icon(x.by === 'user' ? 'plug' : 'team', 14))), h('div.cell', h('div.crewed', x.member && v.team.some(m => m.id === x.member) && portrait(v, x.member, 30), h('div', h('b', teamWords(x)), x.why && h('p', x.why)), v.canUndo && x.op !== 'undo' && h('button.small', { type: 'button', onclick: () => app.team({ op: 'teamUndo' }).catch(e => app.toast(e.message, 'bad')) }, icon('undo', 14), 'برگردون')))]);
      default: return this.small(row, x, v);
    }
  }
  /** Your own words, and how far they have come. */
  mine(x, v) {
    const pics = x.images?.length ? x.images : x.pics || [], about = x.label || x.about, last = x.key === this.last.me?.key; const state = x.state === 'failed' ? h('small.went.bad', 'نرفت. ', h('button.link', { type: 'button', onclick: () => { this.sent = this.sent.filter(m => m.id !== x.id); this.send(x.text, x.extra); } }, 'دوباره بفرست'), ' ', h('button.link', { type: 'button', onclick: () => { this.sent = this.sent.filter(m => m.id !== x.id); this.paint(); this.fill(x.text); } }, 'بیارش توی کادر')) : x.state === 'sending' ? h('small.went', icon('clock', 12), 'داره می‌ره…') : x.state === 'queued' ? h('small.went', icon('clock', 12), 'گذاشتم روی میزش؛ بعد از این قدم می‌خونه') : x.state === 'going' ? h('small.went', icon('check', 12), 'رسید') : last && v.lead.state === 'thinking' ? h('small.went', icon('check', 12), 'خوند') : null;
    if (this.editing === x.key) return this.editor(x);
    const can = x.run && x.i && x.state === 'read' && !this.app.practice, tools = (can || x.edited) && h('small.went.mend', x.edited && h('span', { title: x.was ? `قبلاً: ${x.was}` : '' }, icon('pen', 12), 'ویرایش شد'), can && h('button.link', { type: 'button', onclick: () => { this.editing = x.key; this.paint(); } }, icon('pen', 12), 'ویرایش'));
    return [h('div.dent', { dir: dirOf(x.text), title: clock(x.at) }, about && h('small.re', icon('chat', 12), gist(about, 70)), pics.length > 0 && h('div.pics1', pics.map(p => h('button', { type: 'button', 'aria-label': 'عکسی که فرستادی', onclick: () => this.app.sheets.gallery(p, pics.map(f => ({ file: f, say: 'عکسی که فرستادی' }))) }, h('img', { src: this.app.file(p), alt: '' })))), x.text && h('p', x.text)), state, tools];
  }
  /** Your own message, open to be changed. Enter keeps it, Escape leaves it as it was; the lead hears what changed. */
  editor(x) {
    const done = () => { this.editing = null; this.paint(); }, box = h('textarea.mendbox', { value: x.text, dir: 'auto', rows: Math.min(8, Math.max(2, x.text.split('\n').length)), 'aria-label': 'پیامت رو ویرایش کن' }), keep = h('button.mendgo', { type: 'button' }, 'ذخیره و خبر به سرتیم');
    const save = async () => { const text = box.value.trim(); if (!text || text === x.text.trim()) return done(); keep.disabled = box.disabled = true; try { await this.app.post('edit', { run: x.run, i: x.i, text }); this.app.toast('سرتیم فهمید پیامت عوض شده.', 'ok'); done(); } catch (e) { keep.disabled = box.disabled = false; this.app.toast(e.message, 'bad'); } };
    keep.onclick = save; box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); done(); } }; requestAnimationFrame(() => { box.focus(); box.setSelectionRange(box.value.length, box.value.length); });
    return [h('div.dent.mending', box, h('div.mendbar', keep, h('button.link', { type: 'button', onclick: done }, 'بی‌خیال')))];
  }
  says(row, x, v, named) {
    let s = this.things.get(x.key); if (!s) { s = { rail: h('div.rail'), words: h('div.words'), foot: h('div.after') }; this.things.set(x.key, s); row.replaceChildren(s.rail, h('div.cell', s.words, s.foot)); } s.x = x; part(s.rail, [!!x.first, v.team.find(m => m.role === 'lead')?.vendor], () => x.first ? this.leadFace() : null);
    if (this.pen?.key === x.key) { if (!x.live) { this.pen.goal = x.text; this.pen.final = true; } return; } if (s.text !== x.text || named) { s.text = x.text; this.ink(s, x.text); } this.under(x.key, s);
  }
  /** Text on the page. Only what is new is touched, and a name that appears lights up in the hall. */
  ink(s, text, live) {
    const ink = new Ink({ signs: this.signs, file: n => this.app.file(n) }), want = h('div', { html: ink.draw(text, live) }); s.words.dir = dirOf(text);
    morph(s.words, want, n => { if (!live || n.nodeType !== 1) return; if (!this.app.calm && !n.matches('.sign,b,i,code,a,em,span')) n.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); const g = n.matches('.sign') ? n : n.querySelector('.sign'); if (g) this.app.stage.point?.(g.dataset.go); }); s.next = ink.c.next; this.signs.refresh(s.words);
  }
  /** Under a finished answer: what he did before he said it, and what you can do with it. */
  under(key, s) {
    const x = s.x, done = x.end && !x.live && this.pen?.key !== key ? this.did.get(x.run) : null, last = key === this.last?.lead?.key, open = this.open.has(`p${key}`), groups = done ? folded(done) : []; if (!x.end || x.live) return part(s.foot, null, () => []);
    part(s.foot, [done?.length, open, last, x.at], () => [groups.length > 0 && h('button.proof', { type: 'button', 'aria-expanded': String(open), title: 'قبل از این جواب چی کار کرد؟', onclick: () => { open ? this.open.delete(`p${key}`) : this.open.add(`p${key}`); this.under(key, s); } }, h('span.sigs', groups.slice(-4).map(f => badge(f.list.at(-1), 11))), summary(groups), icon(open ? 'up2' : 'down', 12)), h('span', { class: `acts1${groups.length ? '' : ' alone'}` }, h('time', clock(x.at)), h('button.quiet', { type: 'button', 'aria-label': 'کپی', title: 'کپی', onclick: async e => { const b = e.currentTarget; if (await copy(bare(x.text))) { b.replaceChildren(icon('check', 14)); setTimeout(() => b.replaceChildren(icon('copy', 14)), 1400); } } }, icon('copy', 14)), h('button.quiet', { type: 'button', 'aria-label': 'دربارهٔ این بگو', title: 'دربارهٔ این بگو', onclick: () => this.composer.point({ quote: bare(x.text).slice(0, 600), label: gist(x.text, 60) }) }, icon('chat', 14))),
      open && h('ol.didlist', groups.map(f => h('li', badge(f.list.at(-1), 12), h('span', f.list.length > 2 && f.g ? heap(f.g, f.list) : f.list.map(q => line(q, this.v.places || {}, { now: false })).join('، ')), h('time', clock(f.list.at(-1).at)))))]);
  }
  proofs() { const by = new Map(); for (const s of this.app.now.seats.lead?.steps || []) if (s.turn && s.end && !['say', 'think', 'tidy', 'stop'].includes(s.k)) by.has(s.turn) ? by.get(s.turn).push(s) : by.set(s.turn, [s]); for (const [t, l] of by) if (l.length >= (this.did.get(t)?.length || 0)) this.did.set(t, l); }
  /** What he said on the way to an answer, in one line. */
  notes(row, x, named) {
    const open = this.open.has(x.key); if (named) row._k = null; if (part(row, [x.list.map(m => m.text), open, !!x.first], () => [h('div.rail', x.first && this.leadFace()), h('div.cell', h('button.fold1', { type: 'button', 'aria-expanded': String(open), onclick: () => { open ? this.open.delete(x.key) : this.open.add(x.key); this.paint(); } }, h('small', x.list.length > 1 ? `${fa(x.list.length)} جمله بینِ راه` : 'بینِ راه'), !open && h('span', gist(x.list.at(-1).text, 70)), icon(open ? 'up2' : 'down', 13)), open && x.list.map(m => h('div.words', { dir: dirOf(m.text), html: new Ink({ signs: this.signs, file: n => this.app.file(n) }).draw(m.text) })))])) this.signs.refresh(row);
  }
  small(row, x, v) {
    const l = x.list || [x], open = this.open.has(x.key), few = open || l.length < 4 ? l : l.slice(-2);
    part(row, [l.map(e => [e.n, told(e, v)]), open], () => [h('div.rail', h('i.knot')), h('ul.cell', few.length < l.length && h('li', h('button.link', { type: 'button', onclick: () => { this.open.add(x.key); this.paint(); } }, `${fa(l.length - few.length)} اتفاقِ کوچیکِ دیگه`)), few.map(e => h('li', { class: e.ok === false ? 'bad' : '' }, icon(MARK[e.k] || 'dots', 13), h('span', told(e, v)), e.k === 'live' && h('button.link', { type: 'button', onclick: () => this.app.result() }, 'ببینش'), h('time', clock(e.at)))))]);
  }
  road(x, v) {
    const all = Object.values(v.tasks).filter(t => t.status !== 'dropped'), done = all.filter(t => t.status === 'done').length, whole = all.length < 11 && Date.now() - x.at < 8 * 60_000; if (!all.length) return h('p.dim', told(x, v));
    return h('div.road1', h('header', h('b', x.first ? 'نقشهٔ راه' : 'نقشهٔ تازه'), h('span', `${fa(done)} از ${fa(all.length)}`)), h('ol', v.milestones.map(m => { const l = m.tasks.map(i => v.tasks[i]).filter(t => t && t.status !== 'dropped'), n = l.filter(t => t.status === 'done').length, over = n === l.length; if (!l.length) return null; return h('li', { class: over ? 'over' : m.now ? 'now open' : whole ? 'open' : '' }, h('button.stop', { type: 'button', onclick: e => e.currentTarget.parentElement.classList.toggle('open') }, h('i', over && icon('check', 11)), h('span', h('b', m.title), m.why && h('small', m.why)), h('em', over ? 'رسیدیم' : `${fa(n)}/${fa(l.length)}`)), h('ul', l.map(t => h('li', this.sign(`task/${t.id}`, t.title))))); })));
  }
  pictures(list) { const app = this.app, pic = x => PIC(x.file) ? h('video', { src: app.file(x.file), muted: true, preload: 'metadata' }) : h('img', { src: app.file(x.file), alt: x.say, loading: 'lazy' }), one = x => h('figure', x.file && h('button', { type: 'button', 'aria-label': 'بزرگ ببین', onclick: () => app.gallery(x.file) }, pic(x)), h('figcaption', x.say, x.url && h('a.link', { href: x.url, target: '_blank', rel: 'noopener' }, 'بازش کن'))); return list.length > 1 ? h('div.reel', list.map(one)) : h('div.shown', one(list[0])); }
  drawSince() { const v = this.v, a = away(v, this.app.now, this.since, this.until); part(this.sinceRow, [Math.round(a.ms / 60_000), a.done.map(d => d.task), a.bad, a.lines, a.tests], () => h('div', h('b', `${span(a.ms)} نبودی`), h('span', [a.done.length && `${fa(a.done.length)} کار تحویل شد`, a.lines && `${fa(a.lines)} خط نوشته شد`, a.tests && `${fa(a.tests)} بار تستِ اصلی خورد`, a.bad && `${fa(a.bad)} ایراد گرفته شد`].filter(Boolean).join(' · ') || 'از این‌جا تازه‌ست'))); }

  /** He is busy: what with, for how long, and the last things he did. */
  thinking() {
    const v = this.v, N = this.app.now, on = v.lead.state === 'thinking' && !(this.pen && this.pen.cut > 0 && !this.pen.gone), early = !v.milestones.length && !v.asks.length && !v.card.goal, d = on ? doing(N, 'lead', v.places || {}) : null, steps = N.seats.lead?.steps || [], turn = steps.at(-1)?.turn, trail = on ? folded(steps.filter(s => s.end && s.turn === turn && s.at >= (v.lead.at || 0) - 5000 && !['say', 'think', 'tidy'].includes(s.k))).slice(-6) : [];
    if (this.now.hidden === on) this.now.hidden = !on; if (!on) return; part(this.now, [early, d?.text, d?.base, d?.also, v.lead.at, trail.map(f => [f.list.length, f.list.at(-1).n])], () => [h('div.rail', this.leadFace()), h('div.cell', h('p', this.hue(h('span.dots', h('i'), h('i'), h('i'))), h('span', !d || d.k === 'think' ? early ? v.project.mode === 'start' ? 'داره نقشه می‌کشه' : 'داره پروژه‌ت رو می‌خونه' : 'داره فکر می‌کنه' : d.text), d?.base && h('bdi', { dir: 'ltr' }, d.base), v.lead.at && h('time', { 'data-clock': v.lead.at }, ticks(Date.now() - v.lead.at))), early ? h('small', v.project.mode === 'start' ? 'بارِ اول یکی دو دقیقه طول می‌کشه.' : 'بارِ اول چند دقیقه طول می‌کشه.') : trail.length > 1 && h('div.trail', trail.map(f => { const b = badge(f.list.at(-1), 12); b.title = f.list.length > 1 && f.g ? heap(f.g, f.list) : line(f.list.at(-1), v.places || {}, { now: false }); return b; })))]);
  }

  /* questions wait at the end of the talk until you answer */
  questions() {
    const v = this.v, going = new Set(this.sent.filter(m => m.ask && m.state !== 'failed').map(m => m.ask)), open = v.asks.filter(a => !a.answeredAt && !going.has(a.id)), key = JSON.stringify([v.lead.rescue, open.map(a => a.id)]); if (this.asked === key) return; this.asked = key; const old = new Map($$('.ask[data-q]', this.asks).map(e => [e.dataset.q, e]));
    const news = open.filter(a => !old.has(a.id)); settle(this.asks, [v.lead.rescue && rescue(this, v.lead.rescue), open.map(a => old.get(a.id) || question(this, a))]); if (news.length && this.painted && !this.app.calm) for (const a of news) $(`.ask[data-q="${a.id}"]`, this.asks)?.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
  }
  /** Everything you say goes through here. It stands on the page at once; the factory confirms it a moment later. */
  async send(text = '', { images = [], at, label, ask, option } = {}) {
    text = text.trim(); if (!text && !images.length) return false; const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, m = { id, at: Date.now(), text, state: 'sending', images, label, ask, extra: { images, at, label, ask, option } }; this.sent.push(m); this.chase = true; this.reading = null; this.pinned = true; this.paint(); this.questions(); this.composer.think(); this.down();
    try { await this.app.post('say', { text, images, at, ask, option, cid: id }); if (m.state === 'sending') m.state = 'going'; this.paint(); return true; } catch (e) { m.state = 'failed'; if (ask) { this.sent = this.sent.filter(x => x !== m); this.questions(); } this.paint(); this.app.toast(e.message, 'bad'); return false; }
  }
  /** What the ideas under the talk are made from. */
  context() { const l = this.last?.lead, v = this.v, my = v?.timeline.findLast(e => e.k === 'me'), late = my && l && my.at > l.at || this.sent.length; return { next: late ? [] : this.things.get(l?.key)?.next || [], text: late ? '' : l?.text || '', busy: v?.lead.state === 'thinking' }; }
  /** An answer the page gives by itself. One of a kind; asking again brings it down here. */
  card(kind) { this.cards = kind ? [...this.cards.filter(c => c.kind !== kind), { kind, at: Date.now() }] : []; this.chase = true; this.pinned = true; this.paint(); this.down(true); }

  /* hands */
  tap(e) {
    const q = s => e.target.closest?.(s); let x; if (x = q('[data-go]')) { e.preventDefault(); return this.app.go(x.dataset.go, x); }
    if (x = q('[data-about]')) return this.composer.point({ quote: x.dataset.about, label: x.dataset.about, task: x.closest('[data-task]')?.dataset.task }); if (x = q('[data-pic]')) { const l = $$('[data-pic]', x.closest('.words')).map(p => ({ file: p.dataset.pic, say: $('img', p)?.alt || '' })); return this.app.sheets.gallery(x.dataset.pic, l); }
    if (x = q('[data-sift]')) { const t = x.closest('.tbl'), want = x.dataset.sift; t.classList.toggle('open', !!want || t.dataset.all === '1'); $$('[data-sift]', t).forEach(b => b.setAttribute('aria-pressed', String(b === x))); $$('tbody tr', t).forEach(r => { r.hidden = !!want && r.dataset.is !== want; }); } if (x = q('[data-all]')) { const t = x.closest('.tbl'); t.dataset.all = '1'; t.classList.add('open'); x.hidden = true; return; }
    if (matchMedia('(hover:none)').matches && !q('button,a,input,summary,.tbl') && getSelection()?.isCollapsed !== false && (x = q('.t-lead'))) x.toggleAttribute('data-touched');
  }
  selected() {
    const s = getSelection(), t = s && !s.isCollapsed ? s.toString().trim() : '', at = s?.anchorNode?.parentElement; if (t.length < 3 || !at || !this.feed.contains(at) || !at.closest('.words')) { this.lift.hidden = true; return; } this.lifted = t.slice(0, 600); this.lift.hidden = false; const r = s.getRangeAt(0).getBoundingClientRect(), b = this.el.getBoundingClientRect(), w = this.lift.offsetWidth; this.lift.style.left = `${clamp(r.left + r.width / 2 - b.left - w / 2, 8, b.width - w - 8)}px`; this.lift.style.top = `${Math.max(6, r.top - b.top - 42)}px`;
  }
  peekAll() { this.peeks = !this.peeks; keep.set('peek', this.peeks ? '1' : '0'); for (const t of this.things.values()) if (t instanceof Ticket) { t.line._k = null; t.lively(this.v); } this.follow(); }
  resize(px) { this.px = px; this.el.style.setProperty('--talk', `${px}px`); }
  scale(d) { const i = clamp(SIZES.reduce((b, x, k) => Math.abs(x - this.px) < Math.abs(SIZES[b] - this.px) ? k : b, 0) + d, 0, SIZES.length - 1); this.resize(SIZES[i]); keep.set('talk', String(SIZES[i])); this.follow(); }
  widen(on) { this.app.widen(on); }
  sign(go, label, ltr) { const a = h('span', { html: this.signs.sign(go, label, esc) }).firstChild; if (ltr && a.nodeType === 1) a.dir = 'ltr'; return a; }
  hue(e) { e.style.setProperty('--c', `var(--${this.v?.team.find(m => m.role === 'lead')?.vendor || 'claude'})`); return e; }
  leadFace(size = 28) { return this.hue(face('lead', size)); }
}
const summary = groups => { const n = groups.flatMap(f => f.list), files = new Set(n.filter(s => s.k === 'read' && s.file).map(s => s.file)).size, runs = n.filter(s => ['run', 'script', 'net', 'git', 'db', 'install', 'build', 'serve', 'files', 'find', 'diff'].includes(s.k)).length, tests = n.filter(s => ['test', 'gate', 'check'].includes(s.k)).length, looks = n.filter(s => ['see', 'pic'].includes(s.k)).length, board = n.filter(s => s.k === 'board').length, hands = n.filter(s => s.k === 'hand').length; const l = [files && `${fa(files)} فایل خوند`, runs && `${fa(runs)} دستور اجرا کرد`, tests && `${fa(tests)} تست زد`, looks && `${fa(looks)} بار صفحه رو دید`, hands && `${fa(hands)} کار سپرد`].filter(Boolean); return h('span', (l.length ? l.slice(0, 2) : [`${fa(board || n.length)} کار روی تخته کرد`]).join(' · ')); };
