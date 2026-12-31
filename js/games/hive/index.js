import { registerGame } from '../registry.js';
import { mountHiveView, HIVE_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const hiveDescriptor = {
  id: 'hive',
  name: 'Letter Hive',
  tagline: 'Forge 4+ letter words & hunt Pangrams from 7 honeycomb letters.',
  category: 'word',
  artClass: 'hive-art',
  iconHtml: ICONS.hiveLogo,
  modes: HIVE_MODES,
  mount: mountHiveView,
};

registerGame(hiveDescriptor);
