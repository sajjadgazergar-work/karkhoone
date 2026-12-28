// The hall. Everything that moves here stands for something that really happened: a step, a hand-over, a check, a report, a delivery.
import { sum } from '../lib/power.mjs';
import { BODY, CAT, face, stand } from './cast.js';
import { Board, doing, tone } from './live.js';
import { Mate } from './mate.js';
import { SHORT, TINT, kind, mood, wordOf } from './now.js';
import { isDark, paint } from './scenery.js';
import { TRUCK } from './truck.js';
import { $, PACE, STILL, ago, clamp, clock, fa, g, h, icon, io, lerp, loop, part, ticks } from './util.js';
import { headline } from './words.js';

const SIGN = { shelf: 'صف کار', build: 'ساخت', gate: 'تست خودکار', review: 'بازرسی', out: 'تحویل' }, LEVEL = ['low', 'medium', 'high', 'xhigh', 'max'], SIZE = { small: 21, normal: 26, sensitive: 30 }, rnd = (a, b) => a + Math.random() * (b - a);

const ONE = 624, TWO = 904; // how high the hall is with one row of benches, and with two
/** Where everything stands, for a given width. Wide: one belt from right to left. Narrow: the belt turns once. */
export function plan(W, n, tall = false) {
  const big = W > 860, tight = (W - 24 - (big ? 116 : 90)) - (22 + (big ? 176 : 136)) - (big ? 98 : 80) - 16, phone = W < 620 || tall || W < 900 && tight / (Math.max(1, n.build.length) + Math.max(1, n.review.length)) < 78, G = { W, phone, up: 0, seats: {}, signs: [] }, share = (list, x0, x1, desk, floor, low, kMax, zone, most = 134) => { // x0 is the right edge
    const w = Math.min(phone ? 112 : most, (x0 - x1) / Math.max(1, list.length)), from = (x0 + x1) / 2 + w * list.length / 2;
    list.forEach((id, i) => { const k = clamp(w / 118, .56, kMax); G.seats[id] = { x: from - w * (i + .5), w: w - 10, nw: w - 15, k, desk, floor, low, zone }; });
  }, mid = l => l.length ? (Math.max(...l.map(i => G.seats[i].x)) + Math.min(...l.map(i => G.seats[i].x))) / 2 : 0;
  if (phone) {
    G.U = 338; const r1 = 536, r2 = 738; G.rows = [{ top: 354, L: r1 }, { top: 554, L: r2 }]; G.wire = r2 + 8; G.unit = r2 + 40; G.H = r2 + 106; G.board = { x: 17, y: 25, w: W - 34, h: 128 };
    G.lead = { x: W - 66, w: 116, k: .9, desk: G.U - 44, win: 108, top: 180, low: G.U }; share(n.studio, W - 132, 8, G.U - 40, 0, G.U, .72, 'studio');
    G.shelf = { x: W - 45, L: r1, w: 66, cols: 2, rows: [r1 - 31, r1 - 67, r1 - 103] }; share(n.build, W - 88, 28, r1 - 66, 1, r1, .94, 'build'); G.gate = { x: 62, L: r2, w: 74 }; share(n.review, W - 116, 104, r2 - 66, 2, r2, .94, 'review'); G.out = { x: W - 58, L: r2, w: 104, k: .6, flip: true };
    G.belt = [[W - 8, r1 - 18], [32, r1 - 18], [15, r1 - 6], [15, r2 - 30], [32, r2 - 18], [G.out.x - G.out.w / 2 - 4, r2 - 18]]; G.signs = [[SIGN.shelf, G.shelf.x, G.rows[0].top - 9, 66], [SIGN.build, mid(n.build), G.rows[0].top - 9, 60], [SIGN.gate, G.gate.x + 8, G.rows[1].top - 9, 92], [SIGN.review, mid(n.review), G.rows[1].top - 9, 66], [SIGN.out, G.out.x, G.rows[1].top - 9, 62]]; G.cat = [30, G.U - 1, .84];
  } else {
    G.U = 230; const top = 246, L = 464; G.rows = [{ top, L }]; G.wire = L + 9; G.unit = L + 37; G.H = L + 100;
    G.lead = { x: W - (big ? 112 : 92), w: big ? 150 : 128, k: big ? 1.1 : .98, desk: G.U - 48, win: big ? 158 : 130, top: 16, low: G.U }; const sw = big ? 120 : 100, studio = Math.min(n.studio.length * sw, W * .3); share(n.studio, 14 + studio, 14, G.U - 46, 0, G.U, .96, 'studio', sw);
    const right = G.lead.x - Math.max(G.lead.w, G.lead.win) / 2 - 36; let left = 14 + studio + 24; if (W > 740) { const tw = big ? 128 : 100, th = big ? 80 : 63; G.tv = { w: tw, h: th, x: left + tw / 2 + 12, y: G.U - 41 - 13 - th }; left += tw + 58; G.cat = [G.tv.x + 6, G.tv.y - 11, .94]; } else { G.cat = [left + 16, G.U - 1, .92]; G.pet = 54; }
    const bw = Math.min(480, right - left - 8); G.board = { x: (right + left) / 2 - bw / 2 + 2, y: 25, w: bw, h: 132 };
    const sh = big ? 116 : 90, ow = big ? 176 : 136, gw = big ? 98 : 80, a = W - 24 - sh, z = 22 + ow, room = a - z - gw - 16, b = Math.max(1, n.build.length), c = Math.max(1, n.review.length), cut = a - (room * b / (b + c)) - 2; G.shelf = { x: W - 14 - sh / 2, L, w: sh, cols: 3, rows: [L - 32, L - 71, L - 110] }; G.out = { x: 10 + ow / 2, L, w: ow, k: ow / 176 }; G.gate = { x: cut - gw / 2 - 4, L, w: gw };
    share(n.build, a, cut + 2, L - 68, 1, L, 1.1, 'build'); share(n.review, cut - gw - 10, z, L - 68, 1, L, 1.1, 'review'); G.belt = [[W - 10, L - 18], [z - 2, L - 18]];
    G.signs = [[SIGN.shelf, G.shelf.x, top - 9, 82], [SIGN.build, mid(n.build), top - 9, 76], [SIGN.gate, G.gate.x, top - 9, big ? 104 : 92], [SIGN.review, mid(n.review), top - 9, 80], [SIGN.out, G.out.x, top - 9, 80]];
  }
  /* the sign over the door has a place of its own: everything else hangs below it */
  const F = W < 620 ? 68 : 60; G.notice = { x: 12, y: 8, w: W - 24, h: F - 15 }; for (const k of ['up', 'U', 'wire', 'unit', 'H']) G[k] += F; for (const r of G.rows) { r.top += F; r.L += F; } for (const s of [G.lead, ...Object.values(G.seats)]) { s.desk += F; s.low += F; } G.lead.top += F; G.board.y += F; if (G.tv) G.tv.y += F; G.shelf.L += F; G.shelf.rows = G.shelf.rows.map(y => y + F); G.gate.L += F; G.out.L += F; G.cat[1] += F; for (const p of G.belt) p[1] += F; for (const s of G.signs) s[2] += F;
  const uw = (W - 24) / 3; G.units = { claude: W - 12 - uw / 2, codex: W / 2, gemini: 12 + uw / 2 }; G.uw = uw - 10;
  let d = 0; G.len = G.belt.map((p, i) => i ? d += Math.hypot(p[0] - G.belt[i - 1][0], p[1] - G.belt[i - 1][1]) : 0);
  G.at = s => { const i = Math.max(1, G.len.findIndex(x => x >= s)) || G.len.length - 1, j = s >= G.len.at(-1) ? G.len.length - 1 : i, k = (s - G.len[j - 1]) / (G.len[j] - G.len[j - 1]); return [lerp(G.belt[j - 1][0], G.belt[j][0], k), lerp(G.belt[j - 1][1], G.belt[j][1], k)]; };
  G.near = (x, L) => phone && L === G.rows[1].L ? G.len[4] + clamp(x - 32, 0, G.len[5] - G.len[4]) : clamp(G.belt[0][0] - x, 0, G.len[1]);
  return G;
}
export const skyNow = (date = new Date()) => { const t = date.getHours() + date.getMinutes() / 60; return { mode: t < 5.5 || t >= 19.5 ? 'night' : t < 7.5 || t >= 17.2 ? 'dusk' : 'day' }; };
const lampAt = (x, y, len, id, floor) => `<g class="lamp" data-lamp="${id}"><ellipse class="halo" cx="${x}" cy="${y + len + 62}" rx="66" ry="78"/><path class="cone" d="M${x - 13} ${y + len + 12}L${x - 50} ${floor}H${x + 50}L${x + 13} ${y + len + 12}Z"/><path class="cord" d="M${x} ${y}V${y + len}"/><path class="cap" d="M${x - 4} ${y + len - 4}h8v5h-8z"/><path class="shadeo" d="M${x - 18} ${y + len + 13}C${x - 17} ${y + len + 4} ${x - 9} ${y + len} ${x} ${y + len}S${x + 17} ${y + len + 4} ${x + 18} ${y + len + 13}Z"/><path class="gleam" d="M${x - 12} ${y + len + 9}C${x - 11} ${y + len + 5} ${x - 7} ${y + len + 3} ${x - 3} ${y + len + 2.5}"/><ellipse class="bulb" cx="${x}" cy="${y + len + 13}" rx="8.500" ry="3"/></g>`;
const DEFS = `<defs><linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-lamp" stop-opacity=".4"/><stop offset="1" class="s-lamp" stop-opacity="0"/></linearGradient><radialGradient id="halo"><stop offset="0" class="s-lamp" stop-opacity=".34"/><stop offset="1" class="s-lamp" stop-opacity="0"/></radialGradient><linearGradient id="shadeg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3f9a86"/><stop offset=".45" stop-color="#2b7566"/><stop offset="1" stop-color="#174339"/></linearGradient><linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="s-m1"/><stop offset=".16" class="s-m0"/><stop offset=".62" class="s-m1"/><stop offset="1" class="s-m2"/></linearGradient><linearGradient id="rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-m0"/><stop offset=".35" class="s-m1"/><stop offset="1" class="s-m2"/></linearGradient><linearGradient id="carton" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="s-b0"/><stop offset="1" class="s-b1"/></linearGradient></defs>`;

