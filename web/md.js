// The lead's words. Markdown takes shape here: lists become boards, tables become something to filter, names of real things become signs that lead to them.
// Everything is escaped first, so nothing in a message can ever run.
import { fa } from './util.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LI = /^(\s*)(?:([-*•–])|([\d۰-۹٠-٩]{1,3})\s?[.)\-–])\s+(.*)$/, SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/, PIC = /!\[([^\]]*)\]\((?:files:([\w.-]+)|(data:image\/[a-z]+;base64,[\w+/=]+))\)/g;
const num = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), bare = s => String(s).replace(/\*\*|`|~~/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').trim();
const cells = l => { const t = l.trim(); return t.includes('|') ? t.replace(/^\||\|$/g, '').split('|').map(c => c.trim()) : null; };

/** The text in blocks: p, h, list, table, quote, pre, pics, line. `live`: it is still being written, so its end may be half of something. */
export function parse(text, live = false) {
  const L = String(text ?? '').replace(/\r/g, '').split('\n'), out = []; let i = 0, p = null; const flush = () => { if (p) out.push({ t: 'p', lines: p }); p = null; };
  while (i < L.length) {
    const l = L[i].trim(); let m; if (!l) { flush(); i++; continue; }
    if (m = l.match(/^```\s*(\S*)/)) { flush(); const code = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) code.push(L[i++]); i++; out.push({ t: 'pre', lang: m[1], code: code.join('\n') }); continue; }
    if (cells(l) && SEP.test(L[i + 1] || '') && (/-{2}/.test(L[i + 1]) || cells(L[i + 1])?.length === cells(l).length)) { flush(); const head = cells(l), rows = []; i += 2; while (i < L.length && cells(L[i])) { const last = i === L.length - 1; if (!last || !live || /\|\s*$/.test(L[i])) rows.push(cells(L[i])); i++; } out.push({ t: 'table', head, rows: rows.map(r => head.map((_, k) => r[k] ?? '')) }); continue; }
    if (live && l.startsWith('|') && i >= L.length - 2) { flush(); out.push({ t: 'wait' }); break; }
    if (m = l.match(/^#{1,6}\s+(.*)$/)) { flush(); out.push({ t: 'h', text: m[1].replace(/\s+#+$/, '') }); i++; continue; } if (/^([-*_])\1{2,}$/.test(l)) { flush(); out.push({ t: 'line' }); i++; continue; }
    if (/^>/.test(l)) { flush(); const q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, '')); out.push({ t: 'quote', text: q.join('\n') }); continue; }
    if (m = L[i].match(LI)) {
      flush(); const kind = m[2] ? 'ul' : 'ol', base = m[1].length, items = []; let gap = false;
      while (i < L.length) {
        const s = L[i], q = s.match(LI); if (!s.trim()) { const n = L.slice(i).find(x => x.trim()), r = n?.match(LI); if (!r || (r[2] ? 'ul' : 'ol') !== kind && r[1].length <= base + 1) break; gap = true; i++; continue; }
        if (q && q[1].length <= base + 1) { if ((q[2] ? 'ul' : 'ol') !== kind) break; const tick = q[4].match(/^\[([ xX✓✔])\]\s+(.*)$/); items.push({ no: q[3] ? num(q[3]) : null, tick: tick ? tick[1] !== ' ' : null, text: tick ? tick[2] : q[4], more: [], kids: [] }); } else if (q) items.at(-1).kids.push(q[4]); else if (/^\s{2,}\S/.test(s)) items.at(-1).more.push(s.trim()); else break; i++;
      }
      out.push({ t: kind, items, gap }); continue;
    }
    (p ||= []).push(l); i++;
  }
  flush(); return shape(out);
}
/** A title and what belongs to it become one thing; a line with only pictures becomes a picture. */
function shape(list) {
  const out = [], titled = b => b.t === 'h' ? b.text : b.t === 'p' && (/[:：]\**$/.test(b.lines.at(-1)) || /^\*\*[^*]+\*\*$/.test(b.lines.at(-1)) && b.lines.length === 1) && b.lines.at(-1).length < 90 ? b.lines.at(-1) : null;
  for (let i = 0; i < list.length; i++) {
    const b = list[i], n = list[i + 1], title = n && ['ol', 'ul', 'table'].includes(n.t) ? titled(b) : null;
    if (title) { if (b.t === 'p' && b.lines.length > 1) out.push({ t: 'p', lines: b.lines.slice(0, -1) }); out.push({ t: 'sect', title: bare(title).replace(/\s*[:：]\s*$/, ''), body: n }); i++; continue; }
    if (b.t === 'p') { const words = b.lines.filter(l => l.replace(PIC, '').trim()), pics = b.lines.flatMap(l => [...l.matchAll(PIC)].map(m => ({ alt: m[1], file: m[2] || m[3] }))); if (pics.length && !words.length) { const last = out.at(-1); if (last?.t === 'pics') last.list.push(...pics); else out.push({ t: 'pics', list: pics }); continue; } }
    out.push(b);
  } return out;
}

