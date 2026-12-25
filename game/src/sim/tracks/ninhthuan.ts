import type { TrackDef } from '../track.ts';
// Phố Phan Rang → vòng đồi tháp Chăm → làng nghề → giàn nho → bờ biển đá, đèo Vĩnh Hy → đồng cừu → cua khuỷu Mũi Dinh → ruộng muối về phố
const def: TrackDef = { id: 'ninhthuan', name: 'Ninh Thuận', desc: 'Tháp Chăm, làng gốm, giàn nho trên đầu, biển Vĩnh Hy, đàn cừu và Mũi Dinh', theme: 'ninhthuan', half: 7.4, shoulder: 2.8,
  pts: [[-120, 61, 1], [-120, 29, 1], [-115, -4, 2.4], [-124, -36, 6], [-120, -73, 8], [-94, -97, 6], [-61, -94, 3], [-34, -74, 1.4], [-4, -69, 1], [25, -86, 1], [53, -107, 1], [86, -120, 2], [117, -109, 4], [126, -78, 6], [113, -48, 8.4], [118, -17, 9.4], [136, 11, 8], [124, 40, 5.4], [94, 46, 4], [61, 29, 3], [29, 15, 2.4], [2, 31, 2.4], [2, 63, 3.4], [29, 88, 6], [48, 115, 9], [31, 143, 9], [-8, 144, 5], [-44, 134, 2], [-82, 124, 1], [-110, 100, 1]],
  boxes: [0.08, 0.27, 0.48, 0.66, 0.945], pads: [[0.135, 0], [0.33, 0], [0.62, -2], [0.86, 0]], jumps: [0.885] };
export default def;
