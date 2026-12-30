// Every sound in the game, built from the parts that make it in real life. Pure maths: no browser needed, so tests can measure it.
export const SR = 48000;
const TAU = Math.PI * 2;
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const buf = s => new Float32Array(Math.ceil(s * SR));
const add = (o, x, at = 0, g = 1) => { const n = Math.round(at * SR); for (let i = 0; i < x.length && n + i < o.length; i++) if (n + i >= 0) o[n + i] += x[i] * g; return o; };
const noise = (s, r) => { const o = buf(s); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; };
const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
// biquad, cutoff may move over time
function bq(x, type, f, q = 0.707) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2; const mov = typeof f === 'function';
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (mov && i % 16 === 0)) {
      const w = TAU * Math.min(SR * 0.48, Math.max(10, mov ? f(i / SR) : f)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
      if (type === 'lp') { b0 = b2 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; } else { b0 = al / a0; b1 = 0; b2 = -b0; }
      a1 = -2 * c / a0; a2 = (1 - al) / a0;
    }
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
// a struck solid: a set of ringing modes [Hz, seconds to die, loudness] plus the tiny crunch of the contact itself
function struck(modes, r, { len = 0.25, contact = 0.0012, crunch = 0.5, detune = 0.012, soft = 0.0002 } = {}) {
  const o = buf(len);
  for (const [f0, t, g] of modes) { const f = f0 * (1 + (r() - 0.5) * 2 * detune), ph = r() * 0.6, a = g * (0.8 + r() * 0.4); for (let i = 0; i < o.length; i++) { const s = i / SR; o[i] += a * Math.sin(TAU * f * s + ph) * Math.exp(-s * 6.9 / t) * (1 - Math.exp(-s / soft)); } }
  return add(o, env(bq(noise(contact * 9, r), 'hp', 1800), s => Math.exp(-s / contact)), 0, crunch);
}
const FRAME = [[412, .05, .5], [1130, .07, .55], [2380, .06, .5], [3710, .05, .42], [5240, .04, .3], [7900, .025, .2]];
const PAWL = [[2150, .022, .4], [3680, .03, .55], [5420, .026, .5], [8300, .016, .32], [11200, .01, .2]];
const BRASS = [[3120, .16, .4], [5270, .22, .5], [7840, .17, .36], [10900, .1, .25], [13600, .06, .15]];
const WOOD = [[92, .16, .9], [148, .12, .6], [263, .08, .45], [418, .055, .3], [760, .03, .18]];
const scrape = (s, r, lo, hi, shape) => env(bq(bq(noise(s, r), 'hp', lo), 'lp', hi), shape);
const bump = L => s => s < L ? Math.sin(Math.PI * s / L) ** 1.5 : 0;
function drop(r, f, g = 1) { const L = 0.05 + r() * 0.05, o = buf(L); let ph = 0; for (let i = 0; i < o.length; i++) { const s = i / SR; ph += TAU * f * (1 + s * 9) / SR; o[i] = Math.sin(ph) * Math.exp(-s * 70) * g * Math.min(1, s * 900); } return o; }   // a bubble closing in liquid
function wet(s, r, density, lo = 350, hi = 2600) { const o = buf(s), n = density * s; for (let k = 0; k < n; k++) add(o, drop(r, lo * (hi / lo) ** r(), 0.12 + r() * 0.3), s * r() ** 1.8); return o; }

export const ONE = {
  click: r => struck(PAWL, r, { len: .06 }),
  hammerFall: r => { const o = buf(.3); add(o, struck(PAWL, r, { len: .05 }), 0, .35); add(o, struck(FRAME, r, { len: .22, crunch: 1 }), .011, 1); add(o, struck([[190, .05, .6]], r, { len: .08 }), .011, .7); add(o, struck(PAWL, r, { len: .06 }), .034, .16); return o; },
  cock: r => { const o = buf(.42); add(o, scrape(.17, r, 1500, 6000, bump(.17)), 0, .07); add(o, struck(PAWL, r, { len: .06 }), .075, .5); add(o, struck(FRAME, r, { len: .16 }), .172, .8); add(o, struck(PAWL, r), .18, .55); for (let i = 0, k = Math.round(.18 * SR); k + i < o.length; i++) o[k + i] += .035 * Math.sin(TAU * 1870 * i / SR) * Math.exp(-i / SR * 24); return o; },
  trigger: r => { const o = buf(.34); add(o, scrape(.3, r, 900, 3800, s => s / .3 * (.7 + .3 * Math.sin(s * 210))), 0, .06); add(o, struck(PAWL, r, { len: .04 }), .13, .1); add(o, struck(PAWL, r, { len: .04 }), .27, .16); return o; },
  open: r => { const o = buf(.5); add(o, struck(PAWL, r), 0, .55); add(o, scrape(.16, r, 1100, 5200, bump(.16)), .03, .1); add(o, struck(FRAME, r, { len: .25 }), .17, .85); add(o, struck([[640, .11, .4], [1710, .09, .3]], r), .172, .5); return o; },
  close: r => { const o = buf(.45); add(o, scrape(.08, r, 1300, 6000, bump(.08)), 0, .12); add(o, struck(FRAME, r, { len: .3, crunch: 1.3 }), .08, 1.2); add(o, struck([[205, .06, .8]], r), .08, .8); add(o, struck(PAWL, r), .093, .7); return o; },
  load: r => { const o = buf(.42); add(o, struck(BRASS, r, { len: .2, crunch: .15 }), 0, .16); add(o, scrape(.13, r, 2400, 9000, s => .4 + s * 4), .05, .08); add(o, struck([[1480, .035, .5], ...BRASS.map(([f, t, g]) => [f * .82, t * .3, g * .5])], r), .185, .7); return o; },
  unload: r => { const o = buf(.35); add(o, scrape(.12, r, 2200, 8500, bump(.12)), 0, .09); add(o, struck(BRASS, r, { len: .24 }), .11, .3); return o; },
  brass: r => { const o = buf(1.5); let t = 0, v = 1, gap = .21; while (v > .03 && t < 1.25) { add(o, struck(BRASS, r, { len: .3, detune: .03, crunch: .3 }), t, v * .5); add(o, struck(WOOD.slice(2), r, { len: .08 }), t, v * .25); t += gap * (.85 + r() * .3); gap *= .68; v *= .62; } return o; },
  spin: r => { const o = buf(2.6); let t = .02, rate = 46; while (t < 2.45) { add(o, struck(PAWL, r, { len: .05, detune: .02 }), t, .2 + .24 * (1 - rate / 60) + r() * .05); t += 1 / rate; rate *= rate > 14 ? .972 : .86; if (rate < 3.2) break; } add(o, struck(FRAME, r, { len: .1 }), Math.min(t, 2.45), .35); return add(o, scrape(1.9, r, 2600, 7000, s => Math.exp(-s * 1.7)), 0, .035); },
  // .38 in a small room: primer, shock front, blast, the air pushed out of the way, the frame ringing
  shot: r => {
    const o = buf(1.7); add(o, struck(FRAME, r, { len: .02 }), 0, .4); const t0 = .004, k = Math.round(t0 * SR);
    for (let i = 0; i < 46; i++) o[k + i] += 2.6 * (1 - i / 21) * Math.exp(-i / 30);
    add(o, env(bq(noise(.5, r), 'lp', s => 15000 * Math.exp(-s * 26) + 420), s => Math.exp(-s * 25)), t0, 2.3);
    add(o, env(bq(noise(1.5, r), 'lp', s => 1700 * Math.exp(-s * 5) + 90), s => (1 - Math.exp(-s * 160)) * Math.exp(-s * 6)), t0, 1.35);
    let ph = 0; for (let i = k; i < o.length; i++) { const s = (i - k) / SR; ph += TAU * (38 + 95 * Math.exp(-s * 24)) / SR; o[i] += 1.5 * Math.sin(ph) * Math.exp(-s * 10); }
    add(o, struck(FRAME, r, { len: .3 }), t0 + .012, .25); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.15); return o; },
  splat: r => { const o = buf(.9); add(o, env(bq(noise(.14, r), 'lp', s => 5200 * Math.exp(-s * 28) + 260), s => Math.exp(-s * 34)), 0, 1.5); add(o, struck([[74, .1, 1], [131, .06, .6]], r, { len: .15, crunch: 0 }), 0, .8); add(o, wet(.8, r, 95), .012, 1); for (let i = 0; i < 26; i++) add(o, env(bq(noise(.02, r), 'bp', 900 + r() * 3600, 1.4), s => Math.exp(-s * 260)), .05 + .55 * r() ** 1.6, .5 * (.3 + r())); return o; },
  bone: r => { const o = buf(.25); for (let i = 0; i < 7; i++) add(o, struck([[900 + r() * 700, .014, .6], [2100 + r() * 1500, .01, .5]], r, { len: .04, crunch: 1 }), i ? .1 * r() : 0, i ? .3 + r() * .4 : 1); return o; },
  // guts shifting and spilling: thick wet flesh pulled apart, air sucked through it, fat slow bubbles, then a heavy slop. Every take is put together differently.
  gut: r => {
    const L = .55 + r() * .75, o = buf(L + .35), n = 2 + Math.floor(r() * 3); let t = .01;
    for (let k = 0; k < n; k++) { const d = .1 + r() * .24, a = 240 + r() * 260, b = 500 + r() * 900, up = r() < .5, w = 11 + r() * 22, ph = r() * 6, g = .6 + r() * .6, e = s => bump(d)(s) * (.45 + .55 * Math.sin(s * w * TAU + ph) ** 2);
      const f = s => { const u = Math.min(1, s / d); return a + (b - a) * (up ? u * u : (1 - u) ** 2) + 70 * Math.sin(s * w * 9); };
      add(o, env(bq(noise(d, r), 'bp', f, 3.4), e), t, 2.6 * g); add(o, env(bq(noise(d, r), 'bp', s => f(s) * 2.3, 2.6), e), t, .8 * g); add(o, env(bq(noise(d, r), 'lp', 210), bump(d)), t, 1.5 * g);
      if (r() < .6) add(o, drop(r, 130 + r() * 170, .9), t + d * .85); t += d * (.55 + r() * .7); if (t > L - .2) break; }
    add(o, wet(L * .9, r, 16 + r() * 22, 140, 620), .03, .8);
    const at = Math.min(t, L - .05); add(o, env(bq(noise(.13, r), 'lp', s => 900 * Math.exp(-s * 24) + 160), s => (1 - Math.exp(-s * 500)) * Math.exp(-s * 26)), at, 1.6 + r()); add(o, struck([[62 + r() * 26, .09, 1]], r, { len: .14, crunch: 0, soft: .004 }), at, .5);
    return bq(o, 'lp', 3400); },
  gurgle: r => { const o = add(buf(2.2), wet(2, r, 42, 170, 900)); return add(o, env(bq(noise(2.2, r), 'bp', s => 520 + 180 * Math.sin(s * 9), 2), s => Math.max(0, Math.sin(s * 5.2)) * Math.exp(-s * 1.3)), 0, .5); },
  thud: r => { const o = buf(.9); add(o, struck(WOOD, r, { len: .4, crunch: .25, soft: .002 }), 0, 1.3); add(o, env(bq(noise(.2, r), 'lp', 330), s => Math.exp(-s * 24)), 0, 1.6); add(o, struck(WOOD, r, { len: .3, crunch: .1, soft: .003 }), .13, .5); for (let i = 0; i < 5; i++) add(o, struck([[2400 + r() * 2200, .1, .3], [6100 + r() * 900, .08, .2]], r, { len: .14 }), .02 + r() * .22, .1); return o; },
  creak: r => { const o = buf(.8); let t = 0; while (t < .7) { add(o, struck([[310, .02, .5], [690, .018, .5], [1240, .012, .3]], r, { len: .03, crunch: .2 }), t, .16 * Math.sin(Math.PI * t / .7) * (.5 + r())); t += .007 + .012 * r() + t * .01; } return o; },
  cloth: r => scrape(.35, r, 500, 5200, s => bump(.35)(s) * (.5 + .5 * Math.sin(s * 71) ** 2)),
  // steel laid down on, or lifted off, a wooden table
  set: r => { const o = buf(.5); add(o, struck(WOOD, r, { len: .3, crunch: .4 }), 0, .8); add(o, struck(FRAME, r, { len: .2 }), .001, .5); add(o, struck(FRAME, r, { len: .15 }), .055 + r() * .02, .28); add(o, struck(WOOD, r, { len: .2 }), .057, .3); return o; },
  // two pounds of steel dropped on boards: the wood booms, the frame rings, and the loose parts rattle
  clatter: r => { const o = buf(.7), k = .92 + r() * .16; add(o, struck(WOOD.map(([f, t, g]) => [f * k * 1.25, t * .8, g]), r, { len: .3, crunch: .5 }), 0, 1.15); add(o, struck([[1240 * k, .09, .5], [2310 * k, .13, .45], [3870 * k, .09, .3], [6240 * k, .05, .2]], r, { len: .35, crunch: 1.1 }), .0008, .75); add(o, struck(FRAME, r, { len: .24 }), .001, .5); for (let i = 0; i < 4; i++) add(o, struck(PAWL, r, { len: .05, detune: .05 }), .012 + r() * .09, .1 + r() * .16); return o; },
  lift: r => { const o = buf(.45); add(o, scrape(.16, r, 700, 4200, bump(.16)), 0, .16); add(o, struck(FRAME, r, { len: .15 }), .05, .2); add(o, struck(PAWL, r), .17, .16); add(o, scrape(.2, r, 300, 1900, bump(.2)), .18, .1); return o; },
  glass: r => { const o = buf(1.3); add(o, env(bq(noise(.12, r), 'hp', 2600), s => Math.exp(-s * 55)), 0, 1.1); for (let i = 0; i < 44; i++) { const t = i < 7 ? r() * .012 : .75 * r() ** 2, f = 2100 + r() * 7400; add(o, struck([[f, .07 + r() * .12, .5], [f * 1.61, .06, .32], [f * 2.33, .04, .2]], r, { len: .22, crunch: .25 }), t, (i < 7 ? .6 : .3) * (1 - t) * (.3 + r())); } return o; },
  clink: r => { const f = 2300 + r() * 500; return struck([[f, .5, .5], [f * 2.41, .3, .28], [f * 4.1, .14, .14]], r, { len: .7, crunch: .2 }); },
  bell: r => struck([[2093, 1.7, .5], [4310, 1.1, .3], [6350, .6, .2], [9120, .3, .12]], r, { len: 1.9, detune: .002, crunch: .4 }),
  dart: r => { const o = buf(.25); add(o, struck([[210, .05, .9], [390, .035, .6], [720, .02, .4]], r, { len: .12, crunch: .8 })); add(o, struck([[1900, .05, .3]], r), .002, .15); return o; },
  step: r => { const o = buf(.25); add(o, struck([[96, .07, .8], [170, .05, .5]], r, { len: .14, crunch: .15, soft: .002 })); add(o, env(bq(noise(.09, r), 'lp', 1900), s => Math.exp(-s * 50)), .004, .3); return o; },
  breathIn: r => env(bq(bq(noise(1.1, r), 'bp', s => 1500 + 500 * s, 1.1), 'hp', 500), bump(1.1)),
  breathOut: r => env(bq(bq(noise(1.4, r), 'bp', s => 1050 - 260 * s, 1.0), 'hp', 260), s => Math.min(1, s * 9) * Math.exp(-s * 2.6)),
  gasp: r => env(bq(add(noise(.5, r), noise(.5, r)), 'bp', s => 1300 + 2400 * s, 1.6), s => Math.min(1, s * 14) * Math.max(0, 1 - s / .46)),
  heart: r => { const o = buf(.6); for (const [t, f, g] of [[0, 52, 1], [.2, 66, .62]]) for (let i = 0, k = Math.round(t * SR); i < SR * .16; i++) { const s = i / SR; o[k + i] += g * Math.sin(TAU * f * s * (1 - s)) * Math.exp(-s * 26) * Math.min(1, s * 300); } return o; },
  // the disqualification: a fire-bell strike, a big blade winding up, screaming at speed, and going through bone
  alarm: r => add(struck([[1180, .9, .8], [2350, .6, .6], [3120, .5, .5], [4710, .3, .4], [6900, .16, .2]], r, { len: 1.1, detune: .004, crunch: .7 }), struck([[1192, .8, .5], [2391, .5, .3]], r, { len: 1, detune: .004 }), .012, .6),
  sawup: r => { const o = buf(2.2); let p = 0, q = 0; const n = bq(noise(2.2, r), 'bp', s => 500 + 2600 * Math.min(1, s / 1.8) ** 2, 1.2); for (let i = 0; i < o.length; i++) { const s = i / SR, k = 1 - Math.exp(-s * 1.7), f = 38 + 170 * k; p = (p + f / SR) % 1; q = (q + f * 7.02 / SR) % 1; o[i] = ((2 * p - 1) * .3 + Math.sin(TAU * q) * .22 * k + n[i] * .5 * k) * Math.min(1, s * 6); } return bq(o, 'hp', 60); },
  saw: r => { const o = buf(4.6); let p = 0, q = 0, z = 0; const n = bq(noise(4.6, r), 'bp', 3300, 1.4), m = bq(noise(4.6, r), 'hp', 6000); for (let i = 0; i < o.length; i++) { const s = i / SR, f = 206 + 3 * Math.sin(s * 9); p = (p + f / SR) % 1; q = (q + f * 7.02 / SR) % 1; z = (z + f * 11.3 / SR) % 1; o[i] = ((2 * p - 1) * .24 + Math.sin(TAU * q) * .3 + Math.sin(TAU * z) * .13 + n[i] * .55 + m[i] * .1) * Math.min(1, s * 12) * Math.min(1, (4.6 - s) * 1.6); } return bq(o, 'hp', 90); },
  sawcut: r => { const o = buf(2.1); const n = noise(2.1, r), b = bq(noise(2.1, r), 'bp', s => 1500 - 500 * s, 1.1); let p = 0; for (let i = 0; i < o.length; i++) { const s = i / SR, f = 150 - 38 * s + 14 * Math.sin(s * 31); p = (p + f / SR) % 1; const t = p < .3 ? 1 : .22; o[i] = Math.tanh((b[i] * 2.2 * t + (2 * p - 1) * .5 + n[i] * .12 * t) * 1.7) * Math.min(1, s * 25) * Math.min(1, (2.1 - s) * 3); } add(o, wet(1.9, r, 70), .05, .9); for (let i = 0; i < 16; i++) add(o, struck([[700 + r() * 900, .02, .7], [2300 + r() * 1200, .012, .5]], r, { len: .05, crunch: 1 }), .05 + r() * 1.6, .35); return o; },
  slide: r => add(env(bq(noise(.75, r), 'bp', s => 900 + 500 * Math.sin(s * 7), .8), s => Math.sin(Math.min(1, s / .7) * Math.PI) ** .7), struck([[410, .05, .5], [1700, .03, .4]], r, { len: .12 }), .66, .5),
};
// Which sounds have several takes, so nothing repeats exactly
export const TAKES = { click: 6, hammerFall: 3, load: 4, gut: 10, splat: 3, creak: 4, brass: 3, cloth: 3, glass: 3, clink: 3, dart: 3, step: 4, set: 2, clatter: 5, breathIn: 3, breathOut: 3, thud: 2 };

