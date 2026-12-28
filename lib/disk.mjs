// The second witness. What the files themselves say, whatever anybody claims: git compares the folder as it is this second with how it was
// when a piece was handed over. It works in a private index and a private store of objects, so nothing in the user's repository is touched.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { patch } from './eyes.mjs';

const SECRET = ['**/.env', '**/.env.*', '**/*.pem', '**/*.key', '**/id_rsa*', '**/id_ed25519*'].map(p => `:(exclude,glob)${p}`), LIMIT = 60e6;
export const run = (cwd, args, env = {}, max = 6e7) => new Promise((ok, no) => execFile('git', args, { cwd, encoding: 'utf8', maxBuffer: max, timeout: 20_000, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C', ...env } }, (e, out) => e ? no(e) : ok(out)));
/** `git diff --numstat -z` as a list, biggest first. A picture or another binary file counts as one change without lines. */
export const counts = out => { const list = out.split('\0').filter(Boolean).map(l => { const [a, d, ...f] = l.split('\t'); return { file: f.join('\t'), add: a === '-' ? 0 : Number(a), del: d === '-' ? 0 : Number(d), ...(a === '-' && { bin: true }) }; }).filter(f => f.file); return list.sort((a, b) => b.add + b.del - a.add - a.del); };
export const sum = list => ({ add: list.reduce((n, f) => n + f.add, 0), del: list.reduce((n, f) => n + f.del, 0), files: list.length });
export const refOf = (id, save) => `refs/karkhoone/${id}/${save}`;

/* Written here, or only joined to this folder? A merge of somebody else's work can bring a thousand lines in one second; nobody wrote them now. */
const DIFF = ['-c', 'core.quotePath=false', 'diff', '--no-renames', '--no-color', '--no-ext-diff'], HERE = /^(commit|rebase .*\((pick|reword|edit|squash|fixup|continue)\))/, quiet = (...a) => run(...a).then(x => x.trim(), () => ''), real = t => t.trim().length > 7, known = new Map();
/** Every commit this folder stood on, newest first, with the moment and what brought it there. */
export async function trail(dir) { return (await quiet(dir, ['reflog', 'show', '--date=unix', '--format=%H%x09%gd%x09%gs', '-n', '500', 'HEAD'])).split('\n').filter(Boolean).map(l => { const [id, at, how = ''] = l.split('\t'); return { id, at: Number(at.match(/\{(\d+)\}/)?.[1] || 0) * 1000, how }; }); }
export const stood = (log, at) => (log.find(x => x.at <= at) || log.at(-1))?.id;
/** A patch as the texts of its lines, file by file: which ones came, which ones went, and how often. */
export function lined(diff) {
  const out = new Map(); let f = null, a = 0, d = 0; const put = (m, l) => m.set(l, (m.get(l) || 0) + 1);
  for (const l of diff.split('\n')) {
    if (a > 0 && l[0] === '+') { put(f.a, l.slice(1)); a--; continue; } if (d > 0 && l[0] === '-') { put(f.d, l.slice(1)); d--; continue; } if (a > 0 && d > 0 && l[0] === ' ') { a--; d--; continue; }
    const h = f && l.match(/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/); if (h) { d = Number(h[1] ?? 1); a = Number(h[2] ?? 1); continue; } if (l.startsWith('diff --git ')) { a = d = 0; const m = l.match(/ "?b\/(.+?)"?$/); out.set(m ? m[1] : l, f = { a: new Map(), d: new Map() }); }
  } return out;
}
/** What was joined to this folder between two moments, as pairs of commits: pulled, merged, picked, or carried over from a colleague's own copy of the folder (`shares`: pairs too, or the lines themselves as a `patch`). Commits made right here are not among it. */
export async function joined(top, { at = 0, until = Infinity, shares = [], env = {} } = {}) {
  const log = (await trail(top)).filter(x => x.at <= until), start = stood(log, at), list = new Map(); if (start) {
    const here = log.filter(x => x.at > at), mine = new Set(here.filter(x => HERE.test(x.how)).map(x => x.id)), tips = new Set(here.filter(x => !mine.has(x.id)).map(x => x.id)); if (until === Infinity) { const m = await quiet(top, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], env); if (m) tips.add(m); }
    for (const l of (await quiet(top, ['rev-list', '--merges', '--parents', '-n', '60', `${start}..${log[0].id}`], env)).split('\n')) l.split(' ').slice(2).forEach(p => tips.add(p));
    for (const to of tips) { if (mine.has(to)) continue; const news = (await quiet(top, ['rev-list', '-n', '3000', to, '--not', start], env)).split('\n').filter(Boolean); if (!news.length) continue; const from = news.find(c => mine.has(c)) || await quiet(top, ['merge-base', start, to], env); if (from) list.set(`${from}..${to}`, [from, to]); }
  }
  for (const x of shares) list.set(Array.isArray(x) ? x.join('..') : x, x); return [...list.values()];
}
/** What somebody has committed in their own copy so far, newest first, as pairs: from the first commit it stood on to each of the later ones. */
export async function sharesOf(dir) { const log = await trail(dir), from = log.at(-1)?.id; return [...new Set(log.map(x => x.id))].filter(id => id !== from).slice(0, 6).map(to => [from, to]); }
/** Of the lines in `mine`: those that are here because one of these joined works brought them. Two people who both wrote a bracket prove nothing; most of a work, or most of one file of it, has to be here. */
async function carried(top, mine, list, env) {
  const out = new Map(); for (const x of list) {
    const key = Array.isArray(x) ? x.join('..') : x; let w = known.get(key); if (!w) { const diff = key === x ? x.patch : await run(top, [...DIFF, '-U0', ...x], env).catch(() => null); if (diff === null) continue; w = lined(diff); known.set(key, w); if (known.size > 60) known.delete(known.keys().next().value); }
    let all = 0, hits = 0; const per = new Map(); for (const [f, x] of w) { let n = 0, hit = 0; for (const [t, c] of x.a) if (real(t)) { n += c; hit += Math.min(c, mine.get(f)?.a.get(t) || 0); } all += n; hits += hit; per.set(f, n > 4 && hit >= n * .6); } const whole = all > 0 && hits >= all * .35;
    for (const [f, x] of w) if (mine.has(f) && (whole || per.get(f))) { const o = out.get(f) || out.set(f, { a: new Map(), d: new Map() }).get(f); for (const k of ['a', 'd']) for (const [t, c] of x[k]) o[k].set(t, Math.max(c, o[k].get(t) || 0)); }
  } return out;
}
const both = (m, o) => { let n = 0; if (o) for (const [t, c] of m) n += Math.min(c, o.get(t) || 0); return n; };
/** What changed from `a` to `b`, without the lines that were only joined. `came`: how much that was. */
export async function own(top, a, b, list = [], env = {}) {
  const num = counts(await run(top, ['diff', '--numstat', '--no-renames', '-z', a, b], env)); if (!list.length || !num.length) return { ...sum(num), list: num }; const mine = lined(await run(top, [...DIFF, '-U0', a, b], env)), theirs = await carried(top, mine, list, env); if (!theirs.size) return { ...sum(num), list: num };
  const left = num.map(f => { const m = mine.get(f.file), o = theirs.get(f.file); return m && o ? { ...f, add: f.add - both(m.a, o.a), del: f.del - both(m.d, o.d), all: f.add + f.del, held: true } : f; }).filter(f => !f.held || f.add + f.del > 0).map(({ all, held, ...f }) => f).sort((x, y) => y.add + y.del - x.add - x.del), s = sum(left), n = sum(num); return { ...s, list: left, came: { add: n.add - s.add, del: n.del - s.del, files: n.files - s.files } };
}
/** The newest lines, without a heap that was only joined. */
async function written(top, diff, list, env) { const all = patch(diff, null, 24); if (!list.length) return all; const mine = lined(diff), theirs = await carried(top, mine, list, env); return all.filter(f => { const m = mine.get(f.file), o = theirs.get(f.file); return !m || !o || both(m.a, o.a) + both(m.d, o.d) < (f.add + f.del) * .6; }); }

/** Does git know this file already? */
export const tracked = async file => !!await quiet(path.dirname(file), ['ls-files', '--', path.basename(file)]);
/** Two states of one text as a patch, with a line around every change. Most of a file stays as it was, so only its middle is compared. */
export function changed(was, now) {
  const cut = t => { const l = t.split('\n'); if (l.at(-1) === '') l.pop(); return l; }, a = cut(was), b = cut(now); let i = 0, x = a.length, y = b.length; while (i < x && i < y && a[i] === b[i]) i++; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  const n = x - i, m = y - i, w = m + 1, same = n * m < 4e6 && new Uint16Array((n + 1) * w), rows = i ? [[' ', a[i - 1], i]] : []; if (same) for (let p = n - 1; p >= 0; p--) for (let q = m - 1; q >= 0; q--) same[p * w + q] = a[i + p] === b[i + q] ? same[(p + 1) * w + q + 1] + 1 : Math.max(same[(p + 1) * w + q], same[p * w + q + 1]);
  for (let p = 0, q = 0; p < n || q < m;) if (same && p < n && q < m && a[i + p] === b[i + q]) { rows.push([' ', b[i + q], i + q + 1]); p++; q++; } else if (p < n && (q === m || !same || same[(p + 1) * w + q] >= same[p * w + q + 1])) rows.push(['-', a[i + p++], i + q + 1]); else rows.push(['+', b[i + q], i + ++q]);
  if (x < a.length) rows.push([' ', a[x], y + 1]); const out = []; let last = -9; rows.forEach(([sign, t, no], k) => { if (![k - 1, k, k + 1].some(j => rows[j] && rows[j][0] !== ' ')) return; if (k !== last + 1) out.push(`@@ -0 +${no} @@`); out.push(sign + t); last = k; }); return out.join('\n');
}

/** Is this folder another copy of that project? It is when the project knows where its history began, or, for a copy that was given a new history, when most of the project's files are in it. */
export async function akin(dir, main) {
  const [first] = (await quiet(dir, ['rev-list', '--max-parents=0', 'HEAD'])).split('\n'); if (!first) return false; if (await quiet(main, ['cat-file', '-t', first]) === 'commit') return true;
  const [here, there] = await Promise.all([dir, main].map(async d => new Set((await quiet(d, ['ls-files'])).split('\n').filter(Boolean)))), both = [...there].filter(f => here.has(f)).length; return both > 4 && both * 2 >= there.size;
}
/** Did anything in this folder change after that moment (and before `until`)? */
export async function stirred(dir, at, until = Infinity) {
  const then = t => t > at && t <= until; if ((await trail(dir)).some(x => then(x.at))) return true;
  return (await run(dir, ['status', '--porcelain', '-z']).catch(() => '')).split('\0').some(l => { try { return l && then(fs.statSync(path.join(dir, l.slice(3))).mtimeMs); } catch { return false; } });
}
/** Which of these states does `tree` resemble most? The first of them wins a draw. */
async function nearest(top, list, tree, env) { const far = await Promise.all(list.map(x => run(top, ['diff', '--numstat', '--no-renames', '-z', x, tree], env).then(o => { const s = sum(counts(o)); return s.add + s.del + s.files; }, () => Infinity))); return list[far.indexOf(Math.min(...far))]; }

export class Disk {
  /** `also`: the project's own folder, when `dir` is a copy of it. Such a copy may have a store of its own, and the saved states are not in it. */
  constructor(dir, room, also) { Object.assign(this, { dir, room, also, tree: null, env: null, off: false, took: 0 }); }
  async open() {
    this.top = (await run(this.dir, ['rev-parse', '--show-toplevel'])).trim(); const real = async (p, top = this.top) => path.resolve(top, (await run(top, ['rev-parse', '--git-path', p])).trim()), stores = [await real('objects'), this.also && await real('objects', this.also).catch(() => null), process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES];
    let size = 0; for (const f of (await run(this.top, ['ls-files', '-o', '--exclude-standard', '-z'])).split('\0')) if (f) try { size += fs.statSync(path.join(this.top, f)).size; } catch {} if (size > LIMIT) throw new Error('too big');
    fs.rmSync(this.room, { recursive: true, force: true }); fs.mkdirSync(path.join(this.room, 'objects'), { recursive: true, mode: 0o700 }); const index = await real('index'); if (fs.existsSync(index)) fs.copyFileSync(index, path.join(this.room, 'index'));
    this.env = { GIT_INDEX_FILE: path.join(this.room, 'index'), GIT_OBJECT_DIRECTORY: path.join(this.room, 'objects'), GIT_ALTERNATE_OBJECT_DIRECTORIES: [...new Set(stores)].filter(Boolean).join(path.delimiter) };
  }
  /** What changed since the last look, since `from` (this try) and since `base` (the first try). null: nothing moved, or this folder can't be counted. `near`: gives other states a copy may have been taken from. Somebody who copies a folder by hand takes along what was not committed there, or doesn't; nobody says which, but the files do: the state they resemble most is where it began. `prior`: what earlier rounds left in this very folder without a commit, as patches. */
  async look(base, from = base, { at, shares, near, prior = [] } = {}) {
    if (this.off || this.busy) return null; this.busy = true; const t = Date.now();
    try {
      if (!this.env) await this.open(); await run(this.top, ['add', '-A', '--', '.', ...SECRET], this.env); const tree = (await run(this.top, ['write-tree'], this.env)).trim(), key = `${base}|${from}`; if (tree === this.tree && key === this.key) return null;
      if (key !== this.key) { this.base = near ? await nearest(this.top, [base, ...await near()], tree, this.env) : base; this.from = from === base ? this.base : from; }
      const list = at === undefined ? [] : await joined(this.top, { at, shares, env: this.env }), [now, all, news] = await Promise.all([own(this.top, this.from, tree, [...list, ...prior], this.env), this.from === this.base && !prior.length ? null : own(this.top, this.base, tree, list, this.env), this.tree && tree !== this.tree ? run(this.top, [...DIFF, '-U1', this.tree, tree], this.env) : '']);
      const first = !this.tree; this.tree = tree; this.key = key; this.miss = 0; return { at: Date.now(), ...now, all: all || undefined, came: (all || now).came, first, fresh: news ? await written(this.top, news, list, this.env) : [] };
    } catch (e) { if (e.message === 'too big' || (this.miss = (this.miss || 0) + 1) > 4) this.off = true; this.env = null; this.tree = null; return null; } finally { this.busy = false; this.took = Date.now() - t; }
  }
  /** The folder as it is this second, as a tree in the private store. */
  shot() { return this.turn = (this.turn || Promise.resolve()).catch(() => {}).then(async () => { if (!this.env) await this.open(); await run(this.top, ['add', '-A', '--', '.', ...SECRET], this.env); return (await run(this.top, ['write-tree'], this.env)).trim(); }); }
  /** The whole work in this folder as one patch. */
  lines() { return run(this.top, [...DIFF, '-U3', this.base, this.tree], this.env); }
  close() { this.env = null; this.tree = null; try { fs.rmSync(this.room, { recursive: true, force: true }); } catch {} }
}

/** Two states of a folder next to each other: the piece's own lines, file by file, or one file line by line. */
export async function compare(top, a, b, { file, env = {}, ...span } = {}) { return file ? { files: patch(await run(top, [...DIFF, '-U3', a, b, '--', file], env), null, 6000, 1200) } : own(top, a, b, span.at === undefined ? [] : await joined(top, { ...span, env }), env); }
/** Every file of the project with its number of lines: the tiles of the mosaic. */
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
export const nothing = top => run(top, ['rev-parse', '--verify', '-q', EMPTY + '^{tree}']).then(x => x.trim(), async () => (await run(top, ['hash-object', '-t', 'tree', '/dev/null'])).trim());
export async function whole(dir) { const top = (await run(dir, ['rev-parse', '--show-toplevel'])).trim(), base = await nothing(top), list = counts(await run(top, ['diff', '--numstat', '--no-renames', '-z', base])); return list.map(f => ({ file: f.file, lines: f.add, ...(f.bin && { bin: true }) })); }
