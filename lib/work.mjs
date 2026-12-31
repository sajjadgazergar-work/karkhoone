// What is really going on in one project, moment by moment: who does which step right now (from T3's record), how many lines changed (from the
// files themselves), and the pulse of the last day. The page gets everything once, and after that only what is new.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROLES } from './catalog.mjs';
import * as Code from './code.mjs';
import { Disk, akin, changed, compare, refOf, run, sharesOf, stirred, stood, sum, tracked, trail } from './disk.mjs';
import * as Eyes from './eyes.mjs';
import { cutLine, mask, patch, secret } from './eyes.mjs';
import { act, dirOf, read, readJson, writeJson } from './state.mjs';

const RING = 60, RICH = 12, MIN = 60_000, DAY = 86_400_000, PICS = 120, TEXTS = 40, minute = t => Math.floor(t / MIN), back = t => new Date(t).toISOString();
/** Copy a picture an agent looked at: it usually lives in a temporary folder and would be gone tomorrow. */
export function keepPic(id, file) {
  try {
    const st = fs.statSync(file); if (!st.isFile() || st.size > 12e6) return null; const dir = path.join(dirOf(id), 'files'), name = `seen-${crypto.createHash('sha1').update(`${file}|${st.mtimeMs}|${st.size}`).digest('hex').slice(0, 14)}${path.extname(file).toLowerCase()}`, to = path.join(dir, name); if (fs.existsSync(to)) return name;
    fs.copyFileSync(file, to); const old = fs.readdirSync(dir).filter(f => f.startsWith('seen-')); if (old.length > PICS) old.map(f => [f, fs.statSync(path.join(dir, f)).mtimeMs]).sort((a, b) => a[1] - b[1]).slice(0, old.length - PICS).forEach(([f]) => fs.rmSync(path.join(dir, f), { force: true })); const now = new Date(); fs.utimesSync(to, now, now); return name;
  } catch { return null; }
}
/** Paths as a person would say them: inside the project without its folder, elsewhere only the file's own name. */
const near = (file, roots) => { if (!file) return file; for (const r of roots) if (r && file.startsWith(r + path.sep)) return file.slice(r.length + 1); return path.isAbsolute(file) ? path.basename(file) : file.replace(/^\.\//, ''); };
export function shape(id, s, roots, home) {
  const { run, up, ...x } = s; if (x.file) x.file = near(x.file, roots); if (x.files) x.files = x.files.map(f => ({ ...f, file: near(f.file, roots) })); if (x.pic) x.pic = keepPic(id, x.pic); delete x.id;
  if (x.cmd) for (const r of roots) if (r) x.cmd = x.cmd.replace(new RegExp(`${r.replace(/[^\w/]/g, '\\$&')}(/|(?![\\w.-]))`, 'g'), (_, more) => home && r !== home ? path.basename(r) + more : more ? '' : '.'); return x; // where they sit is «here», any other copy keeps its short name
}
/** Left behind by tools, not written by anybody. */
const MADE = /(^|\/)(dist|build|out|coverage|node_modules|vendor|test-results|playwright-report|__pycache__|\.(next|cache|nuxt|output|turbo|venv))\/|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|Cargo\.lock|composer\.lock|go\.sum)$|\.(log|map|min\.(js|css)|snap|tsbuildinfo|sqlite\S*|db)$/, MOVED = 1500;
/** The files are a moment faster than T3's record: up to a fifth of a second, over a day of real work. So the record gets a second to catch up, and ten when still nobody fits. */
const LAG = 1000, WAIT = 10_000;
/** A throwaway file in a temporary folder is not a line of the project (a project that lives there itself is). */
const scratch = (file, roots) => /^(\/private)?\/(tmp|var\/tmp|var\/folders|dev\/shm)\//.test(file || '') && !roots.some(r => file.startsWith(r + path.sep));
/** Only somebody who builds says where a piece is made; a checker tries it out in a copy of their own. */
const builds = (s, m) => !!ROLES[s.team.find(x => x.id === m)?.role || String(m).replace(/\d+$/, '')]?.can.includes('build');
/** The lists of several places as one: what was written into the same file counts together, and so does what was only joined. */
const whole = parts => {
  const all = new Map(), came = parts.map(p => p.came).filter(Boolean); for (const p of parts) for (const f of p.list) { const x = all.get(f.file) || { file: f.file, add: 0, del: 0 }; x.add += f.add; x.del += f.del; all.set(f.file, x); }
  const list = [...all.values()].sort((a, b) => b.add + b.del - a.add - a.del); return { ...sum(list), list, came: came.length ? came.reduce((a, b) => ({ add: a.add + b.add, del: a.del + b.del, files: a.files + b.files })) : undefined };
};
const mark = dir => crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10), bare = ({ v, all, mine, hand, moves, ...s }) => s, /* a step without what is only noted here about it */ thin = ({ code, out, ...s }) => ({ ...s, text: s.text?.slice(0, 200), cmd: s.cmd && cutLine(s.cmd, 420), ...((Array.isArray(code) ? code.length : out || s.cmd?.length > 420) && { more: true }) });

