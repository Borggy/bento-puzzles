import { registerGame } from '../registry.js';
import { mountBridgesView, BRIDGES_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const bridgesDescriptor = {
  id: 'bridges',
  name: 'Bridges',
  tagline: 'Connect every numbered island into one crossing-free network.',
  artClass: 'bridges-art',
  iconHtml: ICONS.bridgesLogo,
  modes: BRIDGES_MODES,
  mount: mountBridgesView,
};

registerGame(bridgesDescriptor);
