// Cylinder VR's own gore engine. Blood is a real layer with thickness: it lands, pools, runs down walls, drips off the table and dries.
// Wounds are cut into the body itself in the shader, so they stay with the skin however the body moves.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
// Shared vertices give smooth, wet-looking flesh instead of facets
const weld = g => { const P = g.attributes.position, m = new Map(), pos = [], idx = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 2e4)).join(); let j = m.get(k); if (j === undefined) { m.set(k, j = pos.length / 3); pos.push(P.getX(i), P.getY(i), P.getZ(i)); } idx.push(j); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return q; };
// Raw tissue: muscle fibres, fat, bone showing through, all under a film of blood
let noise = null; const tissue = (kind, o) => { const M = new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .1, ...o }); M.onBeforeCompile = s => { s.uniforms.hole = M.userData.hole ??= { value: V(9, 9, 9) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vT;uniform vec3 hole;${noise}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  ${kind === 'skull' ? `float hd=length((vT-hole)*vec3(.8,1.,1.))+(fbm(vT*70.)-.5)*.022;if(hd<.043)discard;float side=smoothstep(-.01,.03,dot(vT,normalize(hole)));float fib=vn(vec3(vT.x*260.,vT.y*42.,vT.z*260.)),big=fbm(vT*36.),fine=fbm(vT*190.);float bone=smoothstep(.6,.72,big+(diffuseColor.r-.35)*.3)*.75*(1.-smoothstep(.0,.02,.058-hd));vec3 mus=mix(vec3(.1,.004,.004),vec3(.33,.035,.026),fib*.7+fine*.3);mus=mix(mus,vec3(.55,.33,.13),smoothstep(.62,.72,fine)*.45);vec3 bn=diffuseColor.rgb*vec3(.72,.5,.38)*(.7+.4*fine);vec3 c=mix(mus,bn,bone);c=mix(c,vec3(.05,.001,.001),smoothstep(.5,.68,fbm(vT*vec3(60.,14.,60.)+4.))*.85);c=mix(c,vec3(.3,.2,.13),smoothstep(.051,.046,hd)*.8);diffuseColor.rgb=gl_FrontFacing?c:vec3(.03,.001,.001);roughnessFactor=mix(.2,.42,bone);normal=normalize(normal+(vec3(fib,fine,big)-.5)*mix(.75,.3,bone));`
  : kind === 'gib' ? `float f=length(vT),n=fbm(vT*2.4),m=fbm(vT*6.+3.);diffuseColor.rgb=mix(vec3(.1,.005,.005),mix(vec3(.36,.15,.13),vec3(.3,.06,.05),m),smoothstep(.62,.98,f));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.001,.001),smoothstep(.4,.62,n)*.9);normal=normalize(normal+(vec3(n,m,n)-.5)*.35);`
  : kind === 'brain' ? `float f=abs(sin(vT.x*7.+fbm(vT*3.)*9.)*sin(vT.y*8.+fbm(vT*3.3+5.)*9.));float n=fbm(vT*5.);diffuseColor.rgb=mix(vec3(.12,.008,.008),mix(vec3(.42,.17,.15),vec3(.3,.05,.045),n),smoothstep(.04,.42,f));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.001,.001),smoothstep(.52,.66,fbm(vT*2.3+9.)));normal=normalize(normal+(vec3(f,n,f)-.4)*.7);`
  : `float f=vn(vec3(vT.x*9.,vT.y*2.,vT.z*9.)),n=fbm(vT*4.);diffuseColor.rgb=mix(vec3(.07,.002,.002),vec3(.3,.028,.02),f*.6+n*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.31,.12),smoothstep(.6,.7,n)*.55);normal=normalize(normal+(vec3(f,n,f)-.5)*.8);`}`); }; M.customProgramCacheKey = () => 'tis' + kind; return M; };
const G = 9.81, DROPS = 1900, BITS = 300, CHUNKS = 90, MIST = 260, MAXW = 4;
const NOISE = `float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.1)*.28+vn(p*4.3)*.17;}
// separate round drops: how far inside the nearest one you are, 1 at its middle, below 0 outside. s is the spacing, m the biggest size, k how many
float drops(vec3 p,float s,float m,float k,float e){vec3 g=p/s,i=floor(g-.5);float o=-1.;for(int a=0;a<8;a++){vec3 c=i+vec3(a&1,(a>>1)&1,(a>>2)&1);if(h31(c+e)>k)continue;vec3 j=vec3(h31(c+e+3.),h31(c+e+17.),h31(c+e+31.));vec3 q=g-c-.25-.5*j;float r=m*(.3+.7*j.x*j.x);float l=length(q)/r;o=max(o,1.-l*(l<2.2?1.+1.1*(vn(g*3.2+j*9.)-.5)+.5*(vn(g*9.+j*5.)-.5):1.));}return o;}
// a thin run under some of them, straight down, with a bead at the end
float runs(vec3 p,float k,float e){vec3 z=vec3(.034,.12,.034),g=p/z,i=floor(g-.5);float o=-1.;for(int a=0;a<8;a++){vec3 c=i+vec3(a&1,(a>>1)&1,(a>>2)&1);float h=h31(c+e);if(h>k)continue;vec3 j=vec3(h31(c+e+5.),h31(c+e+13.),h31(c+e+29.));vec3 q=(g-c-vec3(.25+.5*j.x,.75,.25+.5*j.z))*z;q.x+=(vn(vec3(p.y*70.,j.xy*9.))-.5)*.004;float l=.02+.055*j.y,w=.0011+.0012*j.z,y=clamp(-q.y/l,0.,1.),b=w*(.75+.9*smoothstep(.8,1.,y)*step(-q.y,l+.002));o=max(o,1.-length(vec3(q.x,max(0.,abs(q.y+l*.5)-l*.5),q.z))/b);}return o;}
vec3 bloodCol(float t,float dry){vec3 c=mix(vec3(.21,.005,.004),vec3(.038,.0008,.001),smoothstep(.08,.8,t));return mix(c,vec3(.04,.008,.005),dry*.75);}`;

// The same patterns for a headset, which has to draw everything twice: fewer layers, plain round drops
const LITE = NOISE.replace(/float fbm\(.*\n/, 'float fbm(vec3 p){return vn(p)*.62+vn(p*2.3)*.38;}\n').replace(/l\*\(l<2\.2\?.*?:1\.\)/, 'l');
// ---- a flat surface that can hold blood
class Surface {
  constructor(o, u, v, w, h, res, wall) {
    Object.assign(this, { o, u, v, w, h, wall, n: V().crossVectors(u, v).normalize(), queue: [], dry: { value: 0 }, wetAt: -1 });
    const k = res / Math.max(w, h); this.rt = new THREE.WebGLRenderTarget(Math.round(w * k), Math.round(h * k), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rt.texture.anisotropy = 4;
  }
  uv(p) { const d = p.clone().sub(this.o); return [d.dot(this.u) / this.w, d.dot(this.v) / this.h]; }
  at(a, b) { return this.o.clone().addScaledVector(this.u, a * this.w).addScaledVector(this.v, b * this.h); }
}
// The raw side of a piece of torn skin: muscle fibre, yellow fat at the rim, dark clots. Fixed to the strip, so it never swims.
let rawT; function raw() {
  if (rawT) return rawT; const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 }), x = c.getContext('2d'); x.fillStyle = '#4a0906'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 900; i++) { const k = Math.random(), a = Math.random() * 128, b = Math.random() * 256; x.strokeStyle = `rgba(${60 + k * 120 | 0},${8 + k * 26 | 0},${6 + k * 18 | 0},.5)`; x.lineWidth = .6 + Math.random() * 1.6; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.random() * 8 - 4, b + 14, a + Math.random() * 8 - 4, b + 30); x.stroke(); }
  for (let i = 0; i < 240; i++) { const e = Math.random() ** 2 * 26, a = Math.random() < .5 ? e : 128 - e; x.fillStyle = `rgba(${170 + Math.random() * 40 | 0},${110 + Math.random() * 40 | 0},50,.4)`; x.beginPath(); x.arc(a, Math.random() * 256, 1 + Math.random() * 3.5, 0, 7); x.fill(); }
  for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(20,0,0,.4)'; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 256, 3 + Math.random() * 7, 2 + Math.random() * 5, 0, 0, 7); x.fill(); }
  rawT = new THREE.CanvasTexture(c); rawT.colorSpace = THREE.SRGBColorSpace; rawT.channel = 1; return rawT;
}
// a torn sliver of muscle: flat, uneven and tapering
function shred() { const g = new THREE.CapsuleGeometry(.0026, .032, 5, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / .019, k = (1 - .75 * t * t) * (1 + .4 * Math.sin(y * 420)); p.setXYZ(i, x * k * 1.5 + .0028 * Math.sin(y * 160), y, z * k * .5 + .0016 * Math.sin(y * 240 + 1)); } g.computeVertexNormals(); return g; }
// a piece of brain: rounded, with deep folds
function lobe(detail, torn = 0) { const q = new THREE.IcosahedronGeometry(1, detail), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = torn ? (.62 + .38 * Math.abs(Math.sin(v.x * 4.6 + Math.sin(v.y * 3.4) * 1.9) * Math.cos(v.z * 4.2 + Math.sin(v.x * 3) * 1.6)) ** .45) * (1 + .42 * Math.sin(v.x * 2.1 + 1) * Math.cos(v.y * 1.9 + v.z * 2.3)) : .8 + .2 * Math.abs(Math.sin(v.x * 9 + Math.sin(v.y * 7) * 2.2) * Math.cos(v.z * 8 + Math.sin(v.x * 6) * 2)) ** .5; p.setXYZ(i, v.x * k * (1 + .35 * torn), v.y * k, v.z * k * (1 - .15 * torn)); } return weld(q); }
export class Gore {
  constructor(scene, { light = false, onDrip = () => {}, onChunk = () => {} } = {}) {
    noise = light ? LITE : NOISE;
    Object.assign(this, { scene, onDrip, onChunk, surfaces: [], drops: [], bits: [], runs: [], pools: [], leaks: [], bodies: [], time: 0, light, detail: light ? .5 : 1, flaps: [], jobs: [], turn: 0 });
    // painter: draws blobs of blood into a surface's own texture
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pA = new THREE.InstancedBufferAttribute(new Float32Array(256 * 4), 4); this.pB = new THREE.InstancedBufferAttribute(new Float32Array(256 * 4), 4); g.setAttribute('a', this.pA); g.setAttribute('b', this.pB); this.pg = g;
    this.pm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { size: { value: new THREE.Vector2() } },
      vertexShader: `attribute vec4 a,b;uniform vec2 size;varying vec2 q;varying vec3 k;void main(){q=position.xy*1.5;k=b.xyz;float c=cos(b.w),s=sin(b.w);vec2 p=q*vec2(a.z*b.x,a.z);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);gl_Position=vec4((a.xy+p/size)*2.-1.,0,1);}`,
      fragmentShader: `varying vec2 q;varying vec3 k;${noise}
        void main(){if(k.z<0.){float r=length(q),e=.8+.5*(fbm(vec3(q*1.1,k.y))-.5)+.1*(vn(vec3(q*5.,k.y+4.))-.5),d=1.-smoothstep(e-.05,e+.015,r),t=d*(.62+.34*smoothstep(e,e*.45,r));gl_FragColor=vec4(t,t,t,1);return;}
        float a=atan(q.y,q.x),r=length(q),e=.72+.34*(fbm(vec3(cos(a),sin(a),k.y)*2.2)-.5)*2.*k.z+.22*k.z*pow(vn(vec3(cos(a),sin(a),k.y+9.)*6.),4.);
        float d=1.-smoothstep(e-.09,e+.02,r),t=d*(.42+.5*smoothstep(e,e*.2,r)+.16*smoothstep(e*.62,e*.9,r));
        vec2 c=floor(q*5.+k.y*7.);float sp=h31(vec3(c,k.y));vec2 f=fract(q*5.+k.y*7.)-.5;t=max(t,k.z*step(.86,sp)*step(r,1.4)*.55*(1.-smoothstep(.1,.32*sp,length(f))));
        gl_FragColor=vec4(t,t,t,1);}` });
    this.ps = new THREE.Scene(); const pm = new THREE.Mesh(g, this.pm); pm.frustumCulled = false; this.ps.add(pm); this.pc = new THREE.Camera();
    // flying blood
    const wet = new THREE.MeshPhysicalMaterial({ color: 0x3a0202, roughness: .1, clearcoat: 1, clearcoatRoughness: .05 });
    this.dm = new THREE.InstancedMesh(weld(new THREE.IcosahedronGeometry(1, light ? 0 : 1)), light ? new THREE.MeshStandardMaterial({ color: 0x3a0202, roughness: .12 }) : wet, DROPS);
    // flesh and bone
    const lump = new THREE.IcosahedronGeometry(1, light ? 1 : 2), P = lump.attributes.position; for (let i = 0; i < P.count; i++) { const p = V().fromBufferAttribute(P, i), k = .82 + .2 * Math.sin(p.x * 3.1 + p.y * 4.3) * Math.cos(p.z * 3.7 + p.x) + .07 * Math.sin(p.y * 9 + p.z * 8); P.setXYZ(i, p.x * k * 1.25, p.y * k * .72, p.z * k); } const lumpS = weld(lump);
    this.bm = new THREE.InstancedMesh(lumpS, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .26, clearcoat: .8, clearcoatRoughness: .2 }), BITS);
    // whole pieces of brain, folds and all
    this.cm = new THREE.InstancedMesh(lobe(light ? 2 : 6, 1), tissue('gib', {}), CHUNKS);
    // fine mist
    const mg = new THREE.BufferGeometry(); this.mp = new Float32Array(MIST * 3).fill(-99); this.ma = new Float32Array(MIST * 2); mg.setAttribute('position', new THREE.BufferAttribute(this.mp, 3)); mg.setAttribute('m', new THREE.BufferAttribute(this.ma, 2));
    this.mist = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 } }, vertexShader: `attribute vec2 m;varying float o;uniform float h;void main(){o=m.x;vec4 p=modelViewMatrix*vec4(position,1);gl_PointSize=min(${light ? '110.' : '220.'},m.y*h/-p.z);gl_Position=projectionMatrix*p;}`, fragmentShader: `varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.2,.004,.004,o*pow(max(0.,1.-d),1.6));}` }));
    this.mv = Array.from({ length: MIST }, () => ({ v: V(), t: 9, L: 1, s: .1 })); this.mi = 0;
    for (const m of [this.dm, this.bm, this.cm, this.mist]) { m.frustumCulled = false; scene.add(m); } this.dm.count = this.bm.count = this.cm.count = 0; this.bm.castShadow = this.cm.castShadow = !light;
    this.bm.setColorAt(0, new THREE.Color());
  }
  // Give a material a blood layer. o = corner, u/v = unit directions along the surface, w/h = size in metres
  addSurface(material, o, u, v, w, h, { res = 1024, wall = false, test = null } = {}) {
    const s = new Surface(o, u, v, w, h, this.light ? res / 2 : res, wall); s.test = test; this.surfaces.push(s);
    const old = material.onBeforeCompile;
    material.onBeforeCompile = (sh, r) => { old?.call(material, sh, r); Object.assign(sh.uniforms, { tB: { value: s.rt.texture }, bO: { value: o }, bU: { value: u }, bV: { value: v }, bS: { value: new THREE.Vector2(w, h) }, bDry: s.dry });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;').replace('#include <project_vertex>', '#include <project_vertex>\nvBW=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBW;uniform sampler2D tB;uniform vec3 bO,bU,bV;uniform vec2 bS;uniform float bDry;${noise}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {vec3 bd=vBW-bO;vec2 bu=vec2(dot(bd,bU),dot(bd,bV))/bS;vec3 bn=cross(bU,bV);if(abs(dot(bd,bn))<.02&&dot(normalize(inverseTransformDirection(normal,viewMatrix)),bn)>.5){float t=texture2D(tB,bu).r;if(t>.04){vec2 e=vec2(.0022)/bS;float gx=texture2D(tB,bu+vec2(e.x,0)).r-texture2D(tB,bu-vec2(e.x,0)).r,gy=texture2D(tB,bu+vec2(0,e.y)).r-texture2D(tB,bu-vec2(0,e.y)).r;
          float k=smoothstep(.08,.3,t),dr=bDry*(1.-.6*smoothstep(.5,.9,t));diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1),vec3(.7,.2,.17),smoothstep(.04,.2,t)),bloodCol(t,dr),k*.97);roughnessFactor=mix(roughnessFactor,mix(.07,.5,dr),k);metalnessFactor*=1.-k;
          normal=normalize(mix(normal,normalize((viewMatrix*vec4(bn,0.)).xyz-(viewMatrix*vec4(bU*gx+bV*gy,0.)).xyz*1.5),k));}}}`); };
    material.customProgramCacheKey = () => 'cylBlood'; material.needsUpdate = true; return s;
  }
  // Make a character woundable: every mesh of the body shares one set of wounds.
  addBody(root) {
    const b = { root, meshes: [], n: 0, u: { wP: { value: Array.from({ length: MAXW }, () => new THREE.Vector4(0, -99, 0, 0)) }, wD: { value: Array.from({ length: MAXW }, () => V(0, 0, 1)) }, wT: { value: Array(MAXW).fill(0) }, spA: { value: 0 }, spD: { value: V(0, 0, 1) }, cut: { value: new THREE.Vector4(0, 9, 0, 0) } }, bleed: [] };
    root.traverse(m => { if (!m.isSkinnedMesh) return; b.meshes.push(m); const name = m.name, skin = /^Body/.test(name), hard = /Eyes|Teeth/.test(name), hair = /Hair|Brows|Lashes/.test(name), cloth = hair || /Clothes|Shoes|Under/.test(name);
      const was = m.material.userData.look && m.material.onBeforeCompile, kind = m.material.userData.look || ''; m.material = m.material.clone(); m.material.onBeforeCompile = sh => { was && was(sh); Object.assign(sh.uniforms, b.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest,vRN;uniform vec4 wP[${MAXW}],cut;uniform vec3 wD[${MAXW}];`).replace('#include <begin_vertex>', `#include <begin_vertex>
          vRest=position;vRN=normal;if(cut.w>0.)transformed.x+=sign(position.x)*cut.w*smoothstep(cut.y-.01,cut.y+.12,position.y)*smoothstep(.0,.004,abs(position.x));for(int i=0;i<${MAXW};i++){float d=distance(position,wP[i].xyz)/max(wP[i].w,1e-4);if(d<1.){float k=1.-d*d;transformed+=wD[i]*wP[i].w*(${skin ? '.2' : hard ? '.3' : '.22'}*k*k-.16*smoothstep(1.,.75,d)*smoothstep(.5,.75,d));}}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest,vRN;uniform vec4 wP[${MAXW}],cut;uniform vec3 wD[${MAXW}];uniform float wT[${MAXW}],spA;uniform vec3 spD;${noise}`)
          .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\nfloat cx=9.;if(cut.z>0.){cx=abs(vRest.x)-cut.z*(.55+.9*fbm(vRest*vec3(20.,130.,130.)));if(vRest.y>cut.y&&cx<0.)discard;}\nfor(int i=0;i<${MAXW};i++){float dw=distance(vRest,wP[i].xyz);if(dw<wP[i].w*1.06&&dw<wP[i].w*(${skin ? 'wP[i].w<.03?.3:.5' : '.7'}+.35*fbm(vRest*90.)))discard;}`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(cut.z>0.){float ce=smoothstep(cut.y-.05,cut.y,vRest.y),cn=fbm(vRest*80.),cr=ce*smoothstep(.05,.0,cx+(cn-.5)*.05);if(cr>.02){vec3 cc=mix(bloodCol(.45+cn*.5,0.),vec3(.4,.03,.02),smoothstep(.007,.001,cx));diffuseColor.rgb=mix(diffuseColor.rgb,cc,min(1.,cr*1.6)*.97);roughnessFactor=mix(roughnessFactor,.13,cr);}}
          if(spA>0.){float fc=smoothstep(-.25,.7,dot(normalize(vRN),spD)),k=fc*spA;if(k>.01){${this.light ? 'float a=drops(vRest,.06,.26,k*k*.6,1.),b=drops(vRest,.0165,.3,k*.6,40.),m=max(a,b)' : `float a=drops(vRest,.07,.24,k*k*.55,1.),b=drops(vRest,.027,.26,k*.55,40.),c=drops(vRest,.0105,.3,k*.6,80.),m=max(max(a,b),max(c,runs(vRest,k*${cloth ? '.12' : '.4'},120.)))`},w=fbm(vRest*vec3(17.,11.,17.)+2.)+.22*fbm(vRest*90.)-1.02+.34*k*k;m=max(m,w*6.);
            ${cloth ? `float t=smoothstep(-.04,.22,m),h=smoothstep(-.55,.1,max(a,max(b,w*6.)))*.45;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.05,.04)+vec3(${hair ? '.012' : '.035'},.0008,.0008),max(h,t)*.95);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${hair ? '.028' : '.06'},.0015,.0015),t*(.45+.45*smoothstep(.0,.8,m)));${hair ? 'roughnessFactor=mix(roughnessFactor,.38,t);' : ''}`
            : `float t=smoothstep(.0,.16,m);diffuseColor.rgb=mix(diffuseColor.rgb,bloodCol(.42+.4*smoothstep(0.,.9,m),0.),t*.93);roughnessFactor=mix(roughnessFactor,.14,t);normal=normalize(normal+(normalize(normal+vec3(0.,.4,0.))-normal)*t*smoothstep(.5,.0,m)*.5);`}}}
          for(int i=0;i<${MAXW};i++){float r=wP[i].w;if(r<=0.)continue;vec3 q=vRest-wP[i].xyz;float d=length(q)/r;if(d>${this.light ? '2.4' : '8.'}&&(q.y>r||q.y<-.66||length(q.xz)>r*2.4+.03))continue;float n=.5,n2=.5;if(d<2.4){n=fbm(vRest*70.+float(i)*7.);n2=${this.light ? 'vn(vRest*230.)' : 'fbm(vRest*230.)'};}
            float ks=smoothstep(8.,1.2,d)*step(.02,r),spray=ks>.01?smoothstep(.0,.18,${this.light ? 'drops(vRest,.018,.32,ks*.75,9.)' : 'max(drops(vRest,.026,.3,ks*.75,9.),drops(vRest,.0095,.32,ks*.7,60.))'}):0.;
            float x=length(q.xz-wD[i].xz*dot(q.xz,wD[i].xz)*.4),lane=vn(vec3(vRest.x*85.+vn(vRest*30.)*1.6,float(i)*3.,vRest.z*85.)),len=wT[i]*(.1+.55*lane);float run=step(q.y,r*.6)*smoothstep(-len,-len+.03,q.y)*smoothstep(r*1.15+.012,r*.75,x+(.5-vn(vec3(q.x*160.,q.y*7.,q.z*160.)))*r*1.1);
            float t=max(max(spray*.55,run*.8),smoothstep(1.75,1.05,d+n*.5));if(t>.02){diffuseColor.rgb=mix(diffuseColor.rgb,bloodCol(t,0.),min(1.,t*1.5)*.96);roughnessFactor=mix(roughnessFactor,.13,min(1.,t*1.4));normal=normalize(normal+(n2-.5)*.35*t);}
            ${skin ? `float w=1.-smoothstep(.82,1.02,d+(n-.5)*.42);if(w>0.){float dp=1.-d;vec3 fl=mix(vec3(.62,.36,.17),vec3(.34,.028,.02),smoothstep(.06,.22,dp+(n2-.5)*.2));fl=mix(fl,vec3(.6,.5,.38),smoothstep(.62,.7,n)*smoothstep(.2,.4,dp)*(1.-smoothstep(.55,.7,dp)));fl=mix(fl,vec3(.05,.002,.002),smoothstep(.45,.9,dp+(n-.5)*.4));diffuseColor.rgb=mix(diffuseColor.rgb,fl,w);roughnessFactor=mix(roughnessFactor,.14,w);normal=normalize(normal+vec3(n-.5,n2-.5,0.)*1.5*w);}` : ''}}`); };
      m.material.customProgramCacheKey = () => 'cylBody' + kind + (skin ? 1 : hard ? 2 : hair ? 4 : cloth ? 3 : 0); });
    this.bodies.push(b); return b;
  }
  // Cut a wound at a world point. bone = the bone it belongs to, dir = the way the bullet travelled.
  wound(b, bone, point, dir, radius) {
    const m = b.meshes[0], i = m.skeleton.bones.indexOf(bone), M = m.skeleton.boneInverses[i].clone().invert().multiply(bone.matrixWorld.clone().invert()), k = b.n++ % MAXW;
    const p = point.clone().applyMatrix4(M), d = dir.clone().transformDirection(M); b.u.wP.value[k].set(p.x, p.y, p.z, radius); b.u.wD.value[k].copy(d); b.u.wT.value[k] = 0;
    b.bleed.push({ k, bone, local: bone.worldToLocal(point.clone()), t: 0, next: 0 });
  }
  heal(b) { b.n = 0; b.sawn = false; b.bleed = []; for (const p of b.u.wP.value) p.set(0, -99, 0, 0); b.u.wT.value.fill(0); b.u.spA.value = 0; b.u.cut.value.set(0, 9, 0, 0); for (const x of b.extra || []) { x.removeFromParent(); x.traverse(o => o.isInstancedMesh && o.dispose()); } b.extra = []; this.jobs = this.jobs.filter(j => j.b !== b); }
  // The whole hit: small hole in, the far side of the skull blown out, sheets of blood, brain and bone, then an artery that keeps going.
  // front = the way the face points. The blast takes the cheek, eye and jaw on the far side with it.
  hit(b, bone, entry, exit, dir, front = V(0, 0, 1)) {
    const back = dir.clone().negate(), mid = entry.clone().add(exit).multiplyScalar(.5), face = mid.clone().addScaledVector(front, .088).addScaledVector(dir, .034).add(V(0, -.03, 0));
    this.wound(b, bone, entry, dir, .019); this.wound(b, bone, exit, back, .058); this.wound(b, bone, face, front.clone().negate().addScaledVector(dir, -.45).normalize(), .068); this.wound(b, bone, exit.clone().addScaledVector(front, .05).add(V(0, -.012, 0)), back.clone().addScaledVector(front, -.5).normalize(), .05);
    const out = front.clone().multiplyScalar(.8).add(dir).normalize(); this.spray(face, out, 260, [1, 6.5], .6, [.0016, .005]);
    this.spray(exit, dir, 620, [2, 12], .4); this.spray(exit, dir, 330, [1, 5], .85, [.002, .006]); this.spray(exit, dir.clone().add(V(0, .9, 0)).normalize(), 220, [1.2, 4.4], .5, [.0016, .0046]); this.spray(entry, back, 150, [1, 5.5], .5);
    // most of what was in there leaves: some straight out behind the shot, some up at the ceiling, some across the table and everybody at it
    const way = i => i % 5 < 2 ? this.cone(dir, .75) : i % 5 === 2 ? this.cone(V(0, 1, 0).addScaledVector(dir, .5).normalize(), .8) : i % 5 === 3 ? this.cone(out, 1) : this.cone(V(R(-1, 1), R(.1, .9), R(-1, 1)).normalize(), .4);
    for (let i = 0; i < 130; i++) this.bit(exit, way(i).multiplyScalar(R(1.2, 8)), i % 4 === 0 ? 'bone' : i % 4 < 3 ? 'brain' : ''); for (let i = 0; i < 30; i++) this.chunk(exit.clone().addScaledVector(dir, .02), way(i).multiplyScalar(R(1.6, 7.5)), R() < .3 ? R(.02, .03) : R(.009, .019));
    for (let i = 0; i < 120; i++) this.puff(exit, this.cone(dir, .55).multiplyScalar(R(.3, 3.6)), R(.06, .2), R(.6, 2)); for (let i = 0; i < 24; i++) this.puff(entry, this.cone(back, .7).multiplyScalar(R(.3, 1.4)), R(.03, .08), R(.3, .8));
    // the big splat straight behind the shot, with streaks thrown outward from it
    const h = this.cast(exit, exit.clone().addScaledVector(dir, 7)); if (h) setTimeout(() => { for (let i = 0; i < 90; i++) { const a = R(6.283), r = (R() ** 1.7) * .62; this.paint(h.s, h.u + Math.cos(a) * r / h.s.w, h.v + Math.sin(a) * r / h.s.h, R(.012, .06) * (1 - r), 1 + r * 4, a, 1); } if (h.s.wall) for (let i = 0; i < 26; i++) this.runs.push({ s: h.s, a: h.u + R(-.34, .34) / h.s.w, b: h.v + R(-.25, .25) / h.s.h, r: R(.003, .0065), v: R(.05, .22), left: R(.2, 1.3), w: R(9) }); }, 60);
    // what is left inside is put in over the next few frames, behind the blast: the head has moved by then, so all of it is kept in the head's own space
    const inv = bone.matrixWorld.clone().invert(), lp = [exit, mid, face].map(p => p.clone().applyMatrix4(inv)), ld = [dir, front].map(d => d.clone().transformDirection(inv)), later = f => this.jobs.push({ b, f: () => { bone.updateWorldMatrix(true, false); const M = bone.matrixWorld; f(...lp.map(p => p.clone().applyMatrix4(M)), ...ld.map(d => d.clone().transformDirection(M))); } });
    later((e, m, f, d) => this.#stuff(b, bone, e, d)); later((e, m, f, d, w) => this.#skull(b, bone, m, w, d)); for (let k = 0; k < 6; k += 2) later((e, m, f, d, w) => this.#flaps(b, bone, f, e, w, d, k, k + 2));
    // anyone near the line of fire gets drenched
    for (const o of this.bodies) { if (o === b) { o.u.spA.value = Math.max(o.u.spA.value, .55); o.u.spD.value.set(0, .8, .6); continue; } const p = (o.meshes[0].skeleton.bones.find(x => x.name === 'head') || o.root).getWorldPosition(V()), to = p.clone().sub(exit), d = to.length(); to.normalize(); const k = Math.max(.12, to.dot(dir)) * Math.min(1, 1.15 / d); o.u.spD.value.copy(this.#rest(o, 'spine_03', to.negate())); o.u.spA.value = Math.min(1, o.u.spA.value + k * 1.15); }
  }
  // Where the skull sits inside this person's own head, measured from their skin in the standing pose
  #fit(b, bone) {
    if (b.fit) return b.fit; const m = b.meshes.find(m => /^Body/.test(m.name)) || b.meshes[0], bi = m.skeleton.bones.indexOf(bone), P = m.geometry.attributes.position, I = m.geometry.attributes.skinIndex, K = m.geometry.attributes.skinWeight, v = [];
    for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) === bi) w += K.getComponent(i, k); if (w > .6) v.push([P.getX(i), P.getY(i), P.getZ(i)]); }
    let top = -9; for (const p of v) top = Math.max(top, p[1]); let hw = 0, f = -9, k = 9; for (const [x, y, z] of v) if (y > top - .085 && y < top - .035) { hw = Math.max(hw, Math.abs(x)); f = Math.max(f, z); k = Math.min(k, z); }
    const s = V((hw - .009) / .069, .98, ((f - k) / 2 - .009) / .089), at = V(0, top - .011 - .101 * s.y, (f + k) / 2), inv = m.skeleton.boneInverses[bi]; const near = []; for (let i = 0; i < P.count; i++) if (P.getY(i) > top - .36) near.push(i); const N = m.geometry.attributes.normal, hp = new Float32Array(near.length * 6); near.forEach((i, k) => hp.set([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], k * 6)); return b.fit = { s, at, inv, hp, near, c: at.clone().applyMatrix4(inv) };
  }
  #parts() {
    this._parts ??= { brain: tissue('brain', {}), meat: tissue('meat', { side: THREE.DoubleSide }), skull: new THREE.MeshPhysicalMaterial({ color: 0x8f6f4c, roughness: .4, clearcoat: .8, side: THREE.DoubleSide }) };
    this._lobe ??= lobe(9);
  }
  // Everything in a group that shares a shape and a material becomes one draw
  #pack(g) {
    const sets = new Map(); for (const o of [...g.children]) { o.updateMatrix(); const k = o.geometry.uuid + o.material.uuid; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); g.remove(o); }
    for (const L of sets.values()) { const q = new THREE.InstancedMesh(L[0].geometry, L[0].material, L.length); L.forEach((o, i) => q.setMatrixAt(i, o.matrix)); q.castShadow = !this.light; q.frustumCulled = false; g.add(q); }
  }
  // Torn scalp, skull plates and brain, fixed to the head so they move with it
  #stuff(b, bone, at, dir) {
    this.#parts(); const G2 = new THREE.Group(), P = this._parts, geo = this.bm.geometry, side = V().crossVectors(dir, V(0, 1, 0)).normalize(), up = V().crossVectors(side, dir);
    const put = (g, m, p, s) => { const o = new THREE.Mesh(g, m); o.position.copy(p); o.scale.set(...s); o.quaternion.random(); o.castShadow = true; G2.add(o); return o; };
    for (let i = 0; i < 2; i++) put(this._lobe, P.brain, at.clone().addScaledVector(dir, -.058).addScaledVector(side, (i - .5) * .03).addScaledVector(up, .004 + i * .012), [.02, .015, .019]);   // only torn scraps are left deep inside
    put(geo, P.meat, at.clone().addScaledVector(dir, -.002).addScaledVector(up, -.028), [.01, .02, .009]);
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + R(-.2, .2), r = R(.038, .046), n = V().copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), sk = i % 3 === 0, o = put(geo, sk ? P.skull : P.meat, at.clone().addScaledVector(n, r).add(V(0, .012, 0)).addScaledVector(dir, R(-.024, -.012)), sk ? [R(.011, .017), .0026, R(.008, .013)] : [R(.007, .013), R(.004, .007), R(.008, .014)]); o.lookAt(o.position.clone().add(n).addScaledVector(dir, sk ? 1.4 : .5)); }
    this.#pack(G2); G2.updateMatrixWorld(true); this.scene.add(G2); bone.attach(G2); (b.extra ??= []).push(G2);
  }
  // What was under the face: skull with an empty eye socket, teeth, and shreds of muscle
  #skull(b, bone, mid, front, dir) {
    const P = this._parts, F = new THREE.Group(), fit = this.#fit(b, bone), far = Math.sign(dir.clone().transformDirection(fit.inv.clone().invert().multiply(bone.matrixWorld.clone().invert())).x) || 1;
    this._cran ??= (() => { const q = new THREE.SphereGeometry(1, 72, 56), p = q.attributes.position, col = new Float32Array(p.count * 3), G = (a, b2, x, y, sx, sy) => Math.exp(-(((x - a) / sx) ** 2) - ((y - b2) / sy) ** 2);
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = Math.max(0, z), sock = (G(.43, .02, x, y, .2, .19) + G(-.43, .02, x, y, .2, .19)) * f, nose = G(0, -.27, x, y, .105, .17) * f, cheek = (G(.62, -.26, x, y, .17, .1) + G(-.62, -.26, x, y, .17, .1)) * f, brow = G(0, .26, x, y, .7, .08) * f, hollow = (G(.6, -.62, x, y, .16, .2) + G(-.6, -.62, x, y, .16, .2)), k = 1 - sock * .36 - nose * .27 + cheek * .1 + brow * .06 - hollow * .2; x *= k * .069 * (y < -.3 ? 1 - (-.3 - y) * .42 : 1); y *= .101 * (z > 0 && y < 0 ? 1.06 : 1); z *= k * .089; p.setXYZ(i, x, y, z);
        const d = Math.min(1, sock * 1.5 + nose * 1.6 + hollow * .7), n = .75 + .25 * Math.sin(x * 900 + Math.sin(y * 700) * 2) * Math.sin(z * 800), red = Math.min(1, d + (n < .72 ? .55 : .12)); col.set([.62 * (1 - red) + .13 * red, .47 * (1 - red) + .008 * red, .31 * (1 - red) + .006 * red], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.computeVertexNormals(); return q; })();
    const M = b.skullM ??= tissue('skull', { vertexColors: true, side: THREE.DoubleSide }), put = (geo, m, x, y, z, s, rot) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(...s); if (rot) o.rotation.set(...rot); o.castShadow = true; F.add(o); return o; };
    (M.userData.hole ??= { value: V() }).value.set(far * .068, .028, -.004); put(this._cran, M, 0, 0, 0, [1, 1, 1]); const tooth = this._tooth ??= new THREE.CapsuleGeometry(.0032, .0052, 3, 8);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { if (R() < .17) continue; const a = (i - 5.5) * .235, y = r ? -.079 : -.062; put(tooth, P.skull, Math.sin(a) * .027, y + R(-.001, .001), .043 + Math.cos(a) * .031, [1, 1, .8], [R(-.12, .12), a, R(-.15, .15)]); }
    for (let i = 0; i < 16; i++) { const a = R(-.4, 1.35) * far, y = R(-.095, .045), z = Math.cos(a) * .082, x = Math.sin(a) * .062; put(this._strand ??= shred(), i % 4 ? P.meat : P.brain, x, y, z, [R(.7, 1.8), R(.6, 1.3), R(.5, 1)], [R(-.4, .4), a, R(-.9, .9)]); }
    // the eye on that side, out of its socket on the nerve
    const eye = new THREE.Group(); put(this._ball ??= new THREE.SphereGeometry(.0118, 24, 16), P.eye ??= new THREE.MeshPhysicalMaterial({ map: this.#eyeMap(), roughness: .08, clearcoat: 1 }), far * .036, -.034, .092, [1, 1, 1], [.7, far * .5 - 1.57, .2]); put(this._strand, P.meat, far * .034, -.014, .083, [.75, 1.15, .75], [.25, 0, far * .1]);
    this.#pack(F); F.position.copy(fit.at); F.scale.copy(fit.s); F.updateMatrix(); F.applyMatrix4(fit.inv); bone.add(F); b.extra.push(F);
  }
  #eyeMap() { const c = Object.assign(document.createElement('canvas'), { width: 256, height: 128 }), x = c.getContext('2d'); x.fillStyle = '#d9c9bb'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(150,20,14,${R(.15, .6)})`; x.lineWidth = R(.4, 1.6); let a = R(256), h = R() < .5 ? 0 : 128; x.beginPath(); x.moveTo(a, h); for (let k = 0; k < 6; k++) x.lineTo(a += R(-9, 9), h += (h > 64 ? -1 : 1) * R(2, 8)); x.stroke(); } const g = x.createRadialGradient(128, 64, 3, 128, 64, 17); g.addColorStop(0, '#050404'); g.addColorStop(.38, '#080605'); g.addColorStop(.42, '#5d4a35'); g.addColorStop(.9, '#2f2419'); g.addColorStop(1, 'rgba(60,40,30,0)'); x.fillStyle = g; x.beginPath(); x.arc(128, 64, 18, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // Loose skin: strips cut from the edge of the wound that hang, swing and drip. The outside is the person's own skin.
  #flaps(b, bone, face, exit, front, dir, from = 0, to = 6) {
    const skin = b.meshes.find(m => /^Body/.test(m.name)) || b.meshes[0], N = 12, W = 6, X = V().crossVectors(V(0, 1, 0), front).normalize(), far = Math.sign(X.dot(dir)) || 1;
    for (let f = from; f < to; f++) { const cheek = f < 4, c = cheek ? face : exit, a = cheek ? [2.5, 3.5, .5, 4.2][f] : [3.9, 5.2][f - 4], sx = cheek ? X : front, r = cheek ? .058 : .062, w = R(.011, .018), L = [.085, .062, .05, .07, .075, .055][f];
      const guess = c.clone().addScaledVector(sx, Math.cos(a) * r * (cheek ? far : 1)).add(V(0, Math.sin(a) * r, 0)).addScaledVector(cheek ? front : dir, cheek ? -.03 : -.02), E = this.#edge(b, skin, bone, guess), root = E.p; const side = V().crossVectors(V(0, 1, 0), cheek ? front.clone().addScaledVector(dir, .5) : dir).normalize();
      const g = new THREE.BufferGeometry(), n = (N + 1) * (W + 1), idx = [], uv = new Float32Array(n * 2), ed2 = Array.from({ length: (N + 1) * 2 }, () => R(-.0055, .0055)); for (let y = 0; y <= N; y++) for (let x = 0; x <= W; x++) { uv.set([E.uv[0] + (x / W - .5) * .016, E.uv[1] - y / N * .02], (y * (W + 1) + x) * 2); if (y < N && x < W) { const k = y * (W + 1) + x; idx.push(k, k + 1, k + W + 1, k + 1, k + W + 2, k + W + 1); } }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('uv1', new THREE.BufferAttribute(uv.map((_, i) => i % 2 ? Math.floor((i >> 1) / (W + 1)) / N : ((i >> 1) % (W + 1)) / W), 2)); { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = Math.floor(i / (W + 1)) / N, e = Math.abs((i % (W + 1)) / W * 2 - 1), k = y < .09 ? e ** 3 * .25 : Math.min(1, R(.05, .4) * Math.min(1, y * 4) + e ** 3 * .6 + y ** 3 * .5); c.set([1.05 - .72 * k, .92 * (1 - k) ** 1.6 + .02, .86 * (1 - k) ** 1.6 + .015], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } g.setIndex(idx); const mat = (o, s) => new THREE.MeshPhysicalMaterial({ roughness: .5, clearcoat: .12, clearcoatRoughness: .4, specularIntensity: .45, side: s, ...o }), mk = M => { const m = new THREE.Mesh(g, M); m.frustumCulled = false; m.castShadow = !this.light; this.scene.add(m); return m; };
      const F = { b, bone, g, N, W, w, L: L / N, ed2, out: E.n.clone().transformDirection(bone.matrixWorld.clone().invert()), root: bone.worldToLocal(root.clone()), side: side.transformDirection(bone.matrixWorld.clone().invert()), p: [], o: [], drip: 0, t: 0, m: [mk(b.flapM ??= mat({ map: skin.material.map, normalMap: skin.material.normalMap, vertexColors: true, roughness: .62 }, THREE.FrontSide)), mk(this._rawM ??= mat({ map: raw(), bumpMap: raw(), bumpScale: 2, roughness: .3, clearcoat: .5 }, THREE.BackSide))], hang: R(.75, 1) }; const go = dir.clone().addScaledVector(front, .7); for (let y = 0; y <= N; y++) { F.p.push(root.clone().addScaledVector(go, y * F.L)); F.o.push(F.p[y].clone().addScaledVector(go, -.018)); } this.flaps.push(F); }
  }
  #rest(b, name, d) { const m = b.meshes[0], i = m.skeleton.bones.findIndex(x => x.name === name); return i < 0 ? d : d.transformDirection(m.skeleton.boneInverses[i].clone().invert().multiply(m.skeleton.bones[i].matrixWorld.clone().invert())); }
  // Does the heavy work while the game loads: skull shapes, head measurements, and one of everything a hit needs. Those are drawn for a few real
  // frames far under the floor, so the graphics card has already met every one of them in the picture it is really drawing when somebody dies.
  prepare(bodies, more = []) {
    for (const b of bodies) this.#fit(b, b.meshes[0].skeleton.bones.find(x => x.name === 'head')); const b = bodies[0]; if (!b || this.den) return;
    const bone = b.meshes[0].skeleton.bones.find(x => x.name === 'head'), n = this.flaps.length, d = V(1, 0, 0), den = this.den = new THREE.Group(); bone.updateWorldMatrix(true, false); const c = bone.getWorldPosition(V()).add(V(0, .075, 0)), e = c.clone().addScaledVector(d, .074), f = c.clone().add(V(0, 0, .1));
    this.#stuff(b, bone, e, d); this.#skull(b, bone, c, V(0, 0, 1), d); this.#flaps(b, bone, f, e, V(0, 0, 1), d); for (const F of this.flaps.splice(n)) den.add(...F.m); den.add(...b.extra, ...more); b.extra = []; for (const m of b.meshes) if (/Teeth|Tongue/.test(m.name)) den.add(m.clone());      // teeth are only drawn once a mouth opens
   
    den.traverse(o => { o.frustumCulled = false; o.visible = true; }); den.position.y = -40; den.frames = 4; this.scene.add(den); this.bit(V(0, -40, 0), V(), 'bone'); this.chunk(V(0, -40, 0), V(), .01); this.spray(V(0, -40, 0), d, 8, [0, 1], .1); this.puff(V(0, -40, 0), V(), .01, .2); this.surfaces[0].queue.push([-5, -5, .01, 1, 1, 1, 0]);
  }
  #skinUV(m, bone, at) { const M = m.skeleton.boneInverses[m.skeleton.bones.indexOf(bone)].clone().invert().multiply(bone.matrixWorld.clone().invert()), p = at.clone().applyMatrix4(M), P = m.geometry.attributes.position, U = m.geometry.attributes.uv; let bi = 0, bd = 9; for (let i = 0; i < P.count; i++) { const d = (P.getX(i) - p.x) ** 2 + (P.getY(i) - p.y) ** 2 + (P.getZ(i) - p.z) ** 2; if (d < bd) { bd = d; bi = i; } } return [U.getX(bi), U.getY(bi)]; }
  // The nearest bit of skin that is really still there, just outside the hole: where it is, which way it faces, its colour
  #edge(b, m, bone, at) {
    const F = this.#fit(b, bone);
    const i0 = m.skeleton.bones.indexOf(bone), D = bone.matrixWorld.clone().multiply(m.skeleton.boneInverses[i0]), p = at.clone().applyMatrix4(D.clone().invert()), P = m.geometry.attributes.position, N = m.geometry.attributes.normal, U = m.geometry.attributes.uv, w = b.u.wP.value; let bi = 0, bd = 9;
    const H = F.hp; for (let j = 0; j < F.near.length; j++) { const k = j * 6, x = H[k], y = H[k + 1], z = H[k + 2], d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2; if (d >= bd) continue; const ox = x - F.at.x, oy = y - F.at.y, oz = z - F.at.z, ol = Math.hypot(ox, oy, oz); if (ol < .07 || H[k + 3] * ox + H[k + 4] * oy + H[k + 5] * oz < ol * .35) continue; let ok = true; for (const q of w) if (q.w && Math.hypot(x - q.x, y - q.y, z - q.z) < q.w * .87) { ok = false; break; } if (ok) { bd = d; bi = F.near[j]; } }
    const n = V().fromBufferAttribute(N, bi); return { p: V().fromBufferAttribute(P, bi).addScaledVector(n, .0006).applyMatrix4(D), n: n.transformDirection(D), uv: [U.getX(bi), U.getY(bi)] };
  }
  #swing(dt) {
    const T = this._t ??= Array.from({ length: 8 }, () => V()), [h, c, side, on, dn, d, nn, q] = T;
    for (const F of this.flaps) { F.t += dt; const { p, o, N, W } = F, mw = F.bone.matrixWorld, k = Math.exp(-dt * 2.6); h.copy(F.root).applyMatrix4(mw); c.copy(F.b.fit.c).applyMatrix4(mw);
      const drip = F.t < 70 && F.t > F.drip; if (F.t > 4 && F.last && F.last.distanceToSquared(h) < 1e-8) F.calm = (F.calm || 0) + dt; else F.calm = 0; (F.last ??= V()).copy(h); if (F.calm > 1.5 && !drip) continue;
      side.copy(F.side).transformDirection(mw); on.copy(F.out).transformDirection(mw);
      for (let y = 1; y <= N; y++) { d.copy(p[y]).sub(o[y]).multiplyScalar(k); o[y].copy(p[y]); p[y].add(d).y -= 9.8 * dt * dt * F.hang; } p[0].copy(h).addScaledVector(on, -.0012); dn.set(0, -1, 0).addScaledVector(on, on.y).normalize(); p[1].copy(h).addScaledVector(dn, F.L * .85).addScaledVector(on, .0022); o[1].copy(p[1]);
      for (let r = 0; r < 6; r++) for (let y = 2; y <= N; y++) { d.copy(p[y]).sub(p[y - 1]); const l = d.length() || 1e-5; d.multiplyScalar((l - F.L) / l); p[y].addScaledVector(d, y > 2 ? -.6 : -1); if (y > 2) p[y - 1].addScaledVector(d, .4); d.copy(p[y]).sub(c); if (d.lengthSq() < .009216) p[y].copy(c).addScaledVector(d.normalize(), .096); if (p[y].y < .769 && Math.hypot(p[y].x, p[y].z) < .74) p[y].y = .769; }
      const A = F.g.attributes.position; for (let y = 0; y <= N; y++) { const t = y / N, w = F.w * (1 + .35 * Math.exp(-t * 14)) * (1 - t ** 2.4 * .6 + .13 * Math.sin(t * 9 + F.w * 900) + .07 * Math.sin(t * 23 + F.w * 400)); d.copy(p[Math.min(N, y + 1)]).sub(p[Math.max(0, y - 1)]); nn.crossVectors(side, d).normalize(); for (let x = 0; x <= W; x++) { const u = x / W * 2 - 1; q.copy(p[y]).addScaledVector(side, u * w + (x === 0 ? F.ed2[y * 2] : x === W ? F.ed2[y * 2 + 1] : 0) * t).addScaledVector(nn, u * u * w * .45 * t); A.setXYZ(y * (W + 1) + x, q.x, q.y, q.z); } } A.needsUpdate = true; F.g.computeVertexNormals();
      if (drip) { F.drip = F.t + R(.12, .5) * (1 + F.t * .12); this.drops.push({ p: p[N].clone(), v: V(0, -.05, 0), r: R(.002, .0034), t: 0, drip: true }); } }
  }
  // A blade going down through the head. k = 0 at the crown, 1 at the jaw. Called every frame while it cuts.
  saw(b, bone, k, front, dt) {
    const fit = this.#fit(b, bone), top = fit.at.y + .115 * fit.s.y, y = top - k * .19; if (!b.sawn) { b.sawn = true; this.#parts(); const o = new THREE.Mesh(this._lobe, this._parts.brain); o.position.copy(fit.at).add(V(0, .012, 0)); o.scale.set(.061 * fit.s.x, .082 * fit.s.y, .08 * fit.s.z); o.updateMatrix(); o.applyMatrix4(fit.inv); bone.add(o); const m = new THREE.Mesh(this._lobe, this._parts.meat); m.position.copy(fit.at).add(V(0, -.075, .012)); m.scale.set(.044, .05, .062); m.updateMatrix(); m.applyMatrix4(fit.inv); bone.add(m); (b.extra ??= []).push(o, m); }
    b.u.cut.value.set(0, y, .0045 + k * .0035, k * .011); const at = V(0, y, fit.at.z).applyMatrix4(fit.inv).applyMatrix4(bone.matrixWorld), back = front.clone().negate(), up = V(0, 1, 0), n = dt * 60;
    this.spray(at.clone().addScaledVector(front, .08), front.clone().multiplyScalar(.75).add(up).normalize(), 26 * n, [1.5, 7], .28, [.0014, .0046]); this.spray(at.clone().addScaledVector(back, .08), back.clone().add(up).normalize(), 14 * n, [1.5, 6], .3); this.spray(at, up, 12 * n, [.8, 3.5], .8, [.0016, .005]);
    if (R() < .75 * n) this.bit(at.clone().addScaledVector(front, .07), this.cone(front.clone().add(up).normalize(), .5).multiplyScalar(R(1, 5)), ['bone', 'brain', ''][R(3) | 0]); if (R() < .16 * n) this.chunk(at, this.cone(front.clone().multiplyScalar(.5).add(up).normalize(), .9).multiplyScalar(R(1.5, 5)), R(.009, .02)); for (let i = 0; i < 2 * n; i++) this.puff(at, this.cone(front.clone().multiplyScalar(.5).add(up), .7).multiplyScalar(R(.3, 1.8)), R(.04, .13), R(.4, 1.3)); b.u.spA.value = Math.min(1, b.u.spA.value + dt * .7); b.u.spD.value.set(0, .6, .8);
    for (const o of this.bodies) if (o !== b) { const p = (o.meshes[0].skeleton.bones.find(x => x.name === 'head') || o.root).getWorldPosition(V()).sub(at), d = p.length(), q = Math.max(0, p.normalize().dot(front)); if (o.u.spA.value < q * .6) { o.u.spA.value += dt * .5 * q / d; if (o.u.spA.value < .1) o.u.spD.value.copy(this.#rest(o, 'spine_03', p.negate())); } }
  }
  cone(d, a) { return V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(a * Math.sqrt(R())).add(d).normalize(); }
  spray(p, d, n, sp, a, sz = [.0012, .0046]) { for (let i = 0; i < n * this.detail; i++) { if (this.drops.length >= DROPS) this.drops.shift(); this.drops.push({ p: p.clone().add(V(R(-.01, .01), R(-.01, .01), R(-.01, .01))), v: this.cone(d, a).multiplyScalar(R(sp[0], sp[1]) * (1 - .5 * R())), r: sz[0] + (sz[1] - sz[0]) * R() ** 2.4, t: 0 }); } }
  bit(p, v, bone) { if (this.bits.length >= BITS) this.bits.shift(); this.bits.push({ p: p.clone(), v, r: bone === 'bone' ? R(.004, .013) : R(.005, .02), q: new THREE.Quaternion().random(), w: V(R(-20, 20), R(-20, 20), R(-20, 20)), rest: false, trail: 0, c: bone === 'bone' ? [.4, .27, .17] : bone === 'brain' ? [R(.24, .36), R(.06, .11), R(.05, .09)] : [R(.12, .25), R(.006, .02), R(.005, .014)], sq: bone === 'bone' ? .3 : R(.5, 1.3) }); }
  chunk(p, v, r) { let n = 0; for (const b of this.bits) n += b.big ? 1 : 0; if (n >= CHUNKS) this.bits.splice(this.bits.findIndex(b => b.big), 1); this.bit(p, v, 'brain'); Object.assign(this.bits.at(-1), { big: true, r, sq: R(.45, .9), sz: R(.6, 1.1), w: V(R(-14, 14), R(-14, 14), R(-14, 14)) }); }
  puff(p, v, s, L) { const i = this.mi++ % MIST; this.mp.set([p.x, p.y, p.z], i * 3); this.mv[i] = { v, t: 0, L, s }; }
  paint(s, a, b, r, stretch = 1, ang = 0, rough = 1) { if (a < -.1 || a > 1.1 || b < -.1 || b > 1.1) return; s.queue.push([a, b, r, stretch, R(100), rough, ang]); s.wetAt = this.time; }
  // First surface crossed between two points
  cast(p, q) {
    let S = null, bt = 2, bu = 0, bv = 0; const X = this._x ??= V();
    for (const s of this.surfaces) { const o = s.o, n = s.n, a = (p.x - o.x) * n.x + (p.y - o.y) * n.y + (p.z - o.z) * n.z; if (a < 0) continue; const c = (q.x - o.x) * n.x + (q.y - o.y) * n.y + (q.z - o.z) * n.z; if (c > 0 || a === c) continue; const t = a / (a - c); if (t >= bt) continue;
      X.lerpVectors(p, q, t); const dx = X.x - o.x, dy = X.y - o.y, dz = X.z - o.z, u = (dx * s.u.x + dy * s.u.y + dz * s.u.z) / s.w, v = (dx * s.v.x + dy * s.v.y + dz * s.v.z) / s.h; if (u < 0 || u > 1 || v < 0 || v > 1 || (s.test && !s.test(X))) continue; S = s; bt = t; bu = u; bv = v; }
    return S && { s: S, x: V().lerpVectors(p, q, bt), u: bu, v: bv };
  }
  pool(s, p, r, secs) { const [a, b] = s.uv(p); if (a < 0 || a > 1 || b < 0 || b > 1) return; this.pools.push({ s, a, b, r, secs, t: 0, seed: R(100), next: 0 }); }
  leak(p, secs, rate = 3) { this.leaks.push({ p: p.clone(), secs, rate, t: 0, next: 0 }); }     // blood running off an edge
  // one drop for one frame; false when it is gone
  #fly(d, from, dt, M, Q, X, S, k) {
      from.copy(d.p); const sp = d.v.length(); d.v.multiplyScalar(Math.max(0, 1 - dt * (.25 + .0016 / d.r) * (.4 + sp * .12))); d.v.y -= G * dt; d.p.addScaledVector(d.v, dt); d.t += dt; if (d.t > 4) return false;
      const h = this.cast(from, d.p);
      if (h) { const n = Math.abs(d.v.dot(h.s.n)) / (sp + 1e-6), st = Math.min(4.5, 1 / Math.max(.2, n)); this.paint(h.s, h.u, h.v, d.r * R(2.2, 4.2), st, Math.atan2(d.v.dot(h.s.v), d.v.dot(h.s.u)), Math.min(1, sp / 5));
        if (h.s.wall && d.r > .0026 && this.runs.length < 120 && R() < .5) this.runs.push({ s: h.s, a: h.u, b: h.v, r: d.r * R(.7, 1.1), v: R(.03, .16), left: R(.05, .6), w: R(9) }); if (d.drip && !h.s.wall) this.onDrip(h.x); return false; }
      Q.setFromUnitVectors(X, S.copy(d.v).normalize()); const L = 1 + Math.min(5, sp * .55); M.compose(d.p, Q, S.set(d.r * L, d.r / Math.sqrt(L), d.r / Math.sqrt(L))); this.dm.setMatrixAt(k, M); return true;
  }
  update(dt, renderer) {
    if (this.jobs.length) this.jobs.shift().f(); if (this.den?.frames && --this.den.frames === 0) this.den.removeFromParent();
    dt = Math.min(dt, .05); this.time += dt; const M = this._m ??= new THREE.Matrix4(), Q = this._q ??= new THREE.Quaternion(), X = V(1), S = V(), c = this._c ??= new THREE.Color();
    // drops: gravity and air drag, small ones slow down fast
    let k = 0, kept = 0; const D = this.drops, from = this._f ??= V(), many = D.length; for (let di = 0; di < many; di++) { const d = D[di]; if (this.#fly(d, from, dt, M, Q, X, S, k)) { D[kept++] = d; k++; } }
    if (kept < many) { D.copyWithin(kept, many); D.length -= many - kept; } this.dm.count = k; this.dm.instanceMatrix.needsUpdate = k > 0;
    // flesh and bone: bounce, burst, smear, slide, or land on somebody and stay there
    let small = 0, large = 0; const heads = this.bits.some(b => !b.rest && !b.stick) ? this.bodies.flatMap(o => o.sawn || o.extra?.length ? [] : ['head', 'spine_03'].map(n => { const e = o.meshes[0].skeleton.bones.find(x => x.name === n); return e && { o, e, p: e.getWorldPosition(V()).add(V(0, n === 'head' ? .08 : .04, 0)), r: n === 'head' ? .1 : .15 }; }).filter(Boolean)) : [];
    for (const b of [...this.bits]) {
      if (b.on) { b.on.localToWorld(b.p.copy(b.local)); }
      else if (b.stick) { const s = b.stick; b.hang -= dt; b.slow *= Math.exp(-dt * .55); if (s.wall) { b.p.y -= b.slow * dt; const [u, v] = s.uv(b.p); if ((b.trail += dt) > .05 && b.slow > .004) { b.trail = 0; this.paint(s, u, v, b.r * R(.75, 1.05), 1.3, 1.57, .3); } if (v < .004 || b.p.y < b.r * .5) { b.stick = null; b.rest = true; } } if (b.hang < 0) { b.stick = null; b.v.copy(s.n).multiplyScalar(.12); b.p.addScaledVector(s.n, .004); } }
      else if (!b.rest) {
        from.copy(b.p); b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); b.age = (b.age || 0) + dt; const h = this.cast(from, b.p), hit = b.age > .05 && heads.find(q => q.p.distanceTo(b.p) < q.r);
        if (hit && !h) { const n = b.p.clone().sub(hit.p).normalize(); b.p.copy(hit.p).addScaledVector(n, hit.r); this.spray(b.p, n, 5, [.4, 1.6], .8); if (b.v.length() > .8 && R() < .3) { b.on = hit.e; b.local = hit.e.worldToLocal(b.p.clone()); } else b.v.addScaledVector(n, -1.2 * b.v.dot(n)).multiplyScalar(.35); hit.o.u.spA.value = Math.min(1, hit.o.u.spA.value + b.r * 2); }
        if (h) { const vn = b.v.dot(h.s.n), sp = b.v.length(), flat = h.s.wall || h.s.n.y < -.5; this.paint(h.s, h.u, h.v, b.r * R(1.6, 2.6), 1 + Math.min(2.5, sp * .4), Math.atan2(b.v.dot(h.s.v), b.v.dot(h.s.u)), .8);
          if (b.big && sp > 2.2) { this.onChunk(h.x, sp); for (let i = 0; i < 9; i++) this.paint(h.s, h.u + R(-1, 1) * b.r * 5 / h.s.w, h.v + R(-1, 1) * b.r * 5 / h.s.h, b.r * R(.25, .8), R(1, 2.5), R(6.283), 1); const n = b.r > .014 ? 3 : 1; for (let i = 0; i < n; i++) this.bit(h.x.clone().addScaledVector(h.s.n, .01), this.cone(h.s.n, .9).multiplyScalar(R(.5, sp * .4)), 'brain'); b.r *= .84; b.sq *= .7; }
          b.p.copy(h.x).addScaledVector(h.s.n, b.r * .4); b.v.addScaledVector(h.s.n, -1.18 * vn).multiplyScalar(.42); b.w.multiplyScalar(.4);
          if (flat && sp > 1.2 && R() < (b.big ? .75 : .5)) { b.stick = h.s; b.slow = R(.02, .16) * (b.big ? 1 : .6); b.hang = h.s.wall ? (R() < .25 ? R(1, 5) : 1e9) : R(.6, 7); } else if (!flat && b.v.length() < .35) b.rest = true; }
        const w = b.w.length() * dt; if (w > 1e-5) b.q.premultiply(Q.setFromAxisAngle(S.copy(b.w).normalize(), w)); if ((b.trail += dt) > (b.big ? .02 : .05) && this.drops.length < DROPS - 100) { b.trail = 0; this.drops.push({ p: b.p.clone(), v: b.v.clone().multiplyScalar(.5), r: R(.001, b.big ? .0032 : .0022), t: 0 }); } if (b.p.y < -1) b.rest = true; } }
    if (this.bits.length > BITS) this.bits.splice(0, this.bits.length - BITS);
    for (const b of this.bits) { M.compose(b.p, b.q, S.set(b.r, b.r * b.sq, b.r * (b.sz || 1))); if (b.big) { if (large < CHUNKS) this.cm.setMatrixAt(large++, M); } else { this.bm.setMatrixAt(small, M); this.bm.setColorAt(small++, c.setRGB(...b.c)); } } this.bm.count = small; this.cm.count = large; this.bm.instanceMatrix.needsUpdate = this.cm.instanceMatrix.needsUpdate = true; this.bm.instanceColor.needsUpdate = true;
    this.mv.forEach((m, i) => { m.t += dt; const a = Math.max(0, 1 - m.t / m.L); if (a <= 0) { this.ma[i * 2] = 0; return; } m.v.multiplyScalar(1 - Math.min(.9, dt * 3.6)); m.v.y -= .25 * dt; for (let j = 0; j < 3; j++) this.mp[i * 3 + j] += m.v.getComponent(j) * dt; this.ma[i * 2] = a * a * .42; this.ma[i * 2 + 1] = m.s * (1 + m.t * 2.2); }); this.mist.geometry.attributes.position.needsUpdate = this.mist.geometry.attributes.m.needsUpdate = true;
    // runs down walls: they slow, wander and stop as they thin out
    this.runs = this.runs.filter(r => { const d = r.v * dt; r.b -= d / r.s.h; r.a += Math.sin(r.w + r.b * 60) * d * .18 / r.s.w; r.left -= d; r.v *= 1 - dt * .22; if (r.left < .02) r.r *= 1 - dt; if ((r.go = (r.go ?? 1) + d) > r.r * .5) { r.go = 0; this.paint(r.s, r.a, r.b, r.r * 1.25, 1, 0, .15); } return r.left > 0 && r.v > .004 && r.b > 0; });
    this.pools = this.pools.filter(p => { p.t += dt; if (p.t >= p.next) { p.next = p.t + .12; const x = 1 - (1 - Math.min(1, p.t / p.secs)) ** 2.2; p.s.queue.push([p.a, p.b, Math.max(.01, p.r * x), 1, p.seed, -1, 0]); p.s.wetAt = this.time; } return p.t < p.secs; });
    this.leaks = this.leaks.filter(l => { l.t += dt; if (l.t >= l.next) { l.next = l.t + R(.5, 1.5) / (l.rate * (1 - .85 * l.t / l.secs)); this.drops.push({ p: l.p.clone().add(V(R(-.02, .02), 0, R(-.02, .02))), v: V(0, -.1, 0), r: R(.0024, .0036), t: 0, drip: true }); } return l.t < l.secs; });
    // wounds pump in time with a failing heart
    for (const b of this.bodies) for (const w of b.bleed) { w.t += dt; b.u.wT.value[w.k] = 1 - Math.exp(-w.t * .35); if (w.t < 13 && w.t > w.next) { const big = b.u.wP.value[w.k].w > .03, beat = Math.max(0, Math.sin(w.t * 7.5)) ** 3 * Math.exp(-w.t * .24); w.next = w.t + .03; if (beat > .05) { const p = w.bone.localToWorld(w.local.clone()), o = b.u.wD.value[w.k].clone().transformDirection(w.bone.matrixWorld.clone().multiply(b.meshes[0].skeleton.boneInverses[b.meshes[0].skeleton.bones.indexOf(w.bone)])).negate(); this.spray(p, o, big ? 16 : 3, [.5, 3.1 * beat + .5], .24, [.0016, .0042]); } } }
    this.#swing(dt); this.#flush(renderer);
  }
  #flush(r) {
    const xr = r.xr.enabled, was = r.getRenderTarget(), ac = r.autoClear, sh = r.shadowMap.autoUpdate; let any = false;
    for (const s of this.surfaces) { s.dry.value = s.wetAt < 0 ? 0 : Math.min(1, Math.max(0, (this.time - s.wetAt - 20) / 150)); s.wait = s.queue.length ? (s.wait || 0) + 1 : 0; }
    this.turn++; let left = this.light ? (this.turn & 1) : 2; for (const s of left ? this.surfaces.filter(s => s.wait).sort((a, b) => b.wait - a.wait) : []) { if (!left--) break; s.wait = 0;
      if (!any) { any = true; r.xr.enabled = false; r.autoClear = false; r.shadowMap.autoUpdate = false; }
      const q = s.queue.splice(0, 256); q.forEach(([a, b, rad, st, seed, ro, an], i) => { this.pA.setXYZW(i, a, b, rad, 0); this.pB.setXYZW(i, st, seed, ro, an); }); this.pA.needsUpdate = this.pB.needsUpdate = true; this.pg.instanceCount = q.length; this.pm.uniforms.size.value.set(s.w, s.h); r.setRenderTarget(s.rt); r.render(this.ps, this.pc); }
    if (any) { r.setRenderTarget(was); r.xr.enabled = xr; r.autoClear = ac; r.shadowMap.autoUpdate = sh; }
  }
  clean(r) { for (const F of this.flaps) { F.m.forEach(m => m.removeFromParent()); F.g.dispose(); } this.flaps = []; this.jobs = []; this.drops = []; this.bits = []; this.runs = []; this.pools = []; this.leaks = []; for (const m of this.mv) m.t = 99; const was = r.getRenderTarget(), c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 1); for (const s of this.surfaces) { s.queue = []; s.wetAt = -1; r.setRenderTarget(s.rt); r.clear(); } r.setRenderTarget(was); r.setClearColor(c, a); for (const b of this.bodies) this.heal(b); }
}
