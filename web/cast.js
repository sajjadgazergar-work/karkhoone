// The people of the factory. Shape and gear say the role, colour says whose brain it is, orbiting beads say how hard it thinks.
import { g, lerp } from './util.js';

const rounded = (pts, d) => pts.map((p, i) => {
  const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], cut = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l]; }, s = cut(a), e = cut(b);
  return `${i ? 'L' : 'M'}${s[0].toFixed(1)} ${s[1].toFixed(1)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
}).join('') + 'Z';
const HEX = rounded([-90, -30, 30, 90, 150, 210].map(a => [39 * Math.cos(a * Math.PI / 180), -41 + 39 * Math.sin(a * Math.PI / 180)]), 15);
export const BODY = {
  lead: { shape: '<circle cy="-43" r="38"/>', eyes: [[-13.5, -45], [13.5, -45]], r: [9, 11], mid: -46, orbit: 58, w: 36, top: -98 },
  builder: { shape: '<rect x="-31" y="-61" width="62" height="60" rx="18"/>', eyes: [[-11.5, -34], [11.5, -34]], r: [7.6, 9.4], mid: -38, orbit: 49, w: 30, top: -92 },
  worker: { shape: '<rect x="-23" y="-56" width="46" height="55" rx="23"/>', eyes: [[-9, -33], [9, -33]], r: [6.6, 8.2], mid: -34, orbit: 41, w: 22, top: -78 },
  reviewer: { shape: `<path d="${HEX}"/>`, eyes: [[-13, -44], [13, -44]], r: [8.2, 10], mid: -43, orbit: 55, w: 33, top: -86 },
  guard: { shape: '<path d="M0-83C11-76 22-73 30-73Q35-73 35-67V-38C35-18 17-6 0 0C-17-6-35-18-35-38V-67Q-35-73-30-73C-22-73-11-76 0-83Z"/>', eyes: [[-12, -43], [12, -43]], r: [7.8, 9.4], mid: -42, orbit: 53, w: 33, top: -92 },
  designer: { shape: '<path d="M4-88C8-70 33-55 33-31A33 31 0 0 1-33-31C-33-54-8-64 4-88Z"/>', eyes: [[-11.5, -33], [11.5, -33]], r: [7.8, 9.6], mid: -36, orbit: 50, w: 32, top: -96 },
  researcher: { shape: `<path d="${rounded([[-20, -78], [20, -78], [36, -1], [-36, -1]], 17)}"/>`, eyes: [[-11, -47], [11, -47]], r: [7.6, 9], mid: -42, orbit: 50, w: 28, top: -86 },
};
const GEAR = {
  lead: '<path class="ln" d="M-41-42C-44-99 44-99 41-42" stroke-width="6"/><path class="ln3" d="M-37-62C-29-91 6-92 22-80" stroke-width="1.800"/><rect class="in" x="-49" y="-56" width="15" height="29" rx="7.500"/><rect class="in3" x="-47" y="-52" width="4" height="18" rx="2"/><rect class="in" x="34" y="-56" width="15" height="29" rx="7.500"/><rect class="in3" x="43" y="-52" width="4" height="18" rx="2"/><path class="ln" d="M-42-30C-40-15-28-11-14-14" stroke-width="3.4"/><circle class="in" cx="-13" cy="-14" r="4.4"/>',
  builder: '<path class="in" d="M-27-57C-28-92 28-92 27-57Z"/><path class="in2" d="M14-83C23-77 27-68 27-57H18C19-68 18-77 14-83Z" opacity=".7"/><rect class="in2" x="-6" y="-88" width="12" height="29" rx="6"/><rect class="in3" x="-3.500" y="-86" width="3" height="24" rx="1.500" opacity=".8"/><path class="in3" d="M-21-63C-21-74-16-80-11-82-15-77-16-70-16-63Z" opacity=".8"/><rect class="in" x="-38" y="-62" width="76" height="9.500" rx="4.700"/><path class="in2" d="M-37-56q0 3.500 4 3.500h66q4 0 4-3.500z"/>',
  worker: '<path class="in" d="M-16-48C-16-66 16-66 16-48Z"/><path class="ln" d="M0-60V-69" stroke-width="3"/><g class="prop"><ellipse class="in" cx="-10" cy="-70" rx="10" ry="3.4"/><ellipse class="in2" cx="10" cy="-70" rx="10" ry="3.4"/></g><circle class="in" cy="-70" r="2.8"/>',
  reviewer: '<path class="in" d="M-31-62Q0-79 31-62L28-55Q0-70-28-55Z"/><path class="ln3" d="M-25-62Q-14-68-9-69" stroke-width="1.600"/><circle class="in2" cy="-68.500" r="8"/><circle class="in3" cy="-68.500" r="5"/><circle cx="-2" cy="-70.500" r="1.700" fill="#fff"/>',
  guard: '<path class="in" d="M-33-66C-26-92 26-92 33-66Q0-74-33-66Z"/><path class="in2" d="M-37-62Q0-76 37-62Q34-56 28-57Q0-66-28-57Q-34-56-37-62Z"/><path class="star" d="M0-86l2.100 4.300 4.700.7-3.400 3.300.8 4.700L0-75.200-4.200-73l.8-4.700-3.400-3.300 4.700-.7z"/>',
  designer: '<ellipse class="in" cx="6" cy="-73" rx="22" ry="10" transform="rotate(-14 6 -73)"/><path class="ln" d="M10-82l3-8" stroke-width="4"/>',
  researcher: '<circle class="ln" cx="-11" cy="-47" r="13" stroke-width="3.6"/><circle class="ln" cx="11" cy="-47" r="13" stroke-width="3.6"/><path class="ln" d="M-24-49l-6-3M24-49l6-3" stroke-width="3.400"/><path class="ln" d="M6-78q4-12 14-9" stroke-width="3"/>',
};
const TOOL = {
  lead: '<rect class="in" x="-13" y="-19" width="26" height="19" rx="3.500"/><path class="lnw" d="M-8-13H6M-8-8.500H8M-8-4H2" stroke-width="1.800"/>',
  builder: '<path class="wood" d="M0 5V-20" stroke-width="4.200"/><rect class="in" x="-10" y="-28" width="20" height="10" rx="3"/>',
  worker: '<path class="ln" d="M0 5V-13" stroke-width="4.600"/><path class="ln" d="M-5-22A6.500 6.500 0 1 0 5-22" stroke-width="4.200"/>',
  reviewer: '<path class="ln" d="M0 4V-9" stroke-width="5.500"/><circle class="glass" cy="-20" r="11.500"/><circle class="ln" cy="-20" r="11.500" stroke-width="4"/>',
  guard: '<path class="beam" d="M-4-13L-17-46H17L4-13Z"/><rect class="in" x="-4.500" y="-14" width="9" height="19" rx="3"/><rect class="in2" x="-6.500" y="-18" width="13" height="7" rx="2.500"/>',
  designer: '<path class="wood" d="M0 6V-15" stroke-width="3.600"/><path class="tip" d="M-4-14C-5-22 0-24 1-29C4-23 5-19 4-14Z"/>',
  researcher: '<path class="in" d="M-17-15Q-8-19 0-14Q8-19 17-15V2Q8-2 0 3Q-8-2-17 2Z"/><path class="lnw" d="M0-13V2M-12-11Q-8-13-4-11M4-11Q8-13 12-11M-12-6.500Q-8-8.500-4-6.500M4-6.500Q8-8.500 12-6.500" stroke-width="1.400"/>',
};
/** How far below the desk top a member stands, so the eyes stay above a box on the desk. */
export const stand = role => Math.max(3, -BODY[role].eyes[0][1] - 31);
/* what the hands hold follows the real step: reading, testing, running, trying out, writing it down */
const HOLD = '<g class="h-paper"><path class="sh" d="M-17-17Q-8-21 0-17.500 8-21 17-17V9Q8 5 0 8.500-8 5-17 9Z"/><path class="li" d="M-13-10Q-8-12-4-10.500M-13-4.500Q-8-6.500-4-5M-13 1Q-8-1-4 .5M4-10.500Q8-12 13-10M4 .5Q8-1 13 1"/><path class="li hot" d="M4-5Q8-6.500 13-4.500"/></g><g class="h-flask"><path class="gl" d="M-4-25H4M-3-25V-14L-11 1Q-12.500 5-8 5H8Q12.500 5 11 1L3-14V-25"/><path class="li" d="M-7-5H7L10 1.500Q11 4-7.500 4-11 4-10 1.500Z"/><circle cx="-2" cy="-1" r="1.500"/><circle cx="3.500" cy="1" r="1"/></g><g class="h-keys"><path class="sc" d="M-17-30H17V-9H-17Z"/><path class="co" d="M-13-25.500H-3M-13-21.500H7M-10-17.500H3M-13-13.500H-5"/><path class="kb" d="M-21-3L-18-10H18L21-3Z"/><path class="ky" d="M-15.500-8H15.500M-17-5.200H17"/></g><g class="h-phone"><rect class="ph" x="-9" y="-29" width="18" height="33" rx="3.500"/><rect class="ps" x="-7" y="-26" width="14" height="26" rx="1.500"/><rect class="pb" x="-7" y="-26" width="14" height="7" rx="1.500"/><path d="M-4.500-14H4.500M-4.500-10H2" stroke="#8d88a0" stroke-width="1.600" stroke-linecap="round"/><rect class="pb" x="-4.500" y="-6" width="9" height="3.600" rx="1.800"/></g><g class="h-pen"><path d="M0 3L9-17"/></g>';
let serial = 0;
/** A still portrait, for lists and cards. */
export const face = (role, size = 40) => { const b = BODY[role], id = `f${++serial}`, w = 104; const e = g('svg', { viewBox: `${-w / 2} -104 ${w} ${w + 4}`, width: size, height: size, class: `face ${role}`, 'aria-hidden': 'true' }); e.innerHTML = skin(role, b, id); return e; };
const skin = (role, b, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s-hi"/><stop offset=".55" class="s-c"/><stop offset="1" class="s-lo"/></linearGradient><clipPath id="${id}c">${b.shape}</clipPath></defs>
<g fill="url(#${id})">${b.shape}</g><g clip-path="url(#${id}c)"><ellipse class="shade" cx="-10" cy="${b.mid - 10}" rx="47" ry="47" stroke-width="24"/><g class="rim">${b.shape}</g><ellipse class="shine" cx="-16" cy="${b.mid - 21}" rx="8.500" ry="3.900" transform="rotate(-34 -16 ${b.mid - 21})"/>${b.eyes.map((e, i) => `<ellipse class="cheek" cx="${e[0] + (i ? 7 : -7)}" cy="${e[1] + b.r[1] + 4}" rx="5.500" ry="3.200"/>`).join('')}</g>
<g class="eyes">${b.eyes.map(e => `<g class="eye" transform="translate(${e})"><ellipse class="w" rx="${b.r[0]}" ry="${b.r[1]}"/><g class="pu"><circle r="${b.r[0] * .56}"/><circle class="glint" r="${b.r[0] * .21}" cx="1.700" cy="-2.100"/><circle class="glint" r="${b.r[0] * .1}" cx="-1.900" cy="1.700"/></g></g>`).join('')}</g>
<g class="shut">${b.eyes.map(e => `<path transform="translate(${e})" d="M-6-1Q0 5 6-1"/>`).join('')}</g><g class="glad">${b.eyes.map(e => `<path transform="translate(${e})" d="M-6 3Q0-6 6 3"/>`).join('')}</g>
<g class="brows">${b.eyes.map((e, i) => `<path transform="translate(${e[0]} ${e[1] - b.r[1] - 4})" d="M${i ? '-5 2.500L6-2' : '-6-2L5 2.500'}"/>`).join('')}</g><path class="mouth" d="M-5 ${b.eyes[0][1] + b.r[1] + 6}Q0 ${b.eyes[0][1] + b.r[1] + 11} 5 ${b.eyes[0][1] + b.r[1] + 6}"/>${GEAR[role]}`;

