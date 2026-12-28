// The pretend team's work, step by step, for practice mode: what they read, write, run and look at.
const T = s => s.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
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
}`)], ['style.css', T(`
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
});`)], ['style.css', T(`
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
</template>`)]] },
  t5: { reads: ['order.js'], test: ['tests/table.test.js', T(`
test('each code opens its own table', () => {
  for (let n = 1; n <= 9; n++) equal(tableOf(codeOf(n)), n);
  equal(tableOf('nonsense'), null);
});`)], make: [['table.js', T(`
// The code on the table is /t/<number>-<sign>, so nobody can guess another one
export function tableOf(path) {
  const [, n, sign] = path.match(/^\\/t\\/(\\d)-(\\w{6})$/) || [];
  return n && sign === signOf(n) ? Number(n) : null;
}`)]] },
  t6: { reads: ['menu.js', 'barista.js'], test: ['tests/off.test.js', T(`
test('a drink that is off has no plus', async () => {
  await turnOff('latte');
  equal(await page.has('[data-id=latte] .plus'), false);
});`)], make: [['barista.js', T(`
stock.addEventListener('change', e => {
  const { id } = e.target.dataset;
  post(\`/menu/\${id}\`, { on: e.target.checked });
});`)], ['menu.js', T(`
const off = d => !d.on;
e.classList.toggle('off', off(d));
if (!off(d)) e.append(plus(d));`)]] },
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
app.post('/login', login);`)]] },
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
button { min-height: 48px; border-radius: 14px; }`)]] };
const START = { 'README.md': 38, 'package.json': 21, 'index.html': 46, 'format.js': 12, 'server.js': 64, 'menu.json': 74, 'style.css': 88, 'icons/cup.svg': 9, 'icons/orange.svg': 11, 'photos/latte.jpg': 0, 'photos/turkish.jpg': 0, 'photos/juice.jpg': 0, 'db/schema.sql': 24, 'scripts/start.sh': 8 };
export const job = id => JOBS[id] || ANY;
const added = (file, lines, from = 1) => ({ k: 'write', file, add: lines.length, del: 0, born: from === 1, code: lines.map((t, i) => ['+', from + i, t]) });
/** What a builder does for one piece: [how long it takes, the step, what it becomes at the end]. */
export function building(t, { again = false, bad = false } = {}) {
  const j = job(t.id), test = j.test[1].filter(l => /^test\(/.test(l)).length, all = 9 + Number(t.id.slice(1)) * 3, S = [];
  if (!again) S.push([900, { k: 'say', text: `«${t.title}» رو برداشتم. اول کدی که الان هست رو می‌خونم، بعد تستش رو می‌نویسم.` }]); else S.push([1000, { k: 'say', text: 'ایراد رو دیدم. اول تستی می‌نویسم که همین رو نشون بده.' }]);
  for (const f of j.reads) S.push([700, { k: 'read', file: f, cmd: `cat ${f}` }]); S.push([600, { k: 'find', q: j.make[0][0].replace(/\W.*/, ''), cmd: `rg -n "${j.make[0][0].replace(/\W.*/, '')}"` }]);
  S.push([1700, added(j.test[0], j.test[1])], [1300, { k: 'test', cmd: `node --test ${j.test[0]}`, pass: 0, fail: test, ok: false, out: `✖ ${j.test[1][0].slice(6, 50)}\n  not built yet\nℹ pass 0\nℹ fail ${test}` }]);
  j.make.forEach(([f, l], i) => { const big = START[f] || 0; S.push([2200 + l.length * 90, big ? { ...added(f, l, big + 1), born: false, del: i ? 2 : 0, code: [[' ', big, ''], ...added(f, l, big + 1).code] } : added(f, l)]); });
  S.push([1500, bad ? { k: 'test', cmd: 'npm test', pass: all - 1, fail: 1, ok: false, out: `✔ ${all - 1} checks passed\n✖ an order sent while offline comes up later\n  expected 1, got 0` } : { k: 'test', cmd: 'npm test', pass: all, fail: 0, ok: true, out: `✔ ${j.test[1][0].slice(6, 50)}\nℹ tests ${all}\nℹ pass ${all}\nℹ fail 0` }]);
  if (!bad) S.push([900, { k: 'see', what: 'open', url: 'http://localhost:4801/' }], [500, { k: 'see', what: 'size', w: 360, h: 780 }], [1200, { k: 'see', what: 'look', pic: true }], [900, { k: 'git', word: 'commit', cmd: `git commit -m "${t.id}"` }], [1100, { k: 'say', text: `«${t.title}» ساخته شد و هر ${all} تست درست بود. روی گوشیِ ۳۶۰ پیکسلی هم نگاهش کردم.`, last: true }]);
  return S;
}
/** The checker uses the thing like a stranger would, and proves every condition. */
export function checking(t, proofs) {
  const j = job(t.id), S = [[900, { k: 'say', text: 'برگهٔ کار رو خوندم. به حرفِ سازنده تکیه نمی‌کنم؛ خودم بازش می‌کنم.' }], [700, { k: 'diff', cmd: 'git diff --stat' }], [900, { k: 'read', file: j.make[0][0], cmd: `cat ${j.make[0][0]}` }], [900, { k: 'see', what: 'open', url: 'http://localhost:4801/' }], [500, { k: 'see', what: 'size', w: 360, h: 780 }]];
  t.criteria.forEach((c, i) => S.push([700, { k: 'see', what: 'act', act: i % 2 ? 'type' : 'click' }], [900, { k: 'see', what: 'look', pic: true }], [600, { k: 'prove', nth: i + 1, yes: true, why: c.text, proves: i, note: proofs[i] }]));
  S.push([1300, { k: 'test', cmd: 'npm test', pass: 9 + Number(t.id.slice(1)) * 3, fail: 0, ok: true, out: 'ℹ fail 0' }], [800, { k: 'verdict', yes: true }]); return S;
}
/** Every file of the pretend project after `done` pieces, with its number of lines. */
export function tree(done, big = START) { const f = { ...big }; for (const id of done) { const j = job(id); for (const [n, l] of [j.test, ...j.make]) f[n] = (f[n] || 0) + l.length; } return f; }
export const small = { 'README.md': 14, 'package.json': 16, 'index.html': 28, 'style.css': 31 };
