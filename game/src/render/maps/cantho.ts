import type { MapArt } from './index.ts';
const art: MapArt = {
  look: { top: '#2f8fe0', mid: '#cfe9f8', fog: '#cfe3ee', sun: '#fff0d0', sunI: 3.1, sky: '#d6ecff', gnd: '#8a9a6a', hemi: 1.45, dir: [-80, 130, -70], near: 130, far: 520, ground: '#6fa84e', ground2: '#8fbf5a', shoulder: '#8fae48', road: '#5d6068', curb: ['#f5f5f0', '#d8362c'], exposure: 1 },
  grade: { gain: [1, 1, 1], shade: [0, 0, 0], sat: 1 }, motes: { a: '#ffe27a', b: '#c8dc7a', n: 260, size: 0.13, fall: 0.7, drift: 0.9, sway: 0.7, petal: true }, ridges: [['#9fc0cc', 46]],
  road: 'taybac', fly: [[0.05, 7, 0.1], [0.5, 6, -0.15]], thumb: [0.1, 6, 8, 0.1], song: { bpm: 146, root: 62, scale: 'penta', seed: 11, chords: [0, 5, 7, -3], lead: 'triangle' },
  height: () => -0.3,
  build() {},
};
export default art;
