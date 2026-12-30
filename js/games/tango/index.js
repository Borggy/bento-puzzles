import { registerGame } from '../registry.js';
import { mountTangoView, TANGO_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const tangoDescriptor = {
  id: 'tango',
  name: 'Tango',
  tagline: 'Balance Suns & Moons with no 3 in a row and follow = / × clues.',
  artClass: 'tango-art',
  iconHtml: ICONS.tangoLogo,
  modes: TANGO_MODES,
  mount: mountTangoView,
};

registerGame(tangoDescriptor);
