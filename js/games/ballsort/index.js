import { registerGame } from '../registry.js';
import { mountBallSortView, BALLSORT_MODES } from './view.js';
import { ICONS } from '../../core/ui.js';

export const ballsortDescriptor = {
  id: 'ballsort',
  name: 'Ball Sort',
  tagline: 'Sort vibrant spheres into matching test tubes with pure logic.',
  artClass: 'ballsort-art',
  iconHtml: ICONS.ballsortLogo,
  modes: BALLSORT_MODES,
  mount: mountBallSortView,
};

registerGame(ballsortDescriptor);
