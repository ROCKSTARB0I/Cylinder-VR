// Everyone you can play as. The order matters: online games send the number.
export const CAST = [
  { id: 'marek', name: 'Marek Dvorak', nerve: .9, voice: .82 }, { id: 'sofia', name: 'Sofia Moretti', nerve: .75, voice: 1.24 },
  { id: 'teo', name: 'Teo Alvarez', nerve: .6, voice: 1 }, { id: 'priya', name: 'Priya Raman', nerve: .25, voice: 1.28 },
  { id: 'walt', name: 'Walt Jenkins', nerve: .8, voice: .76 }, { id: 'ines', name: 'Ines Baptiste', nerve: .55, voice: 1.18 },
  { id: 'kenji', name: 'Kenji Tanaka', nerve: .7, voice: .96 }, { id: 'declan', name: 'Declan Byrne', nerve: .4, voice: .88 },
  { id: 'naomi', name: 'Naomi Clarke', nerve: .5, voice: 1.15 }, { id: 'hana', name: 'Hana Seo', nerve: .3, voice: 1.34 }];
export const who = i => CAST[((i | 0) % CAST.length + CAST.length) % CAST.length];
