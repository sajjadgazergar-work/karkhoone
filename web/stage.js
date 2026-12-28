// The hall. Everything that moves here stands for something that really happened: a hand-over, a check, a report, a delivery.
import { sum } from '../lib/power.mjs';
import { CAT, BODY, Mate, stand } from './cast.js';
import { $, NS, clamp, fa, g, h, icon, io, lerp, span } from './util.js';

const SIGN = { shelf: 'صف کار', build: 'ساخت', gate: 'تست خودکار', review: 'بازرسی', out: 'تحویل' };
const LEVEL = ['low', 'medium', 'high', 'xhigh', 'max'];
const SIZE = { small: 20, normal: 25, sensitive: 29 };
const rnd = (a, b) => a + Math.random() * (b - a);

/** Where everything stands, for a given width. Wide: one belt from right to left. Narrow: the belt turns once. */
function plan(W, n) {
  const phone = W < 620, G = { W, phone, seats: {} }, share = (list, x0, x1, desk, floor, kMax = .98) => { // x0 is the right edge
    const w = Math.min(phone ? 104 : 124, (x0 - x1) / Math.max(1, list.length)), used = w * list.length, from = (x0 + x1) / 2 + used / 2;
    list.forEach((id, i) => { const k = clamp(w / 118, .56, kMax); G.seats[id] = { x: from - w * (i + .5), w: w - 8, k, desk, floor }; });
  };
  if (phone) {
    G.U = 176; G.rows = [{ top: 188, L: 362 }, { top: 374, L: 546 }]; const r1 = G.rows[0].L, r2 = G.rows[1].L; G.wire = r2 + 6; G.unit = r2 + 40; G.H = r2 + 116;
    G.lead = { x: W - 62, w: 108, k: .84, desk: G.U - 40 }; share(n.studio, W - 122, 8, G.U - 34, 0, .62);
    G.shelf = { x: W - 48, L: r1, w: 72 }; share(n.build, W - 92, 26, r1 - 56, 1, .86); G.gate = { x: 58, L: r2 }; share(n.review, W - 92, 98, r2 - 56, 2, .86); G.out = { x: W - 46, L: r2, w: 78 };
    G.belt = [[W - 8, r1 - 15], [30, r1 - 15], [16, r1 - 6], [16, r2 - 26], [30, r2 - 15], [W - 8, r2 - 15]];
  } else {
    G.U = 190; G.rows = [{ top: 204, L: 412 }]; const L = 412, wide = W > 880; G.wire = L + 6; G.unit = L + 48; G.H = L + 124;
    G.lead = { x: W - (wide ? 104 : 84), w: 136, k: 1, desk: G.U - 46 }; const studio = Math.min(n.studio.length * 122, W * .3); share(n.studio, 14 + studio, 14, G.U - 46, 0, .86);
    G.tv = { w: wide ? 132 : 96, h: wide ? 84 : 62, y: 44, x: 14 + studio + (wide ? 92 : 62) }; const sw = wide ? 104 : 84; G.shelf = { x: W - 16 - sw / 2, L, w: sw }; G.out = { x: 16 + sw / 2 + 4, L, w: sw + 8 };
    const a = W - 26 - sw, z = 34 + sw, gw = wide ? 92 : 74, room = a - z - gw, b = Math.max(1, n.build.length), c = Math.max(1, n.review.length), cut = a - room * (b + .3) / (b + c + .6); G.gate = { x: cut - gw / 2, L };
    share(n.build, a, cut, L - 60, 1); share(n.review, cut - gw, z, L - 60, 2); G.belt = [[W - 10, L - 16], [10, L - 16]];
  }
  const cols = 3, uw = (W - 24) / cols; G.units = { claude: W - 12 - uw / 2, codex: W / 2, gemini: 12 + uw / 2 }; G.uw = uw - 10;
  let d = 0; G.len = G.belt.map((p, i) => i ? d += Math.hypot(p[0] - G.belt[i - 1][0], p[1] - G.belt[i - 1][1]) : 0);
  G.at = s => { const i = Math.max(1, G.len.findIndex(x => x >= s)) || G.len.length - 1, j = s >= G.len.at(-1) ? G.len.length - 1 : i, k = (s - G.len[j - 1]) / (G.len[j] - G.len[j - 1]); return [lerp(G.belt[j - 1][0], G.belt[j][0], k), lerp(G.belt[j - 1][1], G.belt[j][1], k)]; };
  G.near = (x, L) => phone && L === G.rows[1].L ? G.len[4] + clamp(x - 30, 0, W) : clamp(G.belt[0][0] - x, 0, G.len[1]);
  return G;
}

