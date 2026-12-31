// Voice chat: every player's game talks straight to every other's (WebRTC). Each voice comes out of that person's mouth.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
export class Voice {
  constructor(net, audio) {
    Object.assign(this, { net, audio, peers: new Map(), track: null, muted: false, error: '' });
    net.on('roster', () => this.sync()).on('rtc', m => this.#signal(m.from, m.d).catch(e => console.warn('voice', e.message)));
  }
  // Asked for once when the game opens, and again from the mic button if that was refused. The browser always asks you first.
  async enable() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.track = this.stream.getAudioTracks()[0]; this.track.enabled = !this.muted; this.error = '';
      this.mine = this.#meter(this.audio.ctx.createMediaStreamSource(this.stream));
      for (const p of this.peers.values()) p.tx?.sender.replaceTrack(this.track);
      this.onMic?.(this.stream); return true;
    } catch (e) { this.error = e.name === 'NotAllowedError' ? 'Microphone access was blocked.' : 'No microphone found.'; return false; }
  }
  mute(on = !this.muted) { this.muted = on; if (this.track) this.track.enabled = !on; return on; }
  sync() {
    const here = new Set(this.net.members.filter(m => m.here && m.id !== this.net.id).map(m => m.id));
    for (const id of [...this.peers.keys()]) if (!here.has(id)) this.#drop(id);
    for (const id of here) if (!this.peers.has(id) && this.net.id < id) this.#peer(id, true);      // one side calls, never both
  }
  #peer(id, caller) {
    const pc = new RTCPeerConnection({ iceServers: ICE }), p = { pc, ice: [], level: 0, caller }; this.peers.set(id, p);
    pc.onicecandidate = e => e.candidate && this.net.send({ t: 'rtc', to: id, d: { ice: e.candidate } });
    pc.ontrack = e => this.#hear(p, id, e.streams[0] ?? new MediaStream([e.track]));
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && this.peers.get(id) === p) { this.#drop(id); if (caller) setTimeout(() => this.sync(), 1500); } };
    if (caller) { p.tx = pc.addTransceiver('audio', { direction: 'sendrecv' }); if (this.track) p.tx.sender.replaceTrack(this.track); this.#offer(id, p); }
    return p;
  }
  async #offer(id, p) { await p.pc.setLocalDescription(await p.pc.createOffer()); this.net.send({ t: 'rtc', to: id, d: { sdp: p.pc.localDescription } }); }
  async #signal(id, d) {
    if (!d || !this.net.members.some(m => m.id === id)) return;
    let p = this.peers.get(id);
    if (d.sdp?.type === 'offer') {
      if (p) this.#drop(id); p = this.#peer(id, false);
      await p.pc.setRemoteDescription(d.sdp);
      p.tx = p.pc.getTransceivers()[0]; p.tx.direction = 'sendrecv'; if (this.track) await p.tx.sender.replaceTrack(this.track);
      await p.pc.setLocalDescription(await p.pc.createAnswer()); this.net.send({ t: 'rtc', to: id, d: { sdp: p.pc.localDescription } });
    } else if (d.sdp && p) await p.pc.setRemoteDescription(d.sdp);
    else if (d.ice && p) { if (!p.pc.remoteDescription) p.ice.push(d.ice); else await p.pc.addIceCandidate(d.ice); return; }
    if (p) for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c);
  }
  #hear(p, id, stream) {
    p.el = Object.assign(new Audio(), { srcObject: stream, muted: true }); p.el.play().catch(() => {});     // Chrome only feeds Web Audio if an element plays it too
    p.src = this.audio.ctx.createMediaStreamSource(stream); p.meter = this.#meter(p.src);
    p.out = this.audio.voiceOut(id); p.src.connect(p.out.input);
  }
  #meter(src) { const a = this.audio.ctx.createAnalyser(); a.fftSize = 512; src.connect(a); return { a, d: new Float32Array(512) }; }
  #drop(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); p.pc.close(); p.src?.disconnect(); p.out?.close(); if (p.el) p.el.srcObject = null; }
  // 0..1 loudness, drives the mouth and the "talking" light
  level(id) {
    const m = id === this.net.id ? (this.muted ? null : this.mine) : this.peers.get(id)?.meter; if (!m) return 0;
    m.a.getFloatTimeDomainData(m.d); let s = 0; for (const x of m.d) s += x * x;
    return Math.min(1, Math.sqrt(s / 512) * 7);
  }
  // -1 round lips (low, "oo") … 1 wide lips (bright, "ee", "s"): how often the wave crosses zero tells them apart
  shape(id) {
    const m = id === this.net.id ? (this.muted ? null : this.mine) : this.peers.get(id)?.meter; if (!m) return 0;
    let n = 0; for (let i = 1; i < 512; i++) if (m.d[i] * m.d[i - 1] < 0) n++; const hz = n / 2 * this.audio.ctx.sampleRate / 512; return Math.max(-1, Math.min(1, Math.log2(Math.max(80, hz) / 750) / 1.3));
  }
  close() { for (const id of [...this.peers.keys()]) this.#drop(id); }          // leaving a room; the mic stays on for whoever you talk to next
}
