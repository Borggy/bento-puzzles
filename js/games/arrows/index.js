import { registerGame } from '../registry.js';
import { mountArrowsView, ARROWS_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const arrowsDescriptor = {
  id: 'arrows',
  name: 'Arrows',
  tagline: 'Untangle interlocking snake arrows across 200+ labyrinths.',
  artClass: 'arrows-art',
  iconHtml: ICONS.arrowsLogo,
  modes: ARROWS_MODES,
  mount: mountArrowsView,
};

registerGame(arrowsDescriptor);
