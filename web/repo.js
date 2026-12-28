// The pretend repository of practice mode: files, commits and differences, made of what the pretend team really wrote.
import { edits, first, put } from './drill.js';

const code7 = s => { let h = 5381; for (const c of s) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 0; return h.toString(16).padStart(8, '0').slice(0, 7); };
/** Every change that counts, in the order it was made: [the piece, the step]. What somebody was stopped in the middle of is thrown away when he starts again. */
export const wrote = f => f.runs.filter(r => !r.void).flatMap(r => r.steps.filter(x => x.k === 'write' && x.end).map(x => [r.on, x])).sort((a, b) => a[1].end - b[1].end);
/** The files as they are this second. */
export function files(s, f) { const all = first(s.id === 'cafe'); for (const r of f.runs) if (!r.void) { const plan = edits(r.on, r.again); r.steps.filter(x => x.k === 'write' && x.end).forEach((x, i) => plan[i] && put(all, plan[i])); } return all; }
/** What a few changes come to, file by file. */
export function sum(list) { const by = new Map(); for (const [, x] of list) { const y = by.get(x.file) || { file: x.file, add: 0, del: 0 }; y.add += x.add; y.del += x.del; by.set(x.file, y); } const l = [...by.values()]; return { add: l.reduce((n, x) => n + x.add, 0), del: l.reduce((n, x) => n + x.del, 0), files: l.length, list: l }; }

const newest = s => [...Object.values(s.tasks).filter(t => t.status === 'done').sort((a, b) => b.doneAt - a.doneAt).map(t => ({ id: code7(s.id + t.id), title: t.title, who: s.team.find(m => m.id === t.by)?.name || 'سازنده', at: t.doneAt, task: t.id })), { id: code7(s.id), title: 'شروعِ پروژه', who: 'تو', at: s.born, task: null }];
const show = (list, file) => file ? { files: list.filter(([, x]) => x.file === file).map(([, x]) => ({ file, add: x.add, del: x.del, born: x.born, code: x.code })) } : sum(list);
/** The same questions the real factory answers, with the same answers. */
export function ask(s, f, what, q) {
  if (what === 'made') return { ...show(wrote(f).filter(([on]) => on === q.t), q.file), t: q.t }; const log = newest(s), open = wrote(f).filter(([on]) => s.tasks[on]?.status !== 'done'); if (what === 'log') return { list: log };
  if (what === 'git') return { branch: 'main', up: 'origin/main', ahead: log.length - 1, behind: 0, changed: sum(open).files, fresh: 0, head: log[0] };
  if (what === 'diff') { if (q.a === 'HEAD') return show(open, q.file); const c = log.find(x => `${x.id}^` === q.a), save = s.saves.find(x => x.id === q.a); return show(c?.task ? wrote(f).filter(([on]) => on === c.task) : c ? Object.entries(first(s.id === 'cafe')).filter(([, l]) => l.length).map(([file, l]) => [null, { file, add: l.length, del: 0, born: true, code: l.map((t, i) => ['+', i + 1, t]) }]) : save ? wrote(f).filter(([, x]) => x.end > save.at) : [], q.file); }
  const all = files(s, f), photo = n => /\.jpg$/.test(n); if (what === 'tree') return { files: Object.entries(all).map(([file, l]) => ({ file, lines: l.length, ...(photo(file) && { bin: true }) })) };
  if (what === 'file') { const l = all[q.file]; return !l ? { file: q.file, gone: true } : { file: q.file, path: `/practice/${s.id}/${q.file}`, ...(photo(q.file) ? { bin: true } : /\.svg$/.test(q.file) ? { pic: `data:image/svg+xml,${encodeURIComponent(l.join('\n'))}` } : { lines: l }) }; }
  if (what === 'find') { const t = String(q.q || ''), p = t.match(/^\/(.+)\/$/); let re; try { re = new RegExp(p ? p[1] : t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), t === t.toLowerCase() ? 'i' : ''); } catch { throw new Error('این الگو درست نیست.'); } const hits = Object.entries(all).flatMap(([file, l]) => l.map((text, i) => ({ file, no: i + 1, text })).filter(x => re.test(x.text))); return { hits: hits.slice(0, 200), more: hits.length > 200 }; }
  return null;
}
