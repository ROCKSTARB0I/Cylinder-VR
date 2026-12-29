// Computer players. They only ever get the public view, the same thing a person sees, so they can't cheat.
import { who as persona } from './cast.js';
export class AI {
  constructor(rand = Math.random) { this.rand = rand; this.key = ''; this.at = 0; this.want = 0; }
  // Returns the next action for the active computer player, or null while it is still thinking.
  think(v, now) {
    const p = v.players[v.turn];
    if (!p?.ai || !p.alive || v.moving || !['configure', 'spin', 'respin', 'turn'].includes(v.phase)) return null;
    const who = persona(p.look), key = v.seq + ':' + p.id, r = this.rand;
    if (key !== this.key) {                                                                  // times leave room for hands to actually do each thing
      this.key = key; const scared = 1 - who.nerve;
      this.at = now + (v.phase === 'turn' ? 3000 + r() * 1700 + scared * r() * 5200 : v.phase === 'configure' ? (v.loaded ? 1100 : 3000) + r() * 700 : v.phase === 'respin' ? 1500 + r() * 900 : 900 + r() * 500);
    }
    if (now < this.at) return null;
    if (v.phase === 'configure') return v.loaded ? { a: 'close' } : { a: 'load', i: Math.floor(r() * 6) };
    return { a: v.phase === 'turn' ? 'pull' : 'spin' };
  }
}
