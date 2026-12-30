import { registerGame } from '../registry.js';
import { mountSolitaireView, SOLITAIRE_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const solitaireDescriptor = {
  id: 'solitaire',
  name: 'Solitaire',
  tagline: 'Classic Klondike with winnable deals, Draw 1/3 & customizable Aces.',
  artClass: 'solitaire-art',
  iconHtml: ICONS.solitaireLogo,
  modes: SOLITAIRE_MODES,
  mount: mountSolitaireView,
};

registerGame(solitaireDescriptor);
