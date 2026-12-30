import { registerGame } from '../registry.js';
import { mountTetrisView, TETRIS_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const tetrisDescriptor = {
  id: 'tetris',
  name: 'Tetris',
  tagline: 'Stack falling blocks with SRS wall kicks, hold, ghost & daily seeded bags.',
  artClass: 'tetris-art',
  iconHtml: ICONS.tetrisLogo,
  modes: TETRIS_MODES,
  mount: mountTetrisView,
};

registerGame(tetrisDescriptor);
