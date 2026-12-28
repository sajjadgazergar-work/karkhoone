// Small helpers shared by every part of the page.
export const NS = 'http://www.w3.org/2000/svg';
export const $ = (q, root = document) => root.querySelector(q);
export const $$ = (q, root = document) => [...root.querySelectorAll(q)];
/** h('button.main#go', { onclick, disabled }, 'متن', child…) */
export function h(tag, props, ...kids) {
  const [, name, rest] = tag.match(/^([\w-]*)(.*)$/), e = document.createElement(name || 'div');
  for (const [, t, v] of rest.matchAll(/([.#])([\w-]+)/g)) t === '.' ? e.classList.add(v) : e.id = v;
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') for (const p in v) e.style.setProperty(p, v[p]); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list' && !k.includes('-')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false).map(x => x.nodeType ? x : String(x))); return e;
}
export function g(tag, attrs, parent, html) { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; if (parent) parent.append(e); return e; }
export const icon = (name, size = 18) => { const e = g('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'ico', 'aria-hidden': 'true' }); e.innerHTML = ICONS[name] || ''; return e; };
const ICONS = {
  send: '<path d="M20 12H5M11 5l-7 7 7 7"/>', pause: '<path d="M9 5v14M15 5v14"/>', play: '<path d="M7 5l11 7-11 7z"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', undo: '<path d="M9 7H4V2M4.5 7a9 9 0 1 1-.6 8"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.6"/><path d="M4 17l5-4 3.5 2.5L16 12l5 4.5"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/>', moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>', flag: '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>', list: '<path d="M4 6h10M4 12h16M4 18h13"/>', team: '<circle cx="8" cy="9" r="3.2"/><circle cx="16.5" cy="10" r="2.6"/><path d="M2.5 19c.6-3.3 2.6-5 5.5-5s4.9 1.7 5.5 5M15 14.6c3-.4 5.2 1.200 6 4.400"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.300 2"/>', save: '<path d="M5 4h11l3 3v13H5zM8.500 4v5h6V4M8 20v-6h8v6"/>', card: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><path d="M7.500 9.500h5M7.500 13h9M7.500 16h6"/>', out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 19V7.500A1.500 1.500 0 0 1 5 6h5"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', chat: '<path d="M4 5h16v11H9.500L5 20v-4H4z"/>', factory: '<path d="M3 20V10l6 4v-4l6 4V5h4l1 15z"/>', down: '<path d="M6 9l6 6 6-6"/>', spark: '<path d="M12 3l1.800 5.700L19.500 10.500l-5.700 1.800L12 18l-1.800-5.700L4.500 10.500l5.700-1.800z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', brain: '<path d="M12 5a3 3 0 0 0-5.500 1.500A3.200 3.200 0 0 0 5 12a3.200 3.200 0 0 0 2 5.500A3 3 0 0 0 12 19zM12 5a3 3 0 0 1 5.500 1.500A3.200 3.200 0 0 1 19 12a3.200 3.200 0 0 1-2 5.500A3 3 0 0 1 12 19z"/>', drop: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
};
const FA = '۰۱۲۳۴۵۶۷۸۹';
export const fa = (n, d) => (d === undefined ? String(n) : Number(n).toFixed(d)).replace('.', '٫').replace(/\d/g, x => FA[x]);
export const lat = s => `\u2068${s}\u2069`; // keeps Latin names in one piece inside Farsi text
export const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
export const clock = t => { const d = new Date(t); return fa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`); };
export function span(ms) { const s = Math.max(0, Math.round(ms / 1000)); if (s < 60) return `${fa(s)} ثانیه`; const m = Math.round(s / 60); if (m < 60) return `${fa(m)} دقیقه`; const hr = Math.floor(m / 60); return hr < 24 ? `${fa(hr)} ساعت${m % 60 && hr < 5 ? ` و ${fa(m % 60)} دقیقه` : ''}` : `${fa(Math.round(hr / 24))} روز`; }
export const ago = (t, now = Date.now()) => { const d = now - t; return d < 45_000 ? 'همین الان' : d < 7 * 864e5 ? `${span(d)} پیش` : new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' }).format(t); };
export function until(t, now = Date.now()) { const d = Date.parse(t) - now; return d <= 0 ? 'همین حالا پر می‌شه' : `${span(d)} دیگه پر می‌شه`; }
/** Re-draw a part only when its data changed, so typing, focus and scroll survive live updates. */
export function part(el, data, draw) { const k = JSON.stringify(data); if (el._k === k) return false; el._k = k; el.replaceChildren(...[draw(data)].flat(9).filter(Boolean)); return true; }
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inline = (s, file) => esc(s).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>').replace(/!\[([^\]]*)\]\(files:([\w.-]+)\)/g, (_, alt, f) => file ? `<img src="${esc(file(f))}" alt="${alt}">` : alt).replace(/!\[([^\]]*)\]\((https?:)/g, (_, alt, u) => `[${alt || 'عکس'}](${u}`).replace(/\[([^\]]+)\]\(live:\)/g, '<button type="button" class="link" data-live>$1</button>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener" dir="ltr">$2</a>');
/** Just enough markdown for a chat: paragraphs, lists, headings, code, links, and pictures the factory keeps. Everything is escaped first. */
export function md(text, file) {
  const out = []; let list = null, code = null;
  const close = () => { if (list) { out.push(`<${list.t}>${list.i.map(x => `<li>${x}</li>`).join('')}</${list.t}>`); list = null; } };
  for (const raw of String(text).split('\n')) {
    if (/^\s*```/.test(raw)) { if (code) { out.push(`<pre dir="ltr">${esc(code.join('\n'))}</pre>`); code = null; } else { close(); code = []; } continue; } if (code) { code.push(raw); continue; }
    const l = raw.trim(), li = l.match(/^(?:([-*•])|([\d۰-۹]+)[.)])\s+(.*)$/), hd = l.match(/^#{1,4}\s+(.*)$/);
    if (li) { const t = li[1] ? 'ul' : 'ol'; if (list?.t !== t) { close(); list = { t, i: [] }; } list.i.push(inline(li[3], file)); } else if (!l) close(); else if (hd) { close(); out.push(`<h4>${inline(hd[1], file)}</h4>`); } else if (/^(-{3,}|\*{3,})$/.test(l)) close(); else { close(); out.push(`<p>${inline(l, file)}</p>`); }
  }
  if (code) out.push(`<pre dir="ltr">${esc(code.join('\n'))}</pre>`); close(); return out.join('');
}
