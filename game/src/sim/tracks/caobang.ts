import type { TrackDef } from '../track.ts';
// Làng đá Khuổi Ky → men sông Quây Sơn trước thác Bản Giốc → chùa Phật Tích Trúc Lâm → chui qua động Ngườm Ngao → núi Mắt Thần → hồ Thang Hen → đèo Mẻ Pia gấp khúc → về làng
const def: TrackDef = { id: 'caobang', name: 'Cao Bằng', desc: 'Men thác Bản Giốc, xuyên động Ngườm Ngao, ngắm núi Mắt Thần, vượt đèo Mẻ Pia', theme: 'caobang', half: 7.5, shoulder: 2.6,
  pts: [[-128, -94, 0], [-96, -93, 0], [-62, -84, 0], [-26, -75, 0], [12, -73, 0], [50, -80, 0], [84, -91, 0.6], [116, -90, 1.8], [139, -69, 3.2], [145, -38, 4.2], [142, -6, 4.4], [136, 26, 3.8], [120, 52, 3], [92, 70, 2.4], [56, 75, 2], [18, 76, 2], [-18, 88, 2.6], [-54, 102, 4.6], [-94, 104, 8], [-126, 88, 12], [-124, 58, 15.6], [-92, 46, 18.4], [-60, 34, 20.6], [-58, 6, 21], [-88, -6, 18.6], [-124, -2, 14.6], [-158, -2, 10.4], [-184, -22, 6.2], [-188, -56, 2.4], [-164, -85, 0.3]],
  boxes: [0.05, 0.25, 0.43, 0.6, 0.8], pads: [[0.03, 0], [0.13, 2], [0.5, 0], [0.9, -2]], jumps: [0.08, 0.545] };
export default def;
