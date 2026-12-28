// Where you write. Enter always goes to the lead. Beside it stand quicker ways: an order the page understands, the name of a piece, what you are pointing at.
import { ideas, plain, reads } from './smart.js';
import { h, icon, keep, part } from './util.js';
import { portrait } from './live.js';
import { STATUS } from './words.js';

export class Composer {
  constructor(chat) {
    const app = chat.app; Object.assign(this, { chat, app, pics: [], about: null, list: [], at: 0 });
    this.strip = h('div.hints', { 'aria-label': 'پیشنهادها' }); this.thumbs = h('div.thumbs'); this.tag = h('div.about', { hidden: true }); this.names = h('div.names', { role: 'listbox', 'aria-label': 'اسم‌ها', hidden: true });
    this.box = h('textarea', { rows: 1, enterKeyHint: 'send', placeholder: 'به سرتیم بگو چی می‌خوای…', 'aria-label': 'پیام به سرتیم', oninput: () => { this.grow(); this.think(); this.offer(); }, onkeydown: e => this.key(e), onpaste: e => this.take([...e.clipboardData.files], e), onblur: () => setTimeout(() => { this.names.hidden = true; }, 160), onclick: () => this.offer() });
    this.pick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { this.take([...this.pick.files]); this.pick.value = ''; } }); this.go = h('button.launch', { type: 'submit', 'aria-label': 'بفرست', disabled: true }, icon('send', 19));
    this.form = h('form.say', { onsubmit: e => { e.preventDefault(); this.send(); }, onclick: e => { if (e.target === this.form || e.target.classList.contains('tools1')) this.box.focus(); } }, this.tag, this.thumbs, this.box, h('div.tools1', h('button.quiet', { type: 'button', 'aria-label': 'عکس بفرست', title: 'عکس بفرست (یا همین‌جا پیست کن)', onclick: () => this.pick.click() }, icon('photo', 19)), h('button.quiet', { type: 'button', 'aria-label': 'اسمِ یه کار یا یه عضو رو بیار', title: 'اسمِ یه کار یا یه عضو رو بیار (@)', onpointerdown: e => e.preventDefault(), onclick: () => this.call() }, icon('at', 18)), h('span.gap'), this.go), this.pick);
    this.el = h('div.foot', this.strip, this.names, this.form);
    this.aim = on => this.form.classList.toggle('aim', on);
  }
  drops(el) { el.addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); this.aim(true); }); el.addEventListener('dragleave', () => this.aim(false)); el.addEventListener('drop', e => { this.aim(false); if (e.dataTransfer.files.length) { e.preventDefault(); this.take([...e.dataTransfer.files]); } }); }

  /* what is in the box */
  enter(id) { this.id = id; this.pics = []; this.point(null); this.drawPics(); this.box.value = keep.get(`draft.${id}`) || ''; this.grow(); this.think(); }
  grow() { const b = this.box; b.style.height = 'auto'; b.style.height = `${Math.min(200, b.scrollHeight)}px`; this.go.disabled = !b.value.trim() && !this.pics.length; clearTimeout(this.soon); this.soon = setTimeout(() => this.id && keep.set(`draft.${this.id}`, b.value.trim() ? b.value : null), 400); }
  fill(text) { this.box.value = text; this.grow(); this.think(); this.box.focus(); this.box.setSelectionRange(text.length, text.length); }
  take(files, e) { const p = files.filter(f => f.type.startsWith('image/')); if (!p.length) return; e?.preventDefault(); for (const f of p.slice(0, 4 - this.pics.length)) { const r = new FileReader(); r.onload = () => { this.pics.push(r.result); this.drawPics(); }; r.readAsDataURL(f); } if (p.length > 4 - this.pics.length) this.app.toast('هر بار تا چهار تا عکس.'); }
  drawPics() { this.thumbs.replaceChildren(...this.pics.map((p, i) => h('button', { type: 'button', 'aria-label': 'برداشتن عکس', onclick: () => { this.pics.splice(i, 1); this.drawPics(); } }, h('img', { src: p, alt: '' }), icon('x', 13)))); this.grow(); }
  /** What the next message is about: a line of his, a piece, a file. */
  point(about) { this.about = about; this.tag.hidden = !about; this.tag.replaceChildren(...(about ? [icon('chat', 14), h('span', h('small', 'دربارهٔ '), about.label || about.quote), h('button.quiet', { type: 'button', 'aria-label': 'بی‌خیالِ این', onclick: () => { this.point(null); this.box.focus(); } }, icon('x', 14))] : [])); if (about) this.box.focus(); }
  key(e) {
    if (!this.names.hidden && this.list.length) { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); this.at = (this.at + d + this.list.length) % this.list.length; return this.shown(); } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return this.put(this.list[this.at]); } if (e.key === 'Escape') { e.preventDefault(); this.names.hidden = true; return; } }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.send(); } else if (e.key === 'ArrowUp' && !this.box.value) { const last = this.app.v?.timeline.findLast(x => x.k === 'me')?.text; if (last) { e.preventDefault(); this.fill(last); } } else if (e.key === 'Escape') this.about ? this.point(null) : this.box.blur();
  }
  async send(text = this.box.value.trim()) {
    const own = text === this.box.value.trim(), pics = own ? this.pics : [], about = own ? this.about : null; if (!text && !pics.length) return; if (own) { this.box.value = ''; this.pics = []; this.drawPics(); this.point(null); keep.set(`draft.${this.id}`, null); this.think(); }
    return this.chat.send(text, { images: pics, at: about && { task: about.task, quote: about.quote, code: about.code, result: about.result, show: !!about.task }, label: about?.label || about?.quote });
  }

  /* names: @ */
  call() { const b = this.box, at = b.selectionStart, pre = b.value.slice(0, at); b.setRangeText(`${pre && !/\s$/.test(pre) ? ' ' : ''}@`, at, b.selectionEnd, 'end'); this.grow(); b.focus(); this.offer(); }
  offer() {
    const v = this.app.v, m = this.box.value.slice(0, this.box.selectionStart).match(/(?:^|[\s(«])@([^@\n]{0,30})$/); if (!m || !v) { this.names.hidden = true; return; } const want = plain(m[1]), order = { building: 0, checking: 0, blocked: 1, todo: 2, done: 3 };
    const all = [...Object.values(v.tasks).filter(t => t.status !== 'dropped').sort((a, b) => order[a.status] - order[b.status] || (b.doneAt || 0) - (a.doneAt || 0)).map(t => ({ name: t.title, put: `«${t.title}»`, note: STATUS[t.status], s: t.status, kind: 'task' })), ...v.team.filter(x => x.id !== 'lead').map(x => ({ name: x.name, put: x.name, note: x.busy ? `سرِ «${x.busy.title}»` : x.state === 'on' ? 'آماده' : 'استراحت', id: x.id, kind: 'member' })), ...(want ? Object.values(v.power || {}).flat().map(a => ({ name: a.name, put: a.name, note: 'حساب', kind: 'account' })) : [])];
    this.list = all.filter(x => !want || plain(x.name).includes(want)).sort((a, b) => Number(plain(b.name).startsWith(want)) - Number(plain(a.name).startsWith(want))).slice(0, 7); this.from = this.box.selectionStart - m[1].length - 1; this.at = 0; this.names.hidden = !this.list.length; this.shown();
  }
  shown() { this.names.replaceChildren(...this.list.map((x, i) => h('button', { type: 'button', role: 'option', 'aria-selected': String(i === this.at), onpointerdown: e => { e.preventDefault(); this.put(x); } }, x.kind === 'member' ? portrait(this.app.v, x.id, 22) : h('i', { class: `cube1 of-${x.kind} ${x.s || ''}` }), h('b', x.name), h('small', x.note)))); }
  put(x) { const b = this.box; b.setRangeText(`${x.put} `, this.from, b.selectionStart, 'end'); this.names.hidden = true; this.grow(); this.think(); b.focus(); }

  /* the strip above: while you write, what can be done at once; otherwise what you could say next */
  think() {
    const v = this.app.v; if (!v) return; const text = this.box.value.trim(), now = text ? reads(text, this.app) : [], list = text ? [] : ideas(v, this.chat.context());
    part(this.strip, [now.map(x => [x.label, x.c]), list], () => [now.map(x => h('button.quick', { type: 'button', style: x.c ? { '--c': `var(--${x.c})` } : {}, title: 'همین الان، بدونِ سرتیم', onpointerdown: e => e.preventDefault(), onclick: () => { this.box.value = ''; this.grow(); this.think(); x.run(); } }, icon(x.icon, 15), x.label)), list.map(x => h('button', { type: 'button', class: x.own ? 'own' : '', onclick: () => x.send ? this.chat.send(x.text) : this.fill(x.text) }, x.label))]);
  }
  sync(v) { this.box.placeholder = v.lead.state === 'thinking' ? 'بنویس؛ این قدم که تموم بشه می‌خونه…' : v.team.some(m => m.busy) ? 'تیم مشغوله، ولی سرتیم گوش می‌ده…' : 'به سرتیم بگو چی می‌خوای…'; this.think(); }
}
