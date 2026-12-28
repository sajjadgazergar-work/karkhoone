// The pretend team's work for practice mode: the files of the pretend project, what everyone reads, writes, runs and looks at, and what that makes of the files.
const T = s => s.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
const LISTEN = 'app.listen(process.env.PORT || 4801);';
/* [file, lines, where]: at the end of the file, { before } a line, or { instead } of one */
const JOBS = {
  t1: { reads: ['README.md', 'menu.json'], test: ['tests/menu.test.js', T(`
test('every drink shows its price', async () => {
  const page = await open('/');
  const drinks = await page.all('.drink');
  equal(drinks.length, menu.length);
  for (const d of drinks) ok(d.price > 0, d.name);
});`)], make: [['menu.js', T(`
import menu from './menu.json';
import { toman } from './format.js';

// One card for every drink that is on today
export function drawMenu(list) {
  list.replaceChildren(...menu.filter(d => d.on).map(card));
}
function card(d) {
  const e = document.createElement('article');
  e.className = 'drink';
  e.innerHTML = \`<img src="\${d.photo}" alt="" loading="lazy">
    <h3>\${d.name}</h3><b>\${toman(d.price)}</b>\`;
  return e;
}`)], ['style.css', T(`
.drink { display: grid; grid-template-columns: 64px 1fr auto; }
.drink img { width: 64px; border-radius: 14px; }
.drink b { color: var(--orange); font-variant-numeric: tabular-nums; }
@media (max-width: 360px) { .drink { gap: 8px; } }`)]] },
  t2: { reads: ['menu.js', 'format.js'], test: ['tests/cart.test.js', T(`
test('the sum is right at once', () => {
  const cart = new Cart([]);
  cart.add('latte'); cart.add('latte'); cart.add('tea');
  equal(cart.count, 3);
  equal(cart.sum, 2 * 95000 + 40000);
});
test('the cart is still there after closing', () => {
  equal(new Cart(load()).count, 3);
});`)], make: [['cart.js', T(`
export class Cart {
  constructor(saved = load()) { this.lines = new Map(saved); }
  add(id) { this.set(id, (this.lines.get(id) || 0) + 1); }
  take(id) { this.set(id, (this.lines.get(id) || 0) - 1); }
  set(id, n) {
    n > 0 ? this.lines.set(id, n) : this.lines.delete(id);
    localStorage.cart = JSON.stringify([...this.lines]);
    this.changed?.();
  }
  get count() { return [...this.lines.values()].reduce((a, b) => a + b, 0); }
  get sum() { return [...this.lines].reduce((s, [id, n]) => s + price(id) * n, 0); }
}`)], ['menu.js', ['    <h3>${d.name}</h3><b>${toman(d.price)}</b><button class="plus" data-id="${d.id}">+</button>`;'], { instead: '    <h3>${d.name}</h3><b>${toman(d.price)}</b>`;' }], ['style.css', T(`
.cart { position: sticky; bottom: 0; padding: 14px 18px; }
.cart button { min-width: 44px; min-height: 44px; }
.cart .sum { font-size: 20px; font-weight: 700; }`)]] },
  t3: { reads: ['cart.js', 'server.js', 'format.js'], test: ['tests/order.test.js', T(`
test('two quick taps make one order', async () => {
  const key = randomUUID();
  const [a, b] = await Promise.all([send(key), send(key)]);
  equal(a.number, b.number);
  equal(await db.count('orders'), 1);
});
test('no internet gives a clear message', async () => {
  await page.offline();
  equal(await page.text('.note'), 'اینترنت قطعه؛ سفارشت گم نشده.');
});`)], make: [['order.js', T(`
let sending = null;
export function send(cart, table) {
  // The same tap twice must never be two orders
  sending ??= post('/orders', { key: cart.key, table, lines: [...cart.lines] })
    .then(({ number }) => { cart.clear(); return number; })
    .catch(() => { throw new Error('اینترنت قطعه؛ سفارشت گم نشده.'); })
    .finally(() => { sending = null; });
  return sending;
}`)], ['server.js', T(`
app.post('/orders', async (req, res) => {
  const { key, table, lines } = check(req.body);
  const old = await db.get('select number from orders where key = ?', key);
  if (old) return res.json(old);
  const number = await db.next('order');
  await db.run('insert into orders values (?, ?, ?, ?)', key, number, table, lines);
  barista.tell({ number, table, lines });
  res.status(201).json({ number });
});`), { before: LISTEN }], ['style.css', T(`
.number { font-size: 64px; font-weight: 800; text-align: center; }
.note { padding: 12px 16px; border-radius: 14px; background: #fff4d1; }`)]] },
  t4: { reads: ['server.js', 'order.js'], test: ['tests/barista.test.js', T(`
test('a new order appears by itself', async () => {
  const desk = await open('/barista');
  await order({ table: 4, lines: [['latte', 2]] });
  await desk.wait('.order', 1000);
  equal(await desk.text('.order .table'), 'میز ۴');
});`)], make: [['barista.js', T(`
const list = document.querySelector('.orders');
const live = new EventSource('/barista/live');
live.onmessage = e => {
  const o = JSON.parse(e.data);
  if (list.querySelector(\`[data-n="\${o.number}"]\`)) return;
  list.prepend(ticket(o));
  bell.play().catch(() => {});
};
live.onerror = () => status('وصل نیست؛ دوباره امتحان می‌کنم…');

function ready(o, e) {
  e.classList.add('ready');
  return post(\`/orders/\${o.number}/ready\`);
}`)], ['barista.html', T(`
<main class="orders" aria-live="polite"></main>
<template id="ticket">
  <article class="order"><b class="table"></b><ul></ul>
    <button>آماده شد</button></article>
</template>`)]], fix: [['tests/barista.test.js', T(`
test('an order sent while offline comes up later', async () => {
  await desk.offline(3000);
  await order({ table: 7, lines: [['tea', 1]] });
  await desk.online();
  await desk.wait('[data-n="2"]', 2000);
});`)], ['barista.js', T(`
let seen = 0;
live.onopen = async () => {
  // Whatever came while the line was down
  for (const o of await get(\`/orders?after=\${seen}\`)) show(o);
};
live.onerror = () => status('قطع شد؛ خودش دوباره وصل می‌شه…');`), { instead: "live.onerror = () => status('وصل نیست؛ دوباره امتحان می‌کنم…');" }]] },
  t5: { reads: ['order.js'], test: ['tests/table.test.js', T(`
test('each code opens its own table', () => {
  for (let n = 1; n <= 9; n++) equal(tableOf(codeOf(n)), n);
  equal(tableOf('nonsense'), null);
});`)], make: [['table.js', T(`
// The code on the table is /t/<number>-<sign>, so nobody can guess another one
export function tableOf(path) {
  const [, n, sign] = path.match(/^\\/t\\/(\\d)-(\\w{6})$/) || [];
  return n && sign === signOf(n) ? Number(n) : null;
}`)], ['order.js', ['export function send(cart, table = tableOf(location.pathname)) {'], { instead: 'export function send(cart, table) {' }]] },
  t6: { reads: ['menu.js', 'barista.js'], test: ['tests/off.test.js', T(`
test('a drink that is off has no plus', async () => {
  await turnOff('latte');
  equal(await page.has('[data-id=latte] .plus'), false);
});`)], make: [['barista.js', T(`
stock.addEventListener('change', e => {
  const { id } = e.target.dataset;
  post(\`/menu/\${id}\`, { on: e.target.checked });
});`)], ['menu.js', ['  list.replaceChildren(...menu.map(card));'], { instead: '  list.replaceChildren(...menu.filter(d => d.on).map(card));' }], ['menu.js', ["  e.classList.toggle('off', !d.on);", "  if (!d.on) e.querySelector('.plus').remove();"], { before: '  return e;' }]] },
  t7: { reads: ['server.js', 'barista.js'], test: ['tests/login.test.js', T(`
test('the admin page stays shut without a login', async () => {
  equal((await get('/admin')).status, 401);
  equal((await get('/admin/../admin')).status, 401);
});
test('five wrong tries lock the door', async () => {
  for (let i = 0; i < 5; i++) await login('wrong');
  equal((await login(RIGHT)).status, 429);
});`)], make: [['login.js', T(`
const tries = new Map();
export async function login(req, res) {
  const who = req.ip, t = tries.get(who) || { n: 0, at: 0 };
  if (t.n >= 5 && Date.now() - t.at < 15 * 60_000) return res.sendStatus(429);
  const ok = await verify(req.body.password, await db.hash('owner'));
  tries.set(who, ok ? { n: 0, at: 0 } : { n: t.n + 1, at: Date.now() });
  if (!ok) return res.sendStatus(401);
  res.cookie('door', await newSession(), { httpOnly: true, sameSite: 'strict' });
  res.redirect('/admin');
}`)], ['server.js', T(`
app.use('/admin', onlyOwner);
app.post('/login', login);`), { before: LISTEN }]] },
  t8: { reads: ['server.js', 'README.md'], test: ['tests/backup.test.js', T(`
test('a backup can really be brought back', async () => {
  const file = await backup();
  await db.run('delete from orders');
  await restore(file);
  ok(await db.count('orders') > 0);
});`)], make: [['backup.js', T(`
export async function backup(dir = './backups') {
  const file = \`\${dir}/\${new Date().toISOString().slice(0, 10)}.db\`;
  await db.run('vacuum into ?', file);
  await keepNewest(dir, 14);
  return file;
}
every('03:30', backup);`)]] },
};
const ANY = { reads: ['README.md', 'index.html'], test: ['tests/main.test.js', T(`
test('it works from start to end', async () => {
  const page = await open('/');
  await page.fill('#name', 'سارا');
  await page.click('button');
  equal(await page.text('.done'), 'ثبت شد.');
});`)], make: [['app.js', T(`
const form = document.querySelector('form');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const wrong = check(data);
  if (wrong) return tell(wrong);
  await save(data);
  tell('ثبت شد.');
});`)], ['style.css', T(`
form { display: grid; gap: 12px; max-width: 420px; margin: auto; }
button { min-height: 48px; border-radius: 14px; }`)]], fix: [['tests/main.test.js', T(`
test('what went wrong does not come back', async () => {
  const page = await open('/');
  await page.click('button');
  equal(await page.text('.note'), 'اول اسمت رو بنویس.');
});`)], ['app.js', ["  if (!data.name?.trim()) return tell('اول اسمت رو بنویس.');"], { before: '  const wrong = check(data);' }]] };
const drink = (id, name, price) => `  { "id": "${id}", "name": "${name}", "price": ${price}, "photo": "photos/${id}.jpg", "on": true }`;
/** The project before anybody touched it. A photo has no lines. */
const START = {
  'README.md': T(`
# کافه نارنج

مشتری از روی میز، با گوشیِ خودش سفارش می‌ده.

- \`menu.json\`: نوشیدنی‌ها و قیمت‌ها
- \`server.js\`: صفحه‌ها و سفارش‌ها
- \`db/schema.sql\`: جدول‌ها

## روشن کردن

    npm install
    npm start`),
  'package.json': T(`
{
  "name": "cafe-narenj",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "sh scripts/start.sh",
    "test": "node --test"
  },
  "dependencies": {
    "better-sqlite3": "^12.4.1",
    "express": "^5.1.0"
  }
}`),
  'index.html': T(`
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <title>کافه نارنج</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header><img src="icons/orange.svg" alt=""><h1>کافه نارنج</h1></header>
  <main class="menu"></main>
  <script type="module">
    import { drawMenu } from './menu.js';
    drawMenu(document.querySelector('.menu'));
  </script>
</body>
</html>`),
  'format.js': T(`
const digits = new Intl.NumberFormat('fa-IR');
/** 95000 becomes «۹۵ هزار تومن». */
export const toman = n => \`\${digits.format(n / 1000)} هزار تومن\`;
export const clock = at => new Date(at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });`),
  'server.js': T(`
import express from 'express';
import { randomUUID } from 'node:crypto';
import { db } from './db/open.js';

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static('.', { index: 'index.html', dotfiles: 'deny' }));

/** Never trust what comes in: only what the menu knows, only sane amounts. */
function check({ key, table, lines }) {
  if (!/^[\\w-]{36}$/.test(key)) throw new Error('key');
  if (!(table >= 1 && table <= 9)) throw new Error('table');
  return { key, table, lines: lines.filter(([, n]) => n > 0 && n < 20) };
}

app.get('/menu', async (req, res) => res.json(await db.all('select * from menu')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ error: err.message });
});
app.listen(process.env.PORT || 4801);`),
  'menu.json': ['[', ...[['latte', 'لاتهٔ نارنج', 95000], ['turkish', 'قهوهٔ ترک', 78000], ['tea', 'چای هل', 40000], ['herbal', 'دم‌نوشِ بهار', 62000], ['saffron', 'شیرِ زعفران', 88000]].map((d, i, a) => drink(...d) + (i < a.length - 1 ? ',' : '')), ']'],
  'style.css': T(`
:root { --orange: #c65a1e; --coffee: #38261a; --cream: #fbf5ea; }
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.8 Vazirmatn, sans-serif; color: var(--coffee); background: var(--cream); }
header { display: flex; align-items: center; gap: 12px; padding: 18px; color: #fff; background: var(--orange); }
header img { width: 34px; }
h1 { margin: 0; font-size: 22px; }
.menu { display: grid; gap: 10px; padding: 16px; }`),
  'db/schema.sql': T(`
create table menu (
  id text primary key,
  name text not null,
  price integer not null check (price > 0),
  is_on integer not null default 1
);
create table orders (
  key text primary key,
  number integer not null unique,
  at integer not null,
  lines text not null
);`),
  'db/open.js': T(`
import Database from 'better-sqlite3';
export const db = new Database(process.env.DB || 'cafe.db');
db.pragma('journal_mode = WAL');`),
  'scripts/start.sh': T(`
#!/bin/sh
set -e
[ -f cafe.db ] || sqlite3 cafe.db < db/schema.sql
exec node server.js`),
  'icons/cup.svg': ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">', '  <path fill="#c65a1e" d="M10 16h24v11a11 11 0 0 1-11 11h-2a11 11 0 0 1-11-11z"/>', '  <path fill="none" stroke="#c65a1e" stroke-width="3" d="M34 19h3a5 5 0 0 1 0 10h-4"/>', '</svg>'],
  'icons/orange.svg': ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">', '  <circle cx="24" cy="26" r="16" fill="#f0a03c"/>', '  <path fill="#4d7c5a" d="M24 11c2-6 8-8 13-7-1 6-6 9-13 7z"/>', '</svg>'],
  'photos/latte.jpg': [], 'photos/turkish.jpg': [], 'photos/tea.jpg': [], 'photos/herbal.jpg': [], 'photos/saffron.jpg': [],
};
export const job = id => JOBS[id] || ANY;
/** What one piece changes; again: what it changes the second time. */
export const edits = (id, again) => again ? job(id).fix || ANY.fix : [job(id).test, ...job(id).make];
/** Where a change goes in a file: from which line on, and how many lines it takes away. */
const spot = (old, at) => { const i = at ? old.indexOf(at.instead ?? at.before) : -1; return i < 0 ? [old.length, 0] : [i, at.instead !== undefined ? 1 : 0]; };
/** Do it to the files. */
export function put(files, [file, lines, at]) { const old = files[file] || [], [i, gone] = spot(old, at); files[file] = [...old.slice(0, i), ...lines, ...old.slice(i + gone)]; return files; }
/** The same change as a step on the screen, with a few lines around it. */
function written(files, [file, lines, at]) {
  const old = files[file], [i, gone] = spot(old || [], at); return { k: 'write', file, add: lines.length, del: gone, born: !old, code: [...(old || []).slice(Math.max(0, i - 3), i).map((t, n, a) => [' ', i - a.length + n + 1, t]), ...(old || []).slice(i, i + gone).map(t => ['-', 0, t]), ...lines.map((t, n) => ['+', i + n + 1, t]), ...(old || []).slice(i + gone, i + gone + 3).map((t, n) => [' ', i + lines.length + n + 1, t])] };
}
/** What a builder does for one piece: [how long it takes, the step, what it becomes at the end]. `files`: the project as it is. */
export function building(t, { again = false, bad = false, files = first() } = {}) {
  const j = job(t.id), [exam, ...make] = edits(t.id, again), have = { ...files }, write = e => { const x = written(have, e); put(have, e); return x; }, test = exam[1].filter(l => /^test\(/.test(l)).length, all = 9 + Number(t.id.slice(1)) * 3, S = [];
  if (!again) S.push([900, { k: 'say', text: `«${t.title}» رو برداشتم. اول کدی که الان هست رو می‌خونم، بعد تستش رو می‌نویسم.` }]); else S.push([1000, { k: 'say', text: 'ایراد رو دیدم. اول تستی می‌نویسم که همین رو نشون بده.' }]);
  for (const f of again ? [make[0][0]] : j.reads) S.push([700, { k: 'read', file: f, cmd: `cat ${f}` }]); S.push([600, { k: 'find', q: make[0][0].replace(/\W.*/, ''), cmd: `rg -n "${make[0][0].replace(/\W.*/, '')}"` }]);
  S.push([1700, write(exam)], [1300, { k: 'test', cmd: `node --test ${exam[0]}`, pass: 0, fail: test, ok: false, out: `✖ ${exam[1][0].slice(6, 50)}\n  not built yet\nℹ pass 0\nℹ fail ${test}` }]);
  for (const e of make) S.push([2200 + e[1].length * 90, write(e)]);
  S.push([1500, bad ? { k: 'test', cmd: 'npm test', pass: all - 1, fail: 1, ok: false, out: `✔ ${all - 1} checks passed\n✖ an order sent while offline comes up later\n  expected 1, got 0` } : { k: 'test', cmd: 'npm test', pass: all, fail: 0, ok: true, out: `✔ ${exam[1][0].slice(6, 50)}\nℹ tests ${all}\nℹ pass ${all}\nℹ fail 0` }]);
  if (!bad) S.push([900, { k: 'see', what: 'open', url: 'http://localhost:4801/' }], [500, { k: 'see', what: 'size', w: 360, h: 780 }], [1200, { k: 'see', what: 'look', pic: true }], [900, { k: 'git', word: 'commit', cmd: `git commit -m "${t.id}"` }], [1100, { k: 'say', text: `«${t.title}» ساخته شد و هر ${all} تست درست بود. روی گوشیِ ۳۶۰ پیکسلی هم نگاهش کردم.`, last: true }]);
  return S;
}
/** The checker uses the thing like a stranger would, and proves every condition. */
export function checking(t, proofs) {
  const j = job(t.id), S = [[900, { k: 'say', text: 'برگهٔ کار رو خوندم. به حرفِ سازنده تکیه نمی‌کنم؛ خودم بازش می‌کنم.' }], [700, { k: 'diff', cmd: 'git diff --stat' }], [900, { k: 'read', file: j.make[0][0], cmd: `cat ${j.make[0][0]}` }], [900, { k: 'see', what: 'open', url: 'http://localhost:4801/' }], [500, { k: 'see', what: 'size', w: 360, h: 780 }]];
  t.criteria.forEach((c, i) => S.push([700, { k: 'see', what: 'act', act: i % 2 ? 'type' : 'click' }], [900, { k: 'see', what: 'look', pic: true }], [600, { k: 'prove', nth: i + 1, yes: true, why: c.text, proves: i, note: proofs[i] }]));
  S.push([1300, { k: 'test', cmd: 'npm test', pass: 9 + Number(t.id.slice(1)) * 3, fail: 0, ok: true, out: 'ℹ fail 0' }], [800, { k: 'verdict', yes: true }]); return S;
}
/** The files a pretend project begins with: { name: [lines] }. Only the café has them all. */
export const first = (cafe = true) => Object.fromEntries(Object.entries(START).filter(([k]) => cafe || ['README.md', 'package.json', 'index.html', 'style.css'].includes(k)));
