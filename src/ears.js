// Listens to your microphone for the people at the table. Everything stays on this device: the words are worked out here and the sound is never kept or sent.
const HOOK = `registerProcessor('ears',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0;this.k=0;this.s=0;this.r=sampleRate/16000;this.w=0}process(i){const c=i[0]?.[0];if(c)for(const x of c){this.s+=x;this.k++;this.w++;if(this.w>=this.r){this.w-=this.r;this.b[this.n++]=this.s/this.k;this.s=this.k=0;if(this.n===1024){this.port.postMessage(this.b.slice());this.n=0}}}return true}})`;
export const RATE = 16000, BLOCK = 1024, PATIENCE = 3500;
// Finds where talking starts and stops. Learns how loud the room is, so a fan or a noisy headset does not count as talking.
export class Speech {
  constructor() { this.floor = .004; this.pre = []; this.on = null; this.hot = this.cold = this.loud = 0; }
  push(b) {                                                                                         // → 'start', the finished sound, or null
    let s = 0; for (const x of b) s += x * x; const v = Math.sqrt(s / b.length), talk = v > Math.max(.009, this.floor * 3); this.floor += (Math.min(v, .05) - this.floor) * (v < this.floor ? .2 : this.on ? .0015 : .012);
    if (!this.on) { this.pre.push(b); if (this.pre.length > 6) this.pre.shift(); this.hot = talk ? this.hot + 1 : 0; if (this.hot < 2) return null; this.on = this.pre.splice(0); this.cold = 0; this.loud = this.hot; this.hot = 0; return 'start'; }
    this.on.push(b); if (talk) { this.cold = 0; this.loud++; } else this.cold++;
    if (this.cold < 11 && this.on.length < 190) return null;                                       // .7 s of quiet, or 12 s of talking
    const L = this.on, long = this.loud; this.on = null; if (long < 4) return 'nothing'; const out = new Float32Array(L.length * b.length); L.forEach((x, i) => out.set(x, i * b.length)); return out;
  }
}
export class Ears {
  constructor(on) { Object.assign(this, { on, ready: false, part: 0, failed: false, n: 0, gave: 0 }); }     // on: { start, stop, heard }
  async open(ctx, stream) {
    if (!this.hooked) { const u = URL.createObjectURL(new Blob([HOOK], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u); this.hooked = true; }
    this.close(); this.speech = new Speech(); this.src = ctx.createMediaStreamSource(stream); this.node = new AudioWorkletNode(ctx, 'ears', { numberOfOutputs: 1 }); this.src.connect(this.node).connect(ctx.destination);          // it puts out silence; browsers only run what is plugged in
    this.node.port.onmessage = e => { const r = this.speech.push(e.data); if (r === 'start') this.on.start(); else if (r === 'nothing') this.on.stop(); else if (r) this.ask(r); }; this.#wake();
  }
  close() { this.src?.disconnect(); this.node?.disconnect(); this.src = this.node = null; }
  // Nobody waits for ever: while the words are still loading, or when they take too long, whoever you spoke to answers anyway (text null: something was said, but not what)
  ask(sound) {
    const n = ++this.n, long = sound.length / RATE; this.on.stop(n); if (!this.ready) return void setTimeout(() => this.on.heard(null, n), 250);
    this.busy = performance.now(); setTimeout(() => { if (n > this.gave) { this.gave = n; this.on.heard(null, n); } }, PATIENCE + long * 300); this.w.postMessage({ n, sound }, [sound.buffer]);
  }
  #wake() {
    if (this.w || this.failed) return; const w = this.w = new Worker(new URL('./listen.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: d }) => { if (d.part !== undefined) this.part = d.part; if (d.ready) this.ready = true; if (d.fail) { this.failed = true; this.ready = false; console.warn('listening did not start:', d.fail); } if (d.n) { this.took = performance.now() - this.busy; if (d.n <= this.gave) return; this.gave = d.n; this.on.heard(d.text || '', d.n); } };
    w.onerror = e => { this.failed = true; this.ready = false; console.warn('listening did not start:', e.message); };
  }
}