/* the sash window (orosi): a fan of coloured glass over a view of the real time of day */
function orosi(x, y, w, hgt, sky) {
  const r = w / 2, base = y + r, panes = ['claude', 'need', 'codex', 'gemini', 'violet']; let s = `<path class="sky" d="M${x - r} ${y + hgt}V${base}A${r} ${r} 0 0 1 ${x + r} ${base}V${y + hgt}Z" fill="${sky.fill}"/>${sky.things(x, base, r)}`;
  panes.forEach((c, i) => { const a0 = Math.PI * (1 + i / 5), a1 = Math.PI * (1 + (i + 1) / 5), q = r * .42, p = (a, d) => `${(x + Math.cos(a) * d).toFixed(1)} ${(base + Math.sin(a) * d).toFixed(1)}`; s += `<path class="glassy" style="fill:var(--${c})" d="M${p(a0, q)}L${p(a0, r)}A${r} ${r} 0 0 1 ${p(a1, r)}L${p(a1, q)}A${q} ${q} 0 0 0 ${p(a0, q)}Z"/>`; });
  const f = d => `M${x - r} ${y + hgt}V${base}A${r} ${r} 0 0 1 ${x + r} ${base}V${y + hgt}Z`; s += `<g class="lattice"><path d="${f()}"/>${[1, 2, 3, 4].map(i => { const a = Math.PI * (1 + i / 5); return `<path d="M${x + Math.cos(a) * r * .42} ${base + Math.sin(a) * r * .42}L${x + Math.cos(a) * r} ${base + Math.sin(a) * r}"/>`; }).join('')}<path d="M${x - r * .42} ${base}A${r * .42} ${r * .42} 0 0 1 ${x + r * .42} ${base}M${x - r} ${base}H${x + r}M${x - r / 3} ${base}V${y + hgt}M${x + r / 3} ${base}V${y + hgt}M${x - r} ${(base + y + hgt) / 2}H${x + r}"/></g>`; return s;
}
function skyNow(date = new Date()) {
  const t = date.getHours() + date.getMinutes() / 60, mode = t < 5.5 || t >= 19.5 ? 'night' : t < 7.5 || t >= 17.5 ? 'dusk' : 'day';
  return { mode, fill: `url(#sky-${mode})`, things: (x, y, r) => mode === 'night' ? `<circle class="moon" cx="${x + r * .5}" cy="${y + 16}" r="6"/>${[[-.7, 10], [-.3, 30], [.1, 14], [.75, 44], [-.55, 48]].map(([a, b]) => `<circle class="star" cx="${x + r * a}" cy="${y + b}" r="1"/>`).join('')}` : mode === 'dusk' ? `<circle class="sun" cx="${x - r * .3}" cy="${y + 44}" r="10"/>` : `<circle class="sun" cx="${x + r * .5}" cy="${y + 16}" r="8"/><path class="cloud" d="M${x - r * .8} ${y + 36}q4-9 13-6 5-9 14-3 9-1 9 9z"/>` };
}

