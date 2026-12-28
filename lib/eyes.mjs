// The factory's eyes: what every member really does, step by step, as T3 itself writes it down. Only reading, with short questions.
// When that record is not there (another version of T3, an old node), everything here answers null and the page lives on what T3's command tells.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const P = 'orchestration_v2_projection_', NEED = { turn_items: ['turn_item_id', 'thread_id', 'run_id', 'ordinal', 'type', 'status', 'updated_at', 'payload_json'], subagents: ['thread_id', 'child_thread_id', 'status', 'started_at', 'completed_at', 'updated_at', 'provider_instance_id', 'payload_json'], runs: ['run_id', 'thread_id', 'ordinal', 'status'], threads: ['thread_id', 'payload_json'] };
const where = () => process.env.KARKHOONE_T3_STORE || (process.env.KARKHOONE_T3 ? '' : path.join(process.env.T3CODE_HOME || path.join(os.homedir(), '.t3'), 'userdata', 'statev2.sqlite')); // a pretend T3 has no real record
let ask = null, tried = 0;
/** The questions, ready to be asked, or null. */
async function store() {
  if (ask || Date.now() - tried < 60_000) return ask; tried = Date.now(); const file = where(); if (!file || !fs.existsSync(file)) return null;
  const loud = process.emitWarning; let db;
  try {
    process.emitWarning = () => {}; const { DatabaseSync } = await import('node:sqlite'); process.emitWarning = loud; db = new DatabaseSync(file, { readOnly: true }); db.exec('PRAGMA busy_timeout = 250');
    for (const [t, cols] of Object.entries(NEED)) { const has = new Set(db.prepare(`PRAGMA table_info(${P}${t})`).all().map(c => c.name)); if (cols.some(c => !has.has(c))) throw new Error(`no ${t}`); }
    const q = s => { const p = db.prepare(s.replaceAll('~', P)); return (...a) => p.all(...a); };
    return ask = {
      beat: q('PRAGMA data_version'), kids: q(`SELECT child_thread_id thread, status, started_at, completed_at, updated_at, provider_instance_id account, json_extract(payload_json,'$.title') title FROM ~subagents WHERE thread_id = ? AND child_thread_id IS NOT NULL ORDER BY started_at`),
      steps: q('SELECT turn_item_id id, run_id run, ordinal n, type, status, updated_at up, payload_json p FROM ~turn_items WHERE thread_id = ? AND ordinal >= ? AND updated_at >= ? ORDER BY ordinal LIMIT 1500'), last: q('SELECT max(ordinal) n FROM ~turn_items WHERE thread_id = ?'),
      runs: q('SELECT run_id run, ordinal n, status FROM ~runs WHERE thread_id = ? ORDER BY ordinal DESC LIMIT 4'), messages: q("SELECT run_id run, ordinal n, type, status, payload_json p FROM ~turn_items WHERE thread_id = ? AND type IN ('user_message','assistant_message') ORDER BY ordinal"), writes: q("SELECT turn_item_id id, run_id run, ordinal n, type, status, updated_at up, payload_json p FROM ~turn_items WHERE thread_id = ? AND type = 'file_change' AND updated_at >= ? ORDER BY ordinal"), busy: q('SELECT substr(updated_at, 1, 16) m, count(*) c FROM ~turn_items WHERE thread_id = ? AND updated_at >= ? GROUP BY m'), at: q('SELECT turn_item_id id, run_id run, ordinal n, type, status, updated_at up, payload_json p FROM ~turn_items WHERE thread_id = ? AND ordinal = ? LIMIT 1'), thread: q('SELECT payload_json p FROM ~threads WHERE thread_id = ?'),
    };
  } catch { process.emitWarning = loud; try { db?.close(); } catch {} return null; }
}
const safe = fn => { try { return fn(); } catch { ask = null; return null; } }; // T3 was updated or its file moved: ask again in a minute
export const ready = async () => !!(await store());
const ms = t => t ? Date.parse(t) || null : null;

