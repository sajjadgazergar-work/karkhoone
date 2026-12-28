// Every class name on the page is known everywhere, so a style meant for one corner can reach into another without anybody noticing. This looks for that.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web'), file = f => fs.readFileSync(path.join(WEB, f), 'utf8'), WORD = /^[A-Za-z][\w-]*$/;
/** Who draws what, and in which sheet its looks are written. */
const PARTS = { chat: ['md.js', 'chat.js', 'smart.js', 'rows.js', 'compose.js', 'asks.js', 'signs.js', 'ticket.js'], live: ['live.js'], hall: ['stage.js', 'mate.js', 'cast.js', 'scenery.js', 'truck.js'], app: ['app.js', 'sheets.js', 'bank.js'], frame: ['rooms.js', 'crew.js', 'status.js', 'find.js', 'pages.js', 'result.js', 'works.js'], code: ['code.js'] };
/** Draws nothing of its own, or only the pretend product. */
const NONE = ['api.js', 'cafe.js', 'drill.js', 'main.js', 'now.js', 'places.js', 'practice.js', 'repo.js', 'theme.js', 'util.js', 'words.js'];
/** Written once on purpose, for everybody: buttons, small print, a step's sign, a face, plus and minus lines, a member's written words, the socket of a company, "nothing here yet"; the card that opens on top, a wide row, a choice between a few, a small picture, the shadow under a thing; and what every room has: its door sign, its first line, its search field. */
const SHARED = new Set(['btn', 'main', 'quiet', 'small', 'link', 'dim', 'ico', 'face', 'sig', 'pm', 'scr', 'tick', 'cat', 'w', 'words', 'plus', 'holes', 'nothing', 'ok', 'bad', 'sheet', 'wide', 'seg', 'filter', 'thumb', 'vdot', 'gapnote', 'under', 'r-room', 'r-head', 'r-gap', 'r-sign', 'r-find']);

/** One part of a text up to its closing mark, with everything between ${ and } kept in one piece. */
function piece(s, i, ends) { let d = 0, q = null, out = ''; for (; i < s.length; i++) { const c = s[i]; if (c === '\\') { out += c + s[++i]; continue; } if (q) { if (c === q) q = null; } else if (d && /['"`]/.test(c)) q = c; else if (c === '$' && s[i + 1] === '{') { d++; out += c; continue; } else if (c === '}' && d) d--; else if (!d && ends.includes(c)) return out; out += c; } return out; }
const names = s => { const out = [], plain = s.replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, code) => { for (const m of code.matchAll(/'([^']*)'|"([^"]*)"|`([^`$]*)`/g)) out.push(...(m[1] ?? m[2] ?? m[3]).split(/\s+/)); return ' '; }); return [...out, ...plain.split(/\s+/)].filter(w => WORD.test(w)); };
/** Every class the code of these files gives to something. */
function made(files) {
  const out = new Map(), put = (f, l) => l.forEach(c => out.set(c, f));
  for (const f of files) {
    const s = file(f); for (const m of s.matchAll(/\bh\(\s*(['"`])([\w.-]+)\1/g)) put(f, m[2].split('.').slice(1)); /* switched on later counts too */ for (const m of s.matchAll(/classList\.(?:toggle\(\s*('[\w-]+')|(?:add|replace)\(([^)]*))/g)) for (const x of (m[1] || m[2]).matchAll(/'([\w-]+)'/g)) put(f, [x[1]]); for (const m of s.matchAll(/class="/g)) put(f, names(piece(s, m.index + 7, '"')));
    for (const m of s.matchAll(/\bclass(?:Name)?\s*(?::|=(?![="]))\s*/g)) { const code = piece(s, m.index + m[0].length, ',;})\n'); if (/^['"`]/.test(code)) put(f, names(code.slice(1).replace(/['"`][^'"`]*$/, ''))); else for (const x of code.matchAll(/'([^']*)'|`([^`]*)`/g)) put(f, names(x[1] ?? x[2])); }
  } return out;
}
const cut = (s, at) => { const out = []; let d = 0, cur = ''; for (const c of s) { if ('(['.includes(c)) d++; else if (')]'.includes(c)) d--; if (!d && at.test(c)) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur].map(x => x.trim()).filter(Boolean); };
/** Every single selector of a sheet, those inside @media and @container too. */
function selectors(css) {
  const out = [], s = css.replace(/\/\*[\s\S]*?\*\//g, ''); let i = 0;
  const walk = () => { while (i < s.length) { const open = s.indexOf('{', i), close = s.indexOf('}', i); if (close >= 0 && (open < 0 || close < open)) { i = close + 1; return; } if (open < 0) return; const head = s.slice(i, open).replace(/^[\s\S]*;/, '').trim(); i = open + 1; if (/^@(media|container|supports)/.test(head)) { walk(); continue; } if (!head.startsWith('@')) out.push(...cut(head, /,/)); for (let d = 1; d && i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}') d--; } } };
  walk(); return out;
}
/** Does a selector fit something this part draws? What it says about the page as a whole (theme, layout) doesn't count; a tag named with :is(…) must fit nothing here either, so it is taken as an answer already given. */
const reaches = (sel, mine) => { const steps = cut(sel, /[\s>+~]/).filter(x => !/^(\.app|html|body|:root|\*|\[)/.test(x)).map(x => ({ tag: /:is\((div|span|p|button|header|section)\)/.test(x), cls: [...x.replace(/:(?:not|has|where|is)\((?:[^()]|\([^()]*\))*\)/g, '').matchAll(/\.([A-Za-z][\w-]*)/g)].map(m => m[1]) })); const all = steps.flatMap(x => x.cls); return all.length > 0 && !steps.some(x => x.tag) && all.every(c => mine.has(c)) && !all.every(c => SHARED.has(c)); };

test('every file of the page has its place in this list', () => assert.deepEqual(fs.readdirSync(WEB).filter(f => f.endsWith('.js')).sort(), [...Object.values(PARTS).flat(), ...NONE].sort()));

test('one name, one thing: no style reaches into two parts of the page unless it is meant for both', () => {
  const drawn = Object.entries(PARTS).map(([part, files]) => { const mine = made(files); assert.ok(mine.size > 20, `${part}: only ${mine.size} classes found`); return mine; }), found = [];
  for (const sheet of [...Object.keys(PARTS), 'cast']) for (const sel of new Set(selectors(file(`${sheet}.css`)))) { const hit = drawn.filter(mine => reaches(sel, mine)); if (hit.length > 1) found.push(`${sheet}.css «${sel}» fits what ${hit.map(mine => [...new Set([...sel.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m => mine.get(m[1])).filter(Boolean))].join('+')).join(' and ')} draw`); }
  assert.deepEqual(found, []);
});