export class Mate {
  constructor(role, back, front) {
    const b = this.b = BODY[role]; Object.assign(this, { role, mood: 'idle', x: 0, y: 0, k: 1, spin: Math.random() * 6, seed: Math.random() * 9, blink: 900 + Math.random() * 2600, look: [0, 0], hopT: 1, flipT: 1, talk: 0, beads: [], hit: 0, rest: -stand(role) - 2, r: [0, 0], l: [0, 0], tilt: 0 });
    this.el = g('g', { class: `mate ${role}`, 'clip-path': `url(#cut-${role})` }, back); this.hands = g('g', { class: `mate ${role} hands` }, front);
    this.el.innerHTML = `<ellipse class="pad" rx="${b.w + 6}" ry="6"/><g class="far"></g><g class="body">${skin(role, b, `m${++serial}`)}</g><g class="near"></g><text class="z" x="${b.w}" y="${b.top + 12}">z</text>`;
    this.hands.innerHTML = `<path class="arm"/><path class="arm"/><g class="tool">${TOOL[role]}</g><g class="hold2">${HOLD}</g><circle class="hand" r="6"/><circle class="hand" r="6"/><g class="askflag"><path class="wood" d="M0 0V-34" stroke-width="3"/><path class="cloth" d="M1-34C10-39 14-30 25-34V-17C14-13 10-22 1-17Z"/></g>`;
    const q = (n, r = this.el) => r.querySelector(n); this.$body = q('.body'); this.$far = q('.far'); this.$near = q('.near'); this.$eyes = [...this.el.querySelectorAll('.eye')]; this.$pus = [...this.el.querySelectorAll('.pu')]; this.$prop = q('.prop');
    this.$arms = [...this.hands.querySelectorAll('.arm')]; this.$hands = [...this.hands.querySelectorAll('.hand')]; this.$tool = q('.tool', this.hands); this.$hold = q('.hold2', this.hands); this.$ask = q('.askflag', this.hands);
  }
  dress(vendor, level) { for (const e of [this.el, this.hands]) e.style.setProperty('--c', `var(--${vendor})`); while (this.beads.length < level) this.beads.push(g('circle', { class: 'bead', r: 3.4 }, this.$far)); while (this.beads.length > level) this.beads.pop().remove(); }
  put(x, y, k) { Object.assign(this, { x, y, k }); const t = `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`; this.el.setAttribute('transform', t); this.hands.setAttribute('transform', t); }
  set(mood) { if (this.mood === mood) return; this.mood = mood; for (const e of [this.el, this.hands]) e.setAttribute('data-mood', mood); }
  /** The real step they are on: write, test, run, read, see, say, think; null when nothing is known. */
  act(k) { this.doing = k; }
  hop() { this.hopT = 0; } flip() { this.flipT = 0; } speak(ms) { this.talk = ms; }
  remove() { this.el.remove(); this.hands.remove(); }
  /** true when something is visibly moving, so the page can rest otherwise */
  get lively() { return this.mood === 'work' || this.mood === 'think' || this.mood === 'ask' || this.hopT < 1 || this.flipT < 1 || this.talk > 0 || this.mood === 'glad'; }
  draw(dt, now, gaze, calm) {
    const b = this.b, a = this.mood === 'work' ? this.doing || 'write' : null, work = this.mood === 'work' && a !== 'think', think = this.mood === 'think' || a === 'think', ask = this.mood === 'ask', sleep = this.mood === 'sleep', t = now + this.seed * 900;
    if (!calm && !sleep) this.spin += dt / 1000 * (think ? 3.4 : work ? 2.2 : .35); this.talk = Math.max(0, this.talk - dt);
    const breath = calm ? 0 : Math.sin(t / (sleep ? 1100 : 620)) * .013; let sx = 1 - breath, sy = 1 + breath, dy = 0, rot = 0;
    if (work && !calm) { const s = Math.abs(Math.sin(t / 210)); dy = -2.2 * s; sy += s * .02; }
    if (think && !calm) rot = Math.sin(t / 420) * 2.4; if (ask && !calm) rot = Math.sin(t / 300) * 1.6; if (this.mood === 'sad') { dy = 2; sy -= .03; }
    if (this.hopT < 1) { this.hopT = Math.min(1, this.hopT + dt / 520); if (!calm) { const s = Math.sin(Math.PI * this.hopT); dy -= s * 17; const q = this.hopT < .2 || this.hopT > .82 ? .08 : -.045; sy -= q; sx += q; } }
    if (this.flipT < 1) { this.flipT = Math.min(1, this.flipT + dt / 460); if (!calm) sx *= Math.max(.04, Math.abs(Math.cos(Math.PI * this.flipT))); }
    const body = `translate(0 ${dy.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`; if (body !== this.last) this.$body.setAttribute('transform', this.last = body);
    let tx = 0, ty = 0;
    if (think) { tx = Math.sin(t / 900) * .6; ty = -.9; } else if (work) { ty = a === 'say' ? 0 : .9; tx = a === 'read' ? Math.sin(t / 380) * .85 : a === 'see' ? -.35 + Math.sin(t / 700) * .3 : this.role === 'reviewer' || this.role === 'researcher' ? Math.sin(t / 420) * .7 : .2; if (a === 'say') this.talk = 180; }
    else if (gaze) { const vx = gaze[0] - this.x, vy = gaze[1] - (this.y + b.mid * this.k), l = Math.hypot(vx, vy) || 1, f = Math.min(1, l / 60); tx = vx / l * f; ty = vy / l * f; } else if (!calm) { tx = Math.sin(t / 2300) * .7; ty = Math.sin(t / 1900) * .3; }
    const e = Math.min(1, dt / 100); this.look[0] = lerp(this.look[0], tx, e); this.look[1] = lerp(this.look[1], ty, e);
    this.blink -= dt; if (this.blink < -150) this.blink = 1900 + Math.random() * 3800; const lid = this.blink < 0 && !calm ? Math.max(.08, Math.abs(1 + this.blink / 75)) : 1;
    this.$eyes.forEach((n, i) => n.setAttribute('transform', `translate(${b.eyes[i]}) scale(1 ${lid.toFixed(2)})`)); this.$pus.forEach(n => n.setAttribute('transform', `translate(${(this.look[0] * b.r[0] * .4).toFixed(2)} ${(this.look[1] * b.r[1] * .42).toFixed(2)})`));
    this.el.toggleAttribute('data-talk', this.talk > 0 && (calm || Math.sin(now / 70) > -.2));
    this.beads.forEach((o, i) => { const a = this.spin + i * 2 * Math.PI / this.beads.length, z = Math.sin(a), home = z > 0 ? this.$near : this.$far; if (o.parentNode !== home) home.append(o); o.setAttribute('cx', (Math.cos(a) * b.orbit).toFixed(1)); o.setAttribute('cy', (b.mid + z * 11 + Math.cos(a) * -8).toFixed(1)); o.setAttribute('r', (3.3 + z * .8).toFixed(2)); o.setAttribute('opacity', z > 0 ? Math.max(0, Math.min(1, (Math.abs(Math.cos(a)) * b.orbit - b.w - 1) / 6)).toFixed(2) : 1); /* never across the face */ });
    if (this.$prop) this.$prop.setAttribute('transform', `translate(0 0) scale(${calm || sleep ? 1 : Math.cos(this.spin * (work ? 9 : 2)).toFixed(3)} 1)`);
    /* hands: L is the viewer's left */
    let l = [-b.w + 3, this.rest], r = [b.w - 3, this.rest], tool = 8, lift = 0, hold = '', at = [0, 0], tip = 0; this.hit = 0;
    if (work && a !== 'write') {
      const s = calm ? 0 : t / 1000, bob = Math.sin(s * 2) * 1.2;
      if (a === 'read') { hold = 'paper'; at = [0, -26 + bob]; l = [-17, -24 + bob]; r = [17, -24 + bob]; }
      else if (a === 'test') { hold = 'flask'; r = [b.w - 3 + Math.sin(s * 5.200) * 2.500, -25]; at = [r[0] + 1, r[1] - 1]; tip = 6 + Math.sin(s * 5.200) * 15; l = [-20, -22]; }
      else if (a === 'run') { hold = 'keys'; at = [0, 0]; l = [-10 + Math.sin(s * 7) * 5, -7 - Math.abs(Math.sin(s * 13)) * 4]; r = [10 + Math.cos(s * 6) * 5, -7 - Math.abs(Math.cos(s * 12)) * 4]; }
      else if (a === 'see') { hold = 'phone'; l = [-14, -24 + bob]; at = [-14, -20 + bob]; const c = (s * .8) % 1; r = [lerp(16, -8, Math.sin(c * Math.PI)), -26 - Math.sin(c * Math.PI) * 6]; }
      else { hold = 'pen'; r = [15 + Math.sin(s * 3) * 4, -26 + Math.cos(s * 4.300) * 3]; at = r; tip = 10; l = [-19, -23]; }
    } else if (work) {
      const s = calm ? 0 : t / 1000;
      if (this.role === 'builder') { const c = (s * 1.9) % 1, down = c < .55 ? c / .55 : 1 - (c - .55) / .45; tool = lerp(28, -62, down * down); r = [19, -30 - (1 - down) * 9]; l = [-20, -24]; if (c > .5 && c < .5 + dt / 520) this.hit = 1; }
      else if (this.role === 'worker') { r = [12 + Math.sin(s * 9) * 6, -25 - Math.abs(Math.cos(s * 9)) * 4]; l = [-12 + Math.sin(s * 9 + 2) * 6, -25 - Math.abs(Math.sin(s * 9)) * 4]; tool = Math.sin(s * 9) * 40 - 20; if (Math.sin(s * 9) > .97) this.hit = 1; }
      else if (this.role === 'reviewer') { r = [10 + Math.sin(s * 1.500) * 13, -23 + Math.cos(s * 3) * 2]; tool = -22; l = [-21, -23]; }
      else if (this.role === 'guard') { r = [18, -20]; tool = -52 + Math.sin(s * 1.700) * 30; l = [-22, -22]; }
      else if (this.role === 'designer') { r = [6 + Math.sin(s * 3.100) * 13, -25 + Math.cos(s * 4.300) * 4]; tool = -150 + Math.sin(s * 3.100) * 24; l = [-20, -23]; if (Math.sin(s * 3.100) > .985) this.hit = 1; }
      else if (this.role === 'researcher') { r = [15, -20]; l = [-15, -20]; tool = 0; lift = 1; } else { r = [16, -25 + Math.sin(s * 8) * 2]; l = [-18, -24]; tool = -8; }
    } else if (think) { r = [8, b.eyes[0][1] + b.r[1] + 13]; tool = 60; } else if (ask) { r = [b.w + 7, -62 + (calm ? 0 : Math.sin(t / 220) * 5)]; } else if (sleep) { l = [-12, this.rest]; r = [12, this.rest]; }
    const f = Math.min(1, dt / 60); for (const i of [0, 1]) { this.l[i] = lerp(this.l[i], l[i], f); this.r[i] = lerp(this.r[i], r[i], f); } this.tilt = lerp(this.tilt, tool, f); if (this.held !== hold) { this.held = hold; this.hands.setAttribute('data-hold', hold); } if (hold) this.$hold.setAttribute('transform', `translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${tip.toFixed(1)})`);
    const arm = (from, to, side) => `M${from} ${-30 + dy}Q${(from + side * 9).toFixed(1)} ${(-18 + dy).toFixed(1)} ${to[0].toFixed(1)} ${to[1].toFixed(1)}`;
    this.$arms[0].setAttribute('d', arm(-b.w + 4, this.l, -1)); this.$arms[1].setAttribute('d', arm(b.w - 4, this.r, 1));
    this.$hands[0].setAttribute('transform', `translate(${this.l[0].toFixed(1)} ${this.l[1].toFixed(1)})`); this.$hands[1].setAttribute('transform', `translate(${this.r[0].toFixed(1)} ${this.r[1].toFixed(1)})`);
    this.$tool.setAttribute('transform', lift ? `translate(0 ${this.r[1].toFixed(1)})` : `translate(${this.r[0].toFixed(1)} ${this.r[1].toFixed(1)}) rotate(${this.tilt.toFixed(1)})`); this.$ask.setAttribute('transform', `translate(${this.r[0].toFixed(1)} ${this.r[1].toFixed(1)}) rotate(${calm ? 6 : (Math.sin(t / 220) * 7 + 4).toFixed(1)})`);
  }
}

