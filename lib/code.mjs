// What a programmer wants to look up: a file, a word in the code, the state of the repository, the difference between two moments. All of it only reads.
import fs from 'node:fs';
import path from 'node:path';
import { compare, counts, nothing, run, sum } from './disk.mjs';
import { cutLine, mask } from './eyes.mjs';

const HIDDEN = /(^|\/)(\.env(\.[^/]*)?|[^/]*\.(pem|key)|id_(rsa|ed25519)[^/]*)$/, OUT = ['**/.env', '**/.env.*', '**/*.pem', '**/*.key', '**/id_rsa*', '**/id_ed25519*'].map(p => `:(exclude,glob)${p}`), PICS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml' };
const BIG = 700_000, HITS = 200, top = async dir => (await run(dir, ['rev-parse', '--show-toplevel'])).trim();

/** Branch, last commit, what is not committed and not sent yet. */
export async function state(dir) {
  const [st, log] = await Promise.all([run(dir, ['status', '--porcelain=v2', '--branch', '-z']), run(dir, ['log', '-1', '--format=%h%x09%ct%x09%s']).catch(() => '')]), out = { branch: '', up: null, ahead: 0, behind: 0, changed: 0, fresh: 0, head: null }; let skip = false;
  for (const l of st.split('\0')) {
    if (skip) { skip = false; continue; } const m = l.match(/^# branch\.(\w+) (.*)$/); if (m) { if (m[1] === 'head') out.branch = m[2] === '(detached)' ? '' : m[2]; else if (m[1] === 'upstream') out.up = m[2]; else if (m[1] === 'ab') [out.ahead, out.behind] = m[2].split(' ').map(x => Math.abs(Number(x))); continue; }
    if (l[0] === '?') out.fresh++; else if (/^[12u] /.test(l)) { out.changed++; skip = l[0] === '2'; }
  }
  const [id, at, ...title] = log.trim().split('\t'); if (id) out.head = { id, at: Number(at) * 1000, title: title.join(' ') }; return out;
}
/** Every file of the project, also the ones git does not know yet, with its number of lines. */
export async function files(dir, known) {
  const t = await top(dir), list = await known(dir), has = new Set(list.map(f => f.file)), extra = (await run(t, ['ls-files', '-o', '--exclude-standard', '-z']).catch(() => '')).split('\0').filter(f => f && !has.has(f) && !HIDDEN.test(f)).slice(0, 600);
  return [...list.filter(f => !HIDDEN.test(f.file)), ...extra.map(file => { let lines = 0, bin; try { const st = fs.statSync(path.join(t, file)); if (st.size < BIG) { const b = fs.readFileSync(path.join(t, file)); if (b.subarray(0, 8000).includes(0)) bin = true; else for (const c of b) if (c === 10) lines++; } } catch {} return { file, lines, ...(bin && { bin }), fresh: true }; })];
}
/** One file as it is now. Only files that belong to the project, never one that git ignores or that holds a secret. */
export async function read(dir, name) {
  const t = await top(dir), rel = path.posix.normalize(String(name || '')); if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || HIDDEN.test(rel)) return null; const known = (await run(t, ['ls-files', '-co', '--exclude-standard', '-z', '--', `:(literal)${rel}`]).catch(() => '')).split('\0'); if (!known.includes(rel)) return null;
  const root = fs.realpathSync(t); let full, st; try { full = fs.realpathSync(path.join(t, rel)); st = fs.statSync(full); } catch { return { file: rel, gone: true }; } if (!full.startsWith(root + path.sep) || !st.isFile()) return null;
  const type = PICS[path.extname(rel).slice(1).toLowerCase()], out = { file: rel, path: path.join(t, rel), size: st.size, at: st.mtimeMs }; if (type) return { ...out, pic: st.size < 4e6 ? `data:${type};base64,${fs.readFileSync(full).toString('base64')}` : null, big: st.size >= 4e6 }; if (st.size > BIG) return { ...out, big: true };
  const b = fs.readFileSync(full); if (b.subarray(0, 8000).includes(0)) return { ...out, bin: true }; const l = b.toString('utf8').replace(/\r\n/g, '\n').split('\n'); if (l.at(-1) === '') l.pop(); return { ...out, lines: l.map(x => cutLine(mask(x), 1200)) };
}
/** Where a word stands in the code. Small letters find big ones too; /…/ is a pattern. */
export async function find(dir, q) {
  q = String(q || '').slice(0, 200); if (q.trim().length < 2) return { hits: [], more: false }; const re = q.match(/^\/(.+)\/$/), word = re ? re[1] : q; let out = ''; try { out = await run(dir, ['grep', '-n', '-I', '-z', '--full-name', '--untracked', '--max-count=20', re ? '-E' : '-F', ...(word === word.toLowerCase() ? ['-i'] : []), '-e', word, '--', ':/', ...OUT, ...['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].map(f => `:(exclude,glob)**/${f}`)]); } catch (e) { if (e.code !== 1) throw new Error(re ? 'این الگو درست نیست.' : 'جستجو نشد.'); }
  const all = out.split('\n').filter(Boolean).map(l => { const m = l.match(/^([^\0]*)\0(\d+)[\0:](.*)$/s); return m && !HIDDEN.test(m[1]) ? { file: m[1], no: Number(m[2]), text: cutLine(mask(m[3]), 300) } : null; }).filter(Boolean); return { hits: all.slice(0, HITS), more: all.length > HITS };
}
/** The project's folder between two moments. `from`: a commit or a saved state; `to`: another one, or the tree of this second (`env` says where that is kept). */
export async function between(dir, from, to, { file, env } = {}) { const t = await top(dir); if (from === 'nothing') from = await nothing(t); if (file) return HIDDEN.test(file) ? null : compare(t, from, to, { file, env }); const list = counts(await run(t, ['diff', '--numstat', '--no-renames', '-z', from, to], env)).filter(f => !HIDDEN.test(f.file)); return { ...sum(list), list }; }
/** The newest commits. */
export async function log(dir, n = 40) { return (await run(dir, ['log', '-n', String(n), '--format=%h%x09%ct%x09%an%x09%s']).catch(() => '')).split('\n').filter(Boolean).map(l => { const [id, at, who, ...title] = l.split('\t'); return { id, at: Number(at) * 1000, who, title: title.join(' ') }; }); }
/** A commit by its name: HEAD, an id, or an id with ^ for the one before it. null: there is none. */
export async function commit(dir, name) { const m = String(name || '').match(/^(HEAD|[0-9a-f]{7,40})(\^)?$/); if (!m) return null; const id = await run(dir, ['rev-parse', '--verify', '-q', `${m[1]}${m[2] || ''}^{commit}`]).then(x => x.trim(), () => ''); return id || (m[2] || m[1] === 'HEAD' ? 'nothing' : null); }
