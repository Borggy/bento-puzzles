import { registerGame } from '../registry.js';
import { mountQueensView, QUEENS_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const queensDescriptor = {
  id: 'queens',
  name: 'Queens',
  tagline: 'Crown 1 queen per row, column & color zone without touching.',
  artClass: 'queens-art',
  iconHtml: ICONS.crown,
  modes: QUEENS_MODES,
  mount: mountQueensView,
};

registerGame(queensDescriptor);
