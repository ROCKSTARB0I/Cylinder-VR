// The whole game, with no graphics and no network. Only the host (or a solo game) runs this.
// Configure -> Spin -> Turn -> Resolve -> Respin -> next Turn ... until one player is left.
// House rules:  bluff   on your turn you may look into the cylinder, then slide the gun to the next player and swear it is empty.
//                       They either pull it on themselves or call you a liar. Called, you have to pull it. If you told the truth, they go next, blind.
//               rounds  how many rounds are loaded (1 to 3)       spin   whether it is spun again before every pass
export const CHAMBERS = 6, MIN_PLAYERS = 2, MAX_PLAYERS = 6;
export const TIME = { spinning: 2600, resolveEmpty: 2200, resolveLoaded: 8500, foul: 11500, idle: 45000, away: 8000 };

export const HOUSE = { bluff: true, rounds: 1, spin: true };
export const house = r => ({ bluff: r?.bluff !== false, rounds: Math.max(1, Math.min(3, Math.floor(+r?.rounds) || 1)), spin: r?.spin !== false });

export function secureInt(n) {                       // fair 0..n-1 (no modulo bias)
  const lim = Math.floor(0x100000000 / n) * n, b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}

export class Game {
  #chambers = Array(CHAMBERS).fill(false);
  #pos = 0;
  constructor(players, { rand = secureInt, now = 0, rules } = {}) {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new Error('needs 2 to 6 players');
    this.rand = rand; this.rules = house(rules); this.offer = null; this.looked = null; this.blind = null; this.said = null;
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
      if (m.a === 'load' && Number.isInteger(m.i) && m.i >= 0 && m.i < CHAMBERS && !this.#chambers[m.i] && this.loaded < this.rules.rounds) {
        this.#chambers[m.i] = true; this.#count(); this.seq++; return true;
      }
      if (m.a === 'close' && this.loaded === this.rules.rounds) { this.#enter('spin', now); return true; }
      return false;
    }
    if ((this.phase === 'spin' || this.phase === 'respin') && m.a === 'spin' && !this.until) {
      this.#pos = this.rand(CHAMBERS); this.#enter(this.phase, now, TIME.spinning); return true;
    }
    if (this.phase === 'turn' && m.a === 'look' && this.canLook) { this.looked = { id, mask: m.key ? 1 : 0, tell: Number.isFinite(m.tell) ? Math.max(0, Math.min(1, m.tell)) : 0 }; this.since = now; this.seq++; return true; }
    if (this.phase === 'turn' && m.a === 'offer' && this.looked && !this.offer) { this.offer = { from: id, tell: this.looked.tell, called: false, sway: 0 }; this.looked = null; this.#next(); this.offer.to = this.active.id; this.#enter('turn', now); return true; }
    if (this.phase === 'turn' && m.a === 'call' && this.offer?.to === id && !this.offer.called) { this.offer.called = true; this.turn = this.players.findIndex(p => p.id === this.offer.from); this.#enter('turn', now); return true; }
    if (this.phase === 'turn' && m.a === 'pull') { this.#resolve(now); return true; }
    if (this.phase === 'turn' && m.a === 'shoot') { const to = this.players.find(p => p.id === m.at); if (!to?.alive || to.id === id) return false; this.#foul(to, now); return true; }
    return false;
  }
  // A computer player answers something said to them. If it was about an offer still on the table, how it was put changes how far they believe it.
  speak(to, slot, sway = 0, from = null) {
    const p = this.players.find(x => x.id === to), o = this.offer; if (!p?.ai || !p.alive || this.phase === 'over' || !/^[a-z0-9]{2,8}$/.test(slot)) return false;
    if (o && !o.called && o.from === from && o.to === to && Number.isFinite(sway)) o.sway = Math.max(-.25, Math.min(.45, o.sway + sway));
    this.said = { id: to, slot, n: (this.said?.n ?? 0) + 1 }; return true;
  }
  get canLook() { return this.rules.bluff && this.phase === 'turn' && !this.looked && !this.offer && this.blind !== this.active.id; }
  // What the player who looked saw. Only the host has this. It goes out mixed with a secret bit that player chose, so nobody else can read it.
  seen(id) { return this.looked?.id === id ? this.#chambers[this.#pos] : null; }
  #foul(to, now) {                                     // shooting anyone but yourself: disqualified, whether or not the round was there
    const hit = this.#chambers[this.#pos], p = this.active;
    this.offer = this.looked = this.blind = null; this.last = { id: p.id, seat: p.seat, hit, at: to.id, foul: true, n: (this.last?.n ?? 0) + 1 };
    if (hit) { this.#chambers[this.#pos] = false; this.#count(); to.alive = false; } p.alive = false;
    this.#enter('foul', now, TIME.foul);
  }
  #resolve(now) {
    const hit = this.#chambers[this.#pos], p = this.active, o = this.offer; this.blind = o?.called && !hit ? o.to : null; this.offer = this.looked = null;          // called an honest player a liar: your own turn comes with no look
    this.last = { id: p.id, seat: p.seat, hit, ...(o && { from: o.from, to: o.to, called: o.called }), n: (this.last?.n ?? 0) + 1 };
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
        else if (!this.rules.spin) { this.#pos = (this.#pos + 1) % CHAMBERS; this.#next(); this.#enter('turn', now); }          // the next chamber is the next player's
        else this.#enter('respin', now);      // whoever holds the gun must spin it again before passing it
      } else if (this.phase === 'respin') { this.#next(); this.#enter('turn', now); }
      return true;
    }
    // someone wandered off or lost connection: the table plays for them so nobody is stuck
    if (now - this.since < (this.active.here ? TIME.idle : TIME.away)) return false;
    const id = this.active.id;
    if (this.phase === 'configure') { for (let i = 0; i < CHAMBERS; i++) this.act(id, { a: 'load', i }, now); return this.act(id, { a: 'close' }, now); }
    return this.act(id, { a: this.phase === 'turn' ? 'pull' : 'spin' }, now);
  }
  setHere(id, here, now) {
    const p = this.players.find(p => p.id === id); if (!p || p.here === here) return;
    p.here = here; if (p === this.active) this.since = now; this.seq++;
  }
  // What everyone may see. The chambers are only listed while the cylinder is open; the position never is.
  view() {
    return { phase: this.phase, moving: !!this.until, seq: this.seq, round: this.round, turn: this.turn, loaded: this.loaded,
      chambers: this.phase === 'configure' ? [...this.#chambers] : null, last: this.last && { ...this.last }, winner: this.winner, said: this.said, rules: { ...this.rules }, blind: this.blind,
      offer: this.offer && { ...this.offer }, looked: this.looked && { id: this.looked.id, bit: (this.#chambers[this.#pos] ? 1 : 0) ^ this.looked.mask, tell: this.looked.tell },
      players: this.players.map(p => ({ ...p })) };
  }
  // The host left: a new host carries on from the public view. The old hidden position is gone, so it spins again.
  static resume(v, opt = {}) {
    const g = new Game(v.players, { ...opt, rules: v.rules }), now = opt.now ?? 0;
    g.players = v.players.map(p => ({ ...p }));
    Object.assign(g, { turn: v.turn, round: v.round, last: v.last, winner: v.winner, blind: v.blind ?? null, offer: null });
    for (let i = 0; i < CHAMBERS; i++) g.#chambers[i] = v.chambers ? !!v.chambers[i] : i < v.loaded;
    g.#count(); g.#pos = g.rand(CHAMBERS);
    const ms = { foul: TIME.foul, resolve: v.last?.hit ? TIME.resolveLoaded : TIME.resolveEmpty, }[v.phase] || (v.moving ? TIME.spinning : 0);
    g.seq = v.seq; g.#enter(v.phase, now, ms);
    return g;
  }
}