export class Work {
  constructor(id) {
    Object.assign(this, { id, v: 0, seats: new Map(), counts: {}, disks: new Map(), told: new Set(), files: new Map(), last: null, lastV: 0, diskAt: 0, savedAt: 0, eyes: false, kids: [], spots: new Map(), homes: new Map(), tops: new Map(), none: new Map(), asked: new Map(), past: new Map(), kept: new Map(), texts: new Map(), late: [], lag: LAG }); this.file = path.join(dirOf(id), 'pulse.json'); this.room = path.join(dirOf(id), 'lines'); try { for (const f of fs.readdirSync(this.room)) if (f.endsWith('.json')) this.kept.set(f, readJson(path.join(this.room, f), null)); } catch {}
    // Up to version 1.2 what was written in a copy made by hand was passed over: such a file has no `v`, and the record is counted once more.
    const was = readJson(this.file, {}), since = minute(Date.now() - 2 * DAY); this.last = was.last?.at > Date.now() - 2 * DAY ? was.last : null; const again = was.v !== 2; this.minutes = new Map((was.minutes || []).filter(m => m[0] > since).map(([m, l, n, d]) => [m, { l: again ? 0 : l, n, d, v: 0 }])); this.done = !again && was.done || {}; this.shares = was.shares || {};
  }
  bump() { return ++this.v; }
  state() { const f = path.join(dirOf(this.id), 'state.json'), at = fs.statSync(f).mtimeMs; if (at !== this.stateAt) { this.stateAt = at; this.s = read(this.id); } return this.s; }
  tick(t, { l = 0, n = 0, d = 0 }) { const m = minute(t); if (m < minute(Date.now() - 2 * DAY)) return; const x = this.minutes.get(m) || { l: 0, n: 0, d: 0 }; x.l += l; x.n += n; x.d += d; x.v = this.bump(); this.minutes.set(m, x); }
  /** What a file held is kept in mind when somebody reads or writes it. For some writes the record knows only where, not what (gemini's, as soon as a file is a little longer): then the file itself is asked, as long as nobody touched it since. One that was born in that moment is new from its first line to its last; of one whose text was known the difference is told; of any other there is only its text as it is now, and its lines wait for the second witness. */
  async peek(s) {
    const { file, end } = s; if (!end || s.ok === false || s.files || !path.isAbsolute(file || '') || secret(file)) return; const key = `${s.run}|${s.n}`, old = this.texts.get(file); let x = null, now = null;
    try { x = fs.statSync(file); if (x.isFile() && x.size < 3e5 && (s.k === 'read' ? x.mtimeMs < end : x.mtimeMs > s.at - 3000 && x.mtimeMs < end + 20)) now = fs.readFileSync(file, 'utf8'); } catch {} if (now === null || now.includes('\0')) { if (s.k === 'write' && !s.blind) this.texts.delete(file); return; }
    const was = old?.key === key ? old.was : old?.now; this.texts.delete(file); this.texts.set(file, { key, was, now }); if (this.texts.size > TEXTS) this.texts.delete(this.texts.keys().next().value); if (!s.blind) return; s.mine = true;
    if (was === undefined && !(x.birthtimeMs > s.at - 3000 && x.mtimeMs - x.birthtimeMs < 1000 && !await tracked(file))) { s.code = now.split('\n').slice(0, 30).map((l, i) => [' ', i + 1, cutLine(mask(l))]); return; }
    const d = changed(was ?? '', now), [f] = d ? patch(d, file, 4000) : [{ add: 0, del: 0, code: [], more: 0 }]; Object.assign(s, { add: f.add, del: f.del, born: was === undefined || undefined, code: f.code.slice(0, 30), more: Math.max(0, f.code.length + f.more - 30) || undefined, all: f.code }); delete s.blind;
  }
  /** One finished edit from somebody's record. What was counted before this program started again is not counted twice. */
  async wrote(s, member, on, seat) {
    await this.peek(s); const key = `${s.run}|${s.n}`; if (this.told.has(key) || !s.end) return; this.told.add(key); for (const f of s.files || [s]) await this.follow(seat?.thread, f, s.at); const roots = this.roots(seat), list = (s.files || [s]).filter(f => !scratch(f.file, roots)); if (!list.length) return; if (!this.done[key]) this.tick(s.end, { l: list.reduce((n, f) => n + f.add + f.del, 0) }); for (const f of list) this.touch(near(f.file, roots), s.end, f.add + f.del, s.blind);
    for (const x of seat?.steps?.values() || []) if (x.disk && x.file === near(s.file, roots) && x.at - s.end < 10_000 && s.end - x.at < 300) { if (s.blind) this.fill(s, x); else this.tick(x.at, { l: -x.add - x.del }); for (const k of ['disk', 'file', 'files', 'code', 'add', 'del']) delete x[k]; Object.assign(x, { k: 'think', v: this.bump() }); } // the files were a moment faster than the record: the same lines are not shown twice
    if (!s.blind) this.newest({ member, on, at: s.end, file: near(s.file, roots), add: s.add, del: s.del, code: s.code });
  }
  /** The files told what the record of this step did not know. */
  fill(s, f) { Object.assign(s, { add: f.add, del: f.del, code: f.code, more: f.more || undefined, born: f.born, gone: f.gone, files: f.files, mine: true }); delete s.blind; delete s.all; }
  newest(x) { if (x.at < this.last?.at) return; this.last = { ...x, code: x.code.slice(0, 14) }; this.lastV = this.bump(); }
  /** The copy of this project a file lies in: the folder itself, one that T3 made, or one that somebody made by hand. null: somewhere else. */
  async copyOf(file) {
    const top = f => { let d = path.dirname(f); while (!fs.existsSync(path.join(d, '.git'))) { if (d === path.dirname(d)) return null; d = path.dirname(d); } return d; }, d = path.isAbsolute(file || '') ? top(file) : null; if (!d) return null;
    if (!this.tops.has(d) && !(this.none.get(d) > Date.now())) { const own = top(path.join(this.s.path, 'x')), x = own && fs.realpathSync(d) === fs.realpathSync(own) ? this.s.path : await akin(d, this.s.path) ? d : null; if (x) this.tops.set(d, x); else this.none.set(d, Date.now() + MIN); } return this.tops.get(d) || null; // what is no copy yet may become one: files first, history a moment later
  }
  /** Where somebody's edits go, folder by folder, and since when. T3 says which copy it gave them, but the lead may have sent them into another one that he made himself. */
  async follow(thread, f, at) { const dir = thread && await this.copyOf(f.file); if (!dir) return; const m = this.homes.get(thread) || this.homes.set(thread, new Map()).get(thread), x = m.get(dir) || m.set(dir, { n: 0, at }).get(dir); x.n += f.add + f.del + 1; x.at = Math.min(x.at, at); }
  /** Somebody who writes only with small programs leaves no edit in any record. Then the hand-over itself tells where they were sent: it names one copy of the project, and something in there has really changed since. */
  async sent(s, k) {
    if (this.homes.has(k.thread) || !builds(s, k.member) || this.asked.get(k.thread) > Date.now()) return; this.asked.set(k.thread, k.going ? Date.now() + 15_000 : Infinity); let text = (await Eyes.messagesOf(k.thread) || []).filter(m => m.role === 'user').map(m => m.text).join('\n'); if (!text) return;
    for (const [, f] of text.matchAll(/\/handoffs\/([\w.-]+\.md)/g)) try { text += fs.readFileSync(path.join(dirOf(this.id), 'handoffs', f), 'utf8'); } catch {} const dirs = new Set(); for (const [p] of text.matchAll(/(?<![\w.~/-])\/[^\s'"`;&|()<>،؛]+/g)) { const d = await this.copyOf(path.join(p.replace(/[.,:!?*]+$/, ''), 'x')); if (d && d !== s.path) dirs.add(d); }
    const [dir] = dirs; if (dirs.size === 1 && await stirred(dir, k.at, k.end ? k.end + MIN : undefined)) this.homes.set(k.thread, new Map([[dir, { n: .5, at: k.at }]]));
  }
  /** The folder a hand-over was worked on in: where most of its edits went, else where T3 had put it. null: in a copy that T3 is still making. */
  sat(k) { let home = null, n = 0; for (const [dir, x] of this.homes.get(k.thread) || []) if (x.n > n) [home, n] = [dir, x.n]; const t = this.s.tasks[k.on]; return home || this.spots.get(k.thread) || (t?.apart && t.status === 'building' && k.at >= t.at ? null : this.s.path); }
  /** Everybody who built a piece, hand-over by hand-over, the newest first. */
  built(s, t) { return this.kids.filter(k => k.on === t?.id && builds(s, k.member)).sort((a, b) => b.at - a.at); }
  /** l: lines by the members' record, d: by the files themselves. (In the minutes `d` is only for a T3 without a record: there nobody can say who wrote them.) */
  touch(file, at, lines, disk) { const x = this.files.get(file) || { at: 0, l: 0, d: 0, told: 0 }; if (Date.now() - x.at > DAY) x.l = x.d = 0; x.at = Math.max(x.at, at); if (disk) x.d += lines; else { x.l += lines; x.told = Math.max(x.told, at); } x.v = this.bump(); this.files.set(file, x); }
  /** Lines that stand in the files although no edit in anybody's record explains them. Either somebody's record names the file and not what was written into it: then these are the lines of that step. Or a command wrote them (a small program, `sed`, `cat >`): they become a step of their own, right after that command, and the lines are its proof. Only when it is certain whose command it was. When two fit, the lines are the team's. When nobody does, or a big heap came at once, they were not written now: git or a copy brought them, or a tool made them. */
  found({ fresh, dir, from, at, on }, now = Date.now()) {
    const told = f => Math.max(0, ...[...this.files].filter(([k]) => k === f || f.endsWith(`/${k}`)).map(([, x]) => x.told)), here = x => x.on && (x.on === on && !x.checks || this.sat(x) === dir), did = (x, fit) => [...x.steps.values()].filter(s => fit(s) && s.at <= at + LAG && (s.end ?? at) >= from), /* what had ended before the last look was seen in it */ same = (s, f) => s.file && (f.file === s.file || f.file.endsWith(`/${s.file}`)), names = (s, f) => same(s, f) || s.cmd?.split(/[^\w.@+-]+/).includes(path.basename(f.file)), seats = [...this.seats.values()], there = seats.filter(here), hands = x => did(x, s => s.hand);
    const left = fresh.filter(f => f.add + f.del > 0 && !MADE.test(f.file) && told(f.file) < from).filter(f => { const [x, s] = there.flatMap(x => did(x, s => s.blind && same(s, f)).map(s => [x, s])).sort((a, b) => b[1].end - a[1].end)[0] || []; if (!s) return true; this.fill(s, f); s.v = this.bump(); x.v = this.v; this.tick(at, { l: f.add + f.del }); this.touch(f.file, at, f.add + f.del, true); this.newest({ member: x.member, on: x.on, at, file: f.file, add: f.add, del: f.del, code: f.code }); return false; }); if (!left.length) return;
    const brought = seats.some(x => (here(x) || x.member === 'lead') && did(x, s => s.moves).length), own = brought ? left.filter(f => there.some(x => hands(x).some(s => names(s, f)))) : left, /* something was brought here in the same moment: then only what a command names was written now */ n = sum(own), early = now - at < WAIT; if (n.add + n.del > MOVED) return;
    const named = x => hands(x).filter(s => own.some(f => names(s, f))), fit = own.length ? there.filter(x => hands(x).length) : [], who = fit.length > 1 ? fit.filter(x => named(x).length) : fit; if (who.length !== 1 && early) return void this.late.push({ fresh: left, dir, from, at, on }); if (!fit.length) return;
    const seat = who.length === 1 ? who[0] : null, top = own.reduce((a, b) => b.add + b.del > a.add + a.del ? b : a); this.tick(at, { l: n.add + n.del }); for (const f of own) this.touch(f.file, at, f.add + f.del, true); this.newest({ member: seat?.member, on: seat?.on || on, at, file: top.file, add: n.add, del: n.del, code: top.code }); if (!seat) return;
    let no = Math.max(...(named(seat).length ? named(seat) : hands(seat)).map(s => s.n)) + .5; while (seat.steps.has(no)) no += .001;
    seat.steps.set(no, { n: no, at, end: at, ok: true, k: 'write', disk: true, file: top.file, add: n.add, del: n.del, code: top.code, born: top.born, gone: top.gone, files: own.length > 1 ? own.map(f => ({ file: f.file, add: f.add, del: f.del })) : undefined, v: this.bump() }); seat.v = this.v;
  }
  /** Whose lines are these? Asked at once, nobody would fit, or the wrong one: somebody who only ran a test there. */
  credit(now = Date.now()) { const due = this.late.filter(x => now - x.at >= this.lag); this.late = this.late.filter(x => now - x.at < this.lag); for (const x of due) this.found(x, now); }
  /** Every folder that counts as the project for somebody's steps, the deepest first. What a checker writes in a copy of their own is a trial, not a line of the project. */
  roots(seat) { return [...new Set([this.spots.get(seat?.thread), ...seat?.places || [], this.s?.path, ...seat?.checks ? [] : this.tops.values()])].filter(Boolean).sort((a, b) => b.length - a.length); }
  seatOf(s, k) { return { thread: k.thread, on: k.on, at: k.at, places: this.places(s, s.tasks[k.on]), checks: !!s.tasks[k.on] && !builds(s, k.member) }; }
  say(st, seat) { return shape(this.id, st, this.roots(seat), seat?.on ? this.sat(seat) : this.s.path); }
  /** The copies of the folder a piece was built in, the newest first. None for a piece that is built in the folder itself. */
  places(s, t) { return [...new Set(this.built(s, t).flatMap(k => [this.sat(k), this.spots.get(k.thread)]))].filter(p => p && p !== s.path && fs.existsSync(p)); }
  /** What a piece has to be compared with, and where it stands. A copy is compared with itself as it was when the piece came into it, never with the folder it was taken from: what is still unsaved there would look deleted here. A second try may go on in the copy of the first, so the newest copy that holds any work counts. In the folder itself one piece is built at a time: when the next one starts, or at the first save after its builder was done, this one has ended (`to`), and what the others wrote in between is not its own. `before`: what earlier rounds wrote in other places. */
  async ends(s, t) {
    const main = s.path, all = Object.values(s.tasks), id = x => refOf(this.id, x), save = x => s.saves.find(y => y.id === x), began = k => s.saves.findLast(z => z.at <= k.at + 1000), rounds = new Map(all.map(x => [x.id, this.built(s, x)])), built = x => rounds.get(x.id), here = x => built(x).filter(k => this.sat(k) === main);
    const starts = all.filter(x => x.base).flatMap(x => (built(x).length ? here(x).map(began) : x.apart ? [] : [save(x.base), save(x.from)]).filter(Boolean).map(z => [x.id, z])), open = (x, k) => x.status === 'building' && (built(x).length ? k === built(x)[0] : !x.apart);
    const end = (x, k = here(x)[0]) => open(x, k) ? null : [...starts.filter(([y]) => y !== x.id).map(([, z]) => z), k?.end && s.saves.find(z => z.at >= k.end), x.status === 'done' && (save(x.after) || s.saves.find(z => z.at >= x.doneAt - 5000))].filter(z => z && z.at > (k?.at ?? save(x.from || x.base)?.at ?? x.startedAt)).sort((a, b) => a.at - b.at)[0];
    const spans = x => built(x).length ? here(x).map(k => [began(k), end(x, k)]) : x.apart || !x.base ? [] : [[save(x.base), end(x)]], parts = x => [...this.kept.values()].filter(p => p?.task === x.id).sort((a, b) => a.at - b.at), kept = [...new Map(parts(t).map(p => [p.dir, p])).values()], others = all.filter(x => x.id !== t.id);
    const shares = others.filter(x => x.startedAt < (t.startedAt ?? Infinity)).flatMap(x => [...this.shares[x.id] || [], ...parts(x)]), list = built(t), check = Math.max(0, ...this.kids.filter(k => k.on === t.id && !builds(s, k.member) && k.at < list[0]?.at).map(k => k.at)), first = list.findLast(k => k.at > check), since = first?.at ?? t.at; // this round began with the first builder after the last check: an account that ran out halfway starts no new one
    const inMain = closed => {
      if (!t.base) return null; const [k] = here(t).slice(-1), base = (k && k !== list.at(-1) && began(k)) || save(t.base), to = end(t), at = base?.at ?? t.startedAt, from = closed ? base?.id : t.from || (first ? began(first) : s.saves.findLast(x => x.at <= t.at + 30_000))?.id;
      return { dir: main, base: id(base?.id || t.base), from: id(from || t.base), at, shares: [...shares, ...closed ? kept : [], ...others.flatMap(spans).filter(([a, b]) => a?.at > at && b).map(([a, b]) => [id(a.id), id(b.id)])], ...(to && { to: id(to.id), until: to.at }) };
    };
    if (list.length ? this.sat(list[0]) === main : !t.apart) { const e = inMain(); return e && { ...e, before: [] }; }
    const copies = this.places(s, t), pair = this.shares[t.id]?.[0]; let now = null, log; for (const dir of copies) {
      const made = list.some(k => this.spots.get(k.thread) === dir); log = await trail(dir); if (!log.length || !made && t.status === 'done' && kept.some(p => p.dir === dir) || made && dir !== copies.at(-1) && log[0].id === log.at(-1).id && !await run(dir, ['status', '--porcelain']).catch(() => '')) continue;
      const at = made ? log.at(-1).at : Math.min(...list.filter(k => this.homes.get(k.thread)?.has(dir)).map(k => k.at)), base = made ? log.at(-1).id : stood(log, at); now = { dir, base, from: since > at ? stood(log, since) : base, at, ...(!made && { hand: true, near: () => this.near(s, at) }) }; break;
    }
    if (now?.hand) now.prior = parts(t).filter(p => p.dir === now.dir && p.try < (t.tries || 0)).slice(-1); const before = [...kept.filter(p => p.dir !== now?.dir), ...pair && (!now || now.hand || !log.some(x => x.id === pair[1])) ? [{ dir: main, base: pair[0], to: pair[1] }] : [], ...here(t).length ? [inMain(true)].filter(Boolean) : []];
    return now ? { ...now, shares: [...shares, ...before.filter(x => x.patch !== undefined || x.to).map(x => x.patch === undefined ? [x.base, x.to] : x)], before } : before.length ? { before } : null;
  }
  /** The saved states a copy made around `at` may have been taken from. */
  async near(s, at) { const ids = new Map((await run(s.path, ['for-each-ref', '--format=%(refname) %(objectname)', refOf(this.id, '')])).split('\n').map(l => l.split(' '))); return s.saves.filter(z => z.at <= at + 30_000).slice(-6).map(z => ids.get(refOf(this.id, z.id))).filter(Boolean); }
  disk(dir) { let d = this.disks.get(dir); if (!d) this.disks.set(dir, d = new Disk(dir, path.join(dirOf(this.id), 'count', mark(dir)), dir === this.s.path ? undefined : this.s.path)); return d; }

  /** One look around. true: there is something new to tell. */
  async beat({ watched = false, going = false } = {}) {
    if (this.busy) return false; this.busy = true; const v = this.v;
    try { const s = this.state(); if (!s.leader.thread) return false; const moved = await Eyes.stirred(this.id); this.eyes = moved !== null; if (moved || !this.ready && this.eyes || going !== this.was) await this.look(s, going); this.was = going; this.ready = true; await this.count(s, watched); this.credit(); this.save(); } catch (e) { this.wrong = e.message; } finally { this.busy = false; }
    return this.v !== v;
  }
  async look(s, going) {
    const crew = await Eyes.crewOf(s.leader.thread); if (!crew) return; const kids = [...crew, ...this.moved(s, crew)]; this.kids = kids; const now = Date.now(); for (const k of kids) if (!this.spots.has(k.thread)) { const p = await Eyes.placeOf(k.thread); if (p && p !== s.path) this.spots.set(k.thread, p); else if (k.end) this.spots.set(k.thread, null); }
    if (!this.ready) for (const k of [{ thread: s.leader.thread, member: 'lead', on: null, at: 0 }, ...kids]) { // what happened before this program started; for a piece that is still open, from its first day: that tells where it is built
      const recent = !k.end || now - k.end < 2 * DAY; if (!recent && !['todo', 'building', 'checking'].includes(s.tasks[k.on]?.status)) continue; const seat = this.seatOf(s, k); for (const w of await Eyes.writesOf(k.thread, recent && !s.tasks[k.on] ? back(now - 2 * DAY) : '') || []) await this.wrote(w, k.member, k.on, seat); if (!recent) continue;
      for (const [t, n] of await Eyes.minutesOf(k.thread, back(now - DAY)) || []) { const m = this.minutes.get(minute(t)); if (!m) this.tick(t, { n }); else if (m.n < n) m.n = n; }
    } for (const k of kids) await this.sent(s, k);
    const newest = new Map(); for (const k of kids) if (k.member && (!newest.has(k.member) || k.at >= newest.get(k.member).at)) newest.set(k.member, k); newest.set('lead', { thread: s.leader.thread, member: 'lead', on: null, title: '', going, status: going ? 'running' : 'completed', at: null, end: null });
    for (const k of newest.values()) {
      let seat = this.seats.get(k.member); if (!seat || seat.thread !== k.thread) { const last = await Eyes.lastOf(k.thread) || 0; seat = { member: k.member, title: k.title, steps: new Map(), ups: new Map(), from: Math.max(0, last - RING), up: '', v: this.bump(), born: this.v, ...this.seatOf(s, k) }; this.seats.set(k.member, seat); }
      if (seat.going !== k.going || seat.end !== k.end || seat.status !== k.status) { Object.assign(seat, { going: k.going, end: k.end, status: k.status, at: k.at, account: k.account, v: this.bump() }); if (k.going) seat.shut = false; } if (seat.shut) continue;
      const rows = await Eyes.stepsOf(k.thread, { from: seat.from, up: seat.up }); if (!rows) return;
      for (const { up, n, s: st } of rows) { if (seat.ups.get(n) === up) continue; const known = seat.ups.has(n); seat.ups.set(n, up); if (up > (seat.top || '')) seat.top = up; if (!st) continue; if (st.blind && rows.some(r => r.n > n && r.s?.blind && r.s.file === st.file && r.s.at - st.end < 1000)) Object.assign(st, { k: 'think', mine: true, blind: undefined }); /* several edits of one file in the same breath: the last of them tells what they wrote together */ if (st.k === 'write') await this.wrote(st, k.member, k.on, seat); else if (st.k === 'read') await this.peek(st); if (!known && this.ready) this.tick(st.at || now, { n: 1 }); seat.steps.set(n, { ...this.say(st, seat), ...(k.member === 'lead' && { turn: st.run }), v: this.bump() }); seat.v = this.v; }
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
      const live = t.status === 'building', was = this.counts[t.id], e = t.base && await this.ends(s, t); if (!e?.dir || !fs.existsSync(e.dir)) { if (was) was.live = live; continue; } if (e.to) { const c = !live && await this.changes(t.id).catch(() => null); if (c) this.counts[t.id] = { add: c.add, del: c.del, files: c.files, list: c.list.slice(0, 60).map(f => [f.file, f.add, f.del]), came: c.came, at: t.at, live, v: this.bump() }; else if (was) was.live = live; continue; }
      const { dir } = e, d = this.disk(dir), before = d.seen || 0; d.seen = Date.now(); const r = await d.look(e.base, e.from, e); if (was && was.live !== live) { was.live = live; was.v = this.bump(); } if (!r) continue; if (e.hand) await this.keep(t, d, r.all || r).catch(() => {});
      const past = (await Promise.all(e.before.map(x => this.part(x)))).filter(Boolean), sums = past.length ? whole([{ ...r.all || r, came: r.came }, ...past]) : r.all; this.counts[t.id] = { add: r.add, del: r.del, files: r.files, list: r.list.slice(0, 60).map(f => [f.file, f.add, f.del]), all: sums && { add: sums.add, del: sums.del, files: sums.files }, came: past.length ? sums.came : r.came, at: r.at, live, v: this.bump() };
      if (r.fresh.length && !r.first) { if (this.eyes) this.late.push({ fresh: r.fresh, dir, from: before, at: r.at, on: t.id }); else { const f = r.fresh.reduce((a, b) => b.add > a.add ? b : a); this.tick(r.at, { d: r.fresh.reduce((x, f) => x + f.add + f.del, 0) }); for (const f of r.fresh) this.touch(f.file, r.at, f.add + f.del, true); this.newest({ member: t.by, on: t.id, at: r.at, file: f.file, add: f.add, del: f.del, code: f.code }); } for (const f of r.fresh) { const file = path.join(d.top, f.file), old = this.texts.get(file); if (old) try { old.now = fs.readFileSync(file, 'utf8'); } catch { this.texts.delete(file); } } } // counted once: the next write into it is compared with this
    }
  }
  /** The work in a copy that somebody made by hand is kept line by line: it reaches the folder without any commit that git would know there, and such a copy is thrown away one day. One file for every round and copy. */
  async keep(t, d, r) { const text = await d.lines(), name = `${t.id}-${t.tries || 0}-${mark(d.dir)}.json`, part = { task: t.id, try: t.tries || 0, dir: d.dir, at: Date.now(), add: r.add, del: r.del, files: r.files, list: r.list, patch: text.length > 4e6 ? '' : text }; fs.mkdirSync(this.room, { recursive: true, mode: 0o700 }); writeJson(path.join(this.room, name), part); this.kept.set(name, part); }
  /** One stretch of a piece, measured: lines that were kept, two moments of a folder, or a folder as it is now. */
  async part(e, file) {
    if (e.patch !== undefined) return file ? { files: patch(e.patch, null, 6000, 1200).filter(f => f.file === file) } : e; const key = `${e.base}|${e.to}|${file || ''}|${e.shares?.length || 0}`; if (e.to && this.past.has(key)) return this.past.get(key);
    if (e.to) { const x = await compare((await run(e.dir, ['rev-parse', '--show-toplevel'])).trim(), e.base, e.to, { ...e, file }).catch(() => null); if (x) this.past.set(key, x); if (this.past.size > 60) this.past.delete(this.past.keys().next().value); return x; }
    const d = this.disk(e.dir); if (!d.tree) await d.look(e.base, e.from, e); return d.tree ? compare(d.top, e.hand ? d.base : e.base, d.tree, { ...e, file, env: d.env }) : null;
  }
  /** What everybody committed in their own copy is remembered, for the copies are thrown away one day. And a piece that was just delivered is measured once more: the board counted everything that happened in the folder since it was handed over, also what was only joined. */
  async settle(s, all) {
    const key = all.filter(t => t.apart).map(t => `${t.id}${t.status}${t.at}`).join(), now = Date.now(); if (key !== this.shared || all.some(t => t.apart && ['building', 'checking'].includes(t.status)) && now - (this.sharedAt || 0) > 20_000) { this.shared = key; this.sharedAt = now; for (const t of all) if (t.apart) for (const dir of new Set(this.built(s, t).map(k => this.spots.get(k.thread)))) if (dir && fs.existsSync(dir)) { const x = await sharesOf(dir); if (x.length) { this.shares[t.id] = x; break; } } }
    const t = all.find(t => t.status === 'done' && t.base && t.made && !t.made.own && now - t.doneAt < 2 * DAY && !this.told.has(`made|${t.id}`)); if (!t) return; this.told.add(`made|${t.id}`); const c = await this.changes(t.id).catch(() => null); if (c) act(this.id, 'mark', { task: t.id, made: { add: c.add, del: c.del, files: c.files, own: true } }, 'page');
  }
  /** What a piece changed, file by file, or one of its files line by line: the folder as it is now, and for a delivered piece as it was then. */
  async changes(on, file) {
    const s = this.state(), t = s.tasks[on], e = t && await this.ends(s, t); if (!e) return null; const parts = (await Promise.all([...e.dir ? [e] : [], ...e.before].map(x => this.part(x, file)))).filter(Boolean); if (!parts.length) return null;
    return { ...file ? { files: parts.reverse().flatMap(x => x.files) } : parts.length > 1 ? whole(parts) : parts[0], t: on };
  }
  /** Where a piece is being built, or the project's own folder. */
  async home(on) { const s = this.state(), t = s.tasks[on], e = t && t.status !== 'done' && await this.ends(s, t).catch(() => null); return e?.dir && fs.existsSync(e.dir) ? e.dir : s.path; }
  /** The project's own folder between two moments: a commit, a saved state, or this second. */
  async between(a, b = 'now', file) {
    const s = this.state(), name = x => s.saves.some(z => z.id === x) ? refOf(this.id, x) : Code.commit(s.path, x), from = await name(a); if (!from) return null; if (b !== 'now') { const to = await name(b); return to && Code.between(s.path, from, to, { file }); }
    const d = this.eye ||= new Disk(s.path, path.join(dirOf(this.id), 'count', 'eye')); clearTimeout(this.eyeOff); this.eyeOff = setTimeout(() => { if (this.eye === d) this.eye = null; d.close(); }, 120_000); this.eyeOff.unref?.(); return Code.between(s.path, from, await d.shot(), { file, env: d.env });
  }
  save(now = Date.now()) { if (now - this.savedAt < 20_000 || this.savedV === this.v) return; this.savedAt = now; this.savedV = this.v; const old = minute(now - 2 * DAY); for (const m of this.minutes.keys()) if (m < old) this.minutes.delete(m); for (const [f, x] of this.files) if (now - x.at > 2 * DAY) this.files.delete(f); writeJson(this.file, { v: 2, minutes: [...this.minutes].map(([m, x]) => [m, x.l, x.n, x.d]), done: Object.fromEntries([...this.told].slice(-3000).map(k => [k, 1])), last: this.last, shares: this.shares }); }

  /** What a page that already knows everything up to `v` still has to hear. 0: all of it. */
  since(v = 0) {
    const out = { v: this.v, now: Date.now(), eyes: this.eyes }, seats = {}; for (const [id, x] of this.seats) if (x.v > v) { const all = [...x.steps.values()], rich = new Set(all.slice(-RICH)); seats[id] = { member: id, on: x.on, title: x.title, thread: x.thread, going: x.going, at: x.at, end: x.end, status: x.status, account: x.account, whole: x.born > v || undefined, steps: all.filter(s => s.v > v || x.born > v).map(s => rich.has(s) ? bare(s) : thin(bare(s))) }; } if (Object.keys(seats).length) out.seats = seats;
    const c = Object.entries(this.counts).filter(([, x]) => x.v > v); if (c.length) out.counts = Object.fromEntries(c.map(([k, { v: _, ...x }]) => [k, x])); const from = minute(out.now - DAY), ms = [...this.minutes].filter(([m, x]) => m >= from && (!v || x.v > v)); if (ms.length || !v) out.minutes = ms.map(([m, x]) => [m, Math.max(x.l, x.d), x.n]);
    const fs_ = [...this.files].filter(([, x]) => out.now - x.at < DAY && (!v || x.v > v)); if (fs_.length || !v) out.files = fs_.sort((a, b) => b[1].at - a[1].at).slice(0, 400).map(([f, x]) => [f, x.at, Math.max(x.l, x.d)]); if (this.last && (!v || this.lastV > v)) out.last = this.last; return out;
  }
  /** Threads the factory started by itself when an account stopped a member halfway. T3 lists only the lead's own helpers, so these come from the factory's record, and the member keeps their place on the page. */
  moved(s, crew) {
    const known = new Set(crew.map(k => k.thread)); return (s.runs || []).filter(r => r.auto && r.thread && !known.has(r.thread)).map(r => ({ thread: r.thread, member: r.member, on: r.on, title: (s.tasks[r.on] || s.jobs.find(j => j.id === r.on))?.title || '', account: r.account, going: !r.end, status: r.end ? 'completed' : 'running', at: r.at, end: r.end || null, auto: true }));
  }
  at(thread) { return [...this.seats.values()].find(x => x.thread === thread); }
  /** Everything that was ever done for one piece or job, hand-over by hand-over. */
  async replay(on) {
    const s = this.state(), crew = await Eyes.crewOf(s.leader.thread) || [], kids = [...crew, ...this.moved(s, crew)].filter(k => k.on === on).sort((a, b) => a.at - b.at), out = [];
    for (const k of kids) { const rows = await Eyes.stepsOf(k.thread) || [], seat = this.at(k.thread), as = this.seatOf(s, k); out.push({ member: k.member, thread: k.thread, at: k.at, end: k.end, going: k.going, status: k.status, account: k.account, steps: rows.filter(r => r.s).map(r => { const own = seat?.steps.get(r.n); return bare(own?.mine ? own : this.say(r.s, as)); }) }); } return out;
  }
  async detail(thread, n) { const s = this.state(), crew = await Eyes.crewOf(s.leader.thread) || [], kids = [...crew, ...this.moved(s, crew)]; if (thread !== s.leader.thread && !kids.some(k => k.thread === thread)) return null; const seat = this.at(thread), own = seat?.steps.get(Number(n)); if (own?.disk || own?.mine) return { ...bare(own), code: own.all || own.code }; const x = await Eyes.oneStep(thread, Number(n)); return x && bare(this.say(x, seat)); }
  close() { for (const d of this.disks.values()) d.close(); this.disks.clear(); clearTimeout(this.eyeOff); this.eye?.close(); this.eye = null; }
}
