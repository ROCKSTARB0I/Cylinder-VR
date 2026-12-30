// Places every sound in the room: 3D position, the room's echo, sound through walls, and what a gunshot does to your ears.
const SR = 48000, LEAD = .25;   // every loop file has a lead-in and tail, so audio compression can't put a gap in it
const GAIN = { shot: 1, hammerFall: .5, click: .2, cock: .38, trigger: .16, open: .42, close: .6, load: .3, unload: .24, brass: .26, spin: .42, splat: .75, bone: .5, gut: .16, gurgle: .4, thud: .75, creak: .2, cloth: .12, set: .4, clatter: .5, lift: .3, glass: .55, clink: .22, bell: .3, dart: .5, step: .16, breathIn: .1, breathOut: .12, gasp: .34, heart: .5 };
export class Sound {
  constructor() {
    const c = this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    const G = (g = 1, to) => { const n = c.createGain(); n.gain.value = g; if (to) n.connect(to); return n; };
    this.G = G; this.buf = {};
    const lim = c.createDynamicsCompressor(); Object.assign(lim.threshold, { value: -5 }); lim.ratio.value = 14; lim.attack.value = .001; lim.release.value = .16; lim.connect(c.destination);
    this.master = G(1, lim);
    this.ears = c.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; this.ears.connect(this.master);   // everything passes through "your ears"
    this.dry = G(1, this.ears); this.verb = c.createConvolver(); this.verb.normalize = false; this.wet = G(.55); this.wet.connect(this.verb).connect(this.ears);
  }
  // Everything was rendered ahead of time by tools/render_sounds.mjs
  // One slow or missing file must never stop the game: each is retried once, then skipped.
  async build(progress = () => {}) {
    const dir = new URL('../assets/sound/', import.meta.url), get = async f => { for (let k = 0; ; k++) try { const r = await fetch(new URL(f, dir), { cache: k ? 'reload' : 'default', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r; } catch (e) { if (k) throw e; } };
    const list = await (await get('index.json')).json(), names = Object.keys(list.files); let n = 0; this.loops = list.loops; this.missing = [];
    await Promise.all(names.map(async f => { try { const b = await this.ctx.decodeAudioData(await (await get(f)).arrayBuffer()), [k] = list.files[f]; if (k === 'echo') this.verb.buffer = b; else (this.buf[k] ??= []).push(b); } catch (e) { this.missing.push(f); console.warn('sound skipped:', f, e); } progress(++n / names.length); }));
  }
  // Spoken lines come after everything else, so nobody waits for them. Each has its loudness worked out once, to move the lips with.
  async loadVoices() {
    const dir = new URL('../assets/voice/', import.meta.url), names = await (await fetch(new URL('index.json', dir))).json(); this.lines = {};
    for (let i = 0; i < names.length; i += 8) await Promise.all(names.slice(i, i + 8).map(async n => { try { const b = await this.ctx.decodeAudioData(await (await fetch(new URL(n + '.m4a', dir))).arrayBuffer()), d = b.getChannelData(0), w = Math.floor(b.sampleRate / 50), e = []; for (let k = 0; k < d.length; k += w) { let s = 0, z = 0; for (let j = k; j < Math.min(d.length, k + w); j++) { s += d[j] * d[j]; if (j && (d[j] > 0) !== (d[j - 1] > 0)) z++; } e.push([Math.min(1, Math.sqrt(s / w) * 5), Math.max(-1, Math.min(1, z / w * 14 - 1))]); } this.lines[n] = { b, e }; } catch (x) { console.warn('line skipped:', n, x); } }));
  }
  say(name, pos, gain = 1) { const l = this.lines?.[name]; if (!l || this.ctx.state !== 'running') return null; const s = this.ctx.createBufferSource(), g = this.G(gain * 1.5), p = this.#pan(pos, 1); s.buffer = l.b; s.connect(g).connect(p).connect(this.dry); g.connect(this.G(.25, this.wet)); s.start(); s.onended = () => { g.disconnect(); p.disconnect(); }; const t0 = this.ctx.currentTime; return { long: l.b.duration, stop: () => { try { s.stop(); } catch {} }, move: v => this.move(p, v), at: () => l.e[Math.floor((this.ctx.currentTime - t0) * 50)] || [0, 0] }; }
  resume() { return this.ctx.resume(); }
  #pan(pos, ref = .7) { const p = this.ctx.createPanner(); Object.assign(p, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: ref, rolloffFactor: 1.1 }); this.move(p, pos); return p; }
  move(p, v) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; }
  listen(p, f, u) { const l = this.ctx.listener, t = this.ctx.currentTime; if (l.positionX) for (const [k, v] of [['position', p], ['forward', f], ['up', u]]) for (const a of 'XYZ') l[k + a].setTargetAtTime(v[a.toLowerCase()], t, .015); else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  play(name, pos, { gain = 1, rate = 1, delay = 0, wet = 1 } = {}) {
    const b = this.buf[name]; if (!b || this.ctx.state !== 'running') return null;
    this.lastTake ??= {}; let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === this.lastTake[name]) i = (i + 1) % b.length; this.lastTake[name] = i;
    const s = this.ctx.createBufferSource(); s.buffer = b[i]; s.playbackRate.value = rate * (.985 + Math.random() * .03);
    const g = this.G((GAIN[name] ?? .3) * gain * (.93 + Math.random() * .14)); s.connect(g);
    if (pos) { const p = this.#pan(pos); g.connect(p).connect(this.dry); g.connect(this.G(wet, this.wet)); s.onended = () => { p.disconnect(); g.disconnect(); }; } else g.connect(this.dry);
    s.start(this.ctx.currentTime + delay); return s;
  }
  // The gun goes off: everything dulls, a whine comes up, and hearing creeps back over several seconds.
  shot(pos, near = 1) {
    this.play('shot', pos, { wet: 1.6 });
    const t = this.ctx.currentTime + .09, f = this.ears.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(700 + 1800 * (1 - near), t + .05); f.setValueAtTime(700 + 1800 * (1 - near), t + 1.1); f.exponentialRampToValueAtTime(20000, t + 6.5);
    for (const [hz, g] of [[4150, .02], [6270, .009]]) { const o = this.ctx.createOscillator(), e = this.G(0, this.master); o.frequency.value = hz; o.connect(e); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * near, t + .12); e.gain.exponentialRampToValueAtTime(1e-5, t + 7); o.start(t); o.stop(t + 7.1); }
  }
  loop(name, gain, ...chain) { if (!this.buf[name]) return this.G(0); const s = this.ctx.createBufferSource(); s.buffer = this.buf[name][0]; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + this.loops[name]; const g = this.G(gain); let n = s; for (const x of [...chain, g]) { n.connect(x); n = x; } s.start(0, LEAD); g.src = s; return g; }
  // The music is one record heard three ways: through the wall, leaking round the door, and out loud when you are in the club.
  ambience(door, lamp, speakers) {
    this.loop('room', .16).connect(this.dry); this.loop('lamp', .05, this.F('highpass', 400)).connect(this.#pan(lamp, .4)).connect(this.dry); this.spots = { door, speakers }; this.playing ??= 'club'; this.music(this.playing);
  }
  F(type, f, q = .7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  music(name) {
    this.playing = name; if (!this.spots) return; for (const g of Object.values(this.club || {})) { g.src?.stop(); g.disconnect(); } const F = this.F.bind(this);
    const wall = this.loop(name, 0, F('lowpass', 105, .9), F('lowpass', 170)); wall.connect(this.dry);
    const leak = this.loop(name, 0, F('highpass', 120), F('lowpass', 430), F('lowpass', 620)); leak.connect(this.#pan(this.spots.door, 1.4)).connect(this.dry); leak.connect(this.G(.5, this.wet));
    const loud = this.loop(name, 0); for (const p of this.spots.speakers) loud.connect(this.#pan(p, 2.2)).connect(this.dry); loud.connect(this.G(.25, this.wet)); this.t0 = this.ctx.currentTime; this.club = { wall, leak, loud }; this.mix(.05);
  }
  beat() { if (!this.t0) return 0; const b = { club: 126, slow: 82, dirty: 138 }[this.playing]; return (this.ctx.currentTime - this.t0) * b / 60 % 1; }
  inClub(on) { if (this.out === on) return; this.out = on; this.mix(.5); }
  mix(s) { if (!this.club) return; const t = this.ctx.currentTime, x = this.tense || 0; this.club.wall.gain.setTargetAtTime(this.out ? 0 : .5 - .28 * x, t, s); this.club.leak.gain.setTargetAtTime(this.out ? 0 : .13 - .08 * x, t, s); this.club.loud.gain.setTargetAtTime(this.out ? .2 : 0, t, s); }
  // tension: the club sinks away and your own heart comes up
  tension(x) { this.tense = x; this.mix(.8); }
  voiceOut(id) { const input = this.G(1.5), p = this.#pan({ x: 0, y: 1.2, z: 0 }, 1); input.connect(p).connect(this.dry); input.connect(this.G(.22, this.wet)); (this.mouths ??= new Map()).set(id, p); return { input, close: () => { input.disconnect(); p.disconnect(); this.mouths.delete(id); } }; }
  mouth(id, pos) { const p = this.mouths?.get(id); if (p) this.move(p, pos); }
}
