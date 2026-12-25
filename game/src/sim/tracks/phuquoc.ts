import type { TrackDef } from '../track.ts';
/** Vòng quanh đảo ngược kim đồng hồ: biển luôn ở bên phải, rừng núi bên trái. Mũi đất phía tây nam là Sunset Town, phía bắc leo đồi rừng quốc gia */
const def: TrackDef = { id: 'phuquoc', name: 'Phú Quốc', desc: 'Dinh Cậu, Cầu Hôn lúc hoàng hôn, làng chài Hàm Ninh và rừng quốc gia', theme: 'phuquoc', half: 7.5, shoulder: 2.6,
  pts: [[-96, -66, 1.4], [-97, -36, 1.4], [-91, -6, 1.4], [-74, 24, 1.4], [-70, 58, 1.6], [-92, 86, 3], [-126, 100, 5], [-144, 126, 5.4], [-126, 152, 4.6], [-92, 150, 2.6], [-58, 136, 1.6], [-24, 134, 1.4], [8, 148, 1.4], [44, 150, 1.4], [72, 128, 1.4], [78, 94, 2.2], [66, 60, 2.6], [78, 28, 2], [104, 2, 2], [114, -32, 1.8], [98, -64, 2.2], [94, -96, 5], [66, -120, 9.4], [34, -106, 13], [6, -84, 13.6], [-26, -92, 10], [-52, -118, 4.8], [-78, -119, 1.8], [-94, -100, 1.4]],
  boxes: [0.13, 0.33, 0.56, 0.7, 0.9], pads: [[0.115, 0], [0.17, 0], [0.45, 2], [0.88, 0]], jumps: [0.42, 0.8] };
export default def;
