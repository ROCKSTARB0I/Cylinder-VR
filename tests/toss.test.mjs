import test from 'node:test'; import assert from 'node:assert';
import { letGo } from '../src/toss.js'; import { Vector3, Quaternion } from '../vendor/three.module.js';
test('a dropped gun comes to rest flat on the table, every time', () => {
  const table = { y: .765, r: .74 }; let long = 0, slow = 0, hits = 0;
  for (let n = 0; n < 300; n++) { const a = n * .7, q = new Quaternion().setFromAxisAngle(new Vector3(Math.sin(n), Math.cos(n * 3), Math.sin(n * 2)).normalize(), n), at = new Vector3(Math.sin(a) * .95, 1.25, Math.cos(a) * .95), spot = new Vector3(Math.sin(a + .5) * .4, 0, Math.cos(a + .5) * .4), t0 = performance.now(), x = letGo(at, q, spot, new Vector3(Math.sin(a), 0, Math.cos(a)), table);
    slow = Math.max(slow, performance.now() - t0); assert.ok(x.on, 'off the table ' + n); assert.ok(x.flat, 'not flat ' + n); const e = x.p[x.p.length - 1]; assert.ok(Math.abs(e.y - table.y - .0195) < .012, 'height ' + e.y); long = Math.max(long, x.long); hits += x.hits.length; assert.ok(x.hits.length > 1); }
  assert.ok(long < 3); console.log('longest', long.toFixed(2), 's, hits', (hits / 300).toFixed(1), 'slowest', slow.toFixed(1), 'ms');
});
