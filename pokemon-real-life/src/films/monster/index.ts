// "It Becomes What It Eats", ~69 s: the film's one composition. Everything it needs is in film.ts (the shots),
// world.ts (the sets), looks.ts (the light) and monsterRig.ts (the creature). The burst times are looked up from
// words.json, like the cuts, so a re-take moves them too.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];
/** When the nth saying of a word starts and ends, in words.json. */
const word = (w: string, n = 0) => {
  const hit = words_.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`monster: "${w}" (#${n}) is not in words.json`);
  return hit;
};

export const monster: FilmDef = {
  id: 'Monster',
  duration: DURATION,
  words: words_,
  // Align caption hold to STYLE.md median (0.33s) while keeping house font/position/lead
  captions: { minHold: 0.33 },
  // the street going dark at once, and Jake's sneeze: the film's two panic beats
  bursts: [
    { a: word('out').s, b: word('out').e + 0.26, cx: 0.5, cy: 0.34 },
    { a: word('sparks').s, b: word('sparks').e + 0.2, cx: 0.58, cy: 0.36 },
  ],
  voice: 'monster/voice.wav',
  create: (canvas, o) => Film.create(canvas, o),
};
