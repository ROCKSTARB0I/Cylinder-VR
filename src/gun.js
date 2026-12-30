// The revolver. No machinery: it goes where a hand puts it. Hammer, trigger and cylinder are linked like a real double action.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), AX = -.0118, STEP = Math.PI / 3, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
// The gun as a solid the fingers can feel: distance to its surface, in its own space (metres)
const ST = [[-20, -46, -52, 6.4], [-25, -40.5, -52.6, 10.4], [-32, -35.2, -53.8, 13.4], [-41, -32.6, -55.6, 15], [-52, -34.4, -58.6, 15.1], [-64, -38.4, -61.8, 14.7], [-76, -40.6, -65, 14.9], [-88, -41, -68.6, 16], [-97, -40.6, -71.8, 16.9], [-104, -46, -69.6, 13]], box = (p, x, y0, y1, z0, z1) => { const a = Math.abs(p.x) - x, b = Math.max(y0 - p.y, p.y - y1), c = Math.max(z0 - p.z, p.z - z1); return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)); };
const LOOP = [[12, -40], [14.5, -47], [11, -58], [2, -65], [-12, -66], [-24, -61], [-31, -52], [-33, -45]];
export function gunShape(m) {
  const p = V(m.x * 1000, m.y * 1000, m.z * 1000), y = clamp(p.y, -104, -20); let i = 0; while (i < ST.length - 2 && y < ST[i + 1][0]) i++; const a = ST[i], b = ST[i + 1], t = (y - a[0]) / (b[0] - a[0]), f = a[1] + (b[1] - a[1]) * t, k = a[2] + (b[2] - a[2]) * t, w = a[3] + (b[3] - a[3]) * t, c = (f + k) / 2, h = Math.max(6, (f - k) / 2), n = (Math.abs(p.x / w) ** 2.35 + Math.abs((p.z - c) / h) ** 2.35) ** (1 / 2.35), g = (n - 1) * Math.hypot(p.x, p.z - c) / Math.max(n, .01), dy = Math.abs(p.y - y);
  let d = dy ? Math.hypot(Math.max(0, g), dy) : g; d = Math.min(d, box(p, 7.7, -42, 14, -30, 42), box(p, 7.7, -45, -4, -51, -28), box(p, 5, 4, 15, -56, -30)); const rr = Math.hypot(p.x, p.y + 11.8) - 18.7, zz = Math.abs(p.z + 7) - 28; d = Math.min(d, Math.max(rr, zz) < 0 ? Math.max(rr, zz) : Math.hypot(Math.max(0, rr), Math.max(0, zz)));
  for (let q = 0; q < LOOP.length - 1; q++) { const [z0, y0] = LOOP[q], [z1, y1] = LOOP[q + 1], u = clamp(((p.z - z0) * (z1 - z0) + (p.y - y0) * (y1 - y0)) / ((z1 - z0) ** 2 + (y1 - y0) ** 2)); d = Math.min(d, Math.hypot(Math.max(0, Math.abs(p.x) - 4), p.z - z0 - (z1 - z0) * u, p.y - y0 - (y1 - y0) * u) - 1.8); } return d / 1000;
}
// how a palm goes on: the line of the grip, the height of the middle knuckle, the hollow under the hammer the web presses into,
// and what the trigger finger and thumb reach for (n = 1 when the trigger is all the way back)
export const SEAT = { u: V(0, .965, .262), mid: -.0705, back: V(0, -.0235, -.0535), yaw: .2, deep: .37 };
export const gripAim = (s, n) => { const k = s === 'r' ? 1 : -1; return { index: V(k * .001, -.0465, n ? -.0135 : -.0045), thumb: V(k * .0165, -.036, -.034) }; };
export const GRIP = V(0, -.058, -.052), MUZZLE = V(0, 0, .144);
const steel = { blue: [0x59626f, .3, 1], worn: [0x55575b, .3, 1], brass: [0xb98236, .24, 1], lead: [0x5f5a55, .55, .8], wood: [0x3a170a, .46, 0], dark: [0x040404, 1, 0] };
function material(name) {
  const [c, r, m] = steel[name], M = new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, specularIntensity: name === 'wood' ? .5 : 1 }); M.name = name;
  M.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wear;varying vec3 vP;varying vec2 vWr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position*1000.;vWr=wear.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec2 vWr;
      float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float ao=vWr.x,big=vn(vP*.16),mid=vn(vP*.8),fine=vn(vP*4.);
        ${name === 'wood' ? `float al=dot(vP.yz,vec2(.985,.17)),ac=dot(vP.yz,vec2(-.17,.985)),wv=ac*.32+vP.x*.12+vn(vec3(vP.x*.05,al*.035,ac*.09))*7.;float fig=.5+.5*sin(wv*2.1),gr=smoothstep(.15,.95,fig)*.7+.3*vn(vec3(vP.x*2.,al*.12,ac*2.4)),por=smoothstep(.72,.86,vn(vec3(vP.x*6.,al*.5,ac*6.5)));
          diffuseColor.rgb*=mix(vec3(.38,.32,.28),vec3(1.5,1.32,1.1),gr);diffuseColor.rgb*=1.-por*.45;roughnessFactor+=por*.18;
          vec2 dc=vec2(al+63.,ac+38.)/vec2(21.,9.5);float dm=abs(dc.x)+abs(dc.y),zone=(1.-smoothstep(.97,1.,dm))*step(8.,abs(vP.x)),line=smoothstep(.97,1.,dm)*(1.-smoothstep(1.06,1.09,dm))*step(8.,abs(vP.x));vec2 q=vec2(al*.55+ac,al*.55-ac)/1.5,cz=abs(fract(q)-.5);float pk=min(cz.x,cz.y);
          diffuseColor.rgb*=mix(1.,.34+1.5*pk,zone)*(1.-line*.55);roughnessFactor+=zone*.2;`
      : name === 'dark' ? '' : `float edge=smoothstep(.72,1.,vWr.y+(mid-.5)*.3)*ao,scr=smoothstep(.9,.94,vn(vec3(vP.y*3.+vP.x,vP.z*.14,vP.x*3.)))*smoothstep(.5,.75,big);
          ${name === 'blue' ? 'diffuseColor.rgb*=.86+.28*big;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.24,.25),clamp(edge*.18+scr*.12,0.,1.));' : 'diffuseColor.rgb*=.9+.2*mid;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.44,.38),smoothstep(.7,.25,ao)*.6);'}
          roughnessFactor=clamp(roughnessFactor+(big-.5)*.09+(fine-.5)*.05+scr*.1+(1.-ao)*.25,.14,1.);`}
        diffuseColor.rgb*=mix(.25,1.,smoothstep(0.,.75,ao));`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=mix(.08,1.,ao);reflectedLight.indirectDiffuse*=ao;'); };
  M.customProgramCacheKey = () => 'gun' + name; return M;
}
export class Gun {
  static async load(env) {
    const ab = await (await fetch(new URL('../assets/gun.bin', import.meta.url))).arrayBuffer(), n = new DataView(ab).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), base = 4 + n, mats = {}, P = {};
    for (const i of info) { const g = new THREE.BufferGeometry(), at = (T, o, c) => new T(ab.slice(base + o, base + o + c * T.BYTES_PER_ELEMENT)); g.setAttribute('position', new THREE.BufferAttribute(at(Float32Array, i.pos, i.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, i.nor, i.n * 4), 4, true)); g.setAttribute('wear', new THREE.BufferAttribute(at(Uint8Array, i.col, i.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(at(i.wide ? Uint32Array : Uint16Array, i.idx, i.i), 1));
      const m = mats[i.mat] ??= Object.assign(material(i.mat), { envMap: env, envMapIntensity: i.mat === 'wood' ? .55 : i.mat === 'blue' ? 3.6 : 2.3 }); (P[i.part] ??= []).push(new THREE.Mesh(g, m)); }
    return new Gun(P);
  }
  constructor(P) {
    const G = (parts, pivot = V()) => { const g = new THREE.Group(); g.position.copy(pivot); for (const m of parts) { m.position.sub(pivot); m.castShadow = m.receiveShadow = true; g.add(m); } return g; };
    const g = this.group = new THREE.Group(); g.add(...P.frame); P.frame.forEach(m => { m.castShadow = m.receiveShadow = true; });
    this.trigger = G(P.trigger, V(0, -.036, -.016)); this.hammer = G(P.hammer, V(0, -.018, -.035)); this.crane = G(P.crane, V(0, -.038, 0)); g.add(this.trigger, this.hammer, this.crane);
    this.cyl = G(P.cyl, V(0, AX, 0)); this.cyl.position.set(0, AX + .038, 0); this.crane.add(this.cyl);
    this.bores = Array.from({ length: 6 }, (_, i) => { const a = i * STEP, b = new THREE.Object3D(); b.position.set(.0118 * Math.sin(a), .0118 * Math.cos(a), 0); this.cyl.add(b); return b; });
    this.round = new THREE.Group(); for (const m of [...P.case, ...P.slug]) { m.castShadow = true; this.round.add(m); } this.slug = P.slug[0]; this.brass = P.case; this.chamber = -1; this.in = 0; this.extra = []; this.filled = new Set();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.copy(MUZZLE); g.add(this.muzzle);
    const art = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d')); return new THREE.CanvasTexture(c); }, glow = (x, X, Y, R, cs) => { const q = x.createRadialGradient(X, Y, 0, X, Y, R); cs.forEach((s, i) => q.addColorStop(i / (cs.length - 1), s)); x.fillStyle = q; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); };
    const hot = (map, w, h, k = 1) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: 2 }));
    const star = art(256, 256, x => { x.globalCompositeOperation = 'lighter'; glow(x, 128, 128, 120, ['rgba(255,210,130,.85)', 'rgba(255,120,30,.28)', 'rgba(120,30,0,.06)', 'rgba(0,0,0,0)']); x.translate(128, 128); for (let i = 0; i < 17; i++) { const L = 46 + Math.random() * 78, w = 5 + Math.random() * 13; x.rotate(.37 + Math.random() * .1); const q = x.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,240,200,.9)'); q.addColorStop(.35, 'rgba(255,170,60,.5)'); q.addColorStop(1, 'rgba(180,40,0,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(0, -w / 2); x.quadraticCurveTo(L * .5, -w * .5, L, 0); x.quadraticCurveTo(L * .5, w * .5, 0, w / 2); x.fill(); } x.setTransform(1, 0, 0, 1, 0, 0); glow(x, 128, 128, 30, ['#fff', 'rgba(255,240,200,.9)', 'rgba(255,200,110,0)']); });
    const jet = art(256, 128, x => { x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const u = Math.random() ** .8, r = (1 - u) * 13 + 5 + Math.sin(u * 3.1) * 20; glow(x, 16 + u * 200, 64 + (Math.random() - .5) * r * 1.3, r, u < .3 ? ['rgba(255,250,230,.55)', 'rgba(255,190,90,.2)', 'rgba(0,0,0,0)'] : ['rgba(255,170,70,.34)', 'rgba(230,80,15,.13)', 'rgba(0,0,0,0)']); } });
    this.flash = new THREE.Group(); this.star = hot(star, .3, .3, 1.7); this.jets = [0, 1].map(i => { const m = hot(jet, .24, .115, 1.6); m.rotation.set(i ? Math.PI / 2 : 0, -Math.PI / 2, 0, 'YXZ'); m.position.z = .105; return m; }); this.gaps = [-1, 1].map(s => { const m = hot(jet, .085, .05, 1.3); m.rotation.y = s > 0 ? 0 : Math.PI; m.position.set(s * .052, -.004, -.107); return m; });
    this.flash.add(this.star, ...this.jets, ...this.gaps); this.flash.visible = false; this.light = new THREE.PointLight(0xffb35c, 0, 6, 1.6); this.muzzle.add(this.flash, this.light);
    const haze = art(64, 64, x => glow(x, 32, 32, 32, ['rgba(255,255,255,.55)', 'rgba(255,255,255,.22)', 'rgba(255,255,255,0)'])); this.smoke = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haze, color: 0x8b847b, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; return { s, v: V(), a: 9, L: 1 }; });
    Object.assign(this, { open: 0, wantOpen: 0, spin: 0, ang: 0, pull: 0, fell: 9, ft: 9, rec: 0, click: -1 }); this.tip = V(); this.slugAt = V();
  }
  // more than one round: the earlier ones stay where they were put, the last one is the one that slides home
  put(i, last) { if (this.filled.has(i)) return; this.filled.add(i); if (last) { this.seat(i); return; } const c = new THREE.Group(); for (const m of this.round.children) c.add(m.clone()); this.bores[i].add(c); this.extra.push(c); }
  seat(i) { if (i < 0) { for (const c of this.extra) c.removeFromParent(); this.extra.length = 0; this.filled.clear(); } if (i === this.chamber) return; this.chamber = i; if (i >= 0) { this.bores[i].add(this.round); this.round.position.set(0, 0, -.03); this.round.quaternion.identity(); this.in = 0; this.slug.visible = true; } else this.round.removeFromParent(); }
  // squeeze 0..1: the trigger comes back, the hammer rises, the cylinder turns to the next chamber and locks just before it falls
  squeeze(x) { this.pull = clamp(x); }
  drop() { this.fell = 0; this.pull = 0; this.ang += STEP; }                                   // the hammer falls
  // shows the flash and smoke to the graphics card once while loading, so the first shot doesn't stutter
  warm(on) { if (on) this._was = this.group.visible; this.group.visible = on || this._was; this.flash.visible = on; for (const m of this.smoke) { if (on && !m.s.parent) this.group.parent?.add(m.s); m.s.visible = on; } }
  fire() {
    this.ft = 0; this.rec = 1; this.star.scale.setScalar(.85 + Math.random() * .4); this.turnBy = Math.random() * 6; for (const m of this.jets) m.scale.set(.85 + Math.random() * .4, (.8 + Math.random() * .5) * (Math.random() < .5 ? -1 : 1), 1);
    const p = this.muzzle.getWorldPosition(V()), z = V(0, 0, 1).transformDirection(this.group.matrixWorld); this.smoke.forEach((m, i) => { if (!m.s.parent) this.group.parent?.add(m.s); m.a = 0; m.L = .9 + Math.random() * 1.5; m.s.position.copy(p).addScaledVector(z, i * .004); m.v.copy(z).multiplyScalar(.15 + Math.random() * 1.5).add(V((Math.random() - .5) * .5, Math.random() * .35, (Math.random() - .5) * .5)); m.s.visible = true; });
  }
  flick(v) { this.spin = v; }
  update(dt, cam) {
    const O = this.open; this.open += (this.wantOpen - this.open) * (1 - Math.exp(-dt * 12)); this.spin *= Math.exp(-dt * 1.35); if (Math.abs(this.spin) < .7) this.spin = 0; this.ang += this.spin * dt;
    if (!this.spin) this.ang += (Math.round(this.ang / STEP) * STEP - this.ang) * (1 - Math.exp(-dt * 15)); const p = this.pull, k = p < .2 ? 0 : (p - .2) / .68;
    this.crane.rotation.z = -this.open * 1.66; this.cyl.rotation.z = this.ang + clamp(k) * STEP; const tick = Math.floor(this.cyl.rotation.z / STEP); this.ticked = tick !== this.lastTick && this.spin !== 0; this.lastTick = tick;
    this.hammer.rotation.x = -clamp((p - .06) / .9) * .62; this.trigger.rotation.x = clamp(p) * .3; this.fell += dt; this.rec *= Math.exp(-dt * 8);
    if (this.chamber >= 0 && this.in < 1) { this.in = Math.min(1, this.in + dt * 4.5); this.round.position.z = -.03 * (1 - this.in) ** 2; }
    const lit = this.ft; this.ft += dt; this.flash.visible = lit < .05; if (this.flash.visible) { if (cam) { this.star.lookAt(cam); this.star.rotateZ(this.turnBy); } const k = lit < .02 ? 1 : 1 - (lit - .02) / .04; for (const m of this.flash.children) m.material.opacity = k; } this.light.intensity = Math.max(0, 1 - lit / .085) ** 1.5 * 30;
    for (const m of this.smoke) if (m.s.visible) { m.a += dt; const u = m.a / m.L; if (u >= 1) { m.s.visible = false; continue; } m.v.multiplyScalar(Math.exp(-dt * 4.2)); m.v.y += dt * .16; m.s.position.addScaledVector(m.v, dt); m.s.scale.setScalar(.03 + .3 * Math.sqrt(u)); m.s.material.opacity = .3 * (1 - u) ** 1.6 * Math.min(1, u * 14); }
  }
}