/* ───── one step in the factory's own words ───── */
const HIDE = [[/\b(sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/g, '••••'], [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '••••'], [/\bgithub_pat_\w{20,}/g, '••••'], [/\b(AKIA|ASIA)[A-Z0-9]{12,}/g, '••••'], [/\bAIza[\w-]{30,}/g, '••••'], [/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '••••'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g, '••••'], [/(:\/\/[^\s:@/]+:)[^\s@/]+@/g, '$1••••@'], [/\b([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY)[A-Z0-9_]*\s*=\s*)("[^"\n]*"|'[^'\n]*'|[^\s"'$][^\s]*)/g, '$1••••'], [/(authorization:\s*bearer\s+)\S+/gi, '$1••••'], [/(?<![\w/+-])(?=[\w+-]*[a-z])(?=[\w+-]*[A-Z])(?=[\w+-]*\d)[\w+-]{28,}(?![\w/+-])/g, '••••']];
/** Keys and passwords never travel to the page. */
export const mask = s => HIDE.reduce((t, [re, to]) => t.replace(re, to), String(s ?? ''));
const plain = s => String(s ?? '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\r(?!\n)/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '');
const PIC = /\.(png|jpe?g|webp|gif)$/i, SECRETFILE = /(^|\/)(\.env(\.(?!example)[\w.-]+)?|id_(rsa|ed25519)[\w.]*|[\w.-]+\.(pem|key)|\.(netrc|pgpass|git-credentials)|\.?credentials\.json|\.aws\/credentials|\.codex\/auth\.json)$/;
/** A file whose name may be told, and nothing more. */
export const secret = file => SECRETFILE.test(file || '');
/** The first shell word of a text, with its quotes taken off: that is how codex hands a whole command to bash. */
function word(t) { let out = '', q = ''; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q === "'") { if (c === "'") q = ''; else out += c; } else if (q === '"') { if (c === '"') q = ''; else if (c === '\\' && '"\\$`\n'.includes(t[i + 1])) out += t[++i]; else out += c; } else if (c === "'" || c === '"') q = c; else if (c === '\\' && i + 1 < t.length) out += t[++i]; else if (/\s/.test(c)) break; else out += c; } return out; }
export function bare(input) { const c = String(input ?? '').trim(), m = c.match(/^(?:\/\S+\/)?(?:ba|z)?sh\s+-l?c\s+([\s\S]+)$/); return m ? word(m[1]) : c; }
/** A command line in its parts: [[word, word…], …]. Text inside here-documents is only noted, never read as commands. */
function parts(cmd) {
  const out = []; let words = [], w = null, q = ''; const push = () => { if (w !== null) { words.push(w); w = null; } }, cut = () => { push(); if (words.length) out.push(words); words = []; };
  const t = cmd.replace(/<<-?\s*(['"]?)([\w.-]+)\1([^\n]*)\n[\s\S]*?(?:\n\s*\2(?=\s|$)|$)/g, ' <<HERE $3\n');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === q) q = ''; else if (c === '\\' && q === '"') w += t[++i] ?? ''; else w += c; } else if (c === "'" || c === '"') { q = c; w ??= ''; } else if (c === '\\') { if (t[i + 1] !== '\n') w = (w ?? '') + (t[i + 1] ?? ''); i++; } else if (c === '#' && w === null) { while (i < t.length && t[i] !== '\n') i++; i--; } else if (/[;\n|&]/.test(c) && !(c === '&' && /[<>]/.test(t[i - 1] || '')) && !(c === '&' && t[i + 1] === '>')) cut(); else if (c === '>') { if (/^\d$/.test(w || '')) { w = null; while (t[i + 1] === '>') i++; if (t[i + 1] === '&') { i++; while (/[\d-]/.test(t[i + 1] || '')) i++; } else { while (t[i + 1] === ' ') i++; while (i + 1 < t.length && !/[\s;|&]/.test(t[i + 1])) i++; } } else { push(); if (t[i + 1] === '>') i++; words.push('>'); if (t[i + 1] === '&') i++; } } else if (/\s/.test(c)) push(); else if ('(){}'.includes(c) && w === null) cut(); else w = (w ?? '') + c; } cut(); return out;
}
const SKIP = new Set(['do', 'then', 'else', 'if', 'while', 'until', '!', 'time', 'sudo', 'exec', 'nohup', 'command', 'env', 'npx', 'bunx', 'pnpx', 'xargs', 'builtin', 'eval', 'stdbuf']), BOARD = new Set('card plan add criteria start check send again release back done block unblock drop diff ask withdraw live show say note team accounts limits finish save places help'.split(' '));
const RANK = ['gate', 'verdict', 'prove', 'board', 'test', 'build', 'check', 'install', 'serve', 'db', 'git', 'edit', 'see', 'script', 'net', 'diff', 'find', 'read', 'files', 'wait', 'run'], FILEISH = /^(?!-)[\w@.\/+-]*[\w-]\.(?!\d)[a-z][a-z0-9]{0,6}$/i;
function one(ws) {
  ws = [...ws]; while (ws.length && (/^\w+=/.test(ws[0]) || SKIP.has(ws[0]) || ['timeout', 'nice'].includes(ws[0]))) { const t = ws.shift(); if (t === 'timeout') while (ws[0] && /^(-|\d)/.test(ws[0])) ws.shift(); if (t === 'env' || t === 'xargs') while (/^-/.test(ws[0] || '')) ws.shift(); } if (!ws.length) return null;
  const b = ws[0].split('/').at(-1), a = ws.slice(1).map(w => /^[\w./${}~,*@-]+$/.test(w) ? w.replace(/\{([^{},]+),[^{}]*\}/g, '$1') : w), /* src/{a,b}.js is src/a.js and one more */ args = a.filter(x => !/^-/.test(x)), has = re => a.some(x => re.test(x)), file = a.find(x => FILEISH.test(x) && !/^\d/.test(x)), at = a.findIndex(x => /^>>?$/.test(x)), to = at < 0 ? null : a[at + 1], give = (k, f = file) => ({ k, file: f });
  if (b === 'factory' || /^\$\{?F(ACTORY)?\}?$/.test(b)) { const v = args.find((x, i) => a[a.indexOf(x) - 1] !== '--project'); return v === 'gate' ? { k: 'gate' } : v === 'criterion' ? { k: 'prove', nth: Number(args[args.indexOf(v) + 2]) || null, yes: a.includes('--ok') } : v === 'verdict' ? { k: 'verdict', yes: a.includes('--pass') } : BOARD.has(v) || !v ? { k: 'board', word: v || 'look' } : { k: 'run' }; }
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(b)) { const v = args.filter((x, i) => !['--prefix', '--filter', '-F', '-C', '--cwd', '-w', '--workspace'].includes(a[a.indexOf(x) - 1]) && x !== 'run' && x !== 'exec')[0] || ''; return /^(t|test|e2e)\b/.test(v) || /(^|:)(test|e2e)(:|$)/.test(v) ? give('test') : /build/.test(v) ? give('build') : /lint|type-?check|check|format|tsc|eslint/.test(v) ? give('check') : /^(i|install|add|ci)$/.test(v) ? give('install') : /^(dev|start|preview|serve)/.test(v) ? give('serve') : /playwright/.test(v) ? give(has(/^test$/) ? 'test' : 'see') : /prisma|drizzle|migrat|db/.test(v) ? give('db') : give('run'); }
  if (/^(vitest|jest|pytest|mocha|phpunit|rspec|ava)$/.test(b) || b === 'node' && has(/^--test\b/) || /^(go|cargo|deno)$/.test(b) && args[0] === 'test' || b === 'playwright' && args[0] === 'test' || /^python3?$/.test(b) && has(/^(pytest|unittest)$/)) return give('test');
  if (/^(tsc|eslint|biome|ruff|mypy|stylelint|prettier|axe|shellcheck)$/.test(b) || b === 'node' && has(/^(--check|-c)$/)) return give('check'); if (/^(vite|next|astro|nuxt|cargo|go|docker|gradle)$/.test(b) && args[0] === 'build' || /^(make|esbuild|webpack|rollup)$/.test(b)) return give('build'); if (/^(pip3?|apt|apt-get|brew)$/.test(b) && args[0] === 'install') return give('install');
  if (/^(vite|uvicorn|nodemon|serve)$/.test(b) || b === 'next' || /^python3?$/.test(b) && has(/^http\.server$/)) return give('serve'); if (/^(prisma|drizzle-kit|psql|sqlite3|mysql|mongosh|supabase)$/.test(b)) return give('db');
  if (b === 'git') { const v = args.filter((x, i) => a[a.indexOf(x) - 1] !== '-C' && a[a.indexOf(x) - 1] !== '-c')[0]; if (v === 'apply' && has(/^--(check|(num)?stat|summary)$/) || v === 'stash' && has(/^(list|show)$/)) return give('diff'); return /^(commit|merge|rebase|push|cherry-pick|stash|checkout|switch|restore|reset|apply|tag|pull)$/.test(v || '') ? { k: 'git', word: v, moves: !/^(commit|push|tag)$/.test(v) } : /^(grep|ls-files)$/.test(v || '') ? { k: 'find' } : give('diff'); }
  if (/^(playwright|chromium|google-chrome|chrome-headless-shell|firefox|puppeteer)/.test(b)) return give('see'); if (b === 'curl' || b === 'wget' || b === 'http') return { k: 'net', url: a.find(x => /^https?:/.test(x)) };
  if (b === 'sed' && has(/^-[a-zA-Z]*i/) || b === 'perl' && has(/^-\w*i/) || b === 'apply_patch' || (b === 'cat' || b === 'echo' || b === 'printf') && to && !/^\/(dev|tmp)\//.test(to) && FILEISH.test(to) || b === 'tee' && args.some(x => FILEISH.test(x) && !/^\/tmp|\$/.test(x))) return give('edit', to && FILEISH.test(to) ? to : file);
  if (/^(node|python3?|tsx|ruby|php|deno|bash|sh|zsh)$/.test(b)) return give('script', args.find(x => FILEISH.test(x))); if (/^(rg|grep|egrep|fd|find|ag|ls|tree)$/.test(b)) { const q = args.find(x => !FILEISH.test(x) && x !== '.'); return { k: 'find', q: /^(ls|tree|find|fd)$/.test(b) ? undefined : q?.slice(0, 80), file }; }
  if (/^(cat|sed|head|tail|less|nl|wc|jq|awk|bat|diff|cmp|stat|file)$/.test(b)) return give('read'); if (/^(cp|mv|tar|unzip|rsync)$/.test(b)) return { ...give('files'), moves: true }; if (/^(mkdir|rm|touch|ln|chmod)$/.test(b)) return give('files'); if (/^(sleep|wait)$/.test(b)) return { k: 'wait' }; if (/^(cd|echo|printf|export|set|pwd|date|true|exit|test|\[|\[\[|trap|kill|source|\.|done|fi|for|local|return|shift|read|which|nproc|whoami|uname|id|ps|ss|df|du|free|mktemp|:)$/.test(b)) return null; return give('run');
}
/** What is this command for? Every part of the line is looked at; the most telling one wins. `hand`: some part of it may write into a file, whatever the rest is for: a line that writes and then builds is a «build», and still it wrote. A program nobody knows may write too. `moves`: some part of it brings lines that were written before, out of git or from another folder. */
function weigh(cmd) { let best = null, hand = false, moves = false; for (const ws of parts(cmd)) { const x = one(ws); if (!x) continue; hand ||= x.k === 'edit' || x.k === 'script'; moves ||= !!x.moves; if (!best || RANK.indexOf(x.k) < RANK.indexOf(best.k) || x.k === best.k && !best.file && x.file) best = x; } best ||= { k: 'run' }; return { best, hand: hand || best.k === 'run', moves }; }
export const sort = cmd => weigh(cmd).best;
/** The numbers a test run prints about itself. */
export function score(out) {
  const t = plain(out).slice(-6000), n = re => { const m = [...t.matchAll(re)].at(-1); return m ? Number(m[1]) : null; }; let pass = null, fail = null;
  const tests = [...t.matchAll(/^\s*Tests:?\s+(.*)$/gm)].at(-1)?.[1]; if (tests) { pass = Number(tests.match(/(\d+) passed/)?.[1] ?? 0); fail = Number(tests.match(/(\d+) failed/)?.[1] ?? 0); if (!pass && !fail) pass = fail = null; }
  if (pass === null) { pass = n(/^[#ℹ\s]*pass (\d+)\s*$/gm); if (pass !== null) fail = n(/^[#ℹ\s]*fail (\d+)\s*$/gm) ?? 0; } if (pass === null) { pass = n(/(\d+) (?:passed|passing)\b/g); fail = n(/(\d+) (?:failed|failing)\b/g); if (pass === null && fail !== null) pass = 0; else if (pass !== null) fail ??= 0; }
  return pass === null ? null : { pass, fail };
}
export const cutLine = (s, n = 180) => s.length > n ? `${s.slice(0, n)}…` : s;
const tail = (out, lines = 14, wide = 200) => mask(plain(out)).replace(/\s+$/, '').split('\n').slice(-lines).map(l => cutLine(l, wide)).join('\n');
/** A patch, file by file: how many lines, and the first of them as [sign, line, text]. */
export function patch(diff, name, max = 30, wide = 180) {
  const out = []; let f = null, line = 0; const start = file => { f = { file, add: 0, del: 0, code: [], more: 0 }; line = 0; out.push(f); }; if (name && !/^diff --git /m.test(diff)) start(name);
  for (const l of String(diff || '').replace(/\n$/, '').split('\n')) {
    if (l.startsWith('diff --git ')) { const m = l.match(/ "?b\/(.+?)"?$/); start(m ? m[1].replace(/^\/{2,}/, '/') : name || '?'); continue; } if (!f || /^(index |new file|deleted file|old mode|new mode|similarity|rename |\\ No newline|Binary )/.test(l) || !line && /^(--- |\+\+\+ )/.test(l)) { /* further down «--- x» is a comment that was taken out */ if (f && l.startsWith('new file')) f.born = true; if (f && l.startsWith('deleted file')) f.gone = true; continue; }
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/); if (h) { line = Number(h[1]); if (f.code.length && f.code.length < max) f.code.push(['@', line, '']); continue; }
    const s = l[0]; if (s === '+') f.add++; else if (s === '-') f.del++; else if (s !== ' ' && l !== '') continue; if (f.code.length < max) f.code.push([s === '+' || s === '-' ? s : ' ', s === '-' ? 0 : line, cutLine(mask(l.slice(1)), wide)]); else f.more++; if (s !== '-') line++;
  }
  return out;
}
const VIEW = { open: 'open', navigate: 'open', act: 'act', resize: 'size', snapshot: 'look', evaluate: 'ask', wait_for: 'wait', status: null, dialog: 'act', set_appearance: 'size', recording_start: null, recording_stop: null, console: 'ask', logs: 'ask' };
const obj = x => { if (typeof x !== 'string') return x && typeof x === 'object' ? x : {}; try { const v = JSON.parse(x); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
/** One row of T3's record as one step: k says what it is, the rest is its proof. null: nothing worth showing. */
export function step(row, { full = false } = {}) {
  let p; try { p = JSON.parse(row.p); } catch { return null; } const going = !['completed', 'failed', 'interrupted', 'cancelled'].includes(row.status), s = { id: row.id, run: row.run, n: row.n, at: ms(p.startedAt) || ms(row.up), end: going ? null : ms(p.completedAt) || ms(row.up), ok: going ? null : row.status === 'completed' }, len = full ? 4000 : 16;
  switch (row.type) {
    case 'assistant_message': return p.text ? { ...s, k: 'say', text: mask(p.text), live: !!p.streaming || going, last: p.phase === 'final_answer' } : null;
    case 'reasoning': { const t = plain(p.text || '').match(/\*\*([^*\n]{4,120})\*\*/g)?.at(-1); return { ...s, k: 'think', text: t ? t.replaceAll('**', '') : undefined }; }
    case 'command_execution': {
      const cmd = bare(p.input), { best: { k, file, q, nth, yes, word: verb, url }, hand, moves } = weigh(cmd), res = ['test', 'gate'].includes(k) ? score(p.output) : null, hush = SECRETFILE.test(cmd.split(/\s+/).find(w => SECRETFILE.test(w)) || ''), out = hush ? '••••' : tail(p.output, full ? 600 : 14, full ? 2000 : 200), ok = s.ok === null ? null : k === 'test' && res ? !res.fail : ['find', 'read', 'diff'].includes(k) ? true : p.exitCode === undefined || p.exitCode === null ? s.ok : p.exitCode === 0;
      return { ...s, k, ok, hand: hand || undefined, moves: moves || undefined, file, q, nth: nth || undefined, yes, word: verb, url, cmd: cutLine(mask(cmd), full ? 6000 : 1000), more: !full && !hush && (cmd.length > 1000 || String(p.output || '').length > out.length + 40) || undefined, why: p.description ? cutLine(p.description, 160) : undefined, out, code: p.exitCode ?? undefined, ...(res || {}) };
    }
    case 'file_change': {
      let files = p.diffStr ? patch(p.diffStr, p.fileName, full ? 4000 : 30) : []; if (!files.length) files = (p.changes || [{ path: p.fileName, operation: p.operation }]).filter(c => c?.path).map(c => ({ file: c.path, add: 0, del: 0, code: [], born: /add|create/i.test(c.operation || '') })); if (!files.length) return null;
      for (const f of files) if (secret(f.file)) f.code = [['+', 1, '••••']]; const top = files.reduce((a, b) => b.add + b.del > a.add + a.del ? b : a);
      return { ...s, k: 'write', blind: !p.diffStr && s.ok && !secret(top.file) || undefined, /* only where, not what: that has to be seen in the file itself */ file: top.file, add: files.reduce((n, f) => n + f.add, 0), del: files.reduce((n, f) => n + f.del, 0), code: top.code, more: top.more || undefined, born: top.born, gone: top.gone, files: files.length > 1 || full ? files.map(f => full ? f : { file: f.file, add: f.add, del: f.del, born: f.born, gone: f.gone }) : undefined };
    }
    case 'web_search': return { ...s, k: 'web', q: [p.patterns, p.query].flat().filter(Boolean).map(x => typeof x === 'string' ? x : x.query || '').join('، ').slice(0, 200) };
    case 'dynamic_tool': {
      const tool = String(p.toolName || '').replace(/^mcp__/, '').replace(/^t3[-_]code(?:[-_][a-z]+)?(__|\.)/, 't3.'), a = obj(p.input), o = obj(p.output), name = tool.split(/__|\./).at(-1), seen = p.viewedImagePath || (['view_image', 'Read'].includes(name) && PIC.test(a.path || a.file_path || '') ? a.path || a.file_path : null);
      if (seen) return { ...s, k: 'pic', pic: seen, file: seen }; if (tool.startsWith('t3.')) {
        const v = name.match(/^(?:t3_)?preview_(\w+)$/)?.[1], what = v && VIEW[v]; if (v && !what) return null; const web = o.snapshot && typeof o.snapshot === 'object' ? o.snapshot : o, act = a.action || a.type || a.actions?.[0]?.type || a.actions?.[0]?.action;
        if (what) return { ...s, k: 'see', what, url: web.url || a.url || p.toolIcon?.pageUrl || o.toolIcon?.pageUrl || undefined, title: web.title ? cutLine(web.title, 90) : undefined, act: typeof act === 'string' ? act : undefined, text: web.visibleText ? cutLine(mask(plain(web.visibleText)).replace(/\s*\n\s*/g, '\n'), full ? 4000 : 420) : typeof a.text === 'string' ? /[\u0600-\u06ff]|\s/.test(a.text) ? cutLine(mask(a.text), 80) : '••••' : undefined, w: a.width || web.viewport?.width || web.screenshot?.width || undefined, h: a.height || web.viewport?.height || web.screenshot?.height || undefined, ok: s.ok === null ? null : s.ok && !o.error && o.status !== 'failed' };
        if (name === 'delegate_task') return { ...s, k: 'hand', title: a.title || a.description }; return null;
      }
      if (name === 'Read') { // claude says file_path and offset; gemini says Path and begins its answer with «Showing lines 5-60 of 77», or with only the end of a long file
        const file = a.file_path || a.path || a.Path; if (SECRETFILE.test(file || '')) return { ...s, k: 'read', file }; const out = plain(typeof p.output === 'string' ? p.output : ''), top = out.match(/^(?:Showing lines (\d+)-\d+ of \d+|\[Earlier output truncated\])\n+/), line = top ? Number(top[1]) || 0 : Number(a.offset) || 1;
        return { ...s, k: 'read', file, line: line || undefined, code: out.slice(top?.[0].length || 0).split('\n').slice(0, len).map((l, i) => { const m = l.match(/^\s*(\d+)[\t→](.*)$/); return [' ', m ? Number(m[1]) : line && line + i, cutLine(mask(m ? m[2] : l))]; }).filter(l => !/^<\/?system/.test(l[2])) };
      }
      if (/^(Grep|Glob|LS|codebase_search|grep_search|list_dir|find)/i.test(name)) return { ...s, k: 'find', q: cutLine(String(a.pattern || a.query || a.path || ''), 120), file: a.path || undefined }; if (/^(WebFetch|WebSearch|web_)/i.test(name)) return { ...s, k: 'web', q: cutLine(String(a.query || a.url || ''), 200) };
      if (/^(Write|Edit|MultiEdit|write_file|replace|edit_file)$/.test(name)) return { ...s, k: 'write', file: a.file_path || a.path, add: String(a.new_string || a.content || '').split('\n').length, del: a.old_string ? String(a.old_string).split('\n').length : 0, code: String(a.new_string || a.content || '').split('\n').slice(0, full ? 4000 : 30).map((l, i) => ['+', i + 1, cutLine(mask(l))]) };
      if (/^(Run manage_task|TaskStop|KillShell)$/.test(name)) return /^(kill|cancel)$/i.test(a.Action || '') || name !== 'Run manage_task' ? null : { ...s, k: 'wait' }; if (/^(TodoWrite|update_plan|TaskCreate|TaskUpdate|ExitPlanMode)$/.test(name)) return { ...s, k: 'think' }; if (/^(ToolSearch|Skill|ListMcp)/.test(name)) return null; return { ...s, k: 'tool', title: cutLine(name.replace(/_/g, ' '), 60) };
    }
    case 'subagent': return { ...s, k: 'hand', title: p.title, ok: going ? null : s.ok, id: row.id }; case 'error': return { ...s, k: 'stop', text: cutLine(mask(typeof p.failure === 'string' ? p.failure : p.failure?.message || p.message || ''), 300), ok: false }; case 'compaction': return { ...s, k: 'tidy' }; default: return null;
  }
}

/* ───── asking ───── */
let beat = -1; const seen = new Map();
/** Did anything at all change in T3 since this caller last asked? */
export async function stirred(who) { const q = await store(); if (!q) return null; const v = safe(() => q.beat()[0]?.data_version); if (v === null) return null; beat = v; if (seen.get(who) === beat) return false; seen.set(who, beat); return true; }
/** Everybody this thread sent off, in order. The title was given by the factory: «builder/t1 · …». */
export async function crewOf(thread) { const q = await store(); return q && safe(() => q.kids(thread).map(k => { const m = String(k.title || '').match(/^([a-z]+\d*)\/([tj]\d+)\s*·?\s*(.*)$/); return { thread: k.thread, member: m?.[1] || null, on: m?.[2] || null, title: m ? m[3].replace(/^[tj]\d+ · /, '') : k.title || '', account: k.account, going: !['completed', 'failed', 'interrupted', 'cancelled'].includes(k.status), status: k.status, at: ms(k.started_at), end: ms(k.completed_at) }; })); }
/** Steps of a thread from an ordinal on that changed since `up`. Raw rows are turned into steps here. */
export async function stepsOf(thread, { from = 0, up = '', full } = {}) { const q = await store(); return q && safe(() => q.steps(thread, from, up).map(r => ({ up: r.up, n: r.n, s: step(r, { full }) }))); }
export async function lastOf(thread) { const q = await store(); return q && safe(() => q.last(thread)[0]?.n ?? 0); }
export async function oneStep(thread, n) { const q = await store(), r = q && safe(() => q.at(thread, n)[0]); return r ? step(r, { full: true }) : null; }
/** Only what was written into files since `up`, and in which minutes anything happened at all. */
export async function writesOf(thread, up = '') { const q = await store(); return q && safe(() => q.writes(thread, up).map(r => step(r)).filter(Boolean)); }
export async function minutesOf(thread, up = '') { const q = await store(); return q && safe(() => q.busy(thread, up).map(r => [Date.parse(`${r.m}:00Z`), r.c])); }
export async function runsOf(thread) { const q = await store(); return q && safe(() => q.runs(thread)); }
/** The talk of a thread, in the same shape T3's own command gives it, half-written answers included. */
export async function messagesOf(thread) { const q = await store(); return q && safe(() => q.messages(thread).map(r => { const p = JSON.parse(r.p); return { runId: r.run, role: r.type === 'user_message' ? 'user' : 'assistant', text: p.text ?? '', live: r.type !== 'user_message' && (!!p.streaming || !['completed', 'failed', 'interrupted', 'cancelled'].includes(r.status)) }; })); }
/** Where a member works: pieces built apart have their own copy of the folder. */
export async function placeOf(thread) { const q = await store(), r = q && safe(() => q.thread(thread)[0]); if (!r) return null; const p = JSON.parse(r.p); return p.worktreePath || p.cwd || null; }
