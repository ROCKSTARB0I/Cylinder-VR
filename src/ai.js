// Computer players. They only ever get the public view, the same thing a person sees, so they can't cheat. The one exception is what they
// see when they look into the cylinder, which any player gets to see on their own turn.
import { who as persona } from './cast.js';
export class AI {
  constructor(rand = Math.random) { this.rand = rand; this.key = ''; this.at = 0; this.lies = new Map(); this.offers = new Map(); this.n = 0; this.took = 0; }
  // Everyone at the table remembers who has been caught lying and who told the truth
  #watch(v, now) {
    const l = v.last; if (l && l.n !== this.n) { this.n = l.n; if (l.from) { const o = this.lies.get(l.from) || [0, 0]; o[l.hit ? 0 : 1]++; this.lies.set(l.from, o); } } if (l === null) { this.n = 0; this.lies.clear(); }
    if (v.phase === 'turn' && !v.offer && this.turnSeen !== v.turn + ':' + v.last?.n) { this.turnSeen = v.turn + ':' + v.last?.n; this.since = now; } if (v.offer && !this.offered) { this.offered = true; this.took = now - (this.since ?? now); } else if (!v.offer) this.offered = false;
  }
  // How sure this one is that they are being lied to, 0..1. A loaded chamber is rare, but a gun that comes round the table unfired is not a gift.
  doubt(v) { const o = v.offer, from = v.players.find(p => p.id === o.from), [lied, honest] = this.lies.get(o.from) || [0, 0]; return Math.max(.05, Math.min(.95, .34 + .16 * (v.loaded - 1) + (from?.ai ? (o.tell - .3) * .75 : Math.max(-.12, Math.min(.3, (this.took - 6500) / 16000))) + lied * .13 - honest * .1 + (o.sway || 0))); }
  // Returns the next action for the active computer player, or null while it is still thinking. saw = what they saw in the cylinder, if they looked.
  think(v, now, saw = null) {
    this.#watch(v, now); const p = v.players[v.turn];
    if (!p?.ai || !p.alive || v.moving || !['configure', 'spin', 'respin', 'turn'].includes(v.phase)) return null;
    const who = persona(p.look), key = v.seq + ':' + p.id, r = this.rand, scared = 1 - who.nerve, need = v.rules?.rounds ?? 1, o = v.offer;
    if (key !== this.key) {                                                                  // times leave room for hands to actually do each thing
      this.key = key; this.held = 0; this.roll = r(); this.callAt = now + 2000 + r() * 1300; this.plan = v.phase !== 'turn' ? null : o ? 'pull' : v.looked?.id === p.id ? (saw || r() < .3 ? 'offer' : 'pull') : v.rules?.bluff && v.blind !== p.id && r() < .82 ? 'look' : 'pull';
      this.at = now + (v.phase === 'turn' ? (this.plan === 'look' ? 2300 + r() * 1200 : this.plan === 'offer' ? 2200 + r() * 1300 : (o && !o.called ? 5200 : v.looked ? 5000 : v.rules?.bluff && !o && v.blind !== p.id ? 4900 : 3000) + r() * 1500 + scared * r() * 3600) : v.phase === 'configure' ? (v.loaded >= need ? 1100 : v.loaded ? 1500 : 3000) + r() * 700 : v.phase === 'respin' ? 1500 + r() * 900 : 900 + r() * 500);
    }
    if (v.phase === 'turn' && o && !o.called && now >= this.callAt && this.roll < this.doubt(v)) return { a: 'call' };          // decided late, so what you say to them counts
    if (now < this.at) return null;
    if (v.phase === 'configure') { if (v.loaded >= need) return { a: 'close' }; const free = [0, 1, 2, 3, 4, 5].filter(i => !v.chambers[i]); return { a: 'load', i: free[Math.floor(r() * free.length)] }; }
    if (this.plan === 'look') return { a: 'look' };
    return { a: v.phase === 'turn' ? this.plan : 'spin' };
  }
  // Somebody is talking to them: they hear it out first, but not forever
  wait(now, ms) { if (this.held > 9000) return; const add = Math.max(0, now + ms - this.callAt); this.held += add; this.callAt += add; this.at += add; }
  // How badly it shows. Lying shows more, steady people hide it better, and anybody can look guilty for no reason.
  tell(look, lying) { const s = 1 - persona(look).nerve, r = this.rand; return Math.max(0, Math.min(1, (lying ? .3 + .55 * s : .12 + .22 * s) + (r() - .5) * .42)); }
}