/** How much of today's power a company still has, on a gauge like the ones on a boiler. */
function dial(p, home) {
  const a = v => -118 + 236 * clamp(v, 0, 100) / 100, pt = (v, r) => { const t = (a(v) - 90) * Math.PI / 180; return `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`; }, arc = (x, y, c) => `<path class="${c}" d="M${pt(x, 14)}A14 14 0 ${a(y) - a(x) > 180 ? 1 : 0} 1 ${pt(y, 14)}"/>`, e = h('span.dial', { html: `<svg viewBox="-22 -22 44 44" aria-hidden="true"><circle class="ring" r="20.500"/><circle class="face" r="18"/>${arc(0, 14, 'lo')}${arc(17, 38, 'mid')}${arc(41, 100, 'hi')}${[0, 25, 50, 75, 100].map(v => `<path class="mk" d="M${pt(v, 10.5)}L${pt(v, 8.4)}"/>`).join('')}<g class="hand"><path d="M-1.700 2.500L0-12.500 1.700 2.500z"/></g><circle class="nut" r="2.600"/><path class="shine" d="M-13-9A16 16 0 0 1 6-15Q-6-9-13-9z"/></svg>` }), n = $('.hand', e), was = home._p ?? 0; home._p = p; n.style.transform = `rotate(${a(was)}deg)`; requestAnimationFrame(() => requestAnimationFrame(() => { n.style.transform = `rotate(${a(p)}deg)`; }));
  return h('span.left', h('span', h('b', `${fa(p)}٪`), h('small', 'مونده')), e);
}