export class Stage {
  constructor(root, act) {
    Object.assign(this, { root, act, mates: new Map(), boxes: new Map(), tweens: new Set(), moving: 0, clock: 0, pointer: null, fx: [], seen: 0, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
    this.svg = g('svg', { class: 'scene', role: 'img', 'aria-label': 'سالن کارخونه' }); this.svg.innerHTML = '<defs><linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6db7f2"/><stop offset="1" stop-color="#cfeafd"/></linearGradient><linearGradient id="sky-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4b9a"/><stop offset=".6" stop-color="#e27a72"/><stop offset="1" stop-color="#ffc57a"/></linearGradient><linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1330"/><stop offset="1" stop-color="#2b3568"/></linearGradient><linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-lamp" stop-opacity=".34"/><stop offset="1" class="s-lamp" stop-opacity="0"/></linearGradient><pattern id="kashi" width="28" height="14" patternUnits="userSpaceOnUse"><path class="k0" d="M0 0h28v14H0z"/><path class="k1" d="M14 1.200l1.700 1.700h2.400v2.400L19.800 7l-1.700 1.700v2.400h-2.400L14 12.800l-1.700-1.700H9.900V8.700L8.200 7l1.700-1.700V2.900h2.400zM0 3.600L3.400 7 0 10.400zM28 3.600V10.400L24.600 7z"/><path class="k2" d="M14 4.300L16.700 7 14 9.700 11.300 7z"/></pattern></defs>';
    for (const n of ['back', 'wires', 'far', 'desks', 'belt', 'pile', 'near', 'fly']) this[n] = g('g', { class: `l-${n}` }, this.svg); this.over = h('div.over'); this.bubble = h('div.bubble', { role: 'status', hidden: true }); this.tip = h('div.hint', { hidden: true }); root.append(this.svg, this.over, this.bubble, this.tip);
    new ResizeObserver(() => { const w = Math.round(root.clientWidth); if (w && w !== this.G?.W && this.v) this.build(); }).observe(root);
    root.addEventListener('pointermove', e => { const r = root.getBoundingClientRect(); this.pointer = [e.clientX - r.left, e.clientY - r.top, performance.now()]; }, { passive: true }); root.addEventListener('pointerleave', () => { this.pointer = null; });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { this.calm = e.matches; }); document.addEventListener('visibilitychange', () => { this.last = 0; }); requestAnimationFrame(t => this.frame(t));
  }
  /* time */
  play(ms, fn) { return new Promise(done => { this.tweens.add({ t: 0, ms: Math.max(1, this.calm ? Math.min(ms, 160) : ms), fn, done }); }); }
  frame(now) {
    requestAnimationFrame(t => this.frame(t)); const raw = now - (this.last || now - 16); const lively = this.tweens.size || this.fx.length || [...this.mates.values()].some(m => m.lively) || this.pointer && now - this.pointer[2] < 2500; if (!lively && raw < 85) return; if (document.hidden || !this.G) { this.last = now; return; }
    const dt = Math.min(90, raw); this.last = now; this.clock += dt;
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.ms); w.fn?.(k); if (k === 1) { this.tweens.delete(w); w.done(); } }
    const eye = this.pointer && now - this.pointer[2] < 2500 ? this.pointer : null;
    for (const m of this.mates.values()) { m.draw(dt, this.clock, eye || this.watch, this.calm || !lively); if (m.hit && !this.calm) { const c = { designer: ['claude', 'need', 'codex', 'violet'][Math.random() * 4 | 0], worker: 'line2' }[m.role] || 'need'; for (let i = 0; i < 3; i++) this.spark(m.x + rnd(-6, 6) * m.k, m.y - 32 * m.k, c, 1); } }
    for (const p of [...this.fx]) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gy * dt; p.r += p.vr * dt; if (p.life <= 0) { p.e.remove(); this.fx.splice(this.fx.indexOf(p), 1); } else { p.e.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.r.toFixed(0)})`); p.e.style.opacity = Math.min(1, p.life / 260); } }
  }
  spark(x, y, colour, power, big) { if (this.fx.length > 90) return; const e = g(big ? 'rect' : 'circle', big ? { width: 5, height: 8, rx: 1.5 } : { r: rnd(1, 2) }, this.fly); e.style.fill = `var(--${colour})`; this.fx.push({ e, x, y, vx: rnd(-.09, .09) * power, vy: rnd(-.16, -.05) * power, gy: big ? .0004 : .0005, vr: big ? rnd(-.5, .5) : 0, r: 0, life: big ? rnd(900, 1700) : rnd(200, 420) }); }
  party(x, y, n = 46) { if (!this.calm) for (let i = 0; i < n; i++) this.spark(x + rnd(-20, 20), y, ['claude', 'codex', 'gemini', 'need', 'violet'][i % 5], 2.4, true); }

  /* the fixed things */
  build() {
    const v = this.v, W = Math.round(this.root.clientWidth) || 728, on = z => v.team.filter(m => m.role !== 'lead' && m.zone === z).map(m => m.id), n = { studio: on('studio'), build: on('build'), review: on('review') }, room = { studio: 2, build: 3, review: 2 };
    for (const z of W < 620 ? ['build', 'review'] : ['studio', 'build', 'review']) if (n[z].length < room[z] && (W >= 620 || !n[z].length || z === 'build' && n[z].length < 2)) n[z].push(`+${z}`);
    const G = this.G = plan(W, n), sky = skyNow(); this.keyNow = this.shape(v); this.svg.setAttribute('viewBox', `0 0 ${W} ${G.H}`); this.svg.setAttribute('height', G.H); this.root.style.height = `${G.H}px`; this.root.dataset.sky = sky.mode;
    const L = G.rows.at(-1).L, lamp = (x, y, len, id) => `<g class="lamp" data-lamp="${id}"><path class="cone" d="M${x - 9} ${y + len + 7}L${x - 54} ${y + len + 128}H${x + 54}L${x + 9} ${y + len + 7}Z" fill="url(#cone)"/><path class="cord" d="M${x} ${y}V${y + len}"/><path class="shade2" d="M${x - 15} ${y + len + 9}Q${x - 12} ${y + len - 3} ${x} ${y + len - 3}T${x + 15} ${y + len + 9}Z"/><circle class="bulb" cx="${x}" cy="${y + len + 9}" r="3.600"/></g>`;
    const sign = (x, y, k, w) => `<g class="sign" data-sign="${k}"><path class="cord" d="M${x - w / 2 + 9} ${y - 12}V${y}M${x + w / 2 - 9} ${y - 12}V${y}"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="21" rx="5"/><text x="${x}" y="${y + 15}">${SIGN[k]}</text></g>`;
    const mid = l => l.length ? (Math.max(...l.map(i => G.seats[i].x)) + Math.min(...l.map(i => G.seats[i].x))) / 2 : 0, r1 = G.rows[0], bricks = (x, y, a, b) => { let d = ''; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if ((i * 7 + j * 3) % 5 < 2) d += `M${x + i * 26 + (j % 2) * 13} ${y + j * 11}h18`; return `<path class="brick" d="${d}"/>`; };
    let s = `<rect class="wall" width="${W}" height="${G.U}" rx="16"/><rect class="wall low" y="${G.U}" width="${W}" height="${L - G.U}"/><rect class="cellar" y="${L}" width="${W}" height="${G.H - L}" rx="16"/><rect class="cellar" y="${L}" width="${W}" height="30"/>`;
    s += bricks(24, G.phone ? 26 : 34, Math.floor(W / 30), 4) + bricks(20, r1.top + 48, Math.floor(W / 30), 4);
    if (!G.phone) { s += orosi(G.lead.x, 14, 150, G.U - 26, sky); if (n.studio.length) s += orosi(mid(n.studio), 26, 104, G.U - 52, sky); s += `<path class="ray" d="M${G.lead.x - 72} ${G.U}L${G.lead.x - 170} ${G.U}L${G.lead.x - 30} 60Z"/>`; } else s += orosi(G.lead.x, 12, 112, G.U - 22, sky);
    if (G.tv) { const t = G.tv; s += `<path class="cord" d="M${t.x - t.w / 3} 0V${t.y}M${t.x + t.w / 3} 0V${t.y}"/><rect class="tv" x="${t.x - t.w / 2 - 5}" y="${t.y - 5}" width="${t.w + 10}" height="${t.h + 10}" rx="9"/><rect class="tvin" x="${t.x - t.w / 2}" y="${t.y}" width="${t.w}" height="${t.h}" rx="5"/>`; }
    G.edge = G.tv ? G.tv.x + G.tv.w / 2 + 12 : 0;
    if (W > 780) { const cx = G.tv.x + G.tv.w / 2 + 44; G.edge = cx + 30; s += `<g class="wallclock" transform="translate(${cx} 62)"><circle r="17"/><path class="hh" d="M0 0V-8"/><path class="mm" d="M0 0V-12"/><circle class="dot" r="1.800"/></g>`; }
    s += G.rows.map((r, i) => `<rect class="slab" y="${(i ? G.rows[i - 1].L : G.U)}" width="${W}" height="${r.top - (i ? G.rows[i - 1].L : G.U)}"/>`).join('') + `<path class="edge" d="M0 ${G.U}H${W}${G.phone ? `M0 ${r1.L}H${W}` : ''}M0 ${L}H${W}"/>`;
    const seatsOf = z => n[z].map(i => G.seats[i].x), top = r1.top, top2 = G.rows.at(-1).top;
    s += lamp(G.shelf.x, top, 14, 'shelf') + seatsOf('build').map((x, i) => lamp(x, top, 14, n.build[i])).join('') + seatsOf('review').map((x, i) => lamp(x, top2, 14, n.review[i])).join('') + lamp(G.out.x, top2, 14, 'out');
    const between = z => { const x = seatsOf(z).sort((a, b) => b - a); return x.length > 1 ? (x[0] + x[1]) / 2 : x[0] - 66; };
    if (!G.phone) s += sign(G.shelf.x, top + 34, 'shelf', 66) + sign(between('build'), top + 10, 'build', 58) + sign(G.gate.x, top + 34, 'gate', 84) + sign(between('review'), top + 10, 'review', 64) + sign(G.out.x, top + 34, 'out', 62); else s += sign(W - 48, top + 34, 'shelf', 62) + sign(G.out.x, top2 + 34, 'out', 58);
    const sh = G.shelf, y0 = sh.L - 26; s += `<g class="shelf"><path d="M${sh.x - sh.w / 2} ${y0 - 102}V${y0 + 4}M${sh.x + sh.w / 2} ${y0 - 102}V${y0 + 4}"/>${[0, 1, 2].map(i => `<rect x="${sh.x - sh.w / 2 - 3}" y="${y0 - i * 35}" width="${sh.w + 6}" height="5" rx="2.500"/>`).join('')}</g><text class="more" x="${sh.x}" y="${y0 - 106}"></text>`;
    const o = G.out, oy = o.L - 22; s += `<g class="pallet"><rect x="${o.x - o.w / 2}" y="${oy}" width="${o.w}" height="6" rx="2"/><path d="M${o.x - o.w / 2 + 8} ${oy + 6}v6M${o.x} ${oy + 6}v6M${o.x + o.w / 2 - 8} ${oy + 6}v6"/></g><text class="more out" x="${o.x}" y="${oy - 92}"></text>`;
    this.back.innerHTML = s; const now = new Date(), hh = $('.hh', this.back); if (hh) { hh.setAttribute('transform', `rotate(${now.getHours() % 12 * 30 + now.getMinutes() / 2})`); $('.mm', this.back).setAttribute('transform', `rotate(${now.getMinutes() * 6})`); }
    this.belt.innerHTML = `<path class="track" d="M${G.belt.map(p => p.join(' ')).join('L')}"/><path class="tread" d="M${G.belt.map(p => p.join(' ')).join('L')}"/>`; this.belt.firstChild.setAttribute('transform', 'translate(0 5)'); this.belt.lastChild.setAttribute('transform', 'translate(0 5)');
    const q = G.gate; this.gateBack ||= g('g', { class: 'gate' }); this.back.append(this.gateBack); this.gateFront ||= g('g', { class: 'gate front' }); this.belt.append(this.gateFront);
    this.gateBack.innerHTML = `<path class="frame" d="M${q.x - 29} ${q.L - 10}V${q.L - 78}Q${q.x - 29} ${q.L - 96} ${q.x - 11} ${q.L - 96}H${q.x + 11}Q${q.x + 29} ${q.L - 96} ${q.x + 29} ${q.L - 78}V${q.L - 10}"/><rect class="void" x="${q.x - 21}" y="${q.L - 80}" width="42" height="66" rx="8"/>`;
    this.gateFront.innerHTML = `<rect class="head" x="${q.x - 32}" y="${q.L - 104}" width="64" height="24" rx="8"/><circle class="led" cx="${q.x - 18}" cy="${q.L - 92}" r="5.500"/><path class="mark" transform="translate(${q.x + 9} ${q.L - 92})"/><path class="scan" d="M${q.x - 20} ${q.L - 70}H${q.x + 20}"/>`;
    this.desks.replaceChildren(); this.over.replaceChildren(); this.wires.replaceChildren(); this.pet();
    G.lead.floor = 0;
    for (const [id, p] of [['lead', G.lead], ...Object.entries(G.seats)]) {
      const empty = id[0] === '+', low = p.floor === 0 ? G.U : G.phone && p.floor === 1 ? r1.L : L, d = g('g', { class: `desk${empty ? ' empty' : ''}`, 'data-desk': id }, this.desks), hgt = p.floor === 0 ? low - p.desk - 1 : 38; p.low = low;
      d.innerHTML = `<rect class="front" x="${p.x - p.w / 2 + 4}" y="${p.desk + 4}" width="${p.w - 8}" height="${hgt - 4}" rx="7"/><rect class="top" x="${p.x - p.w / 2}" y="${p.desk}" width="${p.w}" height="8" rx="4"/>${id === 'lead' ? `<g transform="translate(${p.x + 46} ${p.desk})"><path class="tea" d="M-6-14H6L4-1Q0 1-4-1Z"/><path class="steam" d="M-2-18q-3-4 0-8M3-18q-3-4 0-8"/></g><g transform="translate(${p.x - 50} ${p.desk})"><path class="leaf" d="M0-9C-9-14-10-24-4-29 1-22 2-16 0-9ZM0-9C8-12 12-20 9-27 2-23-1-16 0-9Z"/><path class="pot" d="M-7-10H7L5 0H-5Z"/></g>` : ''}`;
      if (empty) { const z = id.slice(1); this.over.append(h('button.seat.empty', { type: 'button', style: { left: `${p.x - p.w / 2}px`, top: `${p.desk - 62 * p.k}px`, width: `${p.w}px`, height: `${62 * p.k + hgt}px` }, 'aria-label': 'یه نفر به این میز اضافه کن', onclick: e => this.act.hire(z, e.currentTarget) }, h('span.plus', icon('plus', 16)), h('span.plate', h('b', 'جای خالی')))); continue; }
      const body = v.team.find(m => m.id === id), t = BODY[body.role].top * p.k, foot = stand(body.role) * p.k; this.over.append(p.button = h('button.seat', { type: 'button', 'data-seat': id, style: { left: `${p.x - p.w / 2}px`, top: `${p.desk + foot + t}px`, width: `${p.w}px`, height: `${-t - foot + hgt}px` }, onclick: e => this.act.member(id, e.currentTarget) }, h('span.plate', h('b'), h('small'))));
      const plug = h('button.plug', { type: 'button', style: { left: `${p.x + p.w / 2 - 15}px`, top: `${p.desk + hgt - 13}px` }, title: 'بکش روی یه پریز دیگه تا مغزش عوض بشه', 'aria-label': `عوض کردن مغز ${body.name}`, onpointerdown: e => this.drag(e, id), onclick: e => { if (!this.dragged) this.act.member(id, p.button); } }); if (id !== 'lead') this.over.append(plug); p.plug = [p.x + p.w / 2 - 6, p.desk + hgt - 4];
    }
    for (const [vn, x] of Object.entries(G.units)) this.over.append(h('button.unit', { type: 'button', 'data-unit': vn, style: { left: `${x - G.uw / 2}px`, top: `${G.unit}px`, width: `${G.uw}px`, '--c': `var(--${vn})` }, onclick: e => this.act.unit(vn, e.currentTarget) }));
    if (G.tv) this.over.append(this.tvButton = h('button.screen', { type: 'button', style: { left: `${G.tv.x - G.tv.w / 2}px`, top: `${G.tv.y}px`, width: `${G.tv.w}px`, height: `${G.tv.h}px` }, onclick: () => this.act.screen() })); else this.tvButton = null;
    for (const m of v.team) { const p = m.role === 'lead' ? G.lead : G.seats[m.id]; let mate = this.mates.get(m.id); if (!mate) { mate = new Mate(m.role, this.far, this.near); this.mates.set(m.id, mate); if (this.ready) mate.hop(); } mate.put(p.x, p.desk + stand(m.role) * p.k, p.k); }
    for (const [id, m] of this.mates) if (!v.team.some(x => x.id === id)) { m.remove(); this.mates.delete(id); }
    for (const b of this.boxes.values()) if (b.slot) { const p = this.spot(b); this.place(b, ...p); }
    this.cables(); this.dress(); this.seat();
  }
  /** The cat sleeps while nobody works and wakes up with the first job. */
  pet() {
    const G = this.G, x = G.phone ? 34 : G.lead.x - (G.W > 880 ? 178 : 142); this.cat = g('g', { class: 'cat', transform: `translate(${x} ${G.U - 1}) scale(${G.phone ? .82 : 1})` }, this.desks);
    this.cat.innerHTML = CAT;
    this.cat.addEventListener('click', () => this.act.cat?.()); this.cat.toggleAttribute('data-nap', !this.awake);
  }
  shape(v) { return v.team.map(m => m.id + m.zone).join(); }

  /* power: every member hangs on the account of its vendor */
  cables() {
    const G = this.G, v = this.v, count = {}; this.wires.replaceChildren(); this.lines = {};
    v.team.forEach((m, i) => {
      const p = m.role === 'lead' ? G.lead : G.seats[m.id], n = count[m.vendor] = (count[m.vendor] || 0) + 1, sx = G.units[m.vendor] + (n - 1) * 13 - (v.team.filter(x => x.vendor === m.vendor).length - 1) * 6.5, y = G.wire + 5 + i * (G.phone ? 3.6 : 4.8) , r = 5, wall = p.low < G.rows.at(-1).L, side = m.role === 'lead' || p.x > G.W * .45 ? 1 : -1, wx = side > 0 ? G.W - 5 - i * 2.5 : 5 + i * 2.5, from = m.role === 'lead' ? [p.x + 40, p.low - 2] : p.plug;
      const turn = (x0, x1) => Math.sign(x1 - x0) || 1, a = wall ? `M${from}V${p.low + 6 - r + 5}H${wx}V${y - r}Q${wx} ${y} ${wx - side * r} ${y}` : `M${from}V${y - r}Q${from[0]} ${y} ${from[0] + turn(from[0], sx) * r} ${y}`, x0 = wall ? wx : from[0], d = `${a}H${sx - turn(x0, sx) * r}Q${sx} ${y} ${sx} ${y + r}V${G.unit + 2}`;
      const e = g('g', { class: 'wire', style: `--c:var(--${m.vendor})` }, this.wires, `<path class="cable" d="${d}"/><path class="pulse" d="${d}"/>${m.role === 'lead' ? '' : `<circle class="end" cx="${from[0]}" cy="${from[1]}" r="4"/>`}`); this.lines[m.id] = e;
    });
  }
  drag(e, id) {
    e.preventDefault(); const start = [e.clientX, e.clientY], m = this.v.team.find(x => x.id === id), G = this.G, r = this.root.getBoundingClientRect(), p = G.seats[id]; this.dragged = false; let over = null;
    const cord = g('g', { class: 'wire held', style: `--c:var(--${m.vendor})` }, this.fly, '<path class="cable"/><circle class="end" r="7"/>'), move = ev => {
      if (!this.dragged && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 6) return; if (!this.dragged) { this.dragged = true; this.root.classList.add('plugging'); this.lines[id].style.opacity = .15; }
      const x = ev.clientX - r.left, y = ev.clientY - r.top, [a, b] = p.plug, sag = Math.min(60, 20 + Math.abs(x - a) * .2); cord.firstChild.setAttribute('d', `M${a} ${b}C${a} ${b + sag} ${x} ${y + sag} ${x} ${y}`); cord.lastChild.setAttribute('transform', `translate(${x} ${y})`);
      const hit = [...this.over.querySelectorAll('.unit')].find(u => { const q = u.getBoundingClientRect(); return ev.clientX > q.left && ev.clientX < q.right && ev.clientY > q.top - 26 && ev.clientY < q.bottom + 10; })?.dataset.unit || null; if (hit !== over) { over = hit; this.over.querySelectorAll('.unit').forEach(u => u.classList.toggle('aim', u.dataset.unit === over)); cord.style.setProperty('--c', `var(--${over || m.vendor})`); }
    }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cord.remove(); this.root.classList.remove('plugging'); this.over.querySelectorAll('.unit').forEach(u => u.classList.remove('aim')); if (this.lines[id]) this.lines[id].style.opacity = ''; if (over && over !== m.vendor) this.act.plug(id, over); setTimeout(() => { this.dragged = false; }, 0); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* pieces */
  spot(b) {
    const G = this.G, [k, i] = b.slot.split(':'), s = SIZE[b.size]; if (k === 'shelf') { const n = Number(i), sh = G.shelf; return [sh.x + (n % 2 ? -1 : 1) * sh.w * .24, sh.L - 26 - (2 - Math.floor(n / 2)) * 35, .92]; }
    if (k === 'gate') return [G.gate.x, G.gate.L - 14, 1]; if (k === 'out') { const n = Number(i), row = n < 3 ? 0 : n < 5 ? 1 : 2, col = [n, n - 3, 0][row], w = Math.min(28, G.out.w / 3.2); return [G.out.x + (col - (2 - row) / 2) * w, G.out.L - 22 - row * 25, .92]; }
    const p = i === 'lead' ? G.lead : G.seats[i]; return p ? [p.x + (i === 'lead' ? -26 : -2) * p.k, p.desk, Math.max(.8, p.k) * (i === 'lead' ? .72 : .96)] : [G.shelf.x, G.shelf.L - 26, .9];
  }
  belted(b) { const G = this.G, [k, i] = b.slot.split(':'), x = this.spot(b)[0], L = k === 'gate' ? G.gate.L : k === 'out' ? G.out.L : k === 'shelf' ? G.shelf.L : G.seats[i]?.low === G.U ? null : G.seats[i]?.low; return L ? G.near(x, L) : null; }
  place(b, x, y, k) { Object.assign(b, { x, y, k }); b.e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})`); }
  arc(b, to, ms, up = 30) { const { x, y, k } = b; return this.play(ms, t => { const q = io(t); this.place(b, lerp(x, to[0], q), lerp(y, to[1], q) - Math.sin(Math.PI * t) * up, lerp(k, to[2], q)); }); }
  move(b, slot) {
    b.next = (b.next || Promise.resolve()).then(async () => {
      if (b.gone || b.slot === slot) return; const from = this.belted(b), was = b.slot; b.slot = slot; const to = this.belted(b), end = this.spot(b); this.pile.append(b.e); this.moving++; this.watch = [end[0], end[1]];
      if (from !== null && to !== null && was) { const a = this.G.at(from); await this.arc(b, [a[0], a[1], .86], 340, 16); this.root.classList.add('rolling'); this.root.classList.toggle('backwards', to < from); const len = Math.abs(to - from); await this.play(clamp(len * 3.2, 420, 1900), t => { const [x, y] = this.G.at(lerp(from, to, io(t))); this.place(b, x, y, .86); }); if (this.moving < 2) this.root.classList.remove('rolling'); } 
      await this.arc(b, this.spot(b), 420, 26); this.moving--; if (!this.moving) this.root.classList.remove('rolling');
    }); return b.next;
  }
  makeBox(t) {
    const s = SIZE[t.size] || 25, e = g('g', { class: `box ${t.size}`, tabindex: -1 }, this.pile); e.innerHTML = `<rect class="card" x="${-s / 2}" y="${-s * .84}" width="${s}" height="${s * .84}" rx="3.500"/><path class="lid" d="M${-s / 2} ${-s * .6}H${s / 2}"/><rect class="tape" x="-3" y="${-s * .84}" width="6" height="${s * .84}"/>${t.size === 'sensitive' ? `<path class="stripe" d="M${-s / 2 + 1} ${-s * .2}H${s / 2 - 1}"/>` : ''}<g class="tick"><circle cy="${-s * .42}" r="7"/><path d="M-3.200 ${-s * .42}l2.300 2.400 4.200-4.800"/></g><g class="pips" transform="translate(0 ${-s * .84 - 8})"></g><g class="hey" transform="translate(${s / 2} ${-s * .84})"><circle r="6.500"/><path d="M0-3.500V.8M0 3.200V3.300"/></g>`;
    const b = { id: t.id, e, size: t.size, slot: null, x: 0, y: 0, k: 1 }; e.addEventListener('click', () => this.act.task(t.id)); e.addEventListener('pointerenter', () => this.hint(b)); e.addEventListener('pointerleave', () => { this.tip.hidden = true; }); this.boxes.set(t.id, b); return b;
  }
  hint(b) { const t = this.v.tasks[b.id]; if (!t) return; this.tip.textContent = t.title; this.tip.hidden = false; const w = this.tip.offsetWidth; this.tip.style.transform = `translate(${clamp(b.x - w / 2, 4, this.G.W - w - 4)}px, ${b.y - 62}px)`; }
  slots(v) {
    const out = {}, line = v.milestones.flatMap(m => m.tasks).map(id => v.tasks[id]).filter(Boolean), shelf = line.filter(t => t.status === 'todo'), done = line.filter(t => t.status === 'done').sort((a, b) => b.doneAt - a.doneAt), has = id => v.team.some(m => m.id === id);
    shelf.forEach((t, i) => { out[t.id] = i < 6 ? `shelf:${i}` : 'more'; }); done.slice(0, 6).reverse().forEach((t, i) => { out[t.id] = `out:${i}`; }); done.slice(6).forEach(t => { out[t.id] = 'more'; });
    for (const t of line) if (t.status === 'building') out[t.id] = t.gate?.ok ? 'gate' : has(t.by) ? `bench:${t.by}` : 'shelf:0'; else if (t.status === 'checking') out[t.id] = has(t.checker) ? `bench:${t.checker}` : 'gate'; else if (t.status === 'blocked') out[t.id] = 'bench:lead';
    return { out, shelf: Math.max(0, shelf.length - 6), done: done.length };
  }
  async test(ok) { const f = this.gateFront; f.dataset.lamp = 'busy'; await this.play(1300, t => { const y = Math.sin(t * Math.PI * 5) * 22; $('.scan', f)?.setAttribute('transform', `translate(0 ${(20 + y).toFixed(1)})`); }); this.lamp(ok); if (!ok) this.root.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: this.calm ? 0 : 260 }); }
  lamp(ok) { this.gateFront.dataset.lamp = ok === null || ok === undefined ? '' : ok ? 'ok' : 'bad'; $('.mark', this.gateFront)?.setAttribute('d', ok === null || ok === undefined ? 'M-9 0H9' : ok ? 'M-5 0l3.500 4 7-8' : 'M-4.500-4.500l9 9M4.500-4.500l-9 9'); }
  fly2(from, to, colour = 'ink') {
    const a = this.mates.get(from), b = this.mates.get(to); if (!a || !b || this.calm) return Promise.resolve(); const e = g('path', { class: 'plane', d: 'M-10 0L10-7 4 8 0 2ZM0 2L10-7' }, this.fly); e.style.setProperty('--c', `var(--${colour})`);
    const p0 = [a.x, a.y - 58 * a.k], p2 = [b.x, b.y - 58 * b.k], p1 = [(p0[0] + p2[0]) / 2, Math.min(p0[1], p2[1]) - 60]; let old = p0; a.hop();
    return this.play(950, t => { const q = io(t), x = (1 - q) ** 2 * p0[0] + 2 * q * (1 - q) * p1[0] + q * q * p2[0], y = (1 - q) ** 2 * p0[1] + 2 * q * (1 - q) * p1[1] + q * q * p2[1], an = Math.atan2(y - old[1], x - old[0]) * 180 / Math.PI; old = [x, y]; e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t < .02 ? 0 : an).toFixed(0)})`); }).then(() => { e.remove(); b.hop(); });
  }

  /* bring the hall in line with what is true now */
  sync(v) {
    const old = this.v, fresh = old && old.project.id === v.project.id; if (!fresh) { for (const b of this.boxes.values()) { b.gone = true; b.e.remove(); } this.boxes.clear(); for (const m of this.mates.values()) m.remove(); this.mates.clear(); this.ready = false; }
    this.v = v; if (!this.G || !fresh || this.keyNow !== this.shape(v)) this.build(); else { if (old.team.some((m, i) => m.vendor !== v.team[i].vendor)) this.cables(); this.dress(old); }
    const { out, shelf, done } = this.slots(v), news = fresh ? v.log.filter(e => e.n > this.seen) : []; this.seen = v.log.at(-1)?.n || this.seen;
    for (const [id, b] of this.boxes) if (!out[id]) { b.gone = true; this.boxes.delete(id); this.play(260, t => { b.e.style.opacity = 1 - t; }).then(() => b.e.remove()); }
    const order = Object.keys(out).sort((a, b) => (out[a] > out[b]) - (out[a] < out[b])); let late = 0;
    for (const id of order) {
      const t = v.tasks[id], slot = out[id]; let b = this.boxes.get(id); const isNew = !b; b ||= this.makeBox(t); b.e.classList.toggle('hidden', slot === 'more'); this.mark(b, t); if (slot === 'more') { b.slot = null; continue; }
      if (isNew || !b.slot) { b.slot = slot; const [x, y, k] = this.spot(b); this.place(b, x, y, k); if (fresh) { b.e.style.opacity = 0; const d = 70 * late++; this.play(d).then(() => this.play(420, q => { b.e.style.opacity = Math.min(1, q * 2); this.place(b, x, y - (1 - io(q)) * 46, k); })); } continue; }
      if (b.slot === slot || b.going === slot) continue; const failed = news.some(e => e.kind === 'gate' && e.task === id && !e.ok), passed = slot === 'gate'; b.going = slot;
      if (slot.startsWith('shelf') && b.slot.startsWith('shelf')) { b.next = (b.next || Promise.resolve()).then(() => { b.slot = slot; return this.arc(b, this.spot(b), 420, 6); }); }
      else if (passed) this.move(b, 'gate').then(() => this.test(true)); else { const party = slot.startsWith('out') && !b.slot.startsWith('out'), wait = news.some(e => ['start', 'check'].includes(e.kind) && e.task === id) ? 700 : 0; this.play(wait).then(() => this.move(b, slot)).then(() => { if (party) { this.party(this.G.out.x, this.G.out.L - 70); for (const m of this.mates.values()) m.hop(); } }); }
    }
    for (const e of news) {
      if (e.kind === 'gate' && !e.ok) { const b = this.boxes.get(e.task); if (b) { const home = b.slot; this.move(b, 'gate').then(() => this.test(false)).then(() => this.move(b, home)); } }
      if (e.kind === 'start' || e.kind === 'check' || e.kind === 'send') this.fly2('lead', e.member, 'need'); if (e.kind === 'report') this.fly2(e.member, 'lead', v.team.find(m => m.id === e.member)?.vendor);
      if (e.kind === 'verdict') this.mates.get(e.member)?.hop(); if (e.kind === 'team' && e.op === 'set') this.mates.get(e.member)?.flip();
    }
    if (!v.team.some(m => m.busy) && !Object.values(v.tasks).some(t => t.status === 'building' || t.status === 'checking')) this.lamp(null); else { const g0 = Object.values(v.tasks).find(t => t.status === 'building' && t.gate); if (g0 && !news.length) this.lamp(g0.gate.ok); }
    const [m1, m2] = this.back.querySelectorAll('.more'); if (m1) m1.textContent = shelf ? `${fa(shelf)}+ تای دیگه` : ''; if (m2) { m2.textContent = done && !(this.G.phone && done > 3) ? `${fa(done)} کار آماده` : ''; m2.setAttribute('y', this.G.out.L - 22 - (done < 4 ? 36 : done < 6 ? 63 : 90)); } this.ready = true;
  }
  mark(b, t) {
    const c = t.criteria || [], key = `${c.map(x => x.ok).join()}|${t.status}|${t.alone}|${t.tries}`; if (b.key === key) return; b.key = key; const p = $('.pips', b.e), show = ['building', 'checking'].includes(t.status) && c.length; p.innerHTML = show ? c.map((x, i) => `<circle class="${x.ok === true ? 'ok' : x.ok === false && x.note ? 'bad' : ''}" cx="${(i - (c.length - 1) / 2) * 7}" r="2.400"/>`).join('') : '';
    b.e.classList.toggle('done', t.status === 'done'); b.e.classList.toggle('lost', !!t.alone || t.status === 'blocked'); b.e.classList.toggle('again', t.tries > 0 && t.status !== 'done'); b.e.setAttribute('aria-label', t.title);
  }
  dress(old) {
    const v = this.v; this.awake = !v.paused && (v.lead.state === 'thinking' || v.team.some(m => m.busy)); this.cat?.toggleAttribute('data-nap', !this.awake); const open = v.asks.some(q => !q.answeredAt), line = v.line?.text;
    for (const m of v.team) {
      const mate = this.mates.get(m.id); if (!mate) continue; mate.dress(m.vendor, LEVEL.indexOf(m.effort) + 1); const p = m.role === 'lead' ? this.G.lead : this.G.seats[m.id], s = v.lead.state;
      const mood = m.role === 'lead' ? (s === 'stuck' ? 'sad' : s === 'thinking' ? 'think' : open || s === 'asking' || s === 'permission' ? 'ask' : 'idle') : m.state !== 'on' ? 'sleep' : !m.plugged ? 'sad' : m.busy?.needs ? 'ask' : v.paused && !m.busy ? 'sleep' : m.busy ? 'work' : 'idle'; mate.set(mood);
      const word = m.role === 'lead' ? { stuck: 'گیر کرده', thinking: 'داره فکر می‌کنه', asking: 'منتظر توئه', permission: 'اجازه می‌خواد', free: open ? 'منتظر توئه' : 'گوش می‌ده', new: 'تازه رسیده' }[s] : m.state !== 'on' ? 'استراحت' : !m.plugged ? 'بی‌برق' : m.busy?.needs ? 'اجازه می‌خواد' : m.busy ? '' : 'آماده';
      $('b', p.button).textContent = m.name; const sm = $('small', p.button); if (word) { sm.textContent = word; delete sm.dataset.since; } else sm.dataset.since = m.busy.at; p.button.dataset.mood = mood; p.button.setAttribute('aria-label', `${m.name}، ${m.brain}، ${word || m.busy.title}`);
      this.lines[m.id]?.setAttribute('class', `wire${mood === 'work' || mood === 'think' ? ' live' : ''}${m.plugged && m.state === 'on' ? '' : ' dead'}`); this.back.querySelector(`[data-lamp="${m.id}"]`)?.classList.toggle('on', mood === 'work' || mood === 'ask');
    }
    this.back.querySelector('[data-lamp="shelf"]')?.classList.toggle('on', Object.values(v.tasks).some(t => t.status === 'todo')); this.back.querySelector('[data-lamp="out"]')?.classList.toggle('on', Object.values(v.tasks).some(t => t.status === 'done'));
    for (const u of this.over.querySelectorAll('.unit')) this.power(u, v.power?.[u.dataset.unit], u.dataset.unit); this.root.classList.toggle('paused', v.paused);
    const shot = v.shots.filter(x => x.file && /\.(png|jpe?g|webp|gif)$/i.test(x.file)).at(-1), src = shot && this.act.file(shot.file), on = v.live ? v.live.state : ''; if (this.tvButton && this.tvButton.dataset.src !== `${src}${on}`) { this.tvButton.dataset.src = `${src}${on}`; this.tvButton.title = on ? 'خودِ برنامه رو باز کن و امتحانش کن' : ''; this.tvButton.replaceChildren(...[src ? h('img', { src, alt: shot.say }) : h('span.wait', h('i'), h('i'), h('i'), h('em', on ? 'بزن تا بازش کنم' : 'هنوز چیزی برای دیدن نیست')), on === 'up' && h('em.onair', 'روشنه')].filter(Boolean)); }
    const say = v.lead.rescue ? v.lead.rescue.text : line; if (say !== this.said) { const first = this.said === undefined; this.said = say; this.bubble.textContent = say || ''; this.bubble.hidden = !say; if (!first && say) { this.bubble.classList.remove('pop'); void this.bubble.offsetWidth; this.bubble.classList.add('pop'); this.mates.get('lead')?.speak(1500); } this.seat(); }
  }
  seat() { const G = this.G; if (!G) return; const b = this.bubble.style, right = G.W - G.lead.x + (G.phone ? 58 : 84); b.right = `${right}px`; b.top = G.phone ? '12px' : '40px'; b.maxWidth = `${Math.max(120, Math.min(300, G.lead.x - (G.phone ? 66 : 96) - G.edge))}px`; }
  power(u, list = [], vn) {
    const name = { claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' }[vn], on = list.filter(a => a.state !== 'off'), key = JSON.stringify(on.map(a => [a.id, a.state, a.left, a.jobs.length > 0, !!a.lead])); if (u.dataset.key === key) return; u.dataset.key = key; const x = sum(list); u.classList.toggle('empty', !x.on);
    u.replaceChildren(h('span.holes', h('i'), h('i')), h('b', name, x.on > 0 && h('small', x.ready < x.on ? `${fa(x.ready)}/${fa(x.on)}` : fa(x.on))), x.on ? h('span.cells', on.map(a => h('i', { class: `${a.state}${a.jobs.length ? ' work' : ''}${a.left.now < 12 || a.left.week < 5 ? ' low' : ''}` }, h('b', { style: { height: `${Math.max(6, Math.min(a.left.now, a.left.week * 4))}%` } })))) : h('em', 'خاموشه؛ روشن کن'));
    const say = x.on ? `${name}: ${fa(x.on)} حساب روشن، ${fa(x.ready)} تا جا داره. ${fa(x.now)} درصد از سهمیهٔ الان و ${fa(x.week)} درصد از سهمیهٔ هفته مونده` : `هیچ حسابی از ${name} روشن نیست`; u.setAttribute('aria-label', say); u.title = say;
  }
  ticker() { const now = Date.now(); for (const s of this.over.querySelectorAll('small[data-since]')) s.textContent = span(now - Number(s.dataset.since)); }
}
