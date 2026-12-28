// What is really going on in one project, moment by moment: who does which step right now (from T3's record), how many lines changed (from the
// files themselves), and the pulse of the last day. The page gets everything once, and after that only what is new.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Disk, counts, refOf, run, sum } from './disk.mjs';
import * as Eyes from './eyes.mjs';
import { dirOf, read, readJson, writeJson } from './state.mjs';

const RING = 60, RICH = 12, MIN = 60_000, DAY = 86_400_000, PICS = 120, minute = t => Math.floor(t / MIN), back = t => new Date(t).toISOString();
/** Copy a picture an agent looked at: it usually lives in a temporary folder and would be gone tomorrow. */
export function keepPic(id, file) {
  try {
    const st = fs.statSync(file); if (!st.isFile() || st.size > 12e6) return null; const dir = path.join(dirOf(id), 'files'), name = `seen-${crypto.createHash('sha1').update(`${file}|${st.mtimeMs}|${st.size}`).digest('hex').slice(0, 14)}${path.extname(file).toLowerCase()}`, to = path.join(dir, name); if (fs.existsSync(to)) return name;
    fs.copyFileSync(file, to); const old = fs.readdirSync(dir).filter(f => f.startsWith('seen-')); if (old.length > PICS) old.map(f => [f, fs.statSync(path.join(dir, f)).mtimeMs]).sort((a, b) => a[1] - b[1]).slice(0, old.length - PICS).forEach(([f]) => fs.rmSync(path.join(dir, f), { force: true })); const now = new Date(); fs.utimesSync(to, now, now); return name;
  } catch { return null; }
}
/** Paths as a person would say them: inside the project without its folder, elsewhere only the file's own name. */
const near = (file, roots) => { if (!file) return file; for (const r of roots) if (r && file.startsWith(r + path.sep)) return file.slice(r.length + 1); return path.isAbsolute(file) ? path.basename(file) : file.replace(/^\.\//, ''); };
export function shape(id, s, roots) {
  const { run, up, ...x } = s; if (x.file) { x.out = path.isAbsolute(x.file) && !roots.some(r => r && x.file.startsWith(r + path.sep)) || undefined; x.file = near(x.file, roots); } if (x.files) x.files = x.files.map(f => ({ ...f, file: near(f.file, roots) })); if (x.pic) x.pic = keepPic(id, x.pic); delete x.id;
  if (x.cmd) for (const r of roots) if (r) x.cmd = x.cmd.replaceAll(r + path.sep, '').replaceAll(r, '.'); return x;
}
const thin = ({ code, out, ...s }) => ({ ...s, text: s.text?.slice(0, 200), ...((Array.isArray(code) ? code.length : out) && { more: true }) });

export class Work {
  constructor(id) {
    Object.assign(this, { id, v: 0, seats: new Map(), counts: {}, disks: new Map(), told: new Set(), files: new Map(), last: null, lastV: 0, diskAt: 0, savedAt: 0, eyes: false }); this.file = path.join(dirOf(id), 'pulse.json');
    const was = readJson(this.file, {}), since = minute(Date.now() - 2 * DAY); this.minutes = new Map((was.minutes || []).filter(m => m[0] > since).map(([m, l, n, d]) => [m, { l, n, d, v: 0 }])); this.done = was.done || {};
  }
  bump() { return ++this.v; }
  state() { const f = path.join(dirOf(this.id), 'state.json'), at = fs.statSync(f).mtimeMs; if (at !== this.stateAt) { this.stateAt = at; this.s = read(this.id); } return this.s; }
  tick(t, { l = 0, n = 0, d = 0 }) { const m = minute(t); if (m < minute(Date.now() - 2 * DAY)) return; const x = this.minutes.get(m) || { l: 0, n: 0, d: 0 }; x.l += l; x.n += n; x.d += d; x.v = this.bump(); this.minutes.set(m, x); }
  wrote(s, member, on) { // one finished edit
    const key = `${s.run}|${s.n}`; if (this.told.has(key) || !s.end) return; this.told.add(key); this.tick(s.end, { l: s.add + s.del }); for (const f of s.files || [s]) this.touch(f.file, s.end, f.add + f.del); if (!this.last || s.end >= this.last.at) { const roots = this.roots(); this.last = { member, on, at: s.end, file: near(s.file, roots), add: s.add, del: s.del, code: s.code.slice(0, 14) }; this.lastV = this.bump(); }
  }
  touch(file, at, lines) { const f = near(file, this.roots()), x = this.files.get(f) || { at: 0, l: 0 }; if (Date.now() - x.at > DAY) x.l = 0; x.at = Math.max(x.at, at); x.l += lines; x.v = this.bump(); this.files.set(f, x); }
  roots(seat) { return [seat?.place, this.s?.path].filter(Boolean); }

  /** One look around. true: there is something new to tell. */
  async beat({ watched = false, going = false } = {}) {
    if (this.busy) return false; this.busy = true; const v = this.v;
    try { const s = this.state(); if (!s.leader.thread) return false; const moved = await Eyes.stirred(this.id); this.eyes = moved !== null; if (moved || !this.ready && this.eyes || going !== this.was) await this.look(s, going); this.was = going; this.ready = true; await this.count(s, watched); this.save(); } catch (e) { this.wrong = e.message; } finally { this.busy = false; }
    return this.v !== v;
  }
  async look(s, going) {
    const kids = await Eyes.crewOf(s.leader.thread); if (!kids) return; const now = Date.now();
    if (!this.ready) for (const k of [{ thread: s.leader.thread, member: 'lead', on: null, at: 0 }, ...kids]) if (!k.end || now - k.end < 2 * DAY) { // what happened before this program started
      const place = k.member !== 'lead' && s.tasks[k.on]?.apart ? await Eyes.placeOf(k.thread) : null; for (const w of await Eyes.writesOf(k.thread, back(now - 2 * DAY)) || []) { if (place) for (const f of [w, ...(w.files || [])]) if (f.file?.startsWith(place + path.sep)) f.file = f.file.slice(place.length + 1); const key = `${w.run}|${w.n}`, m = this.minutes.get(minute(w.end || w.at)); if (this.done[key]) { this.told.add(key); this.touch(w.file, w.end, w.add + w.del); } else this.wrote(w, k.member, k.on); if (this.last && w.end === this.last.at || !this.last) this.last = { member: k.member, on: k.on, at: w.end, file: near(w.file, this.roots()), add: w.add, del: w.del, code: w.code.slice(0, 14) }; void m; }
      for (const [t, n] of await Eyes.minutesOf(k.thread, back(now - DAY)) || []) { const m = this.minutes.get(minute(t)); if (!m) this.tick(t, { n }); else if (m.n < n) m.n = n; }
    }
    const newest = new Map(); for (const k of kids) if (k.member && (!newest.has(k.member) || k.at >= newest.get(k.member).at)) newest.set(k.member, k); newest.set('lead', { thread: s.leader.thread, member: 'lead', on: null, title: '', going, status: going ? 'running' : 'completed', at: null, end: null });
    for (const k of newest.values()) {
      let seat = this.seats.get(k.member); if (!seat || seat.thread !== k.thread) { const last = await Eyes.lastOf(k.thread) || 0; seat = { member: k.member, thread: k.thread, on: k.on, title: k.title, steps: new Map(), ups: new Map(), from: Math.max(0, last - RING), up: '', v: this.bump(), born: this.v }; if (s.tasks[k.on]?.apart) seat.place = await Eyes.placeOf(k.thread); this.seats.set(k.member, seat); }
      if (seat.going !== k.going || seat.end !== k.end || seat.status !== k.status) { Object.assign(seat, { going: k.going, end: k.end, status: k.status, at: k.at, account: k.account, v: this.bump() }); if (k.going) seat.shut = false; } if (seat.shut) continue;
      const rows = await Eyes.stepsOf(k.thread, { from: seat.from, up: seat.up }); if (!rows) return;
      for (const { up, n, s: st } of rows) { if (seat.ups.get(n) === up) continue; const known = seat.ups.has(n); seat.ups.set(n, up); if (up > (seat.top || '')) seat.top = up; if (!st) continue; if (st.k === 'write') this.wrote(st, k.member, k.on); if (!known && this.ready) this.tick(st.at || now, { n: 1 }); seat.steps.set(n, { ...shape(this.id, st, this.roots(seat)), ...(k.member === 'lead' && { turn: st.run }), v: this.bump() }); seat.v = this.v; }
      const ns = [...seat.steps.keys()].sort((a, b) => a - b); while (ns.length > RING) seat.steps.delete(ns.shift()); const open = ns.find(n => !seat.steps.get(n).end); seat.from = Math.max(seat.from, Math.min(open ?? Infinity, (ns.at(-1) ?? 0) - 12)); if (seat.top) seat.up = back(Date.parse(seat.top) - 4000); for (const n of seat.ups.keys()) if (n < seat.from) seat.ups.delete(n);
      if (!k.going && k.end && now - k.end > 15_000) seat.shut = true;
    }
    for (const id of [...this.seats.keys()]) if (id !== 'lead' && !newest.has(id)) this.seats.delete(id);
  }

  /** The files as they are. Only while somebody builds, and never more often than it is cheap. */
  async count(s, watched) {
    const now = Date.now(), all = Object.values(s.tasks), at = all.filter(t => t.status === 'building'), fresh = all.filter(t => t.status === 'checking' && !this.counts[t.id] && !at.length), left = Object.keys(this.counts).filter(id => this.counts[id].live && s.tasks[id]?.status !== 'building');
    if (!at.length && !fresh.length && !left.length) { if (this.disks.size) { for (const d of this.disks.values()) d.close(); this.disks.clear(); } return; } const pace = left.length ? 0 : Math.max(watched ? 2500 : 15_000, 25 * Math.max(0, ...[...this.disks.values()].map(d => d.took))); if (now - this.diskAt < pace) return; this.diskAt = now;
    for (const t of [...at, ...fresh, ...left.map(id => s.tasks[id]).filter(Boolean)]) {
      const live = t.status === 'building', was = this.counts[t.id]; if (!t.base) continue; const seat = [...this.seats.values()].find(x => x.on === t.id && x.place), dir = t.apart ? seat?.place : s.path; if (!dir || !fs.existsSync(dir)) { if (was) was.live = live; continue; }
      let d = this.disks.get(dir); if (!d) this.disks.set(dir, d = new Disk(dir, path.join(dirOf(this.id), 'count', crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10)))); const from = t.from || s.saves.findLast(x => x.at <= t.at + 30_000)?.id || t.base, r = await d.look(refOf(this.id, t.base), refOf(this.id, from)); if (was && was.live !== live) { was.live = live; was.v = this.bump(); } if (!r) continue;
      this.counts[t.id] = { add: r.add, del: r.del, files: r.files, list: r.list.slice(0, 60).map(f => [f.file, f.add, f.del]), all: r.all, at: r.at, live, v: this.bump() };
      if (r.fresh.length && !r.first) { const n = r.fresh.reduce((x, f) => x + f.add + f.del, 0); this.tick(r.at, { d: n }); for (const f of r.fresh) if (!this.eyes || !this.files.has(f.file)) this.touch(f.file, r.at, f.add + f.del); if (!this.eyes) { const f = r.fresh.reduce((a, b) => b.add > a.add ? b : a); this.last = { member: t.by, on: t.id, at: r.at, file: f.file, add: f.add, del: f.del, code: f.code.slice(0, 14) }; this.lastV = this.bump(); } }
    }
  }
  /** What the folder holds for this piece at this moment. */
  async changes(on, file) {
    const s = this.state(), t = s.tasks[on], seat = [...this.seats.values()].find(x => x.on === on && x.place), dir = t.apart ? seat?.place : s.path; if (!dir) return null; let d = this.disks.get(dir); if (!d?.tree) { if (!d) this.disks.set(dir, d = new Disk(dir, path.join(dirOf(this.id), 'count', crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10)))); await d.look(refOf(this.id, t.base)); } if (!d.tree) return null;
    const base = refOf(this.id, t.base); if (file) return { files: Eyes.patch(await run(d.top, ['diff', '--no-renames', '--no-color', '--no-ext-diff', '-U3', base, d.tree, '--', file], d.env), null, 3000) }; const list = counts(await run(d.top, ['diff', '--numstat', '--no-renames', '-z', base, d.tree], d.env)); return { ...sum(list), list, t: on };
  }
  save(now = Date.now()) { if (now - this.savedAt < 20_000 || this.savedV === this.v) return; this.savedAt = now; this.savedV = this.v; const old = minute(now - 2 * DAY); for (const m of this.minutes.keys()) if (m < old) this.minutes.delete(m); for (const [f, x] of this.files) if (now - x.at > 2 * DAY) this.files.delete(f); writeJson(this.file, { minutes: [...this.minutes].map(([m, x]) => [m, x.l, x.n, x.d]), done: Object.fromEntries([...this.told].slice(-3000).map(k => [k, 1])) }); }

  /** What a page that already knows everything up to `v` still has to hear. 0: all of it. */
  since(v = 0) {
    const out = { v: this.v, now: Date.now(), eyes: this.eyes }, seats = {}; for (const [id, x] of this.seats) if (x.v > v) { const all = [...x.steps.values()], rich = new Set(all.slice(-RICH)); seats[id] = { member: id, on: x.on, title: x.title, thread: x.thread, going: x.going, at: x.at, end: x.end, status: x.status, account: x.account, whole: x.born > v || undefined, steps: all.filter(s => s.v > v || x.born > v).map(({ v: _, ...s }) => rich.has(s) || all.length - all.findIndex(y => y.n === s.n) <= RICH ? s : thin(s)) }; } if (Object.keys(seats).length) out.seats = seats;
    const c = Object.entries(this.counts).filter(([, x]) => x.v > v); if (c.length) out.counts = Object.fromEntries(c.map(([k, { v: _, ...x }]) => [k, x])); const from = minute(out.now - DAY), ms = [...this.minutes].filter(([m, x]) => m >= from && (!v || x.v > v)); if (ms.length || !v) out.minutes = ms.map(([m, x]) => [m, Math.max(x.l, x.d), x.n]);
    const fs_ = [...this.files].filter(([, x]) => out.now - x.at < DAY && (!v || x.v > v)); if (fs_.length || !v) out.files = fs_.sort((a, b) => b[1].at - a[1].at).slice(0, 400).map(([f, x]) => [f, x.at, x.l]); if (this.last && (!v || this.lastV > v)) out.last = this.last; return out;
  }
  /** Everything that was ever done for one piece or job, hand-over by hand-over. */
  async replay(on) {
    const s = this.state(), kids = (await Eyes.crewOf(s.leader.thread) || []).filter(k => k.on === on), out = [];
    for (const k of kids) { const place = s.tasks[on]?.apart ? await Eyes.placeOf(k.thread) : null, rows = await Eyes.stepsOf(k.thread) || []; out.push({ member: k.member, thread: k.thread, at: k.at, end: k.end, going: k.going, status: k.status, account: k.account, steps: rows.filter(r => r.s).map(r => shape(this.id, r.s, [place, s.path].filter(Boolean))) }); } return out;
  }
  async detail(thread, n) { const s = this.state(), kids = await Eyes.crewOf(s.leader.thread) || []; if (thread !== s.leader.thread && !kids.some(k => k.thread === thread)) return null; const x = await Eyes.oneStep(thread, Number(n)), seat = [...this.seats.values()].find(q => q.thread === thread); return x && shape(this.id, x, this.roots(seat)); }
  close() { for (const d of this.disks.values()) d.close(); this.disks.clear(); }
}
