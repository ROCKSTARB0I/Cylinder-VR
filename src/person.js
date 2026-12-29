// Loads a cast member and brings them to life in a chair: breathing, blinking, looking about, reaching, flinching, dying.
import * as THREE from 'three';
import { who } from './cast.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), files = new Map();
const T = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, C = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
// Small reader for our own .glb files (made by tools/build_cast.py)
async function read(id) {
  const ab = await (await fetch(new URL(`../assets/cast/${id}.glb`, import.meta.url))).arrayBuffer(), dv = new DataView(ab), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, n))), base = 28 + n;
  const raw = (vi, off, type, len) => { const b = j.bufferViews[vi], A = C[type], s = base + (b.byteOffset || 0) + (off || 0); return new A(ab.slice(s, s + len * A.BYTES_PER_ELEMENT)); };
  const acc = i => { const a = j.accessors[i], k = T[a.type], out = a.bufferView === undefined ? new C[a.componentType](a.count * k) : raw(a.bufferView, a.byteOffset, a.componentType, a.count * k);
    if (a.sparse) { const s = a.sparse, ix = raw(s.indices.bufferView, s.indices.byteOffset, s.indices.componentType, s.count), vv = raw(s.values.bufferView, s.values.byteOffset, a.componentType, s.count * k); ix.forEach((t, q) => { for (let c = 0; c < k; c++) out[t * k + c] = vv[q * k + c]; }); } return new THREE.BufferAttribute(out, k, a.componentType === 5121 && k === 4 && false); };
  const tex = await Promise.all((j.textures || []).map(async t => { const im = j.images[t.extensions?.EXT_texture_webp?.source ?? t.source], b = j.bufferViews[im.bufferView]; const bmp = await createImageBitmap(new Blob([new Uint8Array(ab, base + (b.byteOffset || 0), b.byteLength)], { type: im.mimeType }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const x = new THREE.Texture(bmp); x.flipY = false; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; x.needsUpdate = true; return x; }));
  const mats = j.materials.map(m => { const p = m.pbrMetallicRoughness, o = { map: tex[p.baseColorTexture?.index] || null, roughness: p.roughnessFactor ?? 1, metalness: 0, side: THREE.FrontSide }; if (o.map) o.map.colorSpace = THREE.SRGBColorSpace; if (m.normalTexture) o.normalMap = tex[m.normalTexture.index];
    if (/Hair/.test(m.name)) Object.assign(o, { alphaTest: .42, side: THREE.DoubleSide }); if (/Brows|Lashes/.test(m.name)) Object.assign(o, { transparent: true, alphaTest: .08, depthWrite: false, side: THREE.DoubleSide }); if (/Clothes|Shoes|Under/.test(m.name)) o.side = THREE.DoubleSide; if (/Eyes/.test(m.name)) o.alphaTest = .3;
    const r = new THREE.MeshStandardMaterial(o); r.name = m.name; return r; });
  const skinNames = j.skins[0].joints.map(i => j.nodes[i].name);
  // Pull skin that is under clothes in a little, so it can never poke through them
  const tuck = g => { const P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight; for (let i = 0; i < P.count; i++) { let k = 0; for (let c = 0; c < 4; c++) if (/^(spine|pelvis|thigh|calf|Root|breast)/i.test(skinNames[J.array[i * 4 + c]])) k += W.array[i * 4 + c]; k *= .013; P.setXYZ(i, P.getX(i) - N.getX(i) * k, P.getY(i) - N.getY(i) * k, P.getZ(i) - N.getZ(i) * k); } };
  const geos = j.meshes.map(m => { const p = m.primitives[0], g = new THREE.BufferGeometry(); for (const [a, b] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['TEXCOORD_0', 'uv'], ['JOINTS_0', 'skinIndex'], ['WEIGHTS_0', 'skinWeight']]) g.setAttribute(b, acc(p.attributes[a])); g.setIndex(acc(p.indices)); if (p.targets) { g.morphTargetsRelative = true; g.morphAttributes.position = p.targets.map(t => acc(t.POSITION)); } if (/^Body/.test(mats[p.material].name) || /^Body/.test(m.name || '')) tuck(g); return { g, mat: mats[p.material], names: m.extras?.targetNames }; });
  return { j, geos, inv: acc(j.skins[0].inverseBindMatrices).array };
}
export const load = id => { if (!files.has(id)) files.set(id, read(id).catch(e => { files.delete(id); throw e; })); return files.get(id); };

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a1 = V(), a2 = V(), a3 = V();
const wq = (o, q) => { o.matrixWorld.decompose(a3, q, new THREE.Vector3()); return q; };
function turn(b, dq) { const p = wq(b.parent, new THREE.Quaternion()); b.quaternion.premultiply(p.clone().invert().multiply(dq).multiply(p)); b.updateMatrixWorld(true); }          // rotate a bone by a world-space rotation
function point(b, child, dir) { a1.setFromMatrixPosition(b.matrixWorld); a2.setFromMatrixPosition(child.matrixWorld).sub(a1).normalize(); turn(b, q1.setFromUnitVectors(a2, dir)); }
function reach(up, lo, end, target, pole) {                                                 // two-bone arm: shoulder, elbow, hand
  const s = V().setFromMatrixPosition(up.matrixWorld), e = V().setFromMatrixPosition(lo.matrixWorld), h = V().setFromMatrixPosition(end.matrixWorld), l1 = s.distanceTo(e), l2 = e.distanceTo(h), d = target.clone().sub(s), L = Math.min(d.length(), (l1 + l2) * .995); d.normalize();
  const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), el = s.clone().addScaledVector(d, l1 * c).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
  point(up, lo, el.clone().sub(s).normalize()); a1.setFromMatrixPosition(lo.matrixWorld); point(lo, end, s.addScaledVector(d, L).sub(a1).normalize());
}
export class Person {
  static async make(look) { const d = await load(who(look).id); return new Person(d, look); }
  constructor(d, look) {
    this.look = look; const g = this.group = new THREE.Group(), nodes = d.j.nodes, skin = d.j.skins[0], joint = new Set(skin.joints), objs = nodes.map((n, i) => { const o = joint.has(i) ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
    nodes.forEach((n, i) => n.children?.forEach(c => nodes[c].mesh === undefined && objs[i].add(objs[c]))); d.j.scenes[0].nodes.forEach(i => g.add(objs[i]));
    this.b = Object.fromEntries(skin.joints.map(i => [nodes[i].name, objs[i]])); g.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(skin.joints.map(i => objs[i]), skin.joints.map((_, k) => new THREE.Matrix4().fromArray(d.inv, k * 16)));
    this.meshes = nodes.filter(n => n.mesh !== undefined).map(n => { const q = d.geos[n.mesh], m = new THREE.SkinnedMesh(q.g, q.mat); m.name = n.name; m.frustumCulled = false; m.castShadow = !/Eyes|Lashes|Brows|Teeth|Under|Tongue/.test(n.name); m.receiveShadow = true; if (q.names) { m.morphTargetInfluences = q.names.map(() => 0); this.face = m; this.morph = Object.fromEntries(q.names.map((x, i) => [x, i])); } g.add(m); m.bind(sk, new THREE.Matrix4()); return m; });
    this.rest = Object.values(this.b).map(b => [b, b.quaternion.clone(), b.position.clone()]); this.hipY = V().setFromMatrixPosition(this.b.pelvis.matrixWorld).y;
    this.t = Math.random() * 50; this.blink = 2; this.gaze = V(0, 1, .6); this.want = this.gaze.clone(); this.next = 0; this.fear = 0; this.talk = 0; this.flinch = 0; this.dead = 0; this.alive = true; this.grab = 0; this.hands = null; this.head = null; this.kick = V(); this.lift = 0; this.nod = 0; this.shift = V(); this.sv = V(); this.handAt = [null, null]; this.hold = {}; this.tense = 0; this.follow = null; this.sway = [0, 1, 2, 3, 4, 5].map(() => Math.random() * 99); this.act = null; this.actAt = 3 + Math.random() * 8; this.style = [Math.random(), Math.random()];
  }
  headPos(v = V()) { return v.setFromMatrixPosition(this.b.head.matrixWorld).add(a1.set(0, .075, 0)); }
  die(dir) { this.alive = false; this.dead = 1e-4; this.kick.copy(dir); this.fall = Math.random() < .7 ? 1 : -1; }
  revive() { this.alive = true; this.dead = 0; }
  // Point a hand: F = the way the fingers go, U = from little finger to index finger. Both in world space.
  aimHand(s, F, U) {
    const B = this.b, h = B['hand_' + s]; point(h, B['middle_01_' + s], F.clone().normalize()); const f = a1.setFromMatrixPosition(h.matrixWorld).clone(), ax = V().setFromMatrixPosition(B['middle_01_' + s].matrixWorld).sub(f).normalize();
    const cur = V().setFromMatrixPosition(B['index_01_' + s].matrixWorld).sub(V().setFromMatrixPosition(B['pinky_01_' + s].matrixWorld)), a = cur.addScaledVector(ax, -cur.dot(ax)).normalize(), b = U.clone().addScaledVector(ax, -U.dot(ax)).normalize();
    // share the twist with the forearm, the way a real wrist does
    let ang = Math.atan2(V().crossVectors(a, b).dot(ax), a.dot(b)); const lo = B['lowerarm_' + s], la = V().setFromMatrixPosition(h.matrixWorld).sub(V().setFromMatrixPosition(lo.matrixWorld)).normalize(), k = Math.max(-1.1, Math.min(1.1, ang * .5)); const keep = wq(h, new THREE.Quaternion()); turn(lo, q1.setFromAxisAngle(la, k)); const now = wq(h, new THREE.Quaternion()); turn(h, keep.multiply(now.invert())); turn(h, q1.setFromAxisAngle(ax, ang));
  }
  curl(s, idx, rest, thumb) {
    const B = this.b, k = s === 'r' ? 1 : -1, ax = () => V().setFromMatrixPosition(B['index_01_' + s].matrixWorld).sub(V().setFromMatrixPosition(B['pinky_01_' + s].matrixWorld)).normalize().multiplyScalar(k);
    ['index', 'middle', 'ring', 'pinky'].forEach((f, i) => { const c = (i ? rest * (1 + i * .05) : idx), A = ax(); for (const n of [1, 2, 3]) turn(B[`${f}_0${n}_${s}`], q2.setFromAxisAngle(A, c * [0, .95, 1.25, .8][n])); });
    if (B['thumb_02_' + s]) { const f = V().setFromMatrixPosition(B['middle_01_' + s].matrixWorld).sub(V().setFromMatrixPosition(B['hand_' + s].matrixWorld)).normalize(); turn(B['thumb_01_' + s], q2.setFromAxisAngle(f, -k * thumb * .35)); for (const n of [2, 3]) turn(B[`thumb_0${n}_${s}`], q2.setFromAxisAngle(ax().multiplyScalar(k).cross(f).normalize(), -thumb * .55)); }
  }
  // seat space: +z is toward the table, y is up from the floor.
  // hold: {r:{p,f,u,c:[index,rest,thumb]}, l:{…}} world-space hand targets; anything not given rests on the table
  update(dt, { target = null, hold = {}, tense = 0, still = false } = {}) {
    const t = this.t += dt, B = this.b, g = this.group; for (const [b, q, p] of this.rest) { b.quaternion.copy(q); b.position.copy(p); }
    const D = this.dead ? (this.dead += dt) : 0, ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), snap = D ? Math.exp(-D * 5) * Math.min(1, D * 30) : 0, slump = D ? ease((D - .22) / .75) : 0, settle = slump * Math.exp(-Math.max(0, D - .95) * 5) * Math.sin(Math.max(0, D - .95) * 18) * .05, N = (i, sp) => { const x = this.sway[i] + t * sp; return (Math.sin(x) + Math.sin(x * 2.17 + 1.3) * .5 + Math.sin(x * .43 + 4) * .8) / 2.3; }, twitch = D > 1.2 && D < 9 ? Math.max(0, Math.sin(D * 23) * Math.sin(D * 3.1) - .55) * Math.exp(-(D - 1.2) * .35) : 0;
    // posture: now and then people shift their weight, lean in or sit back. A spring makes the body carry on a little past the mark.
    if (this.alive && !still && (this.actAt -= dt) < 0) { this.actAt = 5 + Math.random() * 9 / (1 + this.fear); this.want2 = V((Math.random() - .5) * .16, (Math.random() - .4) * .16, (Math.random() - .5) * .22); if (Math.random() < .4 && !hold.r && !hold.l) this.act = { k: Math.random() < .5 ? 'face' : 'rub', s: Math.random() < .5 ? 'l' : 'r', t: 0, L: 2.2 + Math.random() * 1.4 }; }
    if (this.want2) { this.sv.addScaledVector(a1.copy(this.want2).sub(this.shift), dt * 26).multiplyScalar(Math.exp(-dt * 7)); this.shift.addScaledVector(this.sv, dt); }
    B.Root.position.y += .52 + this.lift - this.hipY; g.updateMatrixWorld(true); const W = wq(g, new THREE.Quaternion()), dir = (x, y, z) => V(x, y, z).applyQuaternion(W).normalize(), X = dir(1, 0, 0), Y = dir(0, 1, 0), Z = dir(0, 0, 1), fo = this.follow, sh = fo ? (this.fs ??= V()).lerp(a2.set(-fo.x / .42, fo.z / .5 - (still ? .09 : 0), 0), still ? 1 : 1 - Math.exp(-dt * 14)).clone() : still ? V(0, -.09, 0) : this.shift;
    const R = (b, ax, a) => turn(b, q2.setFromAxisAngle(ax, a)), rate = 1.35 + this.fear * 2.2; this.bp = (this.bp || 0) + dt * rate; const bs = Math.sin(this.bp), breath = this.alive ? (bs > 0 ? bs ** .8 : -((-bs) ** 1.3)) * (.011 + this.fear * .017) : 0;
    const lean = this.alive ? .13 + (still ? 0 : this.style[0] * .08 + N(0, .21) * .018 - this.flinch * .2) + sh.y + tense * .05 : .12 - snap * .5 + slump * (this.fall > 0 ? .98 : -.42) + settle + twitch * .03;
    R(B.spine_01, X, lean * .4); R(B.spine_02, X, lean * .35 - breath); R(B.spine_03, X, lean * .3 + breath * .7); R(B.spine_01, Z, sh.x * .6); R(B.spine_03, Z, -sh.x * .45 + (still ? 0 : N(1, .17) * .012)); R(B.spine_02, Y, sh.z * .5); if (D) R(B.spine_02, Z, slump * .16 * (this.style[1] - .5) * 3 + twitch * .04);
    for (const s of ['l', 'r']) R(B['clavicle_' + s], Z, (s === 'l' ? 1 : -1) * (this.alive ? this.fear * .09 + breath * .8 + this.flinch * .22 + tense * .07 : -slump * .1));
    const goal = {};
    for (const [s, k] of [['l', 1], ['r', -1]]) {
      const i = s === 'l' ? 0 : 1, tap = !still && this.fear > .3 ? Math.max(0, Math.sin(t * 17 + k)) * (this.fear - .3) * .02 * (N(5, .5) > .1 ? 1 : 0) : 0;
      point(B['thigh_' + s], B['calf_' + s], dir(k * .2, -.09 - this.lift * .8, 1)); point(B['calf_' + s], B['foot_' + s], dir(k * .05, -1, -.12 + this.style[1] * .25)); point(B['foot_' + s], B['ball_' + s], dir(k * .15, -.32 + tap * 6, 1));
      // where this hand wants to be
      let G = { p: g.localToWorld(V(k * (.19 + this.style[0] * .05) + sh.z * .2 + N(2 + i, .19) * .012, .795, .43 + sh.y * .25 + N(4 - i, .23) * .012)), f: dir(-k * (.34 + this.style[1] * .3), -.03, 1), u: X.clone().multiplyScalar(-k), c: [.16 + this.fear * .3, .24 + this.fear * .35, .2] };
      const A = this.act; if (A && A.s === s && this.alive) { const w = ease(Math.min(1, A.t / .6)) * ease(Math.min(1, (A.L - A.t) / .6)); const to = A.k === 'face' ? { p: this.headPos(V()).add(dir(k * .035, -.115, .115).multiplyScalar(.165)), f: dir(-k * .55, .75, -.25), u: dir(-k * .2, .2, 1) } : { p: g.localToWorld(V(-k * .06, .83, .47 + Math.sin(A.t * 9) * .012)), f: dir(-k, -.02, .55), u: dir(0, .25, 1).applyAxisAngle(Y, 0) }; G.p.lerp(to.p, w); G.f.lerp(to.f, w); G.u.lerp(to.u, w); G.c = G.c.map((c, n) => c + ((n ? .55 : .4) - c) * w); }
      const own = hold[s]; if (own && this.alive) G = { p: own.p.clone(), f: own.f.clone(), u: own.u.clone(), c: own.c || [.4, .5, .3], own: true, snap: own.snap };
      if (D) { const f = this.fall > 0; G.p = g.localToWorld(f ? V(k * .36, .79, .5) : V(k * .31, .44, .02)); G.p.y += twitch * .05; G.f = f ? dir(-k * .2, -.05, 1) : dir(0, -1, .1); G.u = f ? X.clone().multiplyScalar(-k) : Z.clone(); G.c = [.35, .42 + twitch, .3]; }
      else if (!own && this.flinch > .02) { G.p.lerp(g.localToWorld(V(k * .15, 1.2 + this.lift, .3)), Math.min(1, this.flinch * 1.1)); G.f.lerp(dir(-k * .4, .9, .2), this.flinch); G.u.lerp(dir(-k * .3, .3, -1), this.flinch); G.c = [.2, .25, .2]; }
      if (!still && this.alive) { const tr = this.fear * .0022 + tense * .0028; G.p.add(a1.set(Math.sin(t * 61 + i) * tr, Math.sin(t * 53 + i * 2) * tr, Math.sin(t * 67) * tr)); }
      // hands have weight: they speed up, arc and slow down instead of jumping
      const H = this.handAt[i] ??= { p: G.p.clone(), v: V(), f: G.f.clone(), u: G.u.clone(), c: [...G.c] };
      if (G.snap) { H.p.copy(G.p); H.v.set(0, 0, 0); H.f.copy(G.f); H.u.copy(G.u); H.c = [...G.c]; } else { const st = D ? 60 : this.flinch > .1 && !own ? 260 : own ? 120 : 46, far = H.p.distanceTo(G.p), n = Math.max(1, Math.ceil(dt / .012)), q = dt / n; for (let z = 0; z < n; z++) { a2.copy(G.p).sub(H.p).multiplyScalar(st).addScaledVector(H.v, -2 * Math.sqrt(st) * .92); if (far > .12 && !D) a2.y += Math.min(3.2, far * 7); H.v.addScaledVector(a2, q); H.p.addScaledVector(H.v, q); } const e = 1 - Math.exp(-dt * (own ? 11 : 7)); H.f.lerp(G.f, e).normalize(); H.u.lerp(G.u, e).normalize(); H.c = H.c.map((c, z) => c + (G.c[z] - c) * e); }
      goal[s] = H;
      reach(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], H.p, dir(k * .8, -.75, -.4)); this.aimHand(s, H.f, H.u); this.curl(s, H.c[0], H.c[1], H.c[2]); }
    if (this.act && (this.act.t += dt) > this.act.L) this.act = null;
    // eyes move first, then the head follows, and the chest a little after that
    if (this.alive) { if (t > this.next) { this.next = t + .7 + Math.random() * 2.6; const r = Math.random(); this.want.copy(target && r < .74 ? target : g.localToWorld(V((Math.random() - .5) * 1.5, r < .85 ? .8 : 1.15, 1))); if (Math.random() < .3) this.blink = Math.min(this.blink, .02); } this.gaze.lerp(this.want, 1 - Math.exp(-dt * 24)); this.hg ??= this.gaze.clone(); this.hv ??= V(); this.hv.addScaledVector(a1.copy(this.gaze).sub(this.hg), dt * 42).multiplyScalar(Math.exp(-dt * 10.5)); this.hg.addScaledVector(this.hv, dt);
      const h = this.headPos(V()); if (this.head) { this.hd ??= this.head.clone(); this.hd.lerp(this.head, 1 - Math.exp(-dt * 16)).normalize(); } const d = this.head ? this.hd.clone().applyQuaternion(W) : this.hg.clone().sub(h).normalize(), f = Z.clone().lerp(d, this.head ? .97 : .8).normalize(); if (this.flinch > .02) f.add(X.clone().multiplyScalar(.7 * this.flinch * (this.style[1] > .5 ? 1 : -1))).normalize(); q1.setFromUnitVectors(Z, f); const qh = q1.clone(); turn(B.spine_03, new THREE.Quaternion().slerp(qh, still ? 0 : .1)); turn(B.neck_01, new THREE.Quaternion().slerp(qh, .38)); turn(B.head, new THREE.Quaternion().slerp(qh, .52)); R(B.head, Z, still ? 0 : N(3, .19) * .05 - sh.x * .5); R(B.head, X, this.talk * .05 * Math.sin(t * 6.3) + (still ? 0 : N(1, .4) * .015) - this.nod); if (!this.head || still) R(B.neck_01, X, -lean * .55); }
    else { const k = this.kick, ax = V(k.z, 0, -k.x).normalize(); turn(B.neck_01, q1.setFromAxisAngle(ax, snap * 1.1)); turn(B.head, q1.setFromAxisAngle(ax, snap * .8)); R(B.neck_01, X, slump * (this.fall > 0 ? .25 : -.75)); R(B.head, Z, slump * (this.style[1] > .5 ? .7 : -.7) + twitch * .12); }
    this.flinch *= Math.exp(-dt * 1.7); if ((this.blink -= dt) < -.14) this.blink = Math.random() < .15 ? .12 : 1.1 + Math.random() * 3.6 / (1 + this.fear);
    // the mouth opens fast on each syllable and closes softer, so voice chat reads as speech
    this.jaw = (this.jaw || 0) + (this.talk - (this.jaw || 0)) * (1 - Math.exp(-dt * (this.talk > (this.jaw || 0) ? 34 : 15)));
    const m = this.face.morphTargetInfluences, S = (n, v) => { m[this.morph[n]] = v; }; S('blink', this.alive ? Math.max(tense > .6 ? (tense - .6) * 1.6 : 0, this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0) * (1 - this.flinch) : slump * .45); S('jaw', this.alive ? Math.min(.85, this.jaw * .85 + this.fear * .05 * (1 + Math.sin(this.bp)) + this.flinch * .3) : .16 + slump * .3); S('fear', this.alive ? Math.min(1, this.fear * 1.1) * (1 - this.flinch) : 0); S('flinch', this.alive ? Math.min(1, this.flinch * 1.2 + Math.max(0, tense - .5) * .7) : 0); S('smirk', Math.min(1, (this.smirk || 0) + (this.alive ? this.jaw * .18 * Math.max(0, Math.sin(t * 9)) : 0)));
    for (const q of this.meshes) if (/Teeth|Tongue/.test(q.name)) q.visible = !this.headless && (this.dead > 0 || this.jaw > .08 || this.fear > .3); else if (/Shoes/.test(q.name)) q.visible = !Person.light; if (this.headless) B.head.scale.setScalar(.0001); g.updateMatrixWorld(true);
  }
}
