import { registerGame } from '../registry.js';
import { mountZipView, ZIP_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const zipDescriptor = {
  id: 'zip',
  name: 'Zip',
  tagline: 'Trace one continuous line through every number & fill the grid.',
  artClass: 'zip-art',
  iconHtml: ICONS.zipLogo,
  modes: ZIP_MODES,
  mount: mountZipView,
};

registerGame(zipDescriptor);