/** The hall's cat: awake while somebody works, asleep when nobody does. */
export const CAT = `<g class="up"><path class="tail" d="M15-3Q30-3 27-17Q25-24 30-28"/><path class="f" d="M-13 0Q-17-26 0-28 17-26 14 0Z"/><path class="b" d="M-6 0Q-8-16 0-17 8-16 6 0Z"/><path class="f" d="M-14-33L-15-48-6-42H6L15-48 14-33Q13-22 0-22-13-22-14-33Z"/><path class="f2" d="M-3-42h6l-1 6h-4zM-14-36l5 1-5 2zM14-36l-5 1 5 2z"/><g class="blink"><ellipse class="p" cx="-6" cy="-33" rx="2" ry="2.800"/><ellipse class="p" cx="6" cy="-33" rx="2" ry="2.800"/></g><path class="l" d="M-3-27Q-1.500-25.500 0-27.500 1.500-25.500 3-27"/></g><g class="nap"><g class="bod"><path class="tail" d="M17-5Q24 0 8-2.500"/><path class="f" d="M-22 0Q-25-17 0-18 25-17 22 0Z"/><path class="f2" d="M-1-18l5 0-1 7h-4zM8-17l5 1-2 6h-4z"/><path class="f" d="M-25-3L-27-17-19-12.500H-10L-3-17-4-4Q-5 1-14 1-24 1-25-3Z"/><path class="l" d="M-21-6Q-19-4-17-6M-12-6Q-10-4-8-6"/></g><text class="z" x="-22" y="-20">z</text></g>`;
