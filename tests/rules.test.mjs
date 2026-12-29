import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, TIME, secureInt } from '../src/rules.js'; import { AI } from '../src/ai.js';
const ps = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, ai: true }));
const seq = (...a) => () => a.length > 1 ? a.shift() : a[0];
test('strict order, and the shooter spins again before every pass', () => {
  const g = new Game(ps(3), { rand: seq(0, 3, 4, 0) });
  assert.equal(g.act('p1', { a: 'load', i: 0 }, 0), false);
  assert.equal(g.act('p0', { a: 'pull' }, 0), false);
  assert.equal(g.act('p0', { a: 'close' }, 0), false, 'cannot close empty');
  assert.ok(g.act('p0', { a: 'load', i: 0 }, 0)); assert.ok(g.act('p0', { a: 'close' }, 0));
  assert.equal(g.act('p0', { a: 'pull' }, 0), false, 'must spin first');
  assert.ok(g.act('p0', { a: 'spin' }, 0)); assert.equal(g.act('p0', { a: 'spin' }, 1), false);
  let t = TIME.spinning; g.tick(t); assert.equal(g.phase, 'turn');
  assert.ok(g.act('p0', { a: 'pull' }, t)); assert.equal(g.last.hit, false);
  g.tick(t += TIME.resolveEmpty); assert.equal(g.phase, 'respin'); assert.equal(g.active.id, 'p0');
  g.tick(t + 20000); assert.equal(g.phase, 'respin', 'nobody spins it for you'); assert.equal(g.act('p1', { a: 'spin' }, t), false); assert.equal(g.act('p0', { a: 'pull' }, t), false);
  assert.ok(g.act('p0', { a: 'spin' }, t)); g.tick(t += TIME.spinning); assert.equal(g.phase, 'turn'); assert.equal(g.active.id, 'p1');
});
test('one round only, and a new one after it fires; hidden state never leaves', () => {
  const g = new Game(ps(3), { rand: () => 0 });
  assert.ok(g.act('p0', { a: 'load', i: 0 }, 0)); for (let i = 0; i < 6; i++) assert.equal(g.act('p0', { a: 'load', i }, 0), false);
  g.act('p0', { a: 'close' }, 0); const s = JSON.stringify([g, g.view()]);
  assert.equal(g.view().chambers, null); assert.ok(!/pos/i.test(s));
  g.act('p0', { a: 'spin' }, 0); g.tick(TIME.spinning); g.act('p0', { a: 'pull' }, TIME.spinning); assert.equal(g.last.hit, true); assert.equal(g.loaded, 0);
  g.tick(TIME.spinning + TIME.resolveLoaded); assert.equal(g.phase, 'configure'); assert.equal(g.active.id, 'p1');
});
test('400 full AI games finish with one survivor', () => {
  for (let k = 0; k < 400; k++) {
    const g = new Game(ps(2 + k % 5)), ai = new AI(); let t = 0;
    while (g.phase !== 'over') { t += 200; assert.ok(t < 5e6); g.tick(t); const a = ai.think(g.view(), t); if (a) assert.ok(g.act(g.active.id, a, t)); }
    assert.equal(g.players.filter(p => p.alive).length, 1);
  }
});
test('a new host can carry on from any phase', () => {
  for (let stop = 1; stop < 120; stop++) {
    let g = new Game(ps(4)), t = 0; const ai = new AI();
    for (let n = 0; g.phase !== 'over'; n++) {
      if (n === stop) { const v = g.view(); g = Game.resume(v, { now: t }); assert.equal(g.loaded, v.loaded); assert.equal(g.turn, v.turn); assert.deepEqual(g.players, v.players); if (g.phase === 'over') break; }
      t += 400; g.tick(t); const a = ai.think(g.view(), t); if (a) g.act(g.active.id, a, t);
    }
  }
});
test('away players do not stall the table', () => {
  const g = new Game(ps(2)); for (const p of g.players) g.setHere(p.id, false, 0);
  for (let t = 0; g.phase !== 'over' && t < 1e7; t += 1000) g.tick(t);
  assert.equal(g.phase, 'over');
});
test('fair dice', () => { const c = Array(6).fill(0); for (let i = 0; i < 60000; i++) c[secureInt(6)]++; for (const x of c) assert.ok(Math.abs(x - 10000) < 600, String(c)); });
