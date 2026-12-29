// The whole game, with no graphics and no network. Only the host (or a solo game) runs this.
// Configure -> Spin -> Turn -> Resolve -> Respin -> next Turn ... until one player is left.
export const CHAMBERS = 6, MIN_PLAYERS = 2, MAX_PLAYERS = 6;
export const TIME = { spinning: 2600, resolveEmpty: 2200, resolveLoaded: 8500, foul: 11500, idle: 45000, away: 8000 };

export function secureInt(n) {                       // fair 0..n-1 (no modulo bias)
  const lim = Math.floor(0x100000000 / n) * n, b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}

export class Game {
  #chambers = Array(CHAMBERS).fill(false);
  #pos = 0;
  constructor(players, { rand = secureInt, now = 0 } = {}) {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new Error('needs 2 to 6 players');
    this.rand = rand;
    this.players = players.map((p, i) => ({ id: p.id, name: p.name, look: p.look ?? i, ai: !!p.ai, seat: i, alive: true, here: true }));
    this.turn = rand(players.length); this.round = 1; this.seq = 0; this.last = null; this.winner = null;
    this.loaded = 0;
    this.#enter('configure', now);
  }
  get active() { return this.players[this.turn]; }
  #enter(phase, now, ms = 0) { this.phase = phase; this.since = now; this.until = ms ? now + ms : 0; this.seq++; }
  #count() { this.loaded = this.#chambers.filter(Boolean).length; }
  #next() { do this.turn = (this.turn + 1) % this.players.length; while (!this.active.alive); }

  // Returns true if the action was legal. Anything out of turn or out of phase is ignored.
  act(id, m, now) {
    if (!m || this.phase === 'over' || id !== this.active.id || !this.active.alive) return false;
    if (this.phase === 'configure') {
      if (m.a === 'load' && Number.isInteger(m.i) && m.i >= 0 && m.i < CHAMBERS && !this.loaded) {      // one round, never more
        this.#chambers[m.i] = true; this.#count(); this.seq++; return true;
      }
      if (m.a === 'close' && this.loaded === 1) { this.#enter('spin', now); return true; }
      return false;
    }
    if ((this.phase === 'spin' || this.phase === 'respin') && m.a === 'spin' && !this.until) {
      this.#pos = this.rand(CHAMBERS); this.#enter(this.phase, now, TIME.spinning); return true;
    }
    if (this.phase === 'turn' && m.a === 'pull') { this.#resolve(now); return true; }
    if (this.phase === 'turn' && m.a === 'shoot') { const to = this.players.find(p => p.id === m.at); if (!to?.alive || to.id === id) return false; this.#foul(to, now); return true; }
    return false;
  }
  #foul(to, now) {                                     // shooting anyone but yourself: disqualified, whether or not the round was there
    const hit = this.#chambers[this.#pos], p = this.active;
    this.last = { id: p.id, seat: p.seat, hit, at: to.id, foul: true, n: (this.last?.n ?? 0) + 1 };
    if (hit) { this.#chambers[this.#pos] = false; this.#count(); to.alive = false; } p.alive = false;
    this.#enter('foul', now, TIME.foul);
  }
  #resolve(now) {
    const hit = this.#chambers[this.#pos], p = this.active;
    this.last = { id: p.id, seat: p.seat, hit, n: (this.last?.n ?? 0) + 1 };
    if (hit) { this.#chambers[this.#pos] = false; this.#count(); p.alive = false; }
    this.#enter('resolve', now, hit ? TIME.resolveLoaded : TIME.resolveEmpty);
  }
  tick(now) {
    if (this.phase === 'over') return false;
    if (this.until) {
      if (now < this.until) return false;
      if (this.phase === 'spin') this.#enter('turn', now);
      else if (this.phase === 'resolve' || this.phase === 'foul') {
        const left = this.players.filter(p => p.alive);
        if (left.length < 2) { this.winner = left[0]?.id ?? null; this.#enter('over', now); }
        else if (!this.loaded) { this.#next(); this.round++; this.#enter('configure', now); }
        else if (!this.active.alive) { this.#next(); this.#enter('spin', now); }                       // the round is still in it: the next person spins for themselves
        else this.#enter('respin', now);      // whoever holds the gun must spin it again before passing it
      } else if (this.phase === 'respin') { this.#next(); this.#enter('turn', now); }
      return true;
    }
    // someone wandered off or lost connection: the table plays for them so nobody is stuck
    if (now - this.since < (this.active.here ? TIME.idle : TIME.away)) return false;
    const id = this.active.id;
    if (this.phase === 'configure') { if (!this.loaded) this.act(id, { a: 'load', i: 0 }, now); return this.act(id, { a: 'close' }, now); }
    return this.act(id, { a: this.phase === 'turn' ? 'pull' : 'spin' }, now);
  }
  setHere(id, here, now) {
    const p = this.players.find(p => p.id === id); if (!p || p.here === here) return;
    p.here = here; if (p === this.active) this.since = now; this.seq++;
  }
  // What everyone may see. The chambers are only listed while the cylinder is open; the position never is.
  view() {
    return { phase: this.phase, moving: !!this.until, seq: this.seq, round: this.round, turn: this.turn, loaded: this.loaded,
      chambers: this.phase === 'configure' ? [...this.#chambers] : null, last: this.last && { ...this.last }, winner: this.winner,
      players: this.players.map(p => ({ ...p })) };
  }
  // The host left: a new host carries on from the public view. The old hidden position is gone, so it spins again.
  static resume(v, opt = {}) {
    const g = new Game(v.players, opt), now = opt.now ?? 0;
    g.players = v.players.map(p => ({ ...p }));
    Object.assign(g, { turn: v.turn, round: v.round, last: v.last, winner: v.winner });
    for (let i = 0; i < CHAMBERS; i++) g.#chambers[i] = v.chambers ? !!v.chambers[i] : i < Math.min(1, v.loaded);
    g.#count(); g.#pos = g.rand(CHAMBERS);
    const ms = { foul: TIME.foul, resolve: v.last?.hit ? TIME.resolveLoaded : TIME.resolveEmpty, }[v.phase] || (v.moving ? TIME.spinning : 0);
    g.seq = v.seq; g.#enter(v.phase, now, ms);
    return g;
  }
}
