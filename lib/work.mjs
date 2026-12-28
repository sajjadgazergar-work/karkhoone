// What is really going on in one project, moment by moment: who does which step right now (from T3's record), how many lines changed (from the
// files themselves), and the pulse of the last day. The page gets everything once, and after that only what is new.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Disk, compare, refOf, run, sharesOf, stood, sum, trail } from './disk.mjs';
import * as Eyes from './eyes.mjs';
import { act, dirOf, read, readJson, writeJson } from './state.mjs';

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
  const { run, up, ...x } = s; if (x.file) x.file = near(x.file, roots); if (x.files) x.files = x.files.map(f => ({ ...f, file: near(f.file, roots) })); if (x.pic) x.pic = keepPic(id, x.pic); delete x.id;
  if (x.cmd) for (const r of roots) if (r) x.cmd = x.cmd.replaceAll(r + path.sep, '').replaceAll(r, '.'); return x;
}
/** Left behind by tools, not written by anybody. */
const MADE = /(^|\/)(dist|build|out|coverage|node_modules|vendor|test-results|playwright-report|__pycache__|\.(next|cache|nuxt|output|turbo|venv))\/|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|Cargo\.lock|composer\.lock|go\.sum)$|\.(log|map|min\.(js|css)|snap|tsbuildinfo|sqlite\S*|db)$/, HANDS = new Set(['edit', 'script', 'run']), MOVED = 1500;
/** A throwaway file in a temporary folder is not a line of the project (a project that lives there itself is). */
const scratch = (file, roots) => /^(\/private)?\/(tmp|var\/tmp|var\/folders|dev\/shm)\//.test(file || '') && !roots.some(r => file.startsWith(r + path.sep));
const thin = ({ code, out, ...s }) => ({ ...s, text: s.text?.slice(0, 200), ...((Array.isArray(code) ? code.length : out) && { more: true }) });

