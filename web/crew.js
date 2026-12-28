// The team at one long bench. Wherever you are on the page, the same figures as in the hall sit at its edge and do what they really do this second.
import { CAT, stand } from './cast.js';
import { doing } from './live.js';
import { Mate } from './mate.js';
import { SHORT, mood, wordOf } from './now.js';
import { PACE, STILL, fa, g, h, loop, part, settle, ticks } from './util.js';

const TALL = 72, LEDGE = 33;
export class Crew {
  constructor(app, { small = false } = {}) {
    Object.assign(this, { app, small, mates: new Map(), seats: new Map(), on: false, clock: 0 }); this.svg = g('svg', { class: 'bench1', 'aria-hidden': 'true' }); this.far = g('g', {}, this.svg); this.edge = g('g', {}, this.svg); this.near = g('g', {}, this.svg); this.list = h('div.places1'); this.el = h('div', { class: `crewband${small ? ' slim' : ''}`, role: 'group', 'aria-label': 'تیم' }, this.svg, this.list);
    this.edge.innerHTML = `<rect class="front" x="0" y="0" width="100%" height="50"/><rect class="tiles" x="0" y="8" width="100%" height="5"/><rect class="plank" x="0" y="0" width="100%" height="8"/><rect class="shine" x="0" y="0" width="100%" height="1.500"/><rect class="under" x="0" y="8" width="100%" height="1.500"/>`;
    new ResizeObserver(() => this.place()).observe(this.el); this.el.addEventListener('pointermove', e => { const r = this.svg.getBoundingClientRect(); this.gaze = [e.clientX - r.left, e.clientY - r.top, performance.now()]; }, { passive: true }); this.wake = loop(now => this.frame(now));
  }
  get high() { return this.small ? 62 : TALL + LEDGE - 9; }
  /** Shown or not; out of sight nobody moves. */
  open(on) { if (this.on === on) return; this.on = on; this.last = 0; if (on) { this.app.v && this.sync(this.app.v); this.wake(); } }
  sync(v) {
    if (!this.on || !v) return; const team = v.team.filter(m => m.role === 'lead' || m.state === 'on'), key = team.map(m => m.id + m.role).join(); if (key !== this.key) {
      this.key = key; for (const [id, m] of this.mates) if (!team.some(x => x.id === id && x.role === m.role)) { m.remove(); this.mates.delete(id); this.seats.delete(id); }
      for (const m of team) if (!this.mates.has(m.id)) { this.mates.set(m.id, new Mate(m.role, this.far, this.near)); this.seats.set(m.id, h('button.place1', { type: 'button', onclick: e => m.id === 'lead' && (this.small || this.app.rooms.at !== 'live') ? this.app.speak() : this.app.now.seats[m.id]?.steps.length ? this.app.live(m.id) : this.app.sheets.member(m.id, e.currentTarget), onpointerenter: e => { if (e.pointerType === 'mouse') this.mates.get(m.id)?.wave(); } }, h('b'), h('small'))); }
      this.team = team; settle(this.list, team.map(m => this.seats.get(m.id))); this.place();
    } this.team = team; for (const m of team) { const mate = this.mates.get(m.id), b = this.seats.get(m.id); mate.dress(m.vendor); mate.set(mood(v, m)); b.style.setProperty('--c', `var(--${m.vendor})`); b.dataset.mood = mate.mood; b.title = `${m.name} · ${m.brain}`; } this.lively(v);
  }
  /** Where nobody sits, the cat does. It sleeps while nobody works. */
  pet(free, top) { if (free < (this.small ? 90 : 150)) { this.cat?.remove(); this.cat = null; return; } if (!this.cat) { this.cat = g('g', { class: 'cat' }, this.far); this.cat.innerHTML = CAT; } this.cat.setAttribute('transform', `translate(${Math.round(Math.min(free * .5, 150))} ${top + 1}) scale(${this.small ? .7 : .98})`); }
  /** Whose steps are on the big screen. */
  mark(id) { if (this.shown === id) return; this.shown = id; for (const [k, b] of this.seats) b.classList.toggle('watched1', k === id); }
  /** What each of them does, in two words, and the hands that belong to it. */
  lively(v) {
    if (!this.on || !this.team || v !== this.app.v) return; const N = this.app.now; this.cat?.toggleAttribute('data-nap', v.paused || v.lead.state !== 'thinking' && !v.team.some(m => m.busy)); for (const m of this.team) {
      const mate = this.mates.get(m.id), b = this.seats.get(m.id); if (!mate || !b) continue; const works = mate.mood === 'work', pose = N.pose(m.id), d = works && pose ? doing(N, m.id, v.places || {}) : null, c = N.counts[m.busy?.on], w = works ? (d ? SHORT[d.step?.k || 'think'] : m.role === 'lead' ? 'فکر می‌کنه' : 'کار می‌کنه') || 'کار می‌کنه' : wordOf(v, m); mate.act(works ? pose?.k || null : null, pose?.since || 0);
      part(b.lastChild, [w, works && m.busy?.at, works && m.zone === 'build' && c?.add], () => [h('span', w), works && m.zone === 'build' && c?.add > 0 ? h('i', { dir: 'ltr' }, `+${fa(c.add)}`) : works && m.busy && h('time', { 'data-clock': m.busy.at }, ticks(Date.now() - m.busy.at))]); b.firstChild.textContent = m.name;
    }
  }
  /** Side by side from the right. When they don't fit, the bench is pulled along. */
  place() {
    const W = this.el.clientWidth, n = this.team?.length; if (!W || !n) return; const least = this.small ? 66 : 92, most = this.small ? 92 : 148, w = Math.min(most, Math.max(least, (W - 8) / n)), all = Math.max(W, w * n + 8), H = this.high, k = this.small ? .42 : .6, top = H - (this.small ? 18 : LEDGE); this.svg.setAttribute('width', all); this.svg.setAttribute('height', H); this.svg.style.width = this.list.style.width = `${all}px`; this.edge.setAttribute('transform', `translate(0 ${top})`); this.el.classList.toggle('tight', w < 126); this.pet(all - 8 - w * n, top);
    this.team.forEach((m, i) => { const mate = this.mates.get(m.id), x = all - 4 - w * (i + .5); mate.put(x, top + stand(m.role) * k + 1, k); const b = this.seats.get(m.id); b.style.insetInlineStart = `${4 + w * i}px`; b.style.width = `${w}px`; }); this.wide = w;
  }
  frame(now) {
    if (!this.on) return null; const lively = [...this.mates.values()].some(m => m.lively) || this.gaze && now - this.gaze[2] < 2000, dt = Math.min(90, now - (this.last || now - 90)); this.last = now; this.clock += dt; const eye = this.gaze && now - this.gaze[2] < 2000 ? this.gaze : null; for (const m of this.mates.values()) { m.draw(dt, this.clock, eye, this.app.calm); m.puff = ''; } return lively ? PACE : STILL;
  }
}
