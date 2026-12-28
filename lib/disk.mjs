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

export class Disk {
  constructor(dir, room) { Object.assign(this, { dir, room, tree: null, env: null, off: false, took: 0 }); }
  async open() {
    this.top = (await run(this.dir, ['rev-parse', '--show-toplevel'])).trim(); const real = async p => path.resolve(this.top, (await run(this.top, ['rev-parse', '--git-path', p])).trim());
    let size = 0; for (const f of (await run(this.top, ['ls-files', '-o', '--exclude-standard', '-z'])).split('\0')) if (f) try { size += fs.statSync(path.join(this.top, f)).size; } catch {} if (size > LIMIT) throw new Error('too big');
    fs.rmSync(this.room, { recursive: true, force: true }); fs.mkdirSync(path.join(this.room, 'objects'), { recursive: true, mode: 0o700 }); const index = await real('index'); if (fs.existsSync(index)) fs.copyFileSync(index, path.join(this.room, 'index'));
    this.env = { GIT_INDEX_FILE: path.join(this.room, 'index'), GIT_OBJECT_DIRECTORY: path.join(this.room, 'objects'), GIT_ALTERNATE_OBJECT_DIRECTORIES: [await real('objects'), process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES].filter(Boolean).join(path.delimiter) };
  }
  /** What changed since the last look, since `from` (this try) and since `base` (the first try). null: nothing moved, or this folder can't be counted. */
  async look(base, from = base) {
    if (this.off || this.busy) return null; this.busy = true; const t = Date.now();
    try {
      if (!this.env) await this.open(); await run(this.top, ['add', '-A', '--', '.', ...SECRET], this.env); const tree = (await run(this.top, ['write-tree'], this.env)).trim(); const key = `${base}|${from}`; if (tree === this.tree && key === this.key) return null;
      const num = ref => ref ? run(this.top, ['diff', '--numstat', '--no-renames', '-z', ref, tree], this.env) : ''; const [now, all, news] = await Promise.all([num(from), from === base ? null : num(base), this.tree && tree !== this.tree ? run(this.top, ['diff', '--no-renames', '--no-color', '--no-ext-diff', '-U1', this.tree, tree], this.env) : '']);
      const first = !this.tree; this.tree = tree; this.key = key; this.miss = 0; const list = counts(now); return { at: Date.now(), ...sum(list), list, all: all === null ? undefined : sum(counts(all)), first, fresh: news ? patch(news, null, 24) : [] };
    } catch (e) { if (e.message === 'too big' || (this.miss = (this.miss || 0) + 1) > 4) this.off = true; this.env = null; this.tree = null; return null; } finally { this.busy = false; this.took = Date.now() - t; }
  }
  close() { this.env = null; this.tree = null; try { fs.rmSync(this.room, { recursive: true, force: true }); } catch {} }
}

/** What one delivered piece changed: between the save from before it and a later one, or the folder as it is now. */
export async function made(dir, id, from, to) {
  const top = (await run(dir, ['rev-parse', '--show-toplevel'])).trim(), a = refOf(id, from), b = refOf(id, to), list = counts(await run(top, ['diff', '--numstat', '--no-renames', '-z', a, b])); return { ...sum(list), list };
}
export async function pages(dir, id, from, to, file) { const top = (await run(dir, ['rev-parse', '--show-toplevel'])).trim(); return patch(await run(top, ['diff', '--no-renames', '--no-color', '--no-ext-diff', '-U3', refOf(id, from), refOf(id, to), ...(file ? ['--', file] : [])]), null, file ? 3000 : 400); }
/** Every file of the project with its number of lines: the tiles of the mosaic. */
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
export async function whole(dir) { const top = (await run(dir, ['rev-parse', '--show-toplevel'])).trim(), base = await run(top, ['rev-parse', '--verify', '-q', EMPTY + '^{tree}']).then(x => x.trim(), async () => (await run(top, ['hash-object', '-t', 'tree', '/dev/null'])).trim()), list = counts(await run(top, ['diff', '--numstat', '--no-renames', '-z', base])); return list.map(f => ({ file: f.file, lines: f.add, ...(f.bin && { bin: true }) })); }
