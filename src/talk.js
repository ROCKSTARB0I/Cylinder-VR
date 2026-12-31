// What a person at the table makes of something said to them: who it was for, what was meant, and which of their own lines answers it.
import { who } from './cast.js';
const HEARD = { marek: 'merrick marrick marik mark merek maric marrow', sofia: 'sophia sofie sophie', teo: 'theo tayo tao tio mateo teyo', priya: 'pria prea preah freya', walt: 'walter waltz wald', ines: 'inez enes inis eness inness agnes', kenji: 'kenjy kenjee kenny ken', declan: 'deklan decklan deccan declin', naomi: 'neomi naiomi niomi', hana: 'hannah hanna anna' };   // how a listener tends to spell them
const TWO = { ins: 'ines', iness: 'ines', inez: 'ines', enez: 'ines', preya: 'priya', priyah: 'priya', deckland: 'declan', declin: 'declan', canji: 'kenji', kenje: 'kenji', nayomi: 'naomi', nowme: 'naomi', tayo: 'teo', teaoh: 'teo', teao: 'teo', mareck: 'marek', marick: 'marek', merrick: 'marek' };          // one name heard as two words
const words = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean);
function apart(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r.push(Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]))); p = r; } return p[b.length]; }
// Who was named. The last name said wins: "not you Walt, I mean Hana".
export function named(text, players) {
  let best = null; const W = words(text), two = W.map((w, i) => w + (W[i + 1] ?? '')); for (const w of W.flatMap((w, i) => TWO[two[i]] ? [TWO[two[i]]] : [w])) { const s = w.replace(/'s$/, ''); for (const p of players) { const [first, last] = who(p.look).name.toLowerCase().split(' '); if (s === first || s === last || HEARD[first]?.split(' ').includes(s) || (s.length > 4 && first.length > 4 && apart(s, first) === 1) || (s.length > 4 && last.length > 4 && apart(s, last) === 1)) best = p.id; } }
  return best;
}
// Noise that a listener writes down as if it were speech, and sentences it wrote down more than once
export const clean = t => { const s0 = t.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|[♪♫]/g, ' ').replace(/\s+/g, ' ').trim().split(' '), W = s0.map(w => words(w).join('')); let end = s0.length; for (let L = 2; L <= W.length / 2 && end === s0.length; L++) if (W.slice(0, L).join() === W.slice(L, 2 * L).join()) end = L; const s = s0.slice(0, end).join(' '); return /^(you|thanks? (you )?for watching|bye|\W*)[.! ]*$/i.test(s) ? '' : s; };
const MEAN = [
  ['trust', /\bdo you (believe|trust) me\b|\byou (believe|trust) me\b/],
  ['swear', /\b(you have|got|give you) my word\b|\b(i|i'd) (swear|promise)\b|\btrust me\b|\bbelieve me\b|\bi('m| am) (not lying|being honest|telling (you )?the truth|serious)\b|\b(i )?(would never|wouldn't|won't|don't) lie\b|\bhonest(ly)?,? it/],
  ['clear', /\b(it's|it is|its|that's|that one's|this one's|chamber is|chamber's|next one is|next one's|you're|you are) (completely |totally |definitely |really |all )?(empty|safe|clear|clean|fine to pull)\b|\b(there's )?(nothing|no (round|bullet)) (in|there|next)\b|\bnot loaded\b|^empty\b/],
  ['loaded', /\b(it's|it is|its|that's|chamber is|next one is|next one's) (loaded|live|not empty|full)\b|\bthere(('s)| is) (a|one) (round|bullet)\b|\byou('re| are) (going to|gonna) die\b|\bi (lied|was lying|am lying|'m lying)\b|\bi'm lying\b/],
  ['doubted', /\b(you('re| are)|you) (lying|a liar|full of|bluffing)\b|\bliar\b|\bbullshit\b|\bi don't (believe|trust|buy)\b|\bare you (lying|bluffing|telling|being honest|sure|serious)\b|\b(is it|is that|was it|that's) (really|actually|true)\b|\bdid you lie\b|\btell (me )?the truth\b|\bare you honest\b/],
  ['asked', /\bis (it|there|the)\b.*\b(empty|loaded|round|bullet|live|safe|one in)\b|\bwhat did you see\b|\bwhat's in (it|there)\b|\bwhat (was|is) in\b|\bdid you (look|see)\b|\bwhere('s| is) the (bullet|round)\b/],
  ['hurry', /\bhurry\b|\bcome on\b|\bget on with\b|\bjust (do|pull|shoot) it\b|\bpull (it|the trigger)\b|\bwhat are you waiting\b|\bfaster\b|\bgo (on|ahead) (then|already)\b|\btake your turn\b|\byour turn\b|\bany ?day now\b/],
  ['luck', /\bgood luck\b|\bbest of luck\b|\bhope you (make|live|survive|win)\b|\bgod bless\b/],
  ['rude', /\b(shut up|screw you|fuck (you|off)|piss off|idiot|stupid|moron|loser|ugly|asshole|bitch|dumb(ass)?|hate you|i('m| am)? ?(will|going to|gonna|'ll) (kill|shoot) you|hope you (die|lose)|you suck|coward)\b/],
  ['leave', /\b(leave|escape|get out|go home|run away|door|way out|let us out|break out)\b/],
  ['why', /\bwhy (are|did|do) (you|we)\b.*\b(here|play|come|do(ing)? this|sit)\b|\bwhat (are you doing|brings you|brought you) here\b|\bhow did you (end up|get) here\b|\bwhat's your story\b/],
  ['afraid', /\b(are|aren't) you (so |really |at all )?(scared|afraid|nervous|worried|frightened|shaking|sweating)\b|\byou (look|seem|sound) (so |really |pretty )?(scared|afraid|nervous|worried|pale)\b|\byou scared\b|\bdon't be (scared|afraid)\b/],
  ['comfort', /\bi('m| am) (so |really |very |pretty )?(scared|afraid|nervous|terrified|frightened|shaking|freaking)\b|\bi don't want to (die|do this|play)\b|\bhelp me\b|\bplease don't\b|\bi can't do this\b|\bi('m| am) (so )?sorry\b/],
  ['soothe', /\b(calm down|relax|breathe|it's (ok|okay|alright|all right)|you('re| are) (ok|okay|alright|gonna be|going to be)|don't worry|you('ve| have)? got this|be brave)\b/],
  ['how', /\bhow('re| are| you|'s it| is it)\b.*\b(you|doing|going|feel\w*|holding)\b|\b(are )?you (ok|okay|alright|all right)\b|\bwhat's up\b|\bhow do you feel\b/],
  ['joke', /\b(joke|funny|haha|ha ha|knock knock|lol|laugh|kidding)\b/],
  ['hello', /\b(hi|hello|hey there|hiya|howdy|yo|good (evening|morning|night)|nice to meet you|what's your name|who are you)\b|^hey\b/],
  ['thanks', /\b(thanks|thank you|cheers)\b/],
  ['no', /\b(will|would|are|can|do|did) you (going to |gonna )?(please )?(shoot|kill|give|help|stop|cheat|want to die|like)\b/],
  ['yes', /\b(can|do) you (hear|understand|see|speak|remember)\b|\bagree\b|\bright\?$|\byou ready\b|\bare you ready\b|\blook at me\b|\blisten\b/]];
export function mean(text) { const t = words(text).join(' ') + (/\?\s*$/.test(text) ? '?' : ''); for (const [k, r] of MEAN) if (r.test(t)) return k; return words(text).length < 2 ? 'huh' : /\?\s*$/.test(text) ? 'question' : 'said'; }
const SLOT = { asked: 'maybe', hurry: 'hurry', luck: 'luck', rude: 'rude', leave: 'leave', why: 'why', afraid: 'scared', comfort: 'calm', soothe: 'yes', how: 'fine', joke: 'joke', hello: 'hello', thanks: 'yes', no: 'no', yes: 'yes', huh: 'what', question: 'maybe', said: 'deep' };
// at: { selling: you just told them it is empty, sold: they told you, tell: how badly they show it, doubt: how sure they are you lie, before: their last answer }
export function answer(text, at = {}, rand = Math.random) {
  const m = mean(text); let slot = SLOT[m] ?? 'deep', sway = 0;
  if (at.selling) {                                                                                                                  // you are trying to make them believe you, and how you put it matters
    if (m === 'swear') sway = -.14; else if (m === 'clear') sway = -.09; else if (m === 'soothe' || m === 'luck') sway = -.05; else if (m === 'loaded') sway = .4; else if (m === 'hurry') sway = .1; else if (m === 'rude') sway = .14; else if (m === 'joke') sway = .06;
    if (/\b(um+|uh+|er+|maybe|probably|i think|i guess|kind of)\b/i.test(text)) sway += .09;                                       // it shows
  }
  if (m === 'trust' || ((m === 'swear' || m === 'clear') && at.selling)) slot = (at.doubt ?? .4) + sway > .45 ? 'no' : rand() < .5 ? 'deep' : 'yes'; else if (m === 'swear' || m === 'clear') slot = 'deep'; else if (m === 'loaded') slot = at.selling ? 'what' : 'scared';
  if (m === 'doubted' || (m === 'asked' && at.sold)) slot = at.sold ? ((at.tell ?? 0) > .6 && rand() < .4 ? 'scared' : 'honest') : m === 'doubted' ? 'honest' : 'maybe';
  if (slot === at.before && slot === 'deep') slot = 'what';
  return { m, slot, sway };
}
