import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process';
const PORT = 19760 + process.pid % 200, U = `ws://127.0.0.1:${PORT}/ws`;
const srv = spawn('/usr/bin/python3', [new URL('../server/server.py', import.meta.url).pathname, String(PORT)].map(decodeURIComponent), { env: { ...process.env, CYL_HOLD: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r)); test.after(() => srv.kill());
class C { log = []; wait = [];
  static async open() { const c = new C(); c.ws = new WebSocket(U); c.ws.onmessage = e => { const m = JSON.parse(e.data); c.log.push(m); c.wait = c.wait.filter(w => !(w.f(m) && (w.r(m), 1))); }; await new Promise((r, j) => { c.ws.onopen = r; c.ws.onerror = j; }); return c; }
  send(o) { this.ws.send(JSON.stringify(o)); }
  next(f, ms = 3000) { return new Promise((r, j) => { const t = setTimeout(() => j(new Error('timeout; saw ' + JSON.stringify(this.log.slice(-4)))), ms); this.wait.push({ f, r: m => { clearTimeout(t); r(m); } }); }); }
  ask(o, f) { const p = this.next(f); this.send(o); return p; } }
const J = m => m.t === 'joined', E = m => m.t === 'error';
test('rooms, authority, reconnect, host hand-over', async () => {
  const a = await C.open(), b = await C.open(), w = await C.open();
  const ja = await a.ask({ t: 'create', name: 'A' }, J); assert.match(ja.code, /^[A-Z0-9]{5}$/);
  assert.equal((await b.ask({ t: 'join', code: 'NOPE' }, E)).code, 'noroom');
  const jb = await b.ask({ t: 'join', code: ja.code.toLowerCase(), name: 'B' }, J);
  await a.ask({ t: 'ready', on: true }, m => m.t === 'roster' && m.members[0].ready);
  b.send({ t: 'state', s: { phase: 'turn', fake: 1 } });
  const act = await (() => { const p = a.next(m => m.t === 'act'); b.send({ t: 'act', m: { a: 'pull' } }); return p; })();
  assert.equal(act.from, jb.id); assert.ok(!a.log.some(m => m.t === 'state'), 'a guest must not be able to send state');
  const got = b.next(m => m.t === 'state'); a.send({ t: 'state', s: { phase: 'turn' } }); await got;
  assert.equal((await w.ask({ t: 'join', code: ja.code }, J)).kind, 'watcher');
  const rtc = a.next(m => m.t === 'rtc'); b.send({ t: 'rtc', to: ja.id, d: { sdp: 'x' } });
  assert.deepEqual(await rtc, { t: 'rtc', from: jb.id, d: { sdp: 'x' } }); assert.ok(!w.log.some(m => m.t === 'rtc'), 'voice set-up is private to the pair');
  const hand = b.next(m => m.t === 'host'); a.ws.close(); assert.equal((await hand).state.phase, 'turn');
  const a2 = await C.open(); assert.equal((await a2.ask({ t: 'resume', code: ja.code, token: ja.token }, J)).id, ja.id);
  assert.equal((await w.ask({ t: 'resume', code: ja.code, token: 'x' }, E)).code, 'expired');
  const gone = b.next(m => m.t === 'roster' && !m.members.some(x => x.id === ja.id), 5000); a2.ws.close(); await gone;
  b.ws.close(); w.ws.close();
});
test('files: game yes, private no', async () => {
  const g = p => fetch(`http://127.0.0.1:${PORT}${p}`).then(r => r.status);
  assert.equal(await g('/src/rules.js'), 200); assert.equal(await g('/cylinder-vr/src/rules.js'), 200);
  for (const p of ['/server/server.py', '/package.json', '/src/%2e%2e/package.json', '/../../etc/passwd', '/tests/rules.test.mjs']) assert.equal(await g(p), 404, p);
});
