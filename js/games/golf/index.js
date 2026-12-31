import { registerGame } from '../registry.js';
import { mountGolfView, GOLF_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const golfDescriptor = {
  id: 'golf',
  name: 'Puzzle Golf',
  tagline: 'Use Roll & Chip shot cards to dodge water & sink the flag in Par.',
  category: 'logic',
  artClass: 'golf-art',
  iconHtml: ICONS.golfLogo,
  modes: GOLF_MODES,
  mount: mountGolfView,
};

registerGame(golfDescriptor);