export class Stage {
  constructor(root, act) {
    Object.assign(this, { root, act, app: act.app, mates: new Map(), boxes: new Map(), tweens: new Set(), wrote: new Map(), tried: new Map(), moving: 0, clock: 0, pointer: null, fx: [], seen: 0, s: 1, on: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
    this.scene = h('canvas.scenery', { 'aria-hidden': 'true' }); this.svg = g('svg', { class: 'scene', role: 'img', 'aria-label': 'سالن کارخونه' }); this.svg.innerHTML = DEFS;
    for (const n of ['wires', 'glow', 'far', 'truckBack', 'gateBack', 'belt', 'pile', 'truckFront', 'gateFront', 'near', 'fly']) this[n] = g('g', { class: `l-${n}` }, this.svg); this.over = h('div.over'); this.notice = h('button.notice', { type: 'button', onclick: e => this.act.notice?.(e.currentTarget) }, this.voice = h('span.n-who'), this.flaps = h('span.n-flaps', { role: 'status' }), this.dots = h('span.n-dots', { hidden: true }), this.when = h('time.n-when')); this.tip = h('div.hint', { hidden: true }); this.board = new Board(this.app); this.board.el.classList.add('onwall'); this.beam = h('div.beamlight', { 'aria-hidden': 'true' }); root.append(this.scene, this.svg, this.over, this.notice, this.beam, this.tip); new ResizeObserver(() => this.fit()).observe(this.flaps);
    new ResizeObserver(() => { const w = Math.round(root.clientWidth); if (w && w !== this.G?.W && this.v) this.refit(); }).observe(root); const again = () => { if (this.G) paint(this.scene, this.G, this.n, skyNow()); }; new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again); document.fonts?.load('20px Lalezar', 'ساخت').then(again).catch(() => {});
    root.addEventListener('pointermove', e => { const r = root.getBoundingClientRect(); this.pointer = [(e.clientX - r.left) / this.s, (e.clientY - r.top) / this.s, performance.now()]; }, { passive: true }); root.addEventListener('pointerleave', () => { this.pointer = null; });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { this.calm = e.matches; }); document.addEventListener('visibilitychange', () => { this.last = 0; }); this.wake = loop(now => this.frame(now)); this.wake();
  }
  /* time */
  play(ms, fn) { if (!this.on) { fn?.(1); return Promise.resolve(); } return new Promise(done => { this.tweens.add({ t: 0, ms: Math.max(1, this.calm ? Math.min(ms, 160) : ms), fn, done }); this.wake(); }); }
  frame(now) {
    if (!this.on) return null; const lively = this.tweens.size || this.fx.length || [...this.mates.values()].some(m => m.lively) || this.pointer && now - this.pointer[2] < 2500, dt = Math.min(90, now - (this.last || now - 16)); this.last = now; if (!this.G) return STILL; this.clock += dt; const hour = new Date().getHours(); if (this.hour !== undefined && hour !== this.hour) { const s = skyNow(); if (s.mode !== this.root.dataset.sky) { this.root.dataset.sky = s.mode; paint(this.scene, this.G, this.n, s); } } this.hour = hour;
    if (this.aim?.startsWith('task/')) this.shine(this.where(this.aim)); for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.ms); let end = k === 1; try { w.fn?.(k); } catch (e) { end = true; console.error(e); } if (end) { this.tweens.delete(w); w.done(); } }
    this.turn(); const eye = this.pointer && now - this.pointer[2] < 2500 ? this.pointer : null;
    for (const m of this.mates.values()) { m.draw(dt, this.clock, eye || this.watch, this.calm || !lively); if (this.calm) continue; if (m.hit) for (let i = 0; i < 7; i++) this.spark(m.x + (47 + rnd(-6, 6)) * m.k, m.y + (m.desk - 22) * m.k, 'lamp', 1.3); if (m.puff) this.puff(m); }
    for (const p of [...this.fx]) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gy * dt; p.r += p.vr * dt; if (p.life <= 0) { p.e.remove(); this.fx.splice(this.fx.indexOf(p), 1); } else { p.e.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.r.toFixed(0)})`); p.e.style.opacity = Math.min(1, p.life / 260); } } return this.tweens.size || this.fx.length ? 0 : lively ? PACE : STILL;
  }
  /** Nobody looks at the hall: everything takes its place at once, and the figures rest until somebody comes back. */
  open(on) { if (this.on === on) return; this.on = on; this.last = 0; if (on) { this.wake(); return void (this.v && this.lively(this.v)); } for (const w of [...this.tweens]) { this.tweens.delete(w); try { w.fn?.(1); } catch (e) { console.error(e); } w.done(); } for (const p of this.fx) p.e.remove(); this.fx.length = 0; }
  /** The hall takes the room it gets: as big as the window allows, and always whole. On a phone it keeps its size and is scrolled. A window that is much taller than wide gets the belt in two rows. */
  size(w, h) {
    if (w < 40) return; let s = 1, tall = false; if (w >= 620 && h > 200) { const one = Math.min(h / ONE, w / (w >= 900 ? 880 : 760)), two = Math.min(h / TWO, w / 624); tall = one * ONE < h * .7 && two > .8; s = clamp(tall ? two : one, .72, 1.7); } const W = Math.round(w / s), same = this.G?.W === W && this.tall === tall, z = Math.abs(s - this.s) > .001; if (same && !z) return;
    this.tall = tall; this.s = s; Object.assign(this.root.style, { width: `${W}px`, transform: s === 1 ? '' : `scale(${s})` }); if (!this.v) return; if (same) paint(this.scene, Object.assign(this.G, { zoom: s }), this.n, skyNow()); else this.refit();
  }
  /** Small signs in the air: code from a keyboard, a star, a bubble, a note, steam. */
  puff(m) {
    if (this.fx.length > 90) return; const k = m.k, at = { code: [rnd(-13, 13), m.desk - 24], star: [rnd(-m.b.w, m.b.w) * 1.2, m.b.top + 6], bubble: [m.b.w + 6 + rnd(-3, 3), m.desk - 44], note: [m.b.w * .8, m.b.top + 16], steam: [6, m.desk - 34] }[m.puff], text = { code: ['{ }', '</>', ';', '( )', '=>', '[ ]', '++', '&&'], star: ['★'], note: ['♪', '♫'] }[m.puff], e = text ? g('text', { class: `f-${m.puff}`, 'font-size': (m.puff === 'code' ? 11 : 15) * Math.max(.8, k) }, this.fly) : g('circle', { class: `f-${m.puff}`, r: rnd(1.6, 3.2) * k }, this.fly); if (text) e.textContent = text[Math.random() * text.length | 0];
    e.style.setProperty('--c', m.el.style.getPropertyValue('--c')); this.fx.push({ e, x: m.x + at[0] * k, y: m.y + at[1] * k, vx: rnd(-.014, .014), vy: m.puff === 'star' ? rnd(-.09, -.05) : rnd(-.042, -.026), gy: m.puff === 'star' ? .00013 : 0, vr: m.puff === 'star' ? rnd(-.2, .2) : 0, r: m.puff === 'code' ? rnd(-14, 14) : 0, life: m.puff === 'star' ? 900 : rnd(1000, 1500) });
  }
  /** Lines that were really written this moment rise from the desk with their number. */
  count(m, add, del) { const mate = this.mates.get(m); if (!mate || this.calm || this.root.offsetParent === null) return; const e = g('text', { class: `f-sum${add ? '' : ' f-less'}`, 'font-size': 15 * Math.max(.85, mate.k) }, this.fly); e.textContent = add ? `+${fa(add)}` : `−${fa(del)}`; this.fx.push({ e, x: mate.x + mate.b.w * .4 * mate.k, y: mate.y + (mate.b.top + 4) * mate.k, vx: 0, vy: -.026, gy: 0, vr: 0, r: 0, life: 1900 }); if (mate.role === 'builder') mate.strike(); }
  spark(x, y, colour, power, big) { if (this.fx.length > 90) return; const e = g(big ? 'rect' : 'circle', big ? { width: 5, height: 8, rx: 1.5 } : { r: rnd(1, 2) }, this.fly); e.style.fill = `var(--${colour})`; this.fx.push({ e, x, y, vx: rnd(-.09, .09) * power, vy: rnd(-.16, -.05) * power, gy: big ? .0004 : .0005, vr: big ? rnd(-.5, .5) : 0, r: 0, life: big ? rnd(900, 1700) : rnd(200, 420) }); }
  party(x, y, n = 46) { if (!this.calm) for (let i = 0; i < n; i++) this.spark(x + rnd(-20, 20), y, ['claude', 'codex', 'gemini', 'need', 'violet'][i % 5], 2.4, true); }

  /** A name in the talk throws a light on the thing itself. `hold`: as long as the pointer rests on the name; otherwise for a moment. */
  point(go, hold) {
    clearTimeout(this.dim); this.over.querySelector('.cells .hot')?.classList.remove('hot'); const at = go && this.G && this.root.offsetParent ? this.where(go) : null; if (!at) { this.aim = null; this.beam.className = 'beamlight'; return; }
    const still = !this.aim, [kind, id] = go.split('/'); this.aim = go; if (still) this.beam.style.transition = 'none'; this.shine(at); if (still) { void this.beam.offsetWidth; this.beam.style.transition = ''; } this.beam.className = `beamlight on${hold ? ' steady' : ''}`;
    if (kind === 'account') { const vn = Object.keys(this.v.power).find(k => this.v.power[k].some(a => a.id === id)), i = this.v.power[vn]?.filter(a => a.state !== 'off').findIndex(a => a.id === id) ?? -1; if (i >= 0) this.over.querySelectorAll(`.unit[data-unit="${vn}"] .cells i`)[i]?.classList.add('hot'); }
    if (!hold) { if (kind === 'member') this.mates.get(id)?.hop(); this.dim = setTimeout(() => this.point(null), 1900); }
  }
  shine(at) { if (at) ['--x', '--y', '--w', '--h'].forEach((k, i) => this.beam.style.setProperty(k, `${Math.round(at[i])}px`)); }
  /** Where the thing behind a name stands in the hall: the middle of it and its size. */
  where(go) {
    const [kind, ...rest] = go.split('/'), id = rest.join('/'), G = this.G, v = this.v, over = (e, more = 0) => e && !e.hidden && e.offsetWidth ? [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2, e.offsetWidth + more, e.offsetHeight + more] : null;
    if (kind === 'task') { const b = this.boxes.get(id), t = v.tasks[id]; if (b?.slot && !b.e.classList.contains('hidden')) { const s = (SIZE[b.size] || 26) * b.k; return [b.x, b.y - s * .41, s + 18, s * .82 + 18]; } const e = t && this.over.querySelector(`.tally.${t.status === 'done' ? 'total' : 'more'}`); return over(e, 8) && [parseFloat(e.style.left), parseFloat(e.style.top) + e.offsetHeight / 2, e.offsetWidth + 14, e.offsetHeight + 8]; }
    if (kind === 'member') return over((id === 'lead' ? G.lead : G.seats[id])?.button); if (kind === 'account' || kind === 'accounts') { const vn = kind === 'accounts' ? id : Object.keys(v.power || {}).find(k => v.power[k].some(a => a.id === id)); return vn ? over(this.over.querySelector(`.unit[data-unit="${vn}"]`), 6) : null; }
    if (kind === 'result') return over(this.tvButton, 8); if (kind === 'live' || kind === 'file') return over(this.board.el, 8); return null;
  }

  /* the fixed things */
  build() {
    const v = this.v, W = Math.round(this.root.clientWidth) || 728, on = z => v.team.filter(m => m.role !== 'lead' && m.zone === z).map(m => m.id), n = this.n = { studio: on('studio'), build: on('build'), review: on('review') }, room = { studio: W < 980 && on('studio').length ? 1 : 2, build: 3, review: 2 };
    for (const z of W < 620 ? ['build', 'review'] : ['studio', 'build', 'review']) if (n[z].length < room[z] && (W >= 620 || !n[z].length || z === 'build' && n[z].length < 2)) n[z].push(`+${z}`);
    const G = this.G = plan(W, n, this.tall), sky = skyNow(); G.zoom = this.s; this.keyNow = this.shape(v); this.svg.setAttribute('viewBox', `0 0 ${W} ${G.H}`); this.svg.setAttribute('height', G.H); this.root.style.height = `${G.H}px`; this.root.style.marginBottom = `${Math.round(G.H * (this.s - 1))}px`; this.root.dataset.sky = sky.mode; paint(this.scene, G, n, sky);
    const lamps = [[G.shelf.x, G.rows[0], 'shelf'], ...Object.entries(G.seats).filter(([id, s]) => s.floor && id[0] !== '+').map(([id, s]) => [s.x, G.rows.find(r => r.L === s.low), id])]; this.glow.innerHTML = lamps.map(([x, r, id]) => lampAt(x, r.top + 12, 9, id, r.L - 26)).join('');
    this.machines(); this.over.replaceChildren(); this.wires.replaceChildren(); this.pet(); G.lead.floor = 0;
    for (const [id, p] of [['lead', G.lead], ...Object.entries(G.seats)]) {
      const empty = id[0] === '+', hgt = p.low - p.desk - (p.floor ? 24 : 2); if (empty) { const z = id.slice(1), tall = p.floor ? 140 : 62 * p.k + hgt; this.over.append(h('button.seat.empty', { type: 'button', class: `seat empty${p.floor ? ' shut' : ''}`, style: { left: `${p.x - p.w / 2}px`, top: `${(p.floor ? p.low - 28 : p.low - 2) - tall}px`, width: `${p.w}px`, height: `${tall}px` }, 'aria-label': 'یه نفر به این جا اضافه کن', onclick: e => this.act.hire(z, e.currentTarget) }, h('span.plus', icon('plus', 17)), h('span.plate', h('b', h('span', 'جای '), 'خالی')))); continue; }
      const body = v.team.find(m => m.id === id), t = BODY[body.role].top * p.k, foot = stand(body.role) * p.k; this.over.append(p.button = h('button.seat', { type: 'button', 'data-seat': id, style: { left: `${p.x - p.w / 2}px`, top: `${p.desk + foot + t}px`, width: `${p.w}px`, height: `${-t - foot + hgt}px` }, onclick: e => this.act.member(id, e.currentTarget), onpointerenter: e => { if (e.pointerType === 'mouse') this.mates.get(id)?.wave(); } }, h('span.plate', h('b'), h('small'), h('em.lvl', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')))));
      const plug = h('button.plug', { type: 'button', style: { left: `${p.x + p.w / 2 - 17}px`, top: `${p.desk + hgt - 15}px` }, title: 'بکش روی یه پریز دیگه تا مغزش عوض بشه', 'aria-label': `عوض کردن مغز ${body.name}`, onpointerdown: e => this.drag(e, id), onclick: e => { if (!this.dragged) this.act.member(id, p.button); } }); if (id !== 'lead') this.over.append(plug); p.plug = [p.x + p.w / 2 - 6, p.desk + hgt - 4];
    }
    for (const [vn, x] of Object.entries(G.units)) this.over.append(h('button.unit', { type: 'button', 'data-unit': vn, style: { left: `${x - G.uw / 2}px`, top: `${G.unit}px`, width: `${G.uw}px`, '--c': `var(--${vn})` }, onclick: e => this.act.unit(vn, e.currentTarget) }));
    if (G.tv) this.over.append(this.tvButton = h('button.screen', { type: 'button', style: { left: `${G.tv.x - G.tv.w / 2}px`, top: `${G.tv.y}px`, width: `${G.tv.w}px`, height: `${G.tv.h}px` }, onclick: () => this.act.screen() }), this.onair = h('em.onair', { hidden: true, style: { left: `${G.tv.x}px`, top: `${G.tv.y + G.tv.h - 1}px` } }, 'روشنه')); else this.tvButton = null; const b = G.board; Object.assign(this.board.el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }); this.over.append(this.board.el, this.leds = h('div.leds', { title: 'هر چراغ یه قدمِ واقعیه', style: { left: `${b.x + 8}px`, top: `${b.y + b.h + 1.5}px`, width: `${b.w - 16}px` } }));
    for (const m of v.team) { const p = m.role === 'lead' ? G.lead : G.seats[m.id]; let mate = this.mates.get(m.id); if (!mate) { mate = new Mate(m.role, this.far, this.near); this.mates.set(m.id, mate); if (this.ready) mate.wave(); } mate.put(p.x - (p.floor ? 7 * p.k : 0), p.desk + stand(m.role) * p.k, p.k); }
    for (const [id, m] of this.mates) if (!v.team.some(x => x.id === id)) { m.remove(); this.mates.delete(id); }
    this.settle();
    Object.assign(this.notice.style, { left: `${G.notice.x}px`, top: `${G.notice.y}px`, width: `${G.notice.w}px`, height: `${G.notice.h}px` }); this.cables(); this.dress();
  }
  /** Every piece on a place that this hall has. A computer's shelf has nine, a phone's six: the waiting ones get theirs again. */
  settle() {
    const home = this.slots(this.v).out; for (const [id, b] of this.boxes) {
      const s = home[id]; if ((!b.slot || b.slot.startsWith('shelf')) && (s === 'more' || s?.startsWith('shelf'))) { b.slot = b.going = s === 'more' ? null : s; b.e.classList.toggle('hidden', !b.slot); }
      if (b.slot) this.place(b, ...this.spot(b));
    }
  }
  /** The window has another width: the hall is built again around the same work. */
  refit() { this.build(); const { shelf, done } = this.slots(this.v); this.counts(shelf, done); this.lively(this.v); }
  /** The belt, the test tunnel and the truck: they move, so they are drawn, not painted. */
  machines() {
    const G = this.G, path = G.belt.map(p => p.join(' ')).join('L'), a = G.belt[0], z = G.belt.at(-1), legs = G.rows.map(r => { let s = ''; for (let x = 34; x < G.W - 20; x += 96) if ((G.phone && r === G.rows[1] ? x < z[0] : x > z[0] || G.phone) && Math.abs(x - G.gate.x) > 60) s += `M${x} ${r.L - 9}v7M${x + 7} ${r.L - 9}v7`; return s; }).join('');
    this.belt.innerHTML = `<path class="legs" d="${legs}"/><path class="bedshade" d="M${path}"/><path class="rubber" d="M${path}"/><path class="tread" d="M${path}"/><path class="skirt" d="M${path}" transform="translate(0 8.500)"/><path class="studs" d="M${path}" transform="translate(0 8.500)"/>${[a, z].map(([x, y]) => `<g class="drum" transform="translate(${x} ${y + 4})"><circle r="8.500"/><circle class="hub" r="3.200"/><path d="M-6 0H6M0-6V6"/></g>`).join('')}`;
    const q = G.gate, w = q.w, X = q.x - w / 2, top = q.L - 152, ow = w - 34; this.gateBack.innerHTML = `<rect class="void" x="${q.x - ow / 2 - 2}" y="${q.L - 88}" width="${ow + 4}" height="82" rx="10"/><g class="strips">${Array.from({ length: Math.round(ow / 9) }, (_, i) => `<path d="M${q.x - ow / 2 + 4.5 + i * 9} ${q.L - 88}v24"/>`).join('')}</g>`;
    this.gateFront.innerHTML = `<path class="case" fill-rule="evenodd" d="M${X} ${q.L - 3}V${top + 20}q0-20 20-20h${w - 40}q20 0 20 20V${q.L - 3}ZM${q.x - ow / 2} ${q.L - 5}V${q.L - 76}q0-11 11-11h${ow - 22}q11 0 11 11V${q.L - 5}Z"/><path class="edge" d="M${X + 1} ${q.L - 4}V${top + 20}q0-19 19-19h${w - 40}q19 0 19 19V${q.L - 4}"/><rect class="led" x="${X + 9}" y="${top + 10}" width="${w - 18}" height="36" rx="7"/><text class="count" x="${q.x}" y="${top + 34}">آماده</text><path class="vents" d="M${X + 9} ${top + 51.500}H${X + w - 9}"/><path class="hazard" d="M${X + 8.500} ${q.L - 14}V${q.L - 70}M${X + w - 8.500} ${q.L - 14}V${q.L - 70}"/><path class="scan" d="M${q.x - ow / 2 + 1} ${q.L - 74}H${q.x + ow / 2 - 1}"/><g class="beacon" transform="translate(${q.x} ${top - 3})"><rect x="-9" y="-3" width="18" height="6" rx="2"/><path class="dome" d="M-7-3a7 8 0 0 1 14 0z"/></g>`; this.lamp();
    const o = G.out, t = `translate(${o.x + (o.flip ? -1 : 1) * 0} ${o.L - 4}) scale(${o.flip ? -o.k : o.k} ${o.k})`; this.truckBack.innerHTML = `<g class="truck">${TRUCK.back}</g>`; this.truckFront.innerHTML = `<g class="truck">${TRUCK.front(o.flip)}</g>`; this.truckAt = t; this.drive(this.gone || 0);
  }
  /** 0: standing in its bay, 1: gone. */
  drive(k) { this.gone = k; const o = this.G.out, dx = (o.flip ? 1 : -1) * k * (o.w + 60), bump = k > 0 && k < 1 ? Math.sin(k * 60) * .8 : 0; for (const l of [this.truckBack, this.truckFront]) l.firstChild.setAttribute('transform', `translate(${dx.toFixed(1)} ${bump.toFixed(1)}) ${this.truckAt}`); for (const w of this.svg.querySelectorAll('.truck .spin')) w.setAttribute('transform', `rotate(${(-dx * 3.4).toFixed(0)})`); return dx; }
  /** A finished stage leaves the factory. */
  async leave() { const load = [...this.boxes.values()].filter(b => b.slot?.startsWith('out')); if (this.leaving) return; this.leaving = true; for (const b of load) { b.x0 = b.x; b.y0 = b.y; } await this.play(500); await this.play(2600, t => { const dx = this.drive(t * t); for (const b of load) if (!b.gone) this.place(b, b.x0 + dx, b.y0, b.k); }); for (const b of load) b.e.classList.add('hidden'); await this.play(700); await this.play(2200, t => this.drive(1 - io(t))); this.leaving = false; if (this.v) this.sync(this.v); }
  /** The cat sleeps while nobody works and wakes up with the first job. */
  pet() { const [x, y, k] = this.G.cat; this.cat?.remove(); this.cat = g('g', { class: 'cat', transform: `translate(${x} ${y}) scale(${k})` }, this.glow); this.cat.innerHTML = CAT; this.cat.addEventListener('click', () => this.act.cat?.()); this.cat.toggleAttribute('data-nap', !this.awake); }
  shape(v) { return v.team.map(m => m.id + m.zone).join(); }

  /* power: every member hangs on the account of its vendor */
  cables() {
    const G = this.G, v = this.v, count = {}; this.wires.replaceChildren(); this.lines = {};
    v.team.forEach((m, i) => {
      const p = m.role === 'lead' ? G.lead : G.seats[m.id], n = count[m.vendor] = (count[m.vendor] || 0) + 1, sx = G.units[m.vendor] + (n - 1) * 13 - (v.team.filter(x => x.vendor === m.vendor).length - 1) * 6.5, y = G.wire + 5 + i * (G.phone ? 3.6 : 4.4), r = 5, wall = p.low < G.rows.at(-1).L, side = m.role === 'lead' || p.x > G.W * .45 ? 1 : -1, wx = side > 0 ? G.W - 5 - i * 2.5 : 5 + i * 2.5, from = m.role === 'lead' ? [p.x + 40, p.low - 2] : p.plug;
      const turn = (x0, x1) => Math.sign(x1 - x0) || 1, a = wall ? `M${from}V${p.low + 6 - r + 5}H${wx}V${y - r}Q${wx} ${y} ${wx - side * r} ${y}` : `M${from}V${y - r}Q${from[0]} ${y} ${from[0] + turn(from[0], sx) * r} ${y}`, x0 = wall ? wx : from[0], d = `${a}H${sx - turn(x0, sx) * r}Q${sx} ${y} ${sx} ${y + r}V${G.unit + 2}`;
      const e = g('g', { class: 'wire', style: `--c:var(--${m.vendor})` }, this.wires, `<path class="jacket" d="${d}"/><path class="cable" d="${d}"/><path class="sheen" d="${d}"/><path class="pulse" d="${d}"/>${m.role === 'lead' ? '' : `<circle class="end" cx="${from[0]}" cy="${from[1]}" r="4.500"/>`}`); this.lines[m.id] = e;
    });
  }
  drag(e, id) {
    e.preventDefault(); const start = [e.clientX, e.clientY], m = this.v.team.find(x => x.id === id), G = this.G, r = this.root.getBoundingClientRect(), p = G.seats[id]; this.dragged = false; let over = null;
    const cord = g('g', { class: 'wire held', style: `--c:var(--${m.vendor})` }, this.fly, '<path class="cable"/><circle class="end" r="7"/>'), move = ev => {
      if (!this.dragged && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 6) return; if (!this.dragged) { this.dragged = true; this.root.classList.add('plugging'); this.lines[id].style.opacity = .15; }
      const x = (ev.clientX - r.left) / this.s, y = (ev.clientY - r.top) / this.s, [a, b] = p.plug, sag = Math.min(60, 20 + Math.abs(x - a) * .2); cord.firstChild.setAttribute('d', `M${a} ${b}C${a} ${b + sag} ${x} ${y + sag} ${x} ${y}`); cord.lastChild.setAttribute('transform', `translate(${x} ${y})`);
      const hit = [...this.over.querySelectorAll('.unit')].find(u => { const q = u.getBoundingClientRect(); return ev.clientX > q.left && ev.clientX < q.right && ev.clientY > q.top - 26 && ev.clientY < q.bottom + 10; })?.dataset.unit || null; if (hit !== over) { over = hit; this.over.querySelectorAll('.unit').forEach(u => u.classList.toggle('aim', u.dataset.unit === over)); cord.style.setProperty('--c', `var(--${over || m.vendor})`); }
    }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cord.remove(); this.root.classList.remove('plugging'); this.over.querySelectorAll('.unit').forEach(u => u.classList.remove('aim')); if (this.lines[id]) this.lines[id].style.opacity = ''; if (over && over !== m.vendor) this.act.plug(id, over); setTimeout(() => { this.dragged = false; }, 0); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* pieces */
  spot(b) {
    if (!b.slot) return [b.x, b.y, b.k]; const G = this.G, [k, i, m] = b.slot.split(':'); if (k === 'shelf') { const n = Number(i), s = G.shelf, c = s.cols, w = s.w / c; return [s.x + s.w / 2 - w * (n % c + .5), s.rows[2 - Math.floor(n / c)], c === 3 ? .96 : .9]; }
    if (k === 'gate') return [G.gate.x, G.gate.L - 19, 1]; if (k === 'out') { const n = Number(i), o = G.out, row = n < 3 ? 0 : n < 5 ? 1 : 2, col = [n, n - 3, 0][row], w = 27 * o.k, s = o.flip ? -1 : 1; return [o.x + s * (TRUCK.bed + 27 * (row / 2 + col - 1)) * o.k + (this.gone ? 0 : 0), o.L - 4 - (TRUCK.floor + row * 23) * o.k, .98 * o.k * (o.k < .7 ? 1.12 : 1)]; }
    const lead = i === 'lead', p = lead ? G.lead : G.seats[i], up = Number(m || 0); return !p ? [G.shelf.x, G.shelf.L - 32, .9] : lead ? [p.x - Math.min(56 * p.k, p.w / 2 - 12) + (up % 2 ? 3 : 0), p.desk + 1 - Math.min(up, 3) * 17 * p.k, .72 * p.k] : [p.x + Math.min(40 * p.k, p.w / 2 - 13), p.desk + 1, Math.max(.6, p.k * .8)];
  }
  belted(b) { if (!b.slot) return null; const G = this.G, [k, i] = b.slot.split(':'), x = this.spot(b)[0], L = k === 'gate' ? G.gate.L : k === 'out' ? G.out.L : k === 'shelf' ? G.shelf.L : G.seats[i]?.low === G.U ? null : G.seats[i]?.low; return L ? k === 'out' ? G.len.at(-1) : G.near(x, L) : null; }
  place(b, x, y, k, give = 0) { Object.assign(b, { x, y, k }); b.e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(k * (1 + give * .6)).toFixed(3)} ${(k * (1 - give)).toFixed(3)})`); }
  arc(b, goal, ms, up = 30) { const { x, y, k } = b; return this.play(ms, t => { const q = io(t), to = goal(); this.place(b, lerp(x, to[0], q), lerp(y, to[1], q) - Math.sin(Math.PI * t) * up, lerp(k, to[2], q)); }); }
  land(b) { return this.calm ? Promise.resolve() : this.play(230, t => this.place(b, b.x, b.y, b.k, Math.sin(Math.PI * t) * (1 - t) * .3)); }
  move(b, slot) {
    b.next = (b.next || Promise.resolve()).then(async () => {
      if (b.gone || b.slot === slot) return; const from = this.belted(b), was = b.slot; b.slot = slot; const to = this.belted(b), end = this.spot(b); this.pile.append(b.e); this.moving++; this.watch = [end[0], end[1]];
      if (from !== null && to !== null && was) { const a = this.G.at(from); await this.arc(b, () => [a[0], a[1], .86], 340, 16); this.root.classList.add('rolling'); this.root.classList.toggle('backwards', to < from); const len = Math.abs(to - from); await this.play(clamp(len * 3.2, 420, 2100), t => { const [x, y] = this.G.at(lerp(from, to, io(t))); this.place(b, x, y, .86); }); if (this.moving < 2) this.root.classList.remove('rolling'); }
      await this.arc(b, () => this.spot(b), 420, 26); this.land(b); this.moving--; if (!this.moving) this.root.classList.remove('rolling');
    }); return b.next;
  }
  makeBox(t) {
    const s = SIZE[t.size] || 26, hh = s * .82, e = g('g', { class: `box ${t.size}`, tabindex: -1 }, this.pile); e.innerHTML = `<ellipse class="under" rx="${s * .56}" ry="2.600"/><rect class="card" x="${-s / 2}" y="${-hh}" width="${s}" height="${hh}" rx="2.800"/><path class="top" d="M${-s / 2 + .7} ${-hh + 2.8}q0-2.100 2.100-2.100H${s / 2 - 2.8}q2.100 0 2.100 2.100V${-hh * .74}H${-s / 2 + .7}Z"/><rect class="tape" x="-3.200" y="${-hh}" width="6.400" height="${hh * .52}" rx=".6"/><path class="fold" d="M${-s / 2} ${-hh * .74}H${s / 2}"/><g class="mark2" transform="translate(${s / 2 - 5.5} ${-4.5})"><path d="M-2.500 0V-4M0 0V-4M2.500 0V-4" /></g>${t.size === 'sensitive' ? `<path class="stripe" d="M${-s / 2 + 1.5} ${-hh * .16}H${s / 2 - 1.5}"/>` : ''}<g class="tick"><circle cy="${-hh * .7}" r="7.600"/><path d="M-3.400 ${-hh * .7}l2.400 2.500 4.400-5"/></g><g class="lights5" transform="translate(0 ${-hh - 8})"></g><g class="hey" transform="translate(${s / 2} ${-hh})"><circle r="6.500"/><path d="M0-3.500V.8M0 3.200V3.300"/></g>`;
    const b = { id: t.id, e, size: t.size, slot: null, x: 0, y: 0, k: 1 }; e.addEventListener('click', () => this.act.task(t.id)); e.addEventListener('pointerenter', () => this.hint(b)); e.addEventListener('pointerleave', () => { this.tip.hidden = true; }); this.boxes.set(t.id, b); return b;
  }
  hint(b) { const t = this.v.tasks[b.id]; if (!t) return; const c = this.app.now.counts[t.id] || t.made; this.tip.textContent = `${t.title}${c?.add ? ` · ${fa((c.all || c).add)} خط` : ''}`; this.tip.hidden = false; const w = this.tip.offsetWidth; this.tip.style.transform = `translate(${clamp(b.x - w / 2, 4, this.G.W - w - 4)}px, ${b.y - 62}px)`; }
  slots(v) {
    let held = 0; const out = {}, line = v.milestones.flatMap(m => m.tasks).map(id => v.tasks[id]).filter(Boolean), shelf = line.filter(t => t.status === 'todo'), done = line.filter(t => t.status === 'done').sort((a, b) => b.doneAt - a.doneAt), has = id => v.team.some(m => m.id === id), room = (this.G?.shelf.cols || 3) * 3, over = v.milestones.filter(m => m.tasks.length && m.tasks.every(i => ['done', 'dropped'].includes(v.tasks[i]?.status))).map(m => m.id);
    const cargo = done.filter(t => !over.includes(t.milestone) || this.leaving && this.boxes.get(t.id)?.slot?.startsWith('out') || this.shipping === t.milestone); shelf.forEach((t, i) => { out[t.id] = i < room ? `shelf:${i}` : 'more'; }); done.forEach(t => { out[t.id] = 'more'; }); cargo.slice(0, 6).reverse().forEach((t, i) => { out[t.id] = `out:${i}`; });
    for (const t of line) if (t.status === 'building') out[t.id] = t.gate?.ok && !t.hand ? 'gate' : has(t.hand || t.by) ? `bench:${t.hand || t.by}` : 'shelf:0'; else if (t.status === 'checking') out[t.id] = has(t.checker) ? `bench:${t.checker}` : 'gate'; else if (t.status === 'blocked') out[t.id] = `bench:lead:${held++}`;
    return { out, shelf: Math.max(0, shelf.length - room), done: done.length };
  }
  async test(ok) { this.piece = (this.piece || 0) + 1; this.lamp(); await this.play(1500, t => this.scan(t)); this.piece--; this.verdict = ok; if (this.score && !this.score.fail !== ok) this.score = null; this.lamp(); if (!ok) this.root.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: this.calm ? 0 : 260 }); }
  scan(t) { $('.scan', this.gateFront)?.setAttribute('transform', `translate(0 ${(32 - Math.cos(t * Math.PI * 4) * 28).toFixed(1)})`); }
  /** The display on the tunnel shows the real count of the last test anybody ran. */
  get running() { return !!(this.piece || this.scanning); }
  lamp() { const f = this.gateFront, c = $('.count', f), ok = this.verdict, s = this.score, none = ok === null || ok === undefined; if (!c) return; f.dataset.lamp = this.running ? 'busy' : none ? '' : ok ? 'ok' : 'bad'; c.textContent = this.running ? 'تست...' : none ? 'آماده' : s ? s.fail ? `${fa(s.fail)} خطا` : `${fa(s.pass)} از ${fa(s.pass)}` : ok ? 'قبول' : 'خطا'; }
  fly2(from, to, colour = 'ink') {
    const a = this.mates.get(from), b = this.mates.get(to); if (!a || !b || this.calm) return Promise.resolve(); const e = g('path', { class: 'plane', d: 'M-11 0L11-8 4 8 0 2ZM0 2L11-8' }, this.fly); e.style.setProperty('--c', `var(--${colour})`);
    const p0 = [a.x, a.y - 58 * a.k], p2 = [b.x, b.y - 58 * b.k], p1 = [(p0[0] + p2[0]) / 2, Math.min(p0[1], p2[1]) - 60]; let old = p0; a.hop();
    return this.play(950, t => { const q = io(t), x = (1 - q) ** 2 * p0[0] + 2 * q * (1 - q) * p1[0] + q * q * p2[0], y = (1 - q) ** 2 * p0[1] + 2 * q * (1 - q) * p1[1] + q * q * p2[1], an = Math.atan2(y - old[1], x - old[0]) * 180 / Math.PI; old = [x, y]; e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t < .02 ? 0 : an).toFixed(0)})`); }).then(() => { e.remove(); b.nod(); });
  }

  /* bring the hall in line with what is true now */
  sync(v) {
    const old = this.v, fresh = old && old.project.id === v.project.id; if (!fresh) { for (const b of this.boxes.values()) { b.gone = true; b.e.remove(); } this.boxes.clear(); for (const m of this.mates.values()) m.remove(); this.mates.clear(); this.wrote.clear(); this.tried.clear(); this.ready = false; this.score = null; this.verdict = null; }
    const news = fresh ? v.log.filter(e => e.n > this.seen) : [], mile = news.find(e => e.kind === 'done' && e.milestone); if (mile) this.shipping = v.tasks[mile.task]?.milestone; this.v = v; if (!this.G || !fresh || this.keyNow !== this.shape(v)) this.build(); else { if (old.team.some((m, i) => m.vendor !== v.team[i].vendor)) this.cables(); this.dress(old); }
    const { out, shelf, done } = this.slots(v); this.seen = v.log.at(-1)?.n || this.seen;
    for (const [id, b] of this.boxes) if (!out[id]) { b.gone = true; this.boxes.delete(id); this.play(260, t => { b.e.style.opacity = 1 - t; }).then(() => b.e.remove()); }
    const order = Object.keys(out).sort((a, b) => (out[a] > out[b]) - (out[a] < out[b])); let late = 0;
    for (const id of order) {
      const t = v.tasks[id], slot = out[id]; let b = this.boxes.get(id); const isNew = !b; b ||= this.makeBox(t); b.e.classList.toggle('hidden', slot === 'more'); this.mark(b, t); if (slot === 'more') { b.slot = null; continue; }
      if (isNew || !b.slot) { b.slot = slot; const [x, y, k] = this.spot(b); this.place(b, x, y, k); if (fresh) { b.e.style.opacity = 0; const d = 70 * late++; this.play(d).then(() => this.play(420, q => { const [x, y, k] = this.spot(b); b.e.style.opacity = Math.min(1, q * 2); this.place(b, x, y - (1 - q * q) * 46, k); })).then(() => this.land(b)); } continue; }
      if (b.slot === slot || b.going === slot) continue; const passed = slot === 'gate'; b.going = slot;
      if (slot.startsWith('shelf') && b.slot.startsWith('shelf')) { b.next = (b.next || Promise.resolve()).then(() => { b.slot = slot; return this.arc(b, () => this.spot(b), 420, 6); }); }
      else if (passed) this.move(b, 'gate').then(() => this.test(true)); else { const party = slot.startsWith('out') && !b.slot.startsWith('out'), wait = news.some(e => ['start', 'check'].includes(e.kind) && e.task === id) ? 700 : 0, last = party && this.shipping === t.milestone; this.play(wait).then(() => this.move(b, slot)).then(() => { if (!party) return; this.party(this.G.out.x, this.G.out.L - 90); for (const m of this.mates.values()) m.cheer(); if (last) this.play(1500).then(() => this.leave()).then(() => { this.shipping = null; if (this.v) this.sync(this.v); }); }); }
    }
    for (const e of news) {
      if (e.kind === 'gate' && !e.ok) { const b = this.boxes.get(e.task); if (b) { const home = b.slot; this.move(b, 'gate').then(() => this.test(false)).then(() => this.mates.get(v.tasks[e.task]?.by)?.oops()).then(() => this.move(b, home)); } }
      if (e.kind === 'start' || e.kind === 'check' || e.kind === 'send') this.fly2('lead', e.member, 'lamp'); if (e.kind === 'report') this.fly2(e.member, 'lead', v.team.find(m => m.id === e.member)?.vendor);
      if (e.kind === 'verdict') { this.mates.get(e.member)?.nod(); const by = this.mates.get(v.tasks[e.task]?.by); e.ok ? by?.cheer() : by?.oops(); } if (e.kind === 'team' && e.op === 'set') this.mates.get(e.member)?.flip();
    }
    if (!v.team.some(m => m.busy) && !Object.values(v.tasks).some(t => t.status === 'building' || t.status === 'checking')) { this.verdict = null; this.lamp(); } else { const g0 = Object.values(v.tasks).find(t => t.status === 'building' && t.gate); if (g0 && !news.length && this.verdict === undefined) { this.verdict = g0.gate.ok; this.lamp(); } }
    this.counts(shelf, done); this.lively(v); this.ready = true;
  }
  counts(shelf, done) { for (const [k, n, x, y] of [['more', shelf ? `${fa(shelf)}+ تای دیگه` : '', this.G.shelf.x, this.G.shelf.rows[2] - 50], ['total', done ? `${fa(done)} تحویل` : '', this.G.out.x, this.G.rows.at(-1).top + 38]]) { let e = this.over.querySelector(`.tally.${k}`); if (!e) this.over.append(e = h(`span.tally.${k}`)); e.textContent = n; e.hidden = !n; e.style.left = `${x}px`; e.style.top = `${y}px`; } }
  mark(b, t) {
    const c = t.criteria || [], key = `${c.map(x => x.ok).join()}|${t.status}|${t.alone}|${t.tries}`; if (b.key === key) return; b.key = key; const p = $('.lights5', b.e), show = ['building', 'checking'].includes(t.status) && c.length; const row = c.length > 8 ? 5 : 4, rows = Math.ceil(c.length / row); p.innerHTML = show ? c.map((x, i) => { const j = Math.floor(i / row), n = j === rows - 1 ? c.length - j * row : row; return `<circle class="${x.ok === true ? 'ok' : x.ok === false && x.note ? 'bad' : ''}" cx="${((n - 1) / 2 - i % row) * 6.2}" cy="${(j - rows + 1) * 6.2}" r="2.300"/>`; }).join('') : '';
    b.e.classList.toggle('done', t.status === 'done'); b.e.classList.toggle('lost', !!t.alone || t.status === 'blocked'); b.e.classList.toggle('again', t.tries > 0 && t.status !== 'done'); b.e.setAttribute('aria-label', t.title);
  }
  dress() {
    const v = this.v; this.awake = !v.paused && (v.lead.state === 'thinking' || v.team.some(m => m.busy)); this.cat?.toggleAttribute('data-nap', !this.awake);
    for (const m of v.team) {
      const mate = this.mates.get(m.id); if (!mate) continue; mate.dress(m.vendor); const p = m.role === 'lead' ? this.G.lead : this.G.seats[m.id]; p.button.style.setProperty('--c', `var(--${m.vendor})`); p.button.dataset.level = LEVEL.indexOf(m.effort) + 1;
      const now = mood(v, m); mate.set(now);
      const word = wordOf(v, m);
      $('b', p.button).textContent = m.name; p.word = word; p.button.dataset.mood = now; p.button.setAttribute('aria-label', `${m.name}، ${m.brain}، ${word || m.busy.title}`);
      this.lines[m.id]?.setAttribute('class', `wire${now === 'work' ? ' live' : ''}${m.plugged && m.state === 'on' ? '' : ' dead'}`); this.glow.querySelector(`[data-lamp="${m.id}"]`)?.classList.toggle('on', now === 'work' || now === 'ask');
    }
    this.glow.querySelector('[data-lamp="shelf"]')?.classList.toggle('on', Object.values(v.tasks).some(t => t.status === 'todo'));
    for (const u of this.over.querySelectorAll('.unit')) this.power(u, v.power?.[u.dataset.unit], u.dataset.unit); this.root.classList.toggle('paused', v.paused);
    const shot = v.shots.filter(x => x.file && /\.(png|jpe?g|webp|gif)$/i.test(x.file)).at(-1), src = shot && this.act.file(shot.file), on = v.live ? v.live.state : ''; if (this.tvButton && this.tvButton.dataset.src !== `${src}${on}`) { this.tvButton.dataset.src = `${src}${on}`; this.tvButton.title = on ? 'خودِ برنامه رو باز کن و امتحانش کن' : ''; this.tvButton.replaceChildren(...[src ? h('img', { src, alt: shot.say, onload: e => { const i = e.currentTarget; if (i.naturalWidth > i.naturalHeight * 2.2) Object.assign(i.style, { objectFit: 'contain', objectPosition: 'center' }); /* of a wide strip the middle alone says nothing */ } }) : h('span.wait', h('i'), h('i'), h('i'), h('em', on ? 'بزن تا بازش کنم' : 'نتیجه این‌جا میاد')), ].filter(Boolean)); this.onair.hidden = on !== 'up'; }
    this.post(v);
  }
  /** The sign over the hall: what the lead said last, word by word on its flaps, like the board of a station. */
  post(v) {
    const bad = v.lead.rescue, line = v.line, say = bad ? bad.text : line?.text || headline(v).text, at = bad ? 0 : line?.at || 0, lead = v.team.find(m => m.role === 'lead'); part(this.voice, [lead.vendor, !!bad], () => { const f = face('lead', 30); f.style.setProperty('--c', `var(--${lead.vendor})`); return [f, h('b', 'سرتیم')]; }); this.when.hidden = !at; if (at) { this.when.textContent = clock(at); this.when.title = ago(at); }
    if (say === this.said) return; const first = this.said === undefined || !this.ready; this.said = say; this.leaf = 0; this.notice.classList.toggle('n-bad', !!bad); this.notice.setAttribute('aria-label', `تابلوی سرتیم: ${say}`); this.notice.title = `${say}\nبزن تا خبرهای قبلی رو ببینی`; this.flaps.replaceChildren(...say.split(/\s+/).filter(Boolean).map((w, i) => h('i', { style: { '--i': i } }, w))); this.notice.classList.remove('n-turn'); this.fit(); if (first || this.calm) return; void this.notice.offsetWidth; this.notice.classList.add('n-turn'); this.mates.get('lead')?.announce(3000);
  }
  /** Long lines get smaller letters, then a second row; what still does not fit comes on the next leaf, as in a station. Nothing is ever cut off. */
  fit() {
    const b = this.flaps, c = this.notice.classList, words = [...b.children]; c.remove('n-small', 'n-two'); for (const w of words) w.hidden = false; this.leaves = null; this.dots.hidden = true; const over = () => b.scrollWidth > b.clientWidth + 1; if (!b.clientWidth || !over()) return; c.add('n-small'); if (!over()) return;
    c.add('n-two'); const lay = () => [...new Set(words.map(w => w.offsetTop))]; if (lay().length < 3) return; this.dots.replaceChildren(h('i')); this.dots.hidden = false; const rows = lay(), n = Math.ceil(rows.length / 2), per = rows.length / n, leaf = w => Math.floor(rows.indexOf(w.offsetTop) / per), at = words.map(leaf); this.leaves = Array.from({ length: n }, (_, i) => words.filter((_, k) => at[k] === i)); this.leaf = Math.min(this.leaf || 0, n - 1); this.dots.replaceChildren(...this.leaves.map(() => h('i'))); this.leafAt = this.clock; this.show(this.leaf);
  }
  show(i) { this.leaf = i; this.leaves.forEach((l, k) => l.forEach((w, j) => { w.hidden = k !== i; w.style.setProperty('--i', j); })); [...this.dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); }
  /** The next leaf, after there was time to read this one. */
  turn() { const l = this.leaves; if (!l || this.clock - this.leafAt < 1600 + l[this.leaf].reduce((n, w) => n + w.textContent.length, 0) * 62) return; this.leafAt = this.clock; this.show((this.leaf + 1) % l.length); if (this.calm) return; this.notice.classList.remove('n-turn'); void this.notice.offsetWidth; this.notice.classList.add('n-turn'); }
  /** Follows the real steps: what each one's hands do, the words on the plates, the board, the test display. */
  lively(v) {
    if (!this.G || v !== this.v) return; const N = this.app.now, given = v.places || {}; let test = null, busy = false;
    for (const m of v.team) {
      const mate = this.mates.get(m.id), p = m.role === 'lead' ? this.G.lead : this.G.seats[m.id]; if (!mate || !p?.button) continue; const pose = N.pose(m.id), d = pose && doing(N, m.id, given), works = p.button.dataset.mood === 'work'; mate.act(works ? pose?.k || null : null, pose?.since || 0); const sm = $('small', p.button), w = !works && p.word ? p.word : d ? SHORT[d.step?.k || 'think'] || 'کار می‌کنه' : p.word || 'کار می‌کنه'; if (sm.firstChild?.textContent !== w || !!(works && m.busy) !== !!$('time', sm)) sm.replaceChildren(h('span', w), ...works && m.busy ? [h('time', { 'data-clock': m.busy.at }, ticks(Date.now() - m.busy.at))] : []);
      const steps = N.seats[m.id]?.steps || [], wrote = steps.findLast(s => s.k === 'write' && s.end && (s.add || s.del)), was = this.wrote.get(m.id); if (wrote && wrote.n !== was) { this.wrote.set(m.id, wrote.n); if (was !== undefined && N.time() - wrote.end < 15_000) this.count(m.id, wrote.add, wrote.del); } else if (!wrote) this.wrote.set(m.id, 0); const tried = steps.findLast(s => kind(s) === 'test' && s.end && s.pass !== undefined), last = this.tried.get(m.id); if ((tried?.n || 0) !== last) { this.tried.set(m.id, tried?.n || 0); if (last !== undefined && tried && N.time() - tried.end < 15_000) tried.fail ? mate.oops() : mate.cheer(1100); }
      if (m.role === 'lead' ? v.lead.state === 'thinking' : m.busy && N.seats[m.id]?.on === m.busy.on) for (const s of steps) if (kind(s) === 'test') { /* not what somebody tested on the piece before this one */ if (!s.end) busy = true; else if (s.pass !== undefined && (!test || s.end > test.end)) test = s; }
    }
    if (test && test.n !== this.testN) { this.testN = test.n; this.score = { pass: test.pass, fail: test.fail || 0 }; this.verdict = !test.fail; this.lamp(); } this.stillTesting = busy; if (busy && !this.scanning) { this.scanning = true; this.lamp(); const go = () => this.play(1500, t => this.scan(t)).then(() => { if (this.stillTesting && this.on) go(); else { this.scanning = false; this.lamp(); } }); go(); } this.board.sync(v); this.strip(); this.board.el.classList.toggle('on', !!N.last || v.team.some(m => N.busy(m.id)));
  }
  strip() {
    const N = this.app.now, id = this.board.at || N.last?.member, all = (N.seats[id]?.steps || []).filter(s => !['think', 'tidy'].includes(s.k)), room = Math.floor((this.G.board.w - 16) / 9), l = all.slice(-room);
    part(this.leds, [id, room, l.map(s => [s.n, !!s.end, tone(s)])], () => Array.from({ length: room }, (_, i) => { const s = l[i]; return h('i', s ? { class: `${tone(s)}${s.end ? '' : ' now'}`, style: { '--t': `var(--${TINT[kind(s)] || 'dim'})` } } : null); }));
  }
  power(u, list = [], vn) {
    const name = { claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' }[vn], on = list.filter(a => a.state !== 'off'), x = sum(list); if (!part(u, on.map(a => [a.id, a.state, a.left, a.jobs.length > 0, !!a.lead]), () => [h('span.holes', h('i'), h('i')), h('b', name, x.on > 0 && h('small', x.ready < x.on ? `${fa(x.ready)}/${fa(x.on)}` : fa(x.on))), x.on > 0 && dial(x.now, u), x.on ? h('span.cells', on.map(a => h('i', { class: `${a.state}${a.jobs.length ? ' work' : ''}${a.left.now < 12 || a.left.week < 5 ? ' low' : ''}` }, h('b', { style: { height: `${Math.max(6, Math.min(a.left.now, a.left.week * 4))}%` } })))) : h('em', 'خاموشه', h('span', '؛ روشن کن'))])) return; u.classList.toggle('empty', !x.on);
    const say = x.on ? `${name}: ${fa(x.on)} حساب روشن، ${fa(x.ready)} تا جا داره. ${fa(x.now)} درصد از سهمیهٔ الان و ${fa(x.week)} درصد از سهمیهٔ هفته مونده` : `هیچ حسابی از ${name} روشن نیست`; u.setAttribute('aria-label', say); u.title = say;
  }
}
export { isDark };
