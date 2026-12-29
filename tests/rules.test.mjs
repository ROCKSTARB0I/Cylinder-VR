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
    const g = new Game(ps(2 + k % 5), { rules: { bluff: k % 2 > 0, rounds: 1 + k % 3, spin: k % 4 < 2 } }), ai = new AI(); let t = 0;
    while (g.phase !== 'over') { t += 200; assert.ok(t < 5e6); g.tick(t); const a = ai.think(g.view(), t, g.seen(g.active.id)); if (a) assert.ok(g.act(g.active.id, a, t)); }
    assert.equal(g.players.filter(p => p.alive).length, 1);
  }
});
test('a new host can carry on from any phase', () => {
  for (let stop = 1; stop < 120; stop++) {
    let g = new Game(ps(4)), t = 0; const ai = new AI();
    for (let n = 0; g.phase !== 'over'; n++) {
      if (n === stop) { const v = g.view(); g = Game.resume(v, { now: t }); assert.equal(g.loaded, v.loaded); assert.equal(g.turn, v.turn); assert.deepEqual(g.players, v.players); if (g.phase === 'over') break; }
      t += 400; g.tick(t); const a = ai.think(g.view(), t, g.seen(g.active.id)); if (a) g.act(g.active.id, a, t);
    }
  }
});
test('away players do not stall the table', () => {
  const g = new Game(ps(2)); for (const p of g.players) g.setHere(p.id, false, 0);
  for (let t = 0; g.phase !== 'over' && t < 1e7; t += 1000) g.tick(t);
  assert.equal(g.phase, 'over');
});
test('fair dice', () => { const c = Array(6).fill(0); for (let i = 0; i < 60000; i++) c[secureInt(6)]++; for (const x of c) assert.ok(Math.abs(x - 10000) < 600, String(c)); });

test('computer players never stall: every step is played well before the idle timer', () => {
  for (let k = 0; k < 60; k++) {
    const g = new Game(ps(4)), ai = new AI(); let t = 0, stuck = 0, seq0 = -1; const loads = [0]; let kills = 0;
    while (g.phase !== 'over') { t += 100; g.tick(t); const v = g.view(); if (v.seq !== seq0) { seq0 = v.seq; stuck = t; } assert.ok(t - stuck < 12000, `${v.phase} took too long`); const a = ai.think(v, t, g.seen(g.active.id)); if (a && g.act(g.active.id, a, t)) { if (a.a === 'load') loads[0]++; if (a.a === 'pull' && g.last.hit) kills++; } }
    assert.equal(loads[0], kills, 'one fresh round for every shot that fired');
  }
});

test('shooting someone else disqualifies you, loaded or not', () => {
  for (const hit of [true, false]) {
    const g = new Game(ps(4), { rand: (() => { let n = 0; return () => n++ ? (hit ? 0 : 3) : 0; })() }); let t = 0;
    g.act('p0', { a: 'load', i: 0 }, t); g.act('p0', { a: 'close' }, t); assert.equal(g.act('p0', { a: 'shoot', at: 'p2' }, t), false, 'not before the spin');
    g.act('p0', { a: 'spin' }, t); g.tick(t += TIME.spinning); for (const at of ['p0', 'nobody', undefined]) assert.equal(g.act('p0', { a: 'shoot', at }, t), false); assert.equal(g.act('p1', { a: 'shoot', at: 'p0' }, t), false, 'only with the gun in hand');
    assert.ok(g.act('p0', { a: 'shoot', at: 'p2' }, t)); assert.equal(g.phase, 'foul'); assert.equal(g.last.foul, true); assert.equal(g.players[0].alive, false); assert.equal(g.players[2].alive, !hit);
    const r = Game.resume(g.view(), { now: t }); assert.equal(r.phase, 'foul'); r.tick(t + TIME.foul); assert.notEqual(r.phase, 'foul');
    g.tick(t += TIME.foul); assert.equal(g.active.id, 'p1'); assert.equal(g.phase, hit ? 'configure' : 'spin');
  }
  const g = new Game(ps(2), { rand: () => 0 }); g.act('p0', { a: 'load', i: 0 }, 0); g.act('p0', { a: 'close' }, 0); g.act('p0', { a: 'spin' }, 0); let t = TIME.spinning; g.tick(t); g.act('p0', { a: 'shoot', at: 'p1' }, t); g.tick(t + TIME.foul); assert.equal(g.phase, 'over'); assert.equal(g.winner, null, 'both dead: nobody wins');
});

