import type { TrackDef } from '../track.ts';
// Bến Ninh Kiều → cầu đi bộ → chợ cổ → Bình Thủy → chợ nổi trên mũi đất phía đông → thiền viện → Mỹ Khánh → Cồn Sơn → cầu dây văng → về bến
const def: TrackDef = { id: 'cantho', name: 'Cần Thơ', desc: 'Bến Ninh Kiều, chợ nổi Cái Răng, Cồn Sơn rồi vút qua cầu dây văng', theme: 'cantho', half: 7.6, shoulder: 2.6,
  pts: [[-52, -122, 0], [-6, -122, 0], [42, -118, 0], [84, -100, 0], [101, -62, 0], [90, -22, 0], [108, 14, 0], [148, 28, 0], [174, 60, 0], [158, 100, 0], [112, 114, 0], [66, 98, 0], [26, 70, 0], [-14, 80, 0], [-44, 112, 0], [-90, 120, 0], [-126, 94, 1.4], [-134, 48, 7.4], [-134, 0, 11], [-134, -46, 7.4], [-128, -92, 1.2], [-98, -119, 0]],
  boxes: [0.07, 0.24, 0.42, 0.63, 0.9], pads: [[0.16, 0], [0.34, 0], [0.64, 0], [0.72, 0]], jumps: [0.83] };
export default def;
