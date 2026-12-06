// Every film in this project: npm start gives them all in the picker; render.mjs takes --id <name>.
import { FilmDef } from '../types';
import { mill } from './mill';
import { monster } from './monster';
import { starterDay, starterNight } from './starter';
import { warden } from './warden';

export const FILMS: FilmDef[] = [warden, monster, mill, starterDay, starterNight];