export class Work {
  constructor(id) {
    Object.assign(this, { id, v: 0, seats: new Map(), counts: {}, disks: new Map(), told: new Set(), files: new Map(), last: null, lastV: 0, diskAt: 0, savedAt: 0, eyes: false, kids: [], spots: new Map() }); this.file = path.join(dirOf(id), 'pulse.json');
    const was = readJson(this.file, {}), since = minute(Date.now() - 2 * DAY); this.last = was.last?.at > Date.now() - 2 * DAY ? was.last : null; this.minutes = new Map((was.minutes || []).filter(m => m[0] > since).map(([m, l, n, d]) => [m, { l, n, d, v: 0 }])); this.done = was.done || {}; this.shares = was.shares || {};
  }
  bump() { return ++this.v; }
  state() { const f = path.join(dirOf(this.id), 'state.json'), at = fs.statSync(f).mtimeMs; if (at !== this.stateAt) { this.stateAt = at; this.s = read(this.id); } return this.s; }
  tick(t, { l = 0, n = 0, d = 0 }) { const m = minute(t); if (m < minute(Date.now() - 2 * DAY)) return; const x = this.minutes.get(m) || { l: 0, n: 0, d: 0 }; x.l += l; x.n += n; x.d += d; x.v = this.bump(); this.minutes.set(m, x); }
  /** One finished edit from somebody's record. What was counted before this program started again is not counted twice. */
  wrote(s, member, on, seat) {
    const key = `${s.run}|${s.n}`, roots = this.roots(seat); if (this.told.has(key) || !s.end) return; this.told.add(key); const list = (s.files || [s]).filter(f => !scratch(f.file, roots)); if (!list.length) return; if (!this.done[key]) this.tick(s.end, { l: list.reduce((n, f) => n + f.add + f.del, 0) }); for (const f of list) this.touch(near(f.file, roots), s.end, f.add + f.del);
    for (const x of seat?.steps?.values() || []) if (x.disk && x.file === near(s.file, roots) && Math.abs(x.at - s.end) < 10_000) { for (const k of ['disk', 'file', 'files', 'code', 'add', 'del']) delete x[k]; Object.assign(x, { k: 'think', v: this.bump() }); } // the files were a moment faster than the record: the same lines are not shown twice
    if (!this.last || s.end >= this.last.at) this.newest({ member, on, at: s.end, file: near(s.file, roots), add: s.add, del: s.del, code: s.code });
  }
  newest(x) { this.last = { ...x, code: x.code.slice(0, 14) }; this.lastV = this.bump(); }
  /** l: lines by the members' record, d: by the files themselves. */
  touch(file, at, lines, disk) { const x = this.files.get(file) || { at: 0, l: 0, d: 0, told: 0 }; if (Date.now() - x.at > DAY) x.l = x.d = 0; x.at = Math.max(x.at, at); if (disk) x.d += lines; else { x.l += lines; x.told = Math.max(x.told, at); } x.v = this.bump(); this.files.set(file, x); }
  /** Lines that stand in the files although no edit in anybody's record explains them: a command wrote them (a small program, `sed`, `cat >`). They become a step of their own, right after that command, and the lines are its proof. Only when it is certain whose command it was; a big heap was moved or generated, not written. */
  found(fresh, dir, from, at) {
    const told = f => Math.max(0, ...[...this.files].filter(([k]) => k === f || f.endsWith(`/${k}`)).map(([, x]) => x.told)), own = fresh.filter(f => f.add + f.del > 0 && !MADE.test(f.file) && told(f.file) < from), n = sum(own); if (!own.length || n.add + n.del > MOVED) return;
    const did = x => [...x.steps.values()].filter(s => HANDS.has(s.k) && s.at <= at && (s.end ?? at) >= from - 500); let who = [...this.seats.values()].filter(x => x.on && (x.places?.length ? x.places.includes(dir) : this.s.path === dir) && did(x).length); if (who.length > 1) who = who.filter(x => did(x).some(s => s.file && own.some(f => f.file === s.file || f.file.endsWith(`/${s.file}`)))); if (who.length !== 1) return; const [seat] = who, top = own.reduce((a, b) => b.add + b.del > a.add + a.del ? b : a), last = Math.max(0, ...seat.steps.keys()), no = Number.isInteger(last) ? last + .5 : last + .001;
    seat.steps.set(no, { n: no, at, end: at, ok: true, k: 'write', disk: true, file: top.file, add: n.add, del: n.del, code: top.code, born: top.born, gone: top.gone, files: own.length > 1 ? own.map(f => ({ file: f.file, add: f.add, del: f.del })) : undefined, v: this.bump() }); seat.v = this.v; this.newest({ member: seat.member, on: seat.on, at, file: top.file, add: n.add, del: n.del, code: top.code });
  }
  roots(seat) { return [...seat?.places || [], this.s?.path].filter(Boolean); }
  /** The copies of the folder a piece was built in, the newest first. None for a piece that is built in the folder itself. */
  async places(s, t) {
    if (!t?.apart) return []; const out = []; for (const k of this.kids.filter(k => k.on === t.id).sort((a, b) => b.at - a.at)) { const p = this.spots.get(k.thread) || await Eyes.placeOf(k.thread); if (!p || p === s.path) continue; this.spots.set(k.thread, p); if (!out.includes(p) && fs.existsSync(p)) out.push(p); } return out;
  }
  /** What a piece has to be compared with, and where it stands. A copy is compared with itself on its first day, never with the folder it was taken from: what is still unsaved there would look deleted here. A second try may go on in the copy of the first, so the newest copy that holds any work counts. In the folder itself one piece is built at a time: when the next one starts, this one has ended (`to`), and what the others wrote in between is not its own. */
  async ends(s, t) {
    const id = x => refOf(this.id, x), save = x => s.saves.find(y => y.id === x), all = Object.values(s.tasks), shares = all.filter(x => x.apart && x.id !== t.id && x.startedAt < (t.startedAt ?? Infinity)).flatMap(x => this.shares[x.id] || []);
    const others = x => all.filter(y => y.id !== x.id && !y.apart && y.base), end = x => x.status === 'building' ? null : [...others(x).flatMap(y => [y.base, y.from]), x.status === 'done' && (x.after || s.saves.find(z => z.at >= x.doneAt - 5000)?.id)].map(save).filter(z => z && z.at > (save(x.from || x.base)?.at ?? x.startedAt)).sort((a, b) => a.at - b.at)[0];
    if (t.apart) {
      const copies = await this.places(s, t); for (const dir of copies) { const log = await trail(dir); if (!log.length || dir !== copies.at(-1) && log[0].id === log.at(-1).id && !await run(dir, ['status', '--porcelain']).catch(() => '')) continue; return { dir, base: log.at(-1).id, from: stood(log, t.at), at: log.at(-1).at, shares }; }
      const c = this.shares[t.id]?.[0]; return c ? { dir: s.path, base: c[0], to: c[1] } : null;
    }
    if (!t.base) return null; const to = end(t), at = save(t.base)?.at ?? t.startedAt; for (const x of others(t)) if (save(x.base)?.at > at && end(x)) shares.push([id(x.base), id(end(x).id)]); return { dir: s.path, base: id(t.base), from: id(t.from || s.saves.findLast(x => x.at <= t.at + 30_000)?.id || t.base), at, shares, ...(to && { to: id(to.id), until: to.at }) };
  }
  disk(dir) { let d = this.disks.get(dir); if (!d) this.disks.set(dir, d = new Disk(dir, path.join(dirOf(this.id), 'count', crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10)))); return d; }

  /** One look around. true: there is something new to tell. */
  async beat({ watched = false, going = false } = {}) {
    if (this.busy) return false; this.busy = true; const v = this.v;
    try { const s = this.state(); if (!s.leader.thread) return false; const moved = await Eyes.stirred(this.id); this.eyes = moved !== null; if (moved || !this.ready && this.eyes || going !== this.was) await this.look(s, going); this.was = going; this.ready = true; await this.count(s, watched); this.save(); } catch (e) { this.wrong = e.message; } finally { this.busy = false; }
    return this.v !== v;
  }
  async look(s, going) {
    const kids = await Eyes.crewOf(s.leader.thread); if (!kids) return; this.kids = kids; const now = Date.now();
    if (!this.ready) for (const k of [{ thread: s.leader.thread, member: 'lead', on: null, at: 0 }, ...kids]) if (!k.end || now - k.end < 2 * DAY) { // what happened before this program started
      const places = await this.places(s, s.tasks[k.on]); for (const w of await Eyes.writesOf(k.thread, back(now - 2 * DAY)) || []) this.wrote(w, k.member, k.on, { places });
      for (const [t, n] of await Eyes.minutesOf(k.thread, back(now - DAY)) || []) { const m = this.minutes.get(minute(t)); if (!m) this.tick(t, { n }); else if (m.n < n) m.n = n; }
    }
    const newest = new Map(); for (const k of kids) if (k.member && (!newest.has(k.member) || k.at >= newest.get(k.member).at)) newest.set(k.member, k); newest.set('lead', { thread: s.leader.thread, member: 'lead', on: null, title: '', going, status: going ? 'running' : 'completed', at: null, end: null });
    for (const k of newest.values()) {
      let seat = this.seats.get(k.member); if (!seat || seat.thread !== k.thread) { const last = await Eyes.lastOf(k.thread) || 0; seat = { member: k.member, thread: k.thread, on: k.on, title: k.title, steps: new Map(), ups: new Map(), from: Math.max(0, last - RING), up: '', v: this.bump(), born: this.v }; seat.places = await this.places(s, s.tasks[k.on]); this.seats.set(k.member, seat); }
      if (seat.going !== k.going || seat.end !== k.end || seat.status !== k.status) { Object.assign(seat, { going: k.going, end: k.end, status: k.status, at: k.at, account: k.account, v: this.bump() }); if (k.going) seat.shut = false; } if (seat.shut) continue;
      const rows = await Eyes.stepsOf(k.thread, { from: seat.from, up: seat.up }); if (!rows) return;
      for (const { up, n, s: st } of rows) { if (seat.ups.get(n) === up) continue; const known = seat.ups.has(n); seat.ups.set(n, up); if (up > (seat.top || '')) seat.top = up; if (!st) continue; if (st.k === 'write') this.wrote(st, k.member, k.on, seat); if (!known && this.ready) this.tick(st.at || now, { n: 1 }); seat.steps.set(n, { ...shape(this.id, st, this.roots(seat)), ...(k.member === 'lead' && { turn: st.run }), v: this.bump() }); seat.v = this.v; }
      const ns = [...seat.steps.keys()].sort((a, b) => a - b); while (ns.length > RING) seat.steps.delete(ns.shift()); const open = ns.find(n => !seat.steps.get(n).end); seat.from = Math.max(seat.from, Math.min(open ?? Infinity, (ns.at(-1) ?? 0) - 12)); if (seat.top) seat.up = back(Date.parse(seat.top) - 4000); for (const n of seat.ups.keys()) if (n < seat.from) seat.ups.delete(n);
      if (!k.going && k.end && now - k.end > 15_000) seat.shut = true;
    }
    for (const id of [...this.seats.keys()]) if (id !== 'lead' && !newest.has(id)) this.seats.delete(id);
  }

  /** The files as they are. Only while somebody builds, and never more often than it is cheap. */
  async count(s, watched) {
    const now = Date.now(), all = Object.values(s.tasks); if (this.eyes) await this.settle(s, all); const at = all.filter(t => t.status === 'building'), fresh = all.filter(t => t.status === 'checking' && !this.counts[t.id]).slice(0, 2), left = Object.keys(this.counts).filter(id => this.counts[id].live && s.tasks[id]?.status !== 'building');
    if (!at.length && !fresh.length && !left.length) { if (this.disks.size) { for (const d of this.disks.values()) d.close(); this.disks.clear(); } return; } const pace = left.length ? 0 : Math.max(watched ? 2500 : 15_000, 25 * Math.max(0, ...[...this.disks.values()].map(d => d.took))); if (now - this.diskAt < pace) return; this.diskAt = now;
    for (const t of [...at, ...fresh, ...left.map(id => s.tasks[id]).filter(Boolean)]) {
      const live = t.status === 'building', was = this.counts[t.id], e = t.base && await this.ends(s, t); if (!e || !fs.existsSync(e.dir)) { if (was) was.live = live; continue; } if (e.to) { const c = !live && await this.changes(t.id).catch(() => null); if (c) this.counts[t.id] = { add: c.add, del: c.del, files: c.files, list: c.list.slice(0, 60).map(f => [f.file, f.add, f.del]), came: c.came, at: t.at, live, v: this.bump() }; else if (was) was.live = live; continue; }
      const { dir } = e, d = this.disk(dir), before = d.seen || 0; d.seen = Date.now(); const r = await d.look(e.base, e.from, e); if (was && was.live !== live) { was.live = live; was.v = this.bump(); } if (!r) continue;
      this.counts[t.id] = { add: r.add, del: r.del, files: r.files, list: r.list.slice(0, 60).map(f => [f.file, f.add, f.del]), all: r.all, came: r.came, at: r.at, live, v: this.bump() };
      if (r.fresh.length && !r.first) { const n = r.fresh.reduce((x, f) => x + f.add + f.del, 0); this.tick(r.at, { d: n }); if (this.eyes) this.found(r.fresh, dir, before, r.at); else { const f = r.fresh.reduce((a, b) => b.add > a.add ? b : a); this.newest({ member: t.by, on: t.id, at: r.at, file: f.file, add: f.add, del: f.del, code: f.code }); } for (const f of r.fresh) this.touch(f.file, r.at, f.add + f.del, true); }
    }
  }
  /** What everybody committed in their own copy is remembered, for the copies are thrown away one day. And a piece that was just delivered is measured once more: the board counted everything that happened in the folder since it was handed over, also what was only joined. */
  async settle(s, all) {
    const key = all.filter(t => t.apart).map(t => `${t.id}${t.status}${t.at}`).join(), now = Date.now(); if (key !== this.shared || all.some(t => t.apart && ['building', 'checking'].includes(t.status)) && now - (this.sharedAt || 0) > 20_000) { this.shared = key; this.sharedAt = now; for (const t of all) if (t.apart) for (const dir of await this.places(s, t)) { const x = await sharesOf(dir); if (x.length) { this.shares[t.id] = x; break; } } }
    const t = all.find(t => t.status === 'done' && t.base && t.made && !t.made.own && now - t.doneAt < 2 * DAY && !this.told.has(`made|${t.id}`)); if (!t) return; this.told.add(`made|${t.id}`); const c = await this.changes(t.id).catch(() => null); if (c) act(this.id, 'mark', { task: t.id, made: { add: c.add, del: c.del, files: c.files, own: true } }, 'page');
  }
  /** What a piece changed, file by file, or one of its files line by line: the folder as it is now, and for a delivered piece as it was then. */
  async changes(on, file) {
    const s = this.state(), t = s.tasks[on], e = t && await this.ends(s, t); if (!e) return null; if (e.to) return { ...await compare((await run(e.dir, ['rev-parse', '--show-toplevel'])).trim(), e.base, e.to, { ...e, file }), t: on };
    const d = this.disk(e.dir); if (!d.tree) await d.look(e.base, e.from, e); return d.tree ? { ...await compare(d.top, e.base, d.tree, { ...e, file, env: d.env }), t: on } : null;
  }
  save(now = Date.now()) { if (now - this.savedAt < 20_000 || this.savedV === this.v) return; this.savedAt = now; this.savedV = this.v; const old = minute(now - 2 * DAY); for (const m of this.minutes.keys()) if (m < old) this.minutes.delete(m); for (const [f, x] of this.files) if (now - x.at > 2 * DAY) this.files.delete(f); writeJson(this.file, { minutes: [...this.minutes].map(([m, x]) => [m, x.l, x.n, x.d]), done: Object.fromEntries([...this.told].slice(-3000).map(k => [k, 1])), last: this.last, shares: this.shares }); }

  /** What a page that already knows everything up to `v` still has to hear. 0: all of it. */
  since(v = 0) {
    const out = { v: this.v, now: Date.now(), eyes: this.eyes }, seats = {}; for (const [id, x] of this.seats) if (x.v > v) { const all = [...x.steps.values()], rich = new Set(all.slice(-RICH)); seats[id] = { member: id, on: x.on, title: x.title, thread: x.thread, going: x.going, at: x.at, end: x.end, status: x.status, account: x.account, whole: x.born > v || undefined, steps: all.filter(s => s.v > v || x.born > v).map(({ v: _, ...s }) => rich.has(s) || all.length - all.findIndex(y => y.n === s.n) <= RICH ? s : thin(s)) }; } if (Object.keys(seats).length) out.seats = seats;
    const c = Object.entries(this.counts).filter(([, x]) => x.v > v); if (c.length) out.counts = Object.fromEntries(c.map(([k, { v: _, ...x }]) => [k, x])); const from = minute(out.now - DAY), ms = [...this.minutes].filter(([m, x]) => m >= from && (!v || x.v > v)); if (ms.length || !v) out.minutes = ms.map(([m, x]) => [m, Math.max(x.l, x.d), x.n]);
    const fs_ = [...this.files].filter(([, x]) => out.now - x.at < DAY && (!v || x.v > v)); if (fs_.length || !v) out.files = fs_.sort((a, b) => b[1].at - a[1].at).slice(0, 400).map(([f, x]) => [f, x.at, Math.max(x.l, x.d)]); if (this.last && (!v || this.lastV > v)) out.last = this.last; return out;
  }
  /** Everything that was ever done for one piece or job, hand-over by hand-over. */
  async replay(on) {
    const s = this.state(), kids = (await Eyes.crewOf(s.leader.thread) || []).filter(k => k.on === on), places = await this.places(s, s.tasks[on]), out = [];
    for (const k of kids) { const rows = await Eyes.stepsOf(k.thread) || []; out.push({ member: k.member, thread: k.thread, at: k.at, end: k.end, going: k.going, status: k.status, account: k.account, steps: rows.filter(r => r.s).map(r => shape(this.id, r.s, this.roots({ places }))) }); } return out;
  }
  async detail(thread, n) { const s = this.state(), kids = await Eyes.crewOf(s.leader.thread) || []; if (thread !== s.leader.thread && !kids.some(k => k.thread === thread)) return null; const seat = [...this.seats.values()].find(q => q.thread === thread), own = seat?.steps.get(Number(n)); if (own?.disk) { const { v: _, ...x } = own; return x; } const x = await Eyes.oneStep(thread, Number(n)); return x && shape(this.id, x, this.roots(seat)); }
  close() { for (const d of this.disks.values()) d.close(); this.disks.clear(); }
}
