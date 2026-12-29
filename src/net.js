// Connection to the room server: joins, reconnects to the same seat, passes messages.
export class Net {
  constructor() { this.h = {}; this.id = ''; this.code = ''; this.token = ''; this.host = ''; this.members = []; this.up = false; this.want = false; }
  on(t, f) { (this.h[t] ??= []).push(f); return this; }
  emit(t, m) { for (const f of this.h[t] || []) f(m); }
  get isHost() { return !!this.id && this.host === this.id; }
  async find() {
    const ok = async u => { try { const r = await fetch(u + '/api/cylinder', { cache: 'no-store', signal: AbortSignal.timeout(4000) }); return r.ok && (await r.json()).game === 'cylinder-vr'; } catch { return false; } };
    let cfg = {}; try { cfg = await (await fetch(new URL('../assets/config.json', import.meta.url), { cache: 'no-store' })).json(); } catch {}
    const own = localStorage.getItem('cyl.server'), list = [own, location.origin, cfg.server];
    if (cfg.lookup) try { list.push((await (await fetch(cfg.lookup + '?t=' + Date.now(), { cache: 'no-store' })).json()).server); } catch {}
    for (const u of list) if (/^https?:\/\//.test(u || '') && await ok(u.replace(/\/$/, ''))) return u.replace(/\/$/, '');
    throw new Error("Can't find the Cylinder VR server. The host needs to start it in Server Control.");
  }
  async open() {
    this.base ??= await this.find();
    await new Promise((res, rej) => {
      const ws = this.ws = new WebSocket(this.base.replace(/^http/, 'ws') + '/ws');
      const t = setTimeout(() => { ws.close(); rej(new Error('The server did not answer.')); }, 7000);
      ws.onopen = () => { clearTimeout(t); this.up = true; clearInterval(this.beat); this.beat = setInterval(() => this.send({ t: 'ping' }), 12000); res(); };
      ws.onerror = () => { clearTimeout(t); this.base = null; rej(new Error('Could not reach the server.')); };
      ws.onclose = () => { if (this.ws !== ws) return; clearInterval(this.beat); const was = this.up; this.up = false; if (was && this.want) this.#retry(); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'joined') { Object.assign(this, { id: m.id, code: m.code, token: m.token, kind: m.kind, want: true }); }
        if (m.t === 'roster') { this.host = m.host; this.members = m.members; this.kind = m.members.find(x => x.id === this.id)?.kind ?? this.kind; }
        this.emit(m.t, m); };
    });
  }
  async #retry() {
    for (let i = 0; this.want && i < 12; i++) {
      this.emit('link', { up: false, tries: i + 1 });
      await new Promise(r => setTimeout(r, Math.min(6000, 500 * 1.6 ** i)));
      if (!this.want) return;
      try { await this.open(); this.send({ t: 'resume', code: this.code, token: this.token }); this.emit('link', { up: true }); return; } catch {}
    }
    if (this.want) { this.want = false; this.emit('lost', {}); }
  }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  async enter(o) { if (!this.up) await this.open(); this.send(o); }
  leave() { this.want = false; this.send({ t: 'leave' }); this.ws?.close(); this.up = false; this.id = this.code = this.host = ''; this.members = []; }
}
