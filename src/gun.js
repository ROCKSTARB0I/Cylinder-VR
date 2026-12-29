// The revolver. No machinery: it goes where a hand puts it. Hammer, trigger and cylinder are linked like a real double action.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), AX = -.0118, STEP = Math.PI / 3, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const GRIP = V(0, -.058, -.052), MUZZLE = V(0, 0, .144);
const steel = { blue: [0x23262c, .3, 1], worn: [0x77787a, .34, 1], brass: [0xc08a3c, .27, 1], lead: [0x5f5a55, .55, .8], wood: [0x2c1108, .4, 0], dark: [0x040404, 1, 0] };
function material(name) {
  const [c, r, m] = steel[name], M = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); M.name = name;
  M.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wear;varying vec3 vP;varying vec2 vWr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position*1000.;vWr=wear.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec2 vWr;
      float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float ao=vWr.x,big=vn(vP*.16),mid=vn(vP*.8),fine=vn(vP*4.);
        ${name === 'wood' ? `float gr=vn(vec3(vP.x*.9,dot(vP.yz,vec2(.28,.96))*.9,dot(vP.yz,vec2(.96,-.28))*.05)),gf=vn(vec3(vP.x*5.,dot(vP.yz,vec2(.28,.96))*7.,dot(vP.yz,vec2(.96,-.28))*.25));diffuseColor.rgb*=mix(vec3(.42,.36,.32),vec3(1.75,1.55,1.3),gr*.75+gf*.25);
          vec2 q=vec2(dot(vP.yz,vec2(.9,.43)),dot(vP.yz,vec2(.43,-.9)))/1.35,cz=abs(fract(vec2(q.x+q.y,q.x-q.y)*.5)-.5);float zone=smoothstep(26.,24.,length((vP.yz-vec2(-70.,-55.))*vec2(1.,1.9)))*step(9.,abs(vP.x));float ck=smoothstep(.03,.12,min(cz.x,cz.y));diffuseColor.rgb*=mix(1.,.45+.62*ck,zone);roughnessFactor+=zone*.16-(1.-zone)*.08*mid;`
      : name === 'dark' ? '' : `float edge=smoothstep(.42,.95,vWr.y+(mid-.5)*.45+(fine-.5)*.2);vec3 sp=vec3(vP.x*.5+vP.y*.5,vP.y*1.3-vP.z*.12,vP.z*.05+vP.x);float scr=smoothstep(.83,.9,vn(sp*vec3(7.,7.,1.6)))*smoothstep(.45,.7,big);
          ${name === 'blue' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.4,.41),clamp(edge*.6+scr*.22+smoothstep(.62,.85,big*.6+mid*.4)*.1,0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.055,.03),smoothstep(.72,.35,ao)*smoothstep(.5,.75,mid)*.55);' : 'diffuseColor.rgb*=.78+.34*mid;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.4,.32,.26),smoothstep(.8,.3,ao)*.8);'}
          roughnessFactor=clamp(roughnessFactor+(mid-.5)*.2+(fine-.5)*.1+scr*.16-edge*.05+(1.-ao)*.35,.12,1.);`}
        diffuseColor.rgb*=mix(.25,1.,smoothstep(0.,.75,ao));`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=mix(.08,1.,ao);reflectedLight.indirectDiffuse*=ao;'); };
  M.customProgramCacheKey = () => 'gun' + name; return M;
}
export class Gun {
  static async load(env) {
    const ab = await (await fetch(new URL('../assets/gun.bin', import.meta.url))).arrayBuffer(), n = new DataView(ab).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), base = 4 + n, mats = {}, P = {};
    for (const i of info) { const g = new THREE.BufferGeometry(), at = (T, o, c) => new T(ab.slice(base + o, base + o + c * T.BYTES_PER_ELEMENT)); g.setAttribute('position', new THREE.BufferAttribute(at(Float32Array, i.pos, i.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, i.nor, i.n * 4), 4, true)); g.setAttribute('wear', new THREE.BufferAttribute(at(Uint8Array, i.col, i.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(at(i.wide ? Uint32Array : Uint16Array, i.idx, i.i), 1));
      const m = mats[i.mat] ??= Object.assign(material(i.mat), { envMap: env, envMapIntensity: i.mat === 'wood' ? .35 : 1.05 }); (P[i.part] ??= []).push(new THREE.Mesh(g, m)); }
    return new Gun(P);
  }
  constructor(P) {
    const G = (parts, pivot = V()) => { const g = new THREE.Group(); g.position.copy(pivot); for (const m of parts) { m.position.sub(pivot); m.castShadow = m.receiveShadow = true; g.add(m); } return g; };
    const g = this.group = new THREE.Group(); g.add(...P.frame); P.frame.forEach(m => { m.castShadow = m.receiveShadow = true; });
    this.trigger = G(P.trigger, V(0, -.036, -.016)); this.hammer = G(P.hammer, V(0, -.018, -.035)); this.crane = G(P.crane, V(0, -.038, 0)); g.add(this.trigger, this.hammer, this.crane);
    this.cyl = G(P.cyl, V(0, AX, 0)); this.cyl.position.set(0, AX + .038, 0); this.crane.add(this.cyl);
    this.bores = Array.from({ length: 6 }, (_, i) => { const a = i * STEP, b = new THREE.Object3D(); b.position.set(.0118 * Math.sin(a), .0118 * Math.cos(a), 0); this.cyl.add(b); return b; });
    this.round = new THREE.Group(); for (const m of [...P.case, ...P.slug]) { m.castShadow = true; this.round.add(m); } this.slug = P.slug[0]; this.chamber = -1; this.in = 0;
    this.muzzle = new THREE.Object3D(); this.muzzle.position.copy(MUZZLE); g.add(this.muzzle);
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 62); q.addColorStop(0, '#fff'); q.addColorStop(.2, '#ffe39a'); q.addColorStop(.5, 'rgba(255,120,30,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); x.translate(64, 64); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { x.rotate(.7); x.fillStyle = 'rgba(255,190,90,.35)'; x.fillRect(0, -2, 60, 4); }
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(.32, .32), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); this.flash.visible = false; this.light = new THREE.PointLight(0xffb35c, 0, 5, 1.6); this.muzzle.add(this.flash, this.light);
    Object.assign(this, { open: 0, wantOpen: 0, spin: 0, ang: 0, pull: 0, fell: 9, ft: 9, rec: 0, click: -1 }); this.tip = V(); this.slugAt = V();
  }
  seat(i) { if (i === this.chamber) return; this.chamber = i; if (i >= 0) { this.bores[i].add(this.round); this.round.position.set(0, 0, -.03); this.round.quaternion.identity(); this.in = 0; this.slug.visible = true; } else this.round.removeFromParent(); }
  // squeeze 0..1: the trigger comes back, the hammer rises, the cylinder turns to the next chamber and locks just before it falls
  squeeze(x) { this.pull = clamp(x); }
  drop() { this.fell = 0; this.pull = 0; this.ang += STEP; }                                   // the hammer falls
  fire() { this.ft = 0; this.rec = 1; this.flash.rotation.z = Math.random() * 6; }
  flick(v) { this.spin = v; }
  update(dt, cam) {
    const O = this.open; this.open += (this.wantOpen - this.open) * (1 - Math.exp(-dt * 12)); this.spin *= Math.exp(-dt * 1.35); if (Math.abs(this.spin) < .7) this.spin = 0; this.ang += this.spin * dt;
    if (!this.spin) this.ang += (Math.round(this.ang / STEP) * STEP - this.ang) * (1 - Math.exp(-dt * 15)); const p = this.pull, k = p < .2 ? 0 : (p - .2) / .68;
    this.crane.rotation.z = -this.open * 1.66; this.cyl.rotation.z = this.ang + clamp(k) * STEP; const tick = Math.floor(this.cyl.rotation.z / STEP); this.ticked = tick !== this.lastTick && this.spin !== 0; this.lastTick = tick;
    this.hammer.rotation.x = -clamp((p - .06) / .9) * .62; this.trigger.rotation.x = clamp(p) * .3; this.fell += dt; this.rec *= Math.exp(-dt * 8);
    if (this.chamber >= 0 && this.in < 1) { this.in = Math.min(1, this.in + dt * 4.5); this.round.position.z = -.03 * (1 - this.in) ** 2; }
    this.ft += dt; this.flash.visible = this.ft < .045; if (this.flash.visible && cam) this.flash.lookAt(cam); this.light.intensity = Math.max(0, 1 - this.ft / .07) * 34;
  }
}