// wraps the end over the start, so a loop has no seam
function seamless(x, s) { const n = Math.round(s * SR), L = x.length - n, o = x.slice(0, L); for (let i = 0; i < n; i++) { const a = i / n; o[i] = x[i] * Math.sqrt(a) + x[L + i] * Math.sqrt(1 - a); } return o; }
export const LOOP = {
  // the room: ventilation, mains hum in the lamp, a refrigerator two rooms away
  room: r => { const n = noise(13, r), o = bq(bq(n, 'lp', 210), 'hp', 28); for (let i = 0; i < o.length; i++) { const s = i / SR; o[i] = o[i] * (1 + .2 * Math.sin(TAU * s / 12)) + .006 * Math.sin(TAU * 60 * s) + .009 * Math.sin(TAU * 120 * s) + .003 * Math.sin(TAU * 240 * s) + .0016 * Math.sin(TAU * 360 * s); } return seamless(o, 1); },
  lamp: r => { const o = buf(5); for (let i = 0; i < o.length; i++) { const s = i / SR; let v = 0; for (let h = 1; h < 14; h++) v += Math.sin(TAU * 120 * h * s + h * h) / h ** 1.1; o[i] = v * .05 * (1 + .08 * Math.sin(TAU * .5 * s)); } return bq(o, 'hp', 300).slice(SR); },   // it repeats every 4 s exactly; the first second is the filter settling
  // an original 126 BPM club track (16 bars), played clean here; the wall and door do the muffling
  club: r => {
    const bpm = 126, st = 60 / bpm / 4, bars = 16, L = bars * 16 * st, o = buf(L + .5), kick = buf(.42), hat = env(bq(noise(.07, r), 'hp', 7500), s => Math.exp(-s * 75)), clap = env(bq(noise(.22, r), 'bp', 1500, .9), s => (s < .03 ? .6 + .4 * Math.sin(s * 600) : 1) * Math.exp(-s * 21));
    let ph = 0; for (let i = 0; i < kick.length; i++) { const s = i / SR; ph += TAU * (46 + 150 * Math.exp(-s * 42)) / SR; kick[i] = Math.tanh(1.8 * Math.sin(ph) * Math.exp(-s * 8.5)); }
    const bass = [0, 0, 12, 0, 3, 0, 0, 10, 0, 0, 12, 0, -2, 0, 5, 3], roots = [0, 0, -4, -2];
    for (let b = 0; b < bars; b++) { const calm = b % 8 === 7;
      for (let n = 0; n < 16; n++) { const t = (b * 16 + n) * st;
        if (n % 4 === 0 && !(calm && n > 7)) add(o, kick, t, .95); if (n % 4 === 2) add(o, hat, t, .28); if (b >= 4 && n % 2) add(o, hat, t, .1); if (b >= 4 && n % 8 === 4) add(o, clap, t, .5);
        if (n % 4) { const f = 43.65 * 2 ** ((bass[n] + roots[(b >> 2) & 3]) / 12), x = buf(st * 1.3); let p = 0; for (let i = 0; i < x.length; i++) { p = (p + f / SR) % 1; x[i] = 2 * p - 1 + .5 * Math.sin(TAU * p); } add(o, env(bq(x, 'lp', s => 180 + 950 * Math.exp(-s * 20), 2.2), s => Math.min(1, s * 400) * Math.exp(-s * 9)), t, .5); }
        if (b >= 8 && [0, 3, 6, 11].includes(n)) for (const c of [0, 3, 7]) { const f = 174.6 * 2 ** ((c + roots[(b >> 2) & 3]) / 12), x = buf(.3); for (let i = 0; i < x.length; i++) { const s = i / SR; x[i] = Math.sign(Math.sin(TAU * f * s)) * Math.exp(-s * 13) * Math.min(1, s * 500); } add(o, bq(x, 'lp', 1500), t, .07); } } }
    const n = Math.round(L * SR), out = o.slice(0, n); for (let i = n; i < o.length; i++) out[i - n] += o[i]; return out.map(x => Math.tanh(x * .8)); },
  // two more for the jukebox: a slow, smoky one and a hard, distorted one
  slow: r => tune(r, { bpm: 82, bars: 8, bass: [0, null, null, 0, null, null, 7, null, 3, null, null, 3, null, 5, null, null], roots: [0, -4, -5, -7], f0: 49, kick: [0, 7, 10], snare: [4, 12], hats: 2, swing: .3, chords: [[0, 3, 7, 10, 14], [0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 10]], at: [2, 11], wave: 'keys', cut: 700 }),
  dirty: r => tune(r, { bpm: 138, bars: 16, bass: [0, 0, null, 0, 0, null, 1, 0, 0, null, 0, 0, 3, null, 1, null], roots: [0, 0, 3, 1], f0: 41.2, kick: [0, 4, 8, 12, 14], snare: [4, 12], hats: 1, swing: 0, chords: [[0, 7, 12]], at: [0, 10], wave: 'saw', cut: 2400, drive: 2.6 }),
};
function tune(r, o) {
  const st = 60 / o.bpm / 4, L = o.bars * 16 * st, x = buf(L + .9), kick = buf(.36), hat = env(bq(noise(.06, r), 'hp', 7800), s => Math.exp(-s * 80)), sn = add(env(bq(noise(.24, r), 'bp', 1900, .7), s => Math.exp(-s * 19)), env(buf(.2).map((_, i) => Math.sin(TAU * 185 * i / SR)), s => Math.exp(-s * 26)), 0, .5);
  let ph = 0; for (let i = 0; i < kick.length; i++) { const s = i / SR; ph += TAU * (44 + 120 * Math.exp(-s * 38)) / SR; kick[i] = Math.tanh(1.6 * Math.sin(ph) * Math.exp(-s * 9)); }
  for (let b = 0; b < o.bars; b++) { const root = o.roots[(b * 4 / o.bars) | 0]; for (let n = 0; n < 16; n++) { const t = (b * 16 + n + (n % 2 ? o.swing : 0)) * st;
    if (o.kick.includes(n)) add(x, kick, t, .9); if (o.snare.includes(n)) add(x, sn, t, .46); if (n % o.hats === 0) add(x, hat, t, n % 4 === 2 ? .2 : .1);
    if (o.bass[n] !== null) { const f = o.f0 * 2 ** ((o.bass[n] + root) / 12), y = buf(st * 1.9); let p = 0; for (let i = 0; i < y.length; i++) { p = (p + f / SR) % 1; y[i] = o.drive ? 2 * p - 1 : Math.sin(TAU * p) + .3 * Math.sin(TAU * 2 * p); } if (o.drive) bq(y, 'lp', s => 220 + 1500 * Math.exp(-s * 14), 3); for (let i = 0; i < y.length; i++) { const s = i / SR; y[i] = Math.tanh(y[i] * (o.drive || 1.2)) * Math.min(1, s * 300) * Math.exp(-s * (o.drive ? 8 : 4)) * Math.min(1, (y.length - i) / 400); } add(x, y, t, .42); }
    if (o.at.includes(n)) { const C = o.chords[(b * 4 / o.bars | 0) % o.chords.length]; for (const c of C) { const f = o.f0 * 4 * 2 ** ((c + root) / 12), y = buf(o.wave === 'keys' ? .85 : .3); let p = r(); for (let i = 0; i < y.length; i++) { const s = i / SR; p = (p + f / SR) % 1; y[i] = (o.wave === 'keys' ? (Math.sin(TAU * p) + .35 * Math.sin(TAU * 2 * p) * Math.exp(-s * 9)) * (1 + .12 * Math.sin(TAU * 5 * s)) : 2 * p - 1) * Math.min(1, s * 350) * Math.exp(-s * (o.wave === 'keys' ? 3.4 : 11)) * Math.min(1, (y.length - i) / 900); } add(x, bq(y, 'lp', o.cut), t, .085); } } } }
  const n = Math.round(L * SR), out = x.slice(0, n); for (let i = n; i < x.length; i++) out[i - n] += x[i]; return out.map(v => Math.tanh(v * .85));
}
// Echo of the back room: separate bounces off table, walls, floor and ceiling, then a tail that dulls as it dies.
export function room(r, { size = [4.6, 2.7, 5.4], t60 = .55 } = {}) {
  const o = [buf(t60 * 1.6), buf(t60 * 1.6)];
  for (let ch = 0; ch < 2; ch++) {
    const ear = ch ? .09 : -.09;
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 2; y++) for (let z = -3; z <= 3; z++) { const n = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!n) continue; const d = Math.hypot(x * size[0] + ear, y * size[1] + .3, z * size[2] + .5), i = Math.round((d / 343 + r() * .0004) * SR); if (i < o[ch].length - 3) { const g = .72 ** n / d; o[ch][i] += g * .6; o[ch][i + 1] += g * .3; o[ch][i + 2] += g * .1; } }
    add(o[ch], env(bq(noise(t60 * 1.5, r), 'lp', s => 7500 * Math.exp(-s * 6) + 500), s => (1 - Math.exp(-s * 70)) * Math.exp(-6.9 * s / t60)), .008, .16);
  }
  return o;
}
export function level(x, peak) { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m; const f = Math.min(200, x.length >> 2); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; return x; }
