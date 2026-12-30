// The revolver leaving a hand: worked out in full as the hammer falls, then played back, so it always comes to rest on the table and never stutters.
// It is a rigid body: a few points on its outline touch the wood, each with bounce and friction. Only the maths of three.js is used.
import { Vector3, Quaternion } from '../vendor/three.module.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), H = 1 / 480, KEEP = 4, G = 9.81, I = V(.0046, .0042, .0013), HALF = .0195;
export const CENTRE = V(0, -.032, .03);                                                       // where it balances, in the gun's own space
const SPOTS = [[0, .009, .144], [0, -.012, .144], [0, .016, .05], [0, -.03, .1], [0, .02, -.045], [0, -.062, .0], [0, -.115, -.075], [0, -.1, -.04], [HALF, -.013, .03], [HALF, -.013, -.018], [-HALF, -.013, .03], [-HALF, -.013, -.018], [HALF, -.005, .14], [-HALF, -.005, .14], [HALF, -.1, -.062], [-HALF, -.1, -.062]].map(p => V(...p).sub(CENTRE));
// at, q: the gun now. v, w: how it leaves. table: { y, r }. Returns { p[], q[], hits[], long, flat, on }
export function toss(at, q0, v, w, table) {
  const q = q0.clone(), p = CENTRE.clone().applyQuaternion(q).add(at), P = [], Q = [], hits = [], r = V(), a = V(), b = V(), n = V(0, 1, 0), t = V(), qi = new Quaternion(), dq = new Quaternion(); v = v.clone(); w = w.clone(); let still = 0, last = -1, ground = table.y;
  const inv = x => { x.applyQuaternion(qi); x.set(x.x / I.x, x.y / I.y, x.z / I.z); return x.applyQuaternion(q); };
  const push = (dir, j) => { v.addScaledVector(dir, j); w.add(inv(a.crossVectors(r, dir)).multiplyScalar(j)); }, soft = dir => 1 + b.copy(inv(a.crossVectors(r, dir))).cross(r).dot(dir);
  const keep = () => { P.push(p.clone().sub(a.copy(CENTRE).applyQuaternion(q))); Q.push(q.clone()); };
  for (let k = 0; k < 480 * 3.2; k++) {
    if (k % KEEP === 0) keep();
    v.y -= G * H; p.addScaledVector(v, H); const s = w.length(); if (s > 1e-6) q.premultiply(dq.setFromAxisAngle(a.copy(w).divideScalar(s), s * H)).normalize(); qi.copy(q).invert(); let touch = 0;
    for (const c of SPOTS) {
      r.copy(c).applyQuaternion(q); const x = p.x + r.x, y = p.y + r.y, z = p.z + r.z, top = Math.hypot(x, z) < table.r && y > table.y - .05 ? table.y : 0, deep = top - y; if (deep < 0) continue; touch++; ground = top;
      const u = t.crossVectors(w, r).add(v).clone(), vn = u.y;
      if (vn < 0) { if (vn < -.22 && k * H - last > .045) { hits.push({ t: k * H, v: -vn, p: V(x, top, z), floor: !top }); last = k * H; } const j = -(1 + (vn < -.35 ? .3 : 0)) * vn / soft(n); push(n, j); u.y = 0; const sl = u.length(); if (sl > 1e-4) { const d = u.multiplyScalar(-1 / sl); push(d, Math.min(.34 * j + .0009, sl / soft(d))); } }
      p.y += deep * .16;
    }
    if (touch) { v.multiplyScalar(Math.exp(-H * 1.2)); w.multiplyScalar(Math.exp(-H * 5)); }
    const down = Math.abs(a.set(1, 0, 0).applyQuaternion(q).y) > .99 && p.y - ground < .03 && Math.hypot(v.x, v.z) < .05 && w.lengthSq() < .5; still = down ? still + H : 0; if (still > .1) { keep(); break; }
  }
  const side = V(1, 0, 0).applyQuaternion(q), end = P[P.length - 1];
  return { p: P, q: Q, hits, long: (P.length - 1) * KEEP * H, flat: Math.abs(side.y) > .985 && still > .1, on: Math.hypot(p.x, p.z) < table.r - .13 && end.y > table.y };
}
// A few honest throws at a spot, keeping the first that lands well. `rand` 0..1
export function letGo(at, q, spot, kick, table, rand = Math.random) {
  let best = null; const R = (a, b) => a + rand() * (b - a);
  for (let i = 0; i < 14; i++) {
    const up = R(.55, 1.25), T = (up + Math.sqrt(up * up + 2 * G * Math.max(.05, at.y - table.y - .03))) / G, to = V(spot.x + R(-.07, .07), 0, spot.z + R(-.07, .07)), v = V((to.x - at.x) / T, up, (to.z - at.z) / T).multiplyScalar(1), X = V(1, 0, 0).applyQuaternion(q), Z = V(0, 0, 1).applyQuaternion(q);
    v.addScaledVector(kick, R(.1, .35)); v.y = up; const w = X.multiplyScalar(-R(7, 13)).addScaledVector(Z, R(-5, 5)).add(V(0, R(-4, 4), 0)), x = toss(at, q, v, w, table), score = (x.on ? 2 : 0) + (x.flat ? 1 : 0); if (!best || score > best.score) best = Object.assign(x, { score }); if (score === 3) break;
  }
  return best;
}
export function where(x, t, p, q) { const f = Math.min(x.p.length - 1.001, Math.max(0, t / (KEEP * H))), i = Math.floor(f), k = f - i; p.copy(x.p[i]).lerp(x.p[i + 1], k); q.copy(x.q[i]).slerp(x.q[i + 1], k); return t >= x.long; }
