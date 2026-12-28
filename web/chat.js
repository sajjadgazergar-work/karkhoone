// The conversation with the lead: his words, the cards he puts down, and what the team did in between.
import { face } from './cast.js';
import { $, clock, fa, h, icon, lat, md, part, span } from './util.js';
import { compare, headline, told, teamWords, who } from './words.js';

const QUIET = new Set(['start', 'send', 'check', 'gate', 'verdict', 'back', 'report', 'drop', 'live', 'finish', 'save', 'release', 'power', 'again']);
export class Chat {
  constructor(app) {
    this.app = app; this.open = new Set(); this.pics = [];
    this.feed = h('div.feed', { role: 'log', 'aria-label': 'گفتگو با سرتیم', tabIndex: 0 }); this.asks = h('div.asks'); this.hints = h('div.hints'); this.thumbs = h('div.thumbs'); this.now = h('div.now', { 'aria-live': 'polite' }); this.fresh = h('button.fresh', { type: 'button', hidden: true, onclick: () => this.down(true) }, icon('down', 15), 'پیام تازه');
    this.box = h('textarea', { rows: 1, placeholder: 'به سرتیم بگو چی می‌خوای…', 'aria-label': 'پیام به سرتیم', oninput: () => this.grow(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.send(); } }, onpaste: e => this.take([...e.clipboardData.files], e) });
    this.pick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { this.take([...this.pick.files]); this.pick.value = ''; } }); this.go = h('button.launch', { type: 'submit', 'aria-label': 'بفرست', disabled: true }, icon('send', 19));
    this.form = h('form.say', { onsubmit: e => { e.preventDefault(); this.send(); } }, this.thumbs, h('div.row', h('button.quiet', { type: 'button', 'aria-label': 'عکس بفرست', title: 'عکس بفرست (یا همین‌جا پیست کن)', onclick: () => this.pick.click() }, icon('photo', 20)), this.box, this.go), this.pick);
    this.el = h('section.talk', { 'aria-label': 'سرتیم' }, h('div.feedbox', this.feed, this.fresh), this.asks, h('div.foot', this.now, this.hints, this.form)); this.pinned = true;
    this.feed.addEventListener('scroll', () => { this.pinned = this.atEnd(); if (this.pinned) this.fresh.hidden = true; }, { passive: true }); const hold = () => { if (this.pinned) this.down(); }; this.feed.addEventListener('load', hold, true); new ResizeObserver(hold).observe(this.feed);
    this.feed.addEventListener('click', e => { if (e.target.closest('[data-live]')) this.app.result(); });
    this.el.addEventListener('dragover', e => { e.preventDefault(); this.form.classList.add('aim'); }); this.el.addEventListener('dragleave', () => this.form.classList.remove('aim')); this.el.addEventListener('drop', e => { e.preventDefault(); this.form.classList.remove('aim'); this.take([...e.dataTransfer.files]); });
  }
  atEnd() { const f = this.feed; return f.scrollHeight - f.scrollTop - f.clientHeight < 70; }
  down(soft) { this.feed.scrollTo({ top: this.feed.scrollHeight, behavior: soft && !this.app.calm ? 'smooth' : 'auto' }); this.fresh.hidden = true; }
  grow() { const b = this.box; b.style.height = 'auto'; b.style.height = `${Math.min(168, b.scrollHeight)}px`; this.go.disabled = !b.value.trim() && !this.pics.length; }
  fill(text) { this.box.value = text; this.grow(); this.box.focus(); this.box.setSelectionRange(text.length, text.length); }
  take(files, e) { const p = files.filter(f => f.type.startsWith('image/')); if (!p.length) return; e?.preventDefault(); for (const f of p.slice(0, 4 - this.pics.length)) { const r = new FileReader(); r.onload = () => { this.pics.push(r.result); this.drawPics(); }; r.readAsDataURL(f); } }
  drawPics() { this.thumbs.replaceChildren(...this.pics.map((p, i) => h('button', { type: 'button', 'aria-label': 'برداشتن عکس', onclick: () => { this.pics.splice(i, 1); this.drawPics(); } }, h('img', { src: p, alt: '' }), icon('x', 13)))); this.grow(); }
  async send(text = this.box.value.trim(), extra = {}) {
    if (!text && !this.pics.length || this.busy) return; const own = text === this.box.value.trim(), pics = this.pics; this.busy = true; if (own) { this.box.value = ''; this.pics = []; this.drawPics(); } this.stick = true;
    try { await this.app.post('say', { text, images: own ? pics : [], ...extra }); } catch (e) { if (own) { this.box.value = text; this.pics = pics; this.drawPics(); } this.app.toast(e.message, 'bad'); } finally { this.busy = false; }
  }

  sync(v) {
    this.v = v; const end = this.pinned || this.stick || this.id !== v.project.id, before = this.count; if (this.id !== v.project.id) { this.id = v.project.id; this.feed.replaceChildren(); this.rows = new Map(); this.open.clear(); }
    const list = this.group(v), keep = new Set(); let prev = null;
    for (const [i, x] of list.entries()) { const key = x.key; keep.add(key); let row = this.rows.get(key); if (!row) { row = h('div.item'); this.rows.set(key, row); } row.className = `item ${x.k}${x.first ? ' first' : ''}`; part(row, [x, this.open.has(key), x.k === 'team' && x.last && v.canUndo, x.k === 'ask' && v.asks.find(a => a.id === x.ask), x.k === 'plan' && x.last && Object.values(v.tasks).map(t => t.status + t.title), x.k === 'done' && x.last && !!v.live], () => this.draw(x, v)); if (prev ? prev.nextSibling !== row : this.feed.firstChild !== row) prev ? prev.after(row) : this.feed.prepend(row); prev = row; }
    for (const [k, r] of this.rows) if (!keep.has(k)) { r.remove(); this.rows.delete(k); }
    this.count = list.length; part(this.asks, [v.lead.rescue, v.asks.filter(a => !a.answeredAt)], ([r, qs]) => [r && this.rescue(r), qs.map(q => this.ask(q))]); this.pulse(v); part(this.hints, this.ideas(v), l => l.map(([t, send]) => h('button', { type: 'button', onclick: () => send ? this.send(t) : this.fill(t) }, t)));
    if (end) { this.down(); this.stick = false; } else if (before < this.count) this.fresh.hidden = false;
    this.box.placeholder = v.lead.state === 'thinking' ? 'بنویس؛ این قدم که تموم بشه می‌خونه…' : 'به سرتیم بگو چی می‌خوای…';
  }
  pulse(v) {
    const s = v.lead.state, early = !v.milestones.length && !v.asks.length && !v.card.goal; part(this.now, [s, v.paused, early, v.team.filter(m => m.busy).length], () => s === 'thinking' ? [this.hue(h('span.dots', h('i'), h('i'), h('i'))), h('span', !early ? 'سرتیم داره فکر می‌کنه' : v.project.mode === 'start' ? 'سرتیم داره نقشه می‌کشه؛ بار اول یکی دو دقیقه طول می‌کشه' : 'سرتیم داره پروژه‌ت رو می‌خونه؛ بار اول چند دقیقه طول می‌کشه'), h('time')] : s === 'stuck' ? null : v.team.some(m => m.busy) ? h('span', 'تیم مشغوله، ولی سرتیم همین حالا جواب می‌ده.') : null); this.tick();
  }
  tick() { const t = $('time', this.now); if (t && this.v?.lead.at) t.textContent = span(Date.now() - this.v.lead.at); }
  ideas(v) {
    const tasks = Object.values(v.tasks), open = v.asks.some(a => !a.answeredAt); if (open || v.lead.state === 'thinking') return []; if (v.paused) return [['چرا نگه داشتیم؟ الان کجاییم؟', true]]; if (tasks.some(t => t.alone)) return [['چرا کار وایساده؟', true]];
    if (!tasks.length) return [['خودت تصمیم بگیر و شروع کن', true], ['اول یه نسخهٔ خیلی ساده بساز', true]]; const left = tasks.filter(t => t.status === 'todo').length;
    return [left && !v.team.some(m => m.busy) ? ['برو سراغ بعدی', true] : ['الان کجاییم؟', true], ['یه ایراد دیدم: ', false], ['یه چیز تازه می‌خوام: ', false], left ? ['تیم رو سریع‌تر کن', true] : ['تا انتشار چی مونده؟', true]];
  }
  group(v) {
    const out = [], n = v.timeline, lastPlan = n.findLast(e => e.k === 'plan')?.n, lastTeam = n.findLast(e => e.k === 'team')?.n, lastDone = n.findLast(e => e.k === 'done')?.n, sent = new Set(v.asks.filter(a => a.answeredAt).map(a => a.answer)); let pack = null, side = null;
    for (const [i, e] of n.entries()) {
      if (QUIET.has(e.k)) { if (!pack) { pack = { k: 'pack', key: `p${e.n}`, list: [] }; out.push(pack); } pack.list.push(e); side = null; continue; } pack = null;
      const x = { ...e, key: e.n ? `e${e.n}` : `${e.k}${e.run || ''}${e.at}` }; if (e.k === 'plan') x.last = e.n === lastPlan; if (e.k === 'team') x.last = e.n === lastTeam; if (e.k === 'done') x.last = e.n === lastDone; x.first = ['me', 'lead'].includes(e.k) && side !== e.k; side = ['me', 'lead'].includes(e.k) ? e.k : null; out.push(x);
    } return out;
  }
  draw(x, v) {
    const app = this.app;
    switch (x.k) {
      case 'me': return h('div.mine', h('p', x.text), x.waiting && h('small', v.lead.state === 'thinking' ? 'توی صف؛ بعد از این قدم می‌خونه' : 'داره می‌ره…'));
      case 'lead': return [x.first && h('div.by', this.leadFace(), h('b', 'سرتیم'), h('time', clock(x.at))), h('div.words', { html: md(x.text, n => app.file(n)) })];
      case 'pack': { const l = x.list, open = this.open.has(x.key), last = l.at(-1), line = e => h('li', { class: e.k === 'back' || e.ok === false || e.failed ? 'bad' : e.ok ? 'ok' : '' }, h('time', clock(e.at)), h('span', told(e, v)), e.k === 'report' && e.text && h('button.link', { type: 'button', onclick: () => app.report(e) }, 'متن گزارش'), e.k === 'live' && h('button.link', { type: 'button', onclick: () => app.result() }, 'ببینش')); return h('ul.happened', open || l.length < 3 ? l.map(line) : [h('li.fold', h('button.link', { type: 'button', onclick: () => { this.open.add(x.key); this.sync(this.v); } }, `${fa(l.length - 1)} اتفاق دیگه`)), line(last)]); }
      case 'plan': return x.last && v.milestones.length ? h('div.card.plan', h('header', icon('flag'), h('b', x.first ? 'نقشهٔ راه' : 'نقشهٔ تازه'), h('span', `${fa(Object.values(v.tasks).filter(t => t.status !== 'dropped').length)} کار`)), h('ol', v.milestones.map(m => h('li', h('b', m.title), m.why && h('p', m.why), h('div', m.tasks.map(id => v.tasks[id]).filter(Boolean).map(t => h('button', { type: 'button', class: t.status, onclick: () => app.task(t.id) }, t.title))))))) : h('p.aside', told(x, v));
      case 'ask': { const a = v.asks.find(q => q.id === x.ask); return a?.answeredAt ? h('p.aside', a.answer === null ? 'سرتیم سؤالش رو پس گرفت: ' : 'سؤال: ', a.q) : null; }
      case 'show': return h('figure.card.shot', x.file ? h('button', { type: 'button', 'aria-label': 'بزرگ ببین', onclick: () => app.gallery(x.file) }, /\.(mp4|webm)$/.test(x.file) ? h('video', { src: app.file(x.file), muted: true, preload: 'metadata' }) : h('img', { src: app.file(x.file), alt: x.say, loading: 'lazy' })) : null, h('figcaption', x.say, x.url && h('a.link', { href: x.url, target: '_blank', rel: 'noopener' }, 'بازش کن')));
      case 'team': return h('div.card.team', h('span.dot', icon(x.by === 'user' ? 'plug' : 'team', 16)), h('div', h('b', teamWords(x)), x.why && h('p', x.why)), x.last && v.canUndo && x.op !== 'undo' && h('button.small', { type: 'button', onclick: () => app.team({ op: 'teamUndo' }) }, icon('undo', 14), 'برگردون'));
      case 'done': return h('div.card.done', h('span.dot', icon('check', 17)), h('div', h('b', x.say), h('p', x.title, x.checker ? ` · ${who(v, x.checker)} هم امتحانش کرد` : ''), x.gap && h('p.gap', `بدونِ بررسیِ کامل: ${x.gap}`), x.milestone && h('p.mile', icon('flag', 14), `مرحلهٔ «${x.milestone}» تموم شد`)), h('div.acts', x.last && v.live && h('button.small.try', { type: 'button', onclick: () => app.result() }, 'امتحانش کن'), h('button.small', { type: 'button', onclick: () => app.task(x.task) }, 'مدرک‌ها')));
      case 'block': return h('div.card.block', h('span.dot', icon('clock', 16)), h('div', h('b', x.title), h('p', x.why))); default: return h('p.aside', told(x, v));
    }
  }
  /** The lead can't answer: say why, and offer what really helps. */
  rescue(r) {
    const app = this.app, C = app.cat, name = v => C.VENDORS[v].name, box = h('div.ask.rescue', h('header', this.leadFace(), h('span', 'سرتیم نمی‌تونه جواب بده')), h('b', r.kind === 'limit' ? `سهمیهٔ ${r.account ? lat(r.account) : name(r.vendor)} تموم شده.` : r.text), h('p', r.kind === 'limit' ? (r.wakeAt ? `ساعت ${clock(r.wakeAt)} پر می‌شه و خودم بیدارش می‌کنم. اگه نمی‌خوای صبر کنی:` : 'وقتی پر بشه خودم بیدارش می‌کنم.') : r.kind === 'held' ? 'چیزی از پروژه گم نشده. نقشه، فایل‌ها و گفتگو سر جاشونه.' : r.kind === 'other' ? 'فایل‌ها سالمن. معمولاً با یه بار دیگه درست می‌شه.' : r.kind === 'model' ? 'شاید پلنِ این حساب این مغز رو نداره. نقشه و فایل‌ها سر جاشونه.' : ''),
      h('div.opts', r.ways.map(w => w.do === 'brain' ? h('button', { type: 'button', onclick: e => app.sheets.run(e.currentTarget, () => app.team({ op: 'teamSet', member: 'lead', model: w.model, effort: w.effort }).then(() => app.toast(`سرتیم با مغزِ ${name(w.vendor)} برمی‌گرده.`, 'ok')), false) }, h('b', w.vendor === r.vendor ? `با ${lat(C.MODELS[w.model].name)} ادامه بده` : `با مغزِ ${name(w.vendor)} ادامه بده`), h('span', w.vendor === r.vendor ? 'همون سرتیم و همون نقشه' : `همون سرتیم و همون نقشه، با ${lat(C.MODELS[w.model].name)}`)) : w.do === 'move' ? h('button', { type: 'button', onclick: e => app.sheets.run(e.currentTarget, () => app.post('move', { account: w.account }).then(() => app.toast(`سرتیم با ${lat(w.name)} برمی‌گرده.`, 'ok')), false) }, h('b', `با ${lat(w.name)} ادامه بده`), h('span', `یه حسابِ دیگهٔ ${name(w.vendor)}؛ همون مغز و همون گفتگو`)) : h('button', { type: 'button', onclick: e => app.sheets.unit(w.vendor, e.currentTarget) }, h('b', w.vendor === r.vendor ? `یه حسابِ دیگهٔ ${name(w.vendor)} روشن کن` : `${name(w.vendor)} رو روشن کن`), h('span', `${fa(w.n)} حسابِ خاموش داری`))), ['other', 'signin', 'limit', 'off', 'missing', 'old', 'gone', 'model'].includes(r.kind) && h('button', { type: 'button', onclick: e => app.sheets.run(e.currentTarget, () => app.post('wake'), false) }, h('b', 'دوباره امتحان کن')), r.link && h('a', { href: r.link, target: '_blank', rel: 'noopener' }, h('b', 'ببین چرا متوقف شده'), h('span', 'صفحهٔ خودِ شرکت؛ از همون‌جا می‌شه اعتراض کرد')))); return box;
  }
  hue(e) { e.style.setProperty('--c', `var(--${this.v?.team.find(m => m.role === 'lead')?.vendor || 'claude'})`); return e; }
  leadFace() { return this.hue(face('lead', 26)); }
  ask(q) {
    const grow = () => { reply.style.height = 'auto'; reply.style.height = `${Math.min(160, reply.scrollHeight + 2)}px`; }, reply = h('textarea', { rows: 1, placeholder: q.options.length ? 'یا خودت بنویس…' : 'جوابت رو بنویس…', 'aria-label': 'جواب', maxLength: 8000, oninput: () => grow(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); reply.form.requestSubmit(); } } }), go = (text, option) => { box.classList.add('sent'); this.send(text, { ask: q.id, option }).finally(() => box.classList.remove('sent')); };
    const RISK = { publish: 'بقیه می‌بیننش', spend: 'پول خرج می‌شه', delete: 'شاید برنگرده', contact: 'به یکی پیام می‌ره', access: 'دسترسی عوض می‌شه' }, box = h('div', { class: `ask ${q.kind}` }, h('header', this.leadFace(), h('span', q.kind === 'approval' ? 'اجازه می‌خواد' : 'سؤال داره'), q.risk && h('em', RISK[q.risk])), h('b', q.q), q.why && h('p', q.why),
      q.options.length > 0 && h('div.opts', q.options.map((o, i) => h('button', { type: 'button', class: q.best === i + 1 ? 'best' : '', onclick: () => go(o.label, i + 1) }, h('b', o.label), o.hint && h('span', o.hint), q.best === i + 1 && h('em', 'پیشنهاد سرتیم')))), h('form', { onsubmit: e => { e.preventDefault(); if (reply.value.trim()) go(reply.value.trim()); } }, reply, h('button.quiet', { type: 'submit', 'aria-label': 'بفرست' }, icon('send', 17)))); return box;
  }
}