const ready = (rules, rolls, n = 3) => { const g = new Game(ps(n), { rules, rand: seq(...rolls) }); g.act('p0', { a: 'load', i: 0 }, 0); g.act('p0', { a: 'close' }, 0); g.act('p0', { a: 'spin' }, 0); g.tick(TIME.spinning); return g; };
test('bluffing: a lie that is believed, a lie that is called, and an honest player called a liar', () => {
  let t = TIME.spinning, g = ready({}, [0, 0]); assert.equal(g.act('p0', { a: 'offer' }, t), false, 'you have to look first'); assert.ok(g.act('p0', { a: 'look', key: 1 }, t)); assert.equal(g.act('p0', { a: 'look' }, t), false);
  assert.equal(g.seen('p0'), true); assert.equal(g.seen('p1'), null); assert.equal(g.view().looked.bit, 0, 'masked by the secret bit'); assert.ok(g.act('p0', { a: 'offer' }, t)); assert.equal(g.active.id, 'p1'); assert.equal(g.act('p1', { a: 'look' }, t), false); assert.equal(g.act('p1', { a: 'offer' }, t), false);
  assert.ok(g.act('p1', { a: 'pull' }, t)); assert.equal(g.last.hit, true); assert.equal(g.players[1].alive, false); assert.equal(g.players[0].alive, true);
  g = ready({}, [0, 0]); g.act('p0', { a: 'look' }, t); g.act('p0', { a: 'offer' }, t); assert.ok(g.act('p1', { a: 'call' }, t)); assert.equal(g.active.id, 'p0'); for (const a of ['look', 'offer', 'call']) assert.equal(g.act('p0', { a }, t), false); g.act('p0', { a: 'pull' }, t); assert.equal(g.players[0].alive, false); assert.equal(g.last.called, true);
  g = ready({}, [0, 2, 3]); g.act('p0', { a: 'look' }, t); g.act('p0', { a: 'offer' }, t); g.act('p1', { a: 'call' }, t); g.act('p0', { a: 'pull' }, t); assert.equal(g.last.hit, false); g.tick(t += TIME.resolveEmpty); g.act('p0', { a: 'spin' }, t); g.tick(t += TIME.spinning); assert.equal(g.active.id, 'p1'); assert.equal(g.canLook, false, 'you called it wrong: no look for you'); g.act('p1', { a: 'pull' }, t); g.tick(t += TIME.resolveEmpty); assert.equal(g.blind, null);
});
test('house rules: rounds, no second spin, bluffing off, nonsense values', () => {
  let g = new Game(ps(3), { rules: { rounds: 3, bluff: false }, rand: () => 0 }); for (const i of [0, 0, 2]) g.act('p0', { a: 'load', i }, 0); assert.equal(g.loaded, 2); assert.equal(g.act('p0', { a: 'close' }, 0), false); assert.ok(g.act('p0', { a: 'load', i: 4 }, 0)); assert.equal(g.act('p0', { a: 'load', i: 5 }, 0), false); assert.ok(g.act('p0', { a: 'close' }, 0)); g.act('p0', { a: 'spin' }, 0); g.tick(TIME.spinning); assert.equal(g.act('p0', { a: 'look' }, 0), false);
  g = ready({ spin: false }, [0, 5]); let t = TIME.spinning; g.act('p0', { a: 'pull' }, t); assert.equal(g.last.hit, false); g.tick(t += TIME.resolveEmpty); assert.equal(g.phase, 'turn'); assert.equal(g.active.id, 'p1'); g.act('p1', { a: 'pull' }, t); assert.equal(g.last.hit, true, 'the round comes round');
  assert.deepEqual(new Game(ps(2), { rules: { rounds: 99, bluff: 0, spin: 'x' } }).rules, { bluff: true, rounds: 3, spin: true }); assert.equal(Game.resume(ready({ rounds: 1, spin: false }, [0, 0]).view()).rules.spin, false);
});
test('computer players bluff, get believed and get caught', () => {
  const n = { believed: 0, caught: 0, honest: 0, wrong: 0 }; for (let k = 0; k < 500; k++) { const g = new Game(ps(4)), ai = new AI(); let t = 0, s = 0; while (g.phase !== 'over') { t += 200; g.tick(t); const a = ai.think(g.view(), t, g.seen(g.active.id)); if (a) { if (a.a === 'look') a.tell = ai.tell(k % 10, false); g.act(g.active.id, a, t); } const l = g.last; if (l && l.n !== s) { s = l.n; if (l.from) n[l.called ? (l.hit ? 'caught' : 'wrong') : l.hit ? 'believed' : 'honest']++; } } }
  console.log(n); for (const x of Object.values(n)) assert.ok(x > 100, JSON.stringify(n));
});
