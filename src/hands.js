// Real finger joints. Every knuckle bends about its own hinge, measured from the person's own skeleton,
// and a grip is found by closing the fingers until they touch the actual shape of the thing being held.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), F4 = ['index', 'middle', 'ring', 'pinky'], clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const RAD = { index: .0085, middle: .0088, ring: .0083, pinky: .0072, thumb: .0102 }, TIP = { index: .02, middle: .021, ring: .021, pinky: .018, thumb: .024 };
const LIM = [[-.3, .3], [-.3, 1.6], [0, 1.85], [0, 1.25]], LIMT = [[-.35, 1.25], [-.7, .75], [-.25, 1.05], [-.25, 1.3]], q0 = Q(), q1 = Q();
export class Hand {
  constructor(b, s) {                                                                       // called once, in the pose the model was built in
    this.s = s; this.hand = b['hand_' + s]; const at = n => V().setFromMatrixPosition(b[n + '_' + s].matrixWorld), k = s === 'r' ? -1 : 1, w = at('hand'), F = at('middle_01').sub(w).normalize(), U = at('index_01').sub(at('pinky_01')); U.addScaledVector(F, -U.dot(F)).normalize(); const N = V().crossVectors(F, U).multiplyScalar(k);      // N points out of the palm
    this.F = this.#local(F, this.hand); this.U = this.#local(U, this.hand); this.N = this.#local(N, this.hand); this.f = {}; this.len = at('middle_01').distanceTo(w); const palm = at('ring_01').lerp(w, .35).addScaledVector(N, .03);
    for (const f of [...F4, 'thumb']) { const B = [1, 2, 3].map(n => b[`${f}_0${n}_${s}`]), P = B.map(x => V().setFromMatrixPosition(x.matrixWorld)), J = B.map((x, i) => { const d = i < 2 ? P[i + 1].clone().sub(P[i]).normalize() : P[2].clone().sub(P[1]).normalize(); const to = f === 'thumb' ? palm.clone().sub(P[i]).normalize() : N; return { b: x, pos: x.position.clone(), rest: x.quaternion.clone(), ax: this.#local(V().crossVectors(d, to).normalize(), x.parent), d }; });
      if (f === 'thumb') { J[0].ax = this.#local(V().crossVectors(J[0].d, N).normalize(), J[0].b.parent); J[0].ax2 = this.#local(V().crossVectors(J[0].d, F).normalize(), J[0].b.parent); } else J[0].ax2 = this.#local(V().crossVectors(J[0].d, U).normalize(), J[0].b.parent);
      const end = B[2].worldToLocal(P[2].clone().addScaledVector(J[2].d, TIP[f])); this.f[f] = { J, end, r: RAD[f], chain: B[0].parent !== this.hand ? B[0].parent : null }; }
    this.now = Object.fromEntries(Object.keys(this.f).map(f => [f, [0, 0, 0, 0]])); this.solved = {};
  }
  #local(d, o) { return d.clone().applyQuaternion(o.getWorldQuaternion(Q()).invert()).normalize(); }
  #jq(j, a, a2, out) { out.setFromAxisAngle(j.ax, a); if (j.ax2) out.premultiply(q1.setFromAxisAngle(j.ax2, a2)); return out.multiply(j.rest); }
  set(f, a) { const J = this.f[f].J; this.#jq(J[0], a[1], a[0], J[0].b.quaternion); this.#jq(J[1], a[2], 0, J[1].b.quaternion); this.#jq(J[2], a[3], 0, J[2].b.quaternion); this.now[f] = a; }
  // the joints of one finger in hand space, for given angles
  #fk(f, a) { const { J, end } = this.f[f], q = Q(), p = V(), o = []; for (let i = 0; i < 3; i++) { p.add(V().copy(J[i].pos).applyQuaternion(q)); o.push(p.clone()); q.multiply(this.#jq(J[i], a[i + 1], i ? 0 : a[0], q0)); } o.push(p.clone().add(V().copy(end).applyQuaternion(q))); return o; }
  // c = [index, other fingers, thumb], 0 open … 1 fist. The joints share a bend the way tendons make them.
  static relaxed(c) { const o = {}; F4.forEach((f, i) => { const x = i ? c[1] * (1 + (i - 1) * .06) : c[0]; o[f] = [[.1, .02, -.05, -.13][i] * (1 - Math.min(1, x)), x * 1.12 - .04, x * 1.5 + .06, x * .85 + .05]; }); const t = c[2]; o.thumb = [.12 + t * .75, -.05 + t * .22, .06 + t * .5, .05 + t * .75]; return o; }
  // Find how this hand really holds a shape. sdf = distance to its surface in its own space; at = where the wrist sits in that space.
  solve(key, sdf, at, aim = {}) {
    if (this.solved[key]) return this.solved[key]; const F = at.f.clone().normalize(), U = at.u.clone().addScaledVector(F, -at.u.dot(F)).normalize(), fr = (f, u) => new THREE.Matrix4().makeBasis(f, u, V().crossVectors(f, u)), M = fr(F, U).multiply(fr(this.F, V().copy(this.U).addScaledVector(this.F, -this.U.dot(this.F)).normalize()).invert()).setPosition(at.p ?? at.m.clone().addScaledVector(F, -this.len)), out = {}; let total = 0;
    const palms = F4.flatMap(f => [.45, .75, 1].map(t => [V().copy(this.f[f].J[0].pos).multiplyScalar(t).applyMatrix4(M), t])); for (const [p, t] of palms) { const d = sdf(p) - .0125; total += d < 0 ? d * d * 40 : t > .6 ? d * d * 2 : 0; }
    for (const f of [...F4, 'thumb']) { const { r } = this.f[f], th = f === 'thumb', L = th ? LIMT : LIM, goal = aim[f];
      const cost = a => { const P = this.#fk(f, a).map(p => p.applyMatrix4(M)); let c = 0; for (let i = 0; i < 3; i++) for (const t of [.35, .7, 1]) { const d = sdf(V().lerpVectors(P[i], P[i + 1], t)) - r * (i === 2 && t === 1 ? .8 : 1); if (d < .0012) c += (d - .0012) ** 2 * 60; else if (!goal && i) c += Math.min(d, .05) ** 2 * .6; } if (goal) c += P[3].distanceToSquared(goal) * (th ? 1.2 : 3); c += ((a[2] * .62 - a[3]) ** 2 + a[0] ** 2 * (th ? .15 : 1)) * 2.5e-6; return c; };
      let best = null, bc = 9; for (const s of th ? [[.3, 0, .3, .3], [.8, .2, .4, .4], [.1, -.3, .2, .2]] : [[0, .3, .5, .3], [0, .8, 1, .6], [0, 1.1, 1.3, .8]]) { let a = [...s], c = cost(a); for (let st = .3; st > .004; st *= .6) for (let n = 0; n < 5; n++) { let mv = false; for (let i = 0; i < 4; i++) for (const g of [st, -st]) { const b = [...a]; b[i] = clamp(b[i] + g, ...L[i]); const x = cost(b); if (x < c) { a = b; c = x; mv = true; } } if (!mv) break; } if (c < bc) { bc = c; best = a; } }
      out[f] = best; total += bc; }
    out.cost = total; return this.solved[key] = out;
  }
  pose(c, g, w) { const o = Hand.relaxed(c); if (g && w > .001) for (const f in o) o[f] = o[f].map((x, i) => x + (g[f][i] - x) * w); for (const f in o) this.set(f, o[f]); this.hand.updateMatrixWorld(true); }
  // Fingers rest on a surface, they never sink into it
  above(y, over) { for (const f in this.f) { const { J, end, r } = this.f[f]; for (let n = 0; n < 3; n++) { const p3 = V().setFromMatrixPosition(J[2].b.matrixWorld), tip = J[2].b.localToWorld(end.clone()), low = tip.y < p3.y ? tip : p3; if (!over(low)) break; const d = y + r - low.y; if (d <= .0004) break; const p1 = V().setFromMatrixPosition(J[0].b.matrixWorld), l = Math.max(.03, low.distanceTo(p1)), ax = V().crossVectors(low.clone().sub(p1), V(0, 1, 0)); if (ax.lengthSq() < 1e-8) break; ax.normalize(); const pq = J[0].b.parent.getWorldQuaternion(Q()), dq = Q().setFromAxisAngle(ax, Math.min(.6, d / l * 1.05)); J[0].b.quaternion.premultiply(pq.clone().invert().multiply(dq).multiply(pq)); J[0].b.updateMatrixWorld(true); } } }
}
// Just the hands of a person, cut cleanly at the wrist and closed over
export function handsOnly(mesh) {
  const g = mesh.geometry, B = mesh.skeleton.bones, ok = B.map(b => /^(hand|index|middle|ring|pinky|thumb)_/.test(b.name)), J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = g.index.array, n = g.attributes.position.count, w = new Float32Array(n), id = [], P = g.attributes.position;
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) if (ok[J.getComponent(i, c)]) w[i] += W.getComponent(i, c); for (let i = 0; i < I.length; i += 3) if (w[I[i]] > .45 && w[I[i + 1]] > .45 && w[I[i + 2]] > .45) id.push(I[i], I[i + 1], I[i + 2]);
  // close the cut: weld by position, find the open edge at each wrist, fan it to its middle
  const key = i => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, E = new Map(); for (let i = 0; i < id.length; i += 3) for (let k = 0; k < 3; k++) { const a = id[i + k], b = id[i + (k + 1) % 3], r = key(b) + '|' + key(a), f = key(a) + '|' + key(b); if (E.has(r)) E.delete(r); else E.set(f, [a, b]); }
  const extra = {}; for (const s of [1, -1]) { const e = [...E.values()].filter(([a]) => Math.sign(P.getX(a)) === s && w[a] < .97); if (!e.length) continue; id.push(...e.flatMap(([a, b]) => [b, a, e[0][0]])); }
  const o = g.clone(); o.setIndex(id); const m = new THREE.SkinnedMesh(o, mesh.material); m.name = 'HandsOnly'; m.frustumCulled = false; m.bind(mesh.skeleton, mesh.bindMatrix); m.visible = false; return m;
}
