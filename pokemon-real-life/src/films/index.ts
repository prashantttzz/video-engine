// Every film in this project: npm start gives them all in the picker; render.mjs takes --id <name>.
import { FilmDef } from '../types';
import { mill } from './mill';
import { starterDay, starterNight } from './starter';
import { warden } from './warden';

export const FILMS: FilmDef[] = [warden, mill, starterDay, starterNight];
