// Film C: "The Quiet Reason" (69.4s)
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const WORDS = words as Word[];
const wStart = (w: string, n = 0) => WORDS.filter((x) => x.w === w)[n]?.s ?? 0;

export const warden: FilmDef = {
  id: 'Warden',
  duration: DURATION,
  words: WORDS,
  // Align caption hold to STYLE.md median (0.33s) while keeping house font/position/lead
  captions: { minHold: 0.33 },
  // Quick speed-lines shock on the warden realizing the rat didn't come back
  bursts: [
    { a: wStart('coffee', 1) - 0.12, b: wStart('coffee', 1) + 0.38, cx: 0.5, cy: 0.34 },
  ],
  voice: 'warden/voice.wav',
  create: (canvas, o) => Film.create(canvas, o),
};
