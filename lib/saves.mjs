// Save points. A save is a hidden git commit of the whole folder (refs/karkhoone/…): it never touches the user's
// branch, staging area or history, and restoring first saves what is there now. Databases are not included.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Refuse, act, change, read } from './state.mjs';

const SECRET = ['**/.env', '**/.env.*', '**/*.pem', '**/*.key', '**/id_rsa*', '**/id_ed25519*'].map(p => `:(exclude,glob)${p}`);
const LIMIT = 200e6;
export const git = (cwd, args, env = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 2e8, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...env } }).replace(/\n$/, '');
export const isGit = cwd => { try { return git(cwd, ['rev-parse', '--is-inside-work-tree']) === 'true'; } catch { return false; } };
const ref = (id, save) => `refs/karkhoone/${id}/${save}`;

/** Write the folder as it is now into git's object store, through a private index. */
function snapshot(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']), index = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-')), 'index');
  let size = 0; for (const f of git(top, ['ls-files', '-o', '--exclude-standard', '-z']).split('\0')) if (f) try { size += fs.statSync(path.join(top, f)).size; } catch {}
  if (size > LIMIT) throw new Refuse(`There are ${Math.round(size / 1e6)} MB of new files outside git. Add the big generated ones to .gitignore first, then save.`);
  const real = path.resolve(top, git(top, ['rev-parse', '--git-path', 'index'])); if (fs.existsSync(real)) fs.copyFileSync(real, index);
  try { git(top, ['add', '-A', '--', '.', ...SECRET], { GIT_INDEX_FILE: index }); return { top, tree: git(top, ['write-tree'], { GIT_INDEX_FILE: index }) }; }
  finally { fs.rmSync(path.dirname(index), { recursive: true, force: true }); }
}
const me = { GIT_AUTHOR_NAME: 'karkhoone', GIT_AUTHOR_EMAIL: 'karkhoone@localhost', GIT_COMMITTER_NAME: 'karkhoone', GIT_COMMITTER_EMAIL: 'karkhoone@localhost' };

export function save(id, title, { auto = false, by = 'lead' } = {}) {
  const s = read(id); if (!isGit(s.path)) throw new Refuse('This folder has no git, so nothing can be saved. Offer the user to turn it on (`git init` and a first commit).');
  const { top, tree } = snapshot(s.path), last = s.saves.at(-1); let files = null;
  if (last) try { if (git(top, ['rev-parse', `${ref(id, last.id)}^{tree}`]) === tree && auto) return { id: last.id, same: true }; files = git(top, ['diff', '--name-only', ref(id, last.id), tree]).split('\n').filter(Boolean).length; } catch {}
  const commit = git(top, ['commit-tree', tree, '-m', title], me), name = change(id, by, st => `s${++st.seq.s}`);
  git(top, ['update-ref', ref(id, name), commit]); act(id, 'saved', { id: name, title, auto, files }, by); return { id: name, files };
}

export function restore(id, name, by = 'user') {
  const s = read(id), want = s.saves.find(x => x.id === name); if (!want) throw new Refuse('این نسخه پیدا نشد.');
  if (Object.values(s.tasks).some(t => t.status === 'building')) throw new Refuse('یکی داره روی فایل‌ها کار می‌کنه. اول کارخونه رو نگه دار، بعد برگرد.');
  const safety = save(id, `قبل از برگشت به «${want.title}»`, { by }), top = git(s.path, ['rev-parse', '--show-toplevel']), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karkhoone-')), env = { GIT_INDEX_FILE: path.join(tmp, 'index') };
  try {
    const newer = git(top, ['diff', '--name-only', '--no-renames', '--diff-filter=A', '-z', ref(id, name), ref(id, safety.id)]).split('\0').filter(Boolean);
    git(top, ['read-tree', ref(id, name)], env); git(top, ['checkout-index', '-a', '-f'], env);
    for (const f of newer) { // each of these is inside the safety save made above
      fs.rmSync(path.join(top, f), { force: true }); for (let d = path.dirname(f); d !== '.'; d = path.dirname(d)) try { fs.rmdirSync(path.join(top, d)); } catch { break; } // rmdir only takes empty folders
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  act(id, 'restored', { id: name, title: want.title, safety: safety.id }, by); return { safety: safety.id };
}

/** Everything one piece changed, new files included, against the save made when it was handed over. */
export function diff(id, base) { const s = read(id), { top, tree } = snapshot(s.path); return [git(top, ['diff', '--stat', ref(id, base), tree]), git(top, ['diff', ref(id, base), tree])]; }

/** How much changed between two saves. */
export function measure(id, from, to) { const top = git(read(id).path, ['rev-parse', '--show-toplevel']), l = git(top, ['diff', '--numstat', '--no-renames', ref(id, from), ref(id, to)]).split('\n').filter(Boolean).map(x => x.split('\t')); return { add: l.reduce((n, x) => n + (Number(x[0]) || 0), 0), del: l.reduce((n, x) => n + (Number(x[1]) || 0), 0), files: l.length }; }

/** In projects the factory created itself, each delivered piece becomes one normal commit. */
export function commit(id, message) {
  const s = read(id); if (s.origin !== 'new' || !isGit(s.path)) return null;
  git(s.path, ['add', '-A', '--', '.', ...SECRET]); if (!git(s.path, ['diff', '--cached', '--name-only'])) return null;
  let who = {}; try { git(s.path, ['config', 'user.email']); } catch { who = me; }
  git(s.path, ['commit', '-q', '-m', message], who); return git(s.path, ['rev-parse', '--short', 'HEAD']);
}
