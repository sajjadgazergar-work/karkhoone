// The user's own projects on this machine, with what is unsaved in each.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sh = (cwd, args) => new Promise(ok => execFile('git', args, { cwd, timeout: 6000, maxBuffer: 2e7, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }, (e, out) => ok(e ? null : out.trim())));
const SKIP = new Set(['node_modules', 'dist', 'build', 'venv', 'snap', 'go', 'Downloads']);
function find(dir, depth, out) {
  let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  if (list.some(e => e.name === '.git' && e.isDirectory())) { out.push(dir); return out; }
  if (depth) for (const e of list) if (e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name)) find(path.join(dir, e.name), depth - 1, out);
  return out;
}
let cache = null;
export async function folders(roots = [os.homedir()]) {
  if (cache && Date.now() - cache.at < 45_000) return cache.list;
  const dirs = [...new Set(roots.flatMap(r => find(r, 2, [])))];
  const list = await Promise.all(dirs.map(async dir => {
    const [last, status, ahead, remote] = await Promise.all([sh(dir, ['log', '-1', '--format=%ct']), sh(dir, ['status', '--porcelain']), sh(dir, ['rev-list', '--count', '@{u}..HEAD']), sh(dir, ['remote'])]);
    const unsaved = status === null ? null : status ? status.split('\n').length : 0; let touched = Number(last) * 1000 || 0;
    if (unsaved) for (const l of status.split('\n').slice(0, 60)) try { touched = Math.max(touched, fs.statSync(path.join(dir, l.slice(3).replace(/^"|"$/g, ''))).mtimeMs); } catch {}
    return { path: dir, name: path.basename(dir), touched, unsaved, unsent: ahead === null ? null : Number(ahead), remote: !!remote };
  }));
  cache = { at: Date.now(), list: list.sort((a, b) => b.touched - a.touched) }; return cache.list;
}
export const forget = () => { cache = null; };

const LAT = { ا: 'a', آ: 'a', أ: 'a', إ: 'e', ب: 'b', پ: 'p', ت: 't', ث: 's', ج: 'j', چ: 'ch', ح: 'h', خ: 'kh', د: 'd', ذ: 'z', ر: 'r', ز: 'z', ژ: 'zh', س: 's', ش: 'sh', ص: 's', ض: 'z', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'gh', ک: 'k', ك: 'k', گ: 'g', ل: 'l', م: 'm', ن: 'n', و: 'o', ه: 'h', ة: 'h', ی: 'i', ي: 'i', ئ: 'i', ء: '' };
const FILLER = /^(.|یه|یک|این|که|رو|را|با|از|به|در|توی|تو|برای|واسه|هم|من|هی?چ|چیز|جدید|تازه|خوام|میخوام|ن?می\u200c.*|a|an|the|for|my|of|to|with|that|i|want)$/i;
/** A few telling words of a sentence, for the folder's name. */
export const gist = idea => { const w = String(idea).split(/\s+/).map(x => x.replace(/[^\p{L}\p{N}\u200c]/gu, '')).filter(Boolean), good = w.filter(x => !FILLER.test(x)).map(x => x.split('\u200c')[0]).filter(x => !FILLER.test(x)); return (good.length ? good : w).slice(0, 3).join(' '); };
export const slug = title => String(title).toLowerCase().replace(/(?<![\sاوی])ه[\u0654]?(?![\p{L}\p{N}])/gu, 'e').normalize('NFKD').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\u0600-\u06ff]/g, c => LAT[c] ?? '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '') || 'project';