/* what a short remark says about how far something is */
const TONES = [['off', /شروع نشده|بعداً|بعدا |بعد از|خاموش|فعلاً نه|لازم نیست|کنار گذاشته/], ['bad', /ایراد|رد شد|خراب|خطا|گیر کرده|قطع|نشد|ناقص|\bfail|\bbroken/i], ['need', /منتظر|نوبت|توی صف|در صف|مونده|تصمیم|\bwaiting|\bnext|\bto ?do\b/i], ['go', /در حال|داره |الان|دستِ? ?(بازرس|سازنده|طراح|کارگر)|دارم |مشغول|\bin progress|\bbuilding/i], ['ok', /تموم|آماده|انجام شد|تحویل|قبول|درست شد|حل شد|روشنه|سبز|ثابت|\bdone|\bready|\bpass|^[✓✔✅]/i]];
export const toneOf = s => { const t = bare(s); if (!t || t.length > 34) return ''; if (/آماده نیست|تموم نشده|هنوز نه/.test(t)) return 'need'; return TONES.find(([, re]) => re.test(t))?.[0] || ''; };

/* Quick answers become buttons somewhere else; what he wrote between them has nothing left to divide. */
const BETWEEN = /(\]\(say:[^)\n]*\))[ \t]*(?:[·•|\/،,;–—-]+|یا)[ \t]*(?=\[[^\]\n]*\]\(say:|$)/gm;
/** Turns blocks into HTML. ctx: { signs, file(name), next: [], v } */
export class Ink {
  constructor(ctx = {}) { this.c = { next: [], used: new Set(), ...ctx }; }
  draw(text, live) { const list = parse((live ? this.whole(text) : text).replace(BETWEEN, '$1 '), live), html = list.map(b => this.block(b)).filter(Boolean); return html.join(''); }
  /** While the text still grows: close what is open, hide what is only half there. */
  whole(t) {
    t = t.replace(/!?\[[^\]\n]*(\](\([^)\n]*)?)?$/, m => /^!/.test(m) ? '' : m.replace(/^\[/, '').replace(/\](\([^)\n]*)?$/, '')); const line = t.slice(t.lastIndexOf('\n') + 1); if (/^\s*([-*•]|[\d۰-۹]{1,3}[.)]?|#{1,6}|>)\s*$/.test(line)) return t.slice(0, t.length - line.length);
    if ((line.match(/\*\*/g) || []).length % 2) t = /\*\*$/.test(t) ? t.slice(0, -2) : `${t.replace(/\*$/, '')}**`; else t = t.replace(/(^|[^*])\*$/, '$1'); if ((line.match(/`/g) || []).length % 2) t = /`$/.test(t) ? t.slice(0, -1) : `${t}\``; return t;
  }
  block(b) {
    switch (b.t) {
      case 'p': { const l = b.lines.map(x => this.inline(x)).filter(x => x.trim()); return l.length ? `<p>${l.join('<br>')}</p>` : ''; }
      case 'h': return `<h4>${this.inline(b.text)}</h4>`; case 'line': return '<hr>'; case 'wait': return '<div class="coming"><i></i><i></i><i></i></div>';
      case 'quote': return `<blockquote>${parse(b.text).map(x => this.block(x)).join('')}</blockquote>`; case 'pre': return `<pre dir="ltr"${b.code.split('\n').length > 9 ? ' class="long" tabindex="0"' : ''}><code>${esc(b.code)}</code></pre>`;
      case 'pics': return this.pics(b.list); case 'table': return this.table(b); case 'ol': case 'ul': return this.list(b);
      case 'sect': { const short = b.body.t !== 'table' && this.brief(b.body); return `<section class="sect${b.body.t === 'table' ? ' tabled' : short ? ' brief' : ''}"><h5><b>${this.plain(b.title)}</b><span class="tot"></span></h5>${this.block(b.body)}</section>`; }
      default: return '';
    }
  }
  /** Short lines are a board to look over; long ones are reading. */
  brief(b) { return b.items.length > 1 && b.items.every(x => bare(x.text).length <= 76 && !x.more.length && !x.kids.length); }
  list(b) {
    const short = this.brief(b), tick = b.items.some(x => x.tick !== null);
    return `<${b.t} class="${tick ? 'ticks' : b.t === 'ol' ? 'nums' : 'dots'}${short ? ' brief' : ''}">${b.items.map((x, i) => {
      let text = x.text, side = ''; const m = short && text.match(/^(.*\S)\s*[(（]([^()（）]{2,30})[)）]\s*$/); if (m) { text = m[1]; side = `<em class="tag ${toneOf(m[2])}">${this.plain(m[2])}</em>`; } this.row = { words: bare(text).length, hit: null };
      const inner = this.inline(text), hit = this.row.hit; this.row = null; const no = b.t === 'ol' ? fa(x.no || i + 1) : ''; return `<li${x.tick === null ? '' : ` class="${x.tick ? 'yes' : 'no'}"`}${hit ? ` data-task="${hit}"` : ''}><button type="button" class="n" data-about="${esc(bare(text).slice(0, 90))}" aria-label="دربارهٔ این بگو" title="دربارهٔ این بگو"><b>${no}</b></button><div class="w">${inner}${x.more.map(t => `<br>${this.inline(t)}`).join('')}${x.kids.length ? `<ul class="kids">${x.kids.map(k => `<li>${this.inline(k)}</li>`).join('')}</ul>` : ''}</div>${side}</li>`;
    }).join('')}</${b.t}>`;
  }
  /** On a narrow page every row is a small card, on a wide one it is a real table. A column with few different words becomes the filter. */
  table({ head, rows }) {
    const n = rows.length, col = k => rows.map(r => bare(r[k])), kinds = head.map((_, k) => new Set(col(k).filter(Boolean))), numeric = head.map((_, k) => k && n && col(k).filter(c => /^[\s\d۰-۹.,٫٬٪%+−\-/:$]+$/.test(c) || !c).length > n * .7), state = head.findIndex((t, k) => k && (/وضعیت|حالت|status|state/i.test(t) || n > 1 && col(k).filter(c => toneOf(c)).length > n * .6)), by = n >= 5 ? head.findIndex((_, k) => k && k !== state && !numeric[k] && kinds[k].size > 1 && kinds[k].size <= 5 && kinds[k].size <= n / 2 && [...kinds[k]].every(x => x.length <= 22)) : -1;
    const chips = by > 0 ? `<div class="sift" role="group" aria-label="${esc(bare(head[by]))}"><button type="button" data-sift="" aria-pressed="true">همه <small>${fa(n)}</small></button>${[...kinds[by]].map(x => `<button type="button" data-sift="${esc(x)}" aria-pressed="false">${this.plain(x)} <small>${fa(col(by).filter(y => y === x).length)}</small></button>`).join('')}</div>` : '';
    const row = (r, i) => { this.row = { words: bare(r[0]).length, hit: null }; const first = this.inline(r[0]), hit = this.row.hit; this.row = null; return `<tr${by > 0 ? ` data-is="${esc(bare(r[by]))}"` : ''}${hit ? ` data-task="${hit}"` : ''}${n > 9 && i >= 7 ? ' class="rest"' : ''}>${r.map((c, k) => k ? `<td data-h="${esc(bare(head[k]))}" class="${bare(c).startsWith(bare(head[k]).slice(0, 4)) ? 'self ' : ''}${k === state ? `st ${toneOf(c)}` : numeric[k] ? 'num' : k === by ? 'by' : ''}${bare(c) ? '' : ' none'}">${k === state ? `<em class="tag ${toneOf(c)}">${this.inline(c.replace(/\*\*/g, ''))}</em>` : this.inline(c)}</td>` : `<td class="key">${first}</td>`).join('')}</tr>`; };
    return `<div class="tbl${numeric.filter(Boolean).length > head.length / 2 ? ' figures' : ''}">${chips}<table><thead><tr>${head.map((x, k) => `<th${numeric[k] ? ' class="num"' : ''}>${this.inline(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>${n > 9 ? `<button type="button" class="all" data-all>${fa(n - 7)} تای دیگه</button>` : ''}</div>`;
  }
  pics(list) {
    const src = p => /^data:/.test(p.file) ? p.file : this.c.file?.(p.file) || '', one = (p, cls = '') => `<figure${cls}><button type="button" data-pic="${esc(p.file)}" aria-label="بزرگ ببین"><img src="${esc(src(p))}" alt="${esc(p.alt)}" loading="lazy"></button>${p.alt ? `<figcaption>${this.plain(p.alt)}</figcaption>` : ''}</figure>`;
    if (list.length === 2) { const [a, b] = list; return `<div class="versus" style="--at:50%"><img src="${esc(src(b))}" alt="${esc(b.alt)}"><div class="old"><img src="${esc(src(a))}" alt="${esc(a.alt)}"></div><span class="a">${this.plain(a.alt || 'قبل')}</span><span class="b">${this.plain(b.alt || 'بعد')}</span><i></i><input type="range" min="0" max="100" value="50" dir="ltr" aria-label="قبل و بعد رو مقایسه کن"></div>`; }
    return list.length === 1 ? one(list[0]) : `<div class="reel">${list.map(p => one(p)).join('')}</div>`;
  }
  /** A line of text: code, links, bold, pictures, colours, and signs in what is left. */
  inline(s) {
    const out = []; let at = 0; const re = /`([^`\n]+)`|!\[([^\]]*)\]\((?:files:([\w.-]+)|[^)]*)\)|\[([^\]]+)\]\(([^)]*)\)|\*\*([^*\n]+)\*\*|~~([^~\n]+)~~|(?<![\p{L}\p{N}*])\*([^*\s][^*\n]*)\*(?![\p{L}\p{N}*])|(https?:\/\/[^\s<>()]+[^\s<>().,،؛:!؟?])|(#[0-9a-fA-F]{6}\b)/gu;
    for (const m of s.matchAll(re)) {
      out.push(this.plain(s.slice(at, m.index))); at = m.index + m[0].length;
      if (m[1] !== undefined) out.push(this.code(m[1])); else if (m[2] !== undefined) { if (m[3]) out.push(this.pics([{ alt: m[2], file: m[3] }])); } else if (m[4] !== undefined) out.push(this.link(m[4], m[5])); else if (m[6] !== undefined) out.push(`<b>${this.inline(m[6])}</b>`); else if (m[7] !== undefined) out.push(`<s>${this.plain(m[7])}</s>`); else if (m[8] !== undefined) out.push(`<i>${this.plain(m[8])}</i>`); else if (m[9]) out.push(this.web(m[9], m[9].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), true)); else if (m[10]) out.push(`<span class="hue" dir="ltr"><i style="background:${m[10]}"></i>${m[10]}</span>`);
    } out.push(this.plain(s.slice(at))); return out.join('');
  }
  plain(s) { return s ? this.c.signs ? this.c.signs.mark(s, esc, this) : esc(s) : ''; }
  code(t) { const go = this.c.signs?.fileOf(t); return go ? `<a class="sign of-file" role="button" tabindex="0" data-go="${esc(go)}" dir="ltr">${esc(t)}</a>` : `<code dir="ltr">${esc(t)}</code>`; }
  web(url, label, raw) { return `<a class="web" href="${esc(url)}" target="_blank" rel="noopener"${raw ? ' dir="ltr"' : ''}>${raw ? esc(label) : this.plain(label)}</a>`; }
  link(label, to) {
    if (/^say:/.test(to)) { this.c.next.push({ label: bare(label), text: to.slice(4).trim() || bare(label) }); return ''; } if (/^live:/.test(to)) return this.sign('result', label); if (/^do:/.test(to)) return this.sign(to.slice(3).trim(), label);
    return /^https?:\/\//.test(to) ? this.web(to, label) : this.plain(label);
  }
  sign(go, label) { return this.c.signs ? this.c.signs.sign(go, bare(label), esc, this) : esc(bare(label)); }
}
/** Words only, for a one-line summary. */
export const gist = (text, n = 90) => { const b = parse(text).find(x => x.t === 'p' || x.t === 'sect' || x.t === 'h'), t = bare(b?.lines?.join(' ') || b?.title || b?.text || text).replace(/\s+/g, ' '); return t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, '')}…` : t; };

/** Make the page look like the wanted HTML and touch only what is different, so a growing text neither flickers nor loses what the user holds. */
export function morph(el, want, fresh) {
  const x = [...el.childNodes], y = [...want.childNodes];
  y.forEach((n, i) => {
    const o = x[i]; if (!o) { el.append(n); fresh?.(n); return; } if (o.isEqualNode(n)) return; if (o.nodeType === 3 && n.nodeType === 3) { o.data = n.data; return; }
    if (o.nodeType === 1 && o.nodeName === n.nodeName && o.className === n.className && (o.dataset.go || '') === (n.dataset.go || '')) { if (n.dataset.keep) return; if (n.dataset.is !== undefined) o.dataset.is = n.dataset.is; morph(o, n, fresh); } else { o.replaceWith(n); fresh?.(n); }
  }); x.slice(y.length).forEach(n => n.remove());
}
export { bare };
