// The hall without a browser: whatever the width and the team, every piece of work has a real place to stand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCK, blocks, columns } from '../web/code.js';
import { plan, Stage } from '../web/stage.js';
import { loop } from '../web/util.js';

const WIDTHS = [300, 326, 358, 390, 430, 520, 619, 620, 700, 741, 820, 861, 960, 1120, 1300, 1600], TEAMS = [];
for (let build = 1; build <= 4; build++) for (let review = 0; review <= 3; review++) for (let studio = 0; studio <= 2; studio++) TEAMS.push({ build, review, studio });
const ids = n => Object.fromEntries(Object.entries(n).map(([z, c]) => [z, Array.from({ length: c }, (_, i) => `${z}${i + 1}`)]));

test('every place a piece can be sent to exists, on any width and with any team', () => {
  for (const W of WIDTHS) for (const n of TEAMS) {
    const list = ids(n), G = plan(W, list), at = slot => Stage.prototype.spot.call({ G }, { slot }), say = slot => `${slot} at ${W} with ${JSON.stringify(n)}`;
    const slots = [...Array.from({ length: G.shelf.cols * 3 }, (_, i) => `shelf:${i}`), 'gate', ...Array.from({ length: 6 }, (_, i) => `out:${i}`), 'bench:lead', ...Object.values(list).flat().map(id => `bench:${id}`)];
    for (const s of slots) { const [x, y, k] = at(s); assert.ok([x, y, k].every(Number.isFinite), say(s)); assert.ok(x > 0 && x < W && y > 0 && y < G.H && k > .3, `${say(s)}: ${[x, y, k]}`); }
    assert.equal(new Set(slots.filter(s => s.startsWith('shelf')).map(s => at(s).slice(0, 2).join())).size, G.shelf.cols * 3, 'no two pieces on one place');
  }
});

/** Ten waiting pieces, one at a bench, two on the truck. */
function hall(W) {
  const list = ids({ build: 2, review: 1, studio: 0 }), tasks = {}; for (let i = 0; i < 13; i++) tasks[`t${i}`] = { id: `t${i}`, milestone: 'm1', status: i < 10 ? 'todo' : i === 10 ? 'building' : 'done', by: i === 10 ? 'build1' : undefined, doneAt: i };
  const v = { tasks, milestones: [{ id: 'm1', tasks: Object.keys(tasks) }], team: [{ id: 'lead' }, { id: 'build1' }, { id: 'build2' }, { id: 'review1' }] };
  return { v, G: plan(W, list), list, boxes: new Map(), slots: Stage.prototype.slots, spot: Stage.prototype.spot, settle: Stage.prototype.settle, place(b, x, y, k) { assert.ok([x, y, k].every(Number.isFinite), `${b.id} on ${b.slot}`); Object.assign(b, { x, y, k }); } };
}
test('from a computer to a phone and back: the shelf shows what fits, nothing is lost and nothing falls off', () => {
  const s = hall(1120), out = s.slots(s.v).out; for (const id of Object.keys(out)) { const cls = new Set(out[id] === 'more' ? ['hidden'] : []); s.boxes.set(id, { id, slot: out[id] === 'more' ? null : out[id], e: { classList: { toggle: (c, on) => cls[on ? 'add' : 'delete'](c), contains: c => cls.has(c) } } }); }
  const shown = () => [...s.boxes.values()].filter(b => !b.e.classList.contains('hidden')).map(b => b.slot), shelf = () => shown().filter(x => x?.startsWith('shelf')).sort();
  s.settle(); assert.equal(shelf().length, 9); assert.equal(s.slots(s.v).shelf, 1);
  s.G = plan(390, s.list); s.settle(); assert.deepEqual(shelf(), [0, 1, 2, 3, 4, 5].map(i => `shelf:${i}`)); assert.equal(s.slots(s.v).shelf, 4); assert.ok(shown().includes('bench:build1')); assert.equal(shown().filter(x => x.startsWith('out')).length, 2);
  s.G = plan(1120, s.list); s.settle(); assert.equal(shelf().length, 9); assert.equal(new Set(shown()).size, shown().length, 'every piece has its own place');
});
test('a piece that lost its place while it was on its way does not stop the hall', () => {
  const s = hall(390), b = { id: 't9', slot: null, x: 10, y: 20, k: 1 }; assert.deepEqual(s.spot(b), [10, 20, 1]); assert.equal(Stage.prototype.belted.call(s, b), null);
});

test('the page draws only the pictures somebody needs, and never asks for two at once', async () => {
  const asked = [], was = globalThis.requestAnimationFrame, say = [0, 0, 5, 5, null], rest = () => new Promise(r => setTimeout(r, 30)); let n = 0; globalThis.requestAnimationFrame = f => asked.push(f);
  try {
    const wake = loop(() => say[n++]), next = () => asked.shift()(n); wake(); wake(); assert.equal(asked.length, 1, 'one at a time');
    next(); assert.equal(asked.length, 1, 'something moves: the next one at once'); next(); next(); assert.equal(asked.length, 0, 'nothing moves: not yet'); await rest(); assert.equal(asked.length, 1, 'but now and then');
    next(); wake(); assert.equal(asked.length, 1, 'woken before its time'); next(); await rest(); assert.equal(asked.length, 0, 'nobody looks: no more'); assert.equal(n, say.length);
  } finally { globalThis.requestAnimationFrame = was; }
});

test('a long file is laid out in blocks: every line is there once, in order, and each block knows how high it is', () => {
  const rows = Array.from({ length: BLOCK * 3 + 7 }, (_, i) => i % 40 === 0 ? `<b>${i}</b>` : `<p>${i}</p>`), out = blocks(rows, i => i % 40 === 0), parts = [...out.matchAll(/style="--n:(\d+);--g:(\d+)">(.*?)<\/div>/g)];
  assert.equal(parts.length, 4); assert.equal(parts.map(p => p[3]).join(''), rows.join('')); for (const [, n, g, inside] of parts) { assert.equal(+n, inside.split('<p>').length - 1); assert.equal(+g, inside.split('<b>').length - 1); assert.ok(+n + +g <= BLOCK); }
  assert.equal(columns('abc'), 3); assert.equal(columns('\tx'), 9); assert.equal(columns('ab\tx'), 9); assert.equal(blocks([], () => false), '');
});
