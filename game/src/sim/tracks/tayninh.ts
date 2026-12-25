import type { TrackDef } from '../track.ts';
// Tòa Thánh → hồ Dầu Tiếng → chân núi → leo sườn bắc qua chùa → cua tay áo dưới tượng Phật Bà → đổ xuống Ma Thiên Lãnh → Mộc Bài → rừng Lò Gò → cầu Vàm Cỏ Đông → thành phố
const def: TrackDef = { id: 'tayninh', name: 'Tây Ninh', desc: 'Tòa Thánh, hồ Dầu Tiếng, leo núi Bà Đen rồi băng rừng, qua sông Vàm Cỏ Đông', theme: 'tayninh', half: 7.6, shoulder: 3,
  pts: [[-150, 74, 0], [-150, 34, 0], [-148, -8, 0], [-138, -50, 0], [-112, -80, 0], [-76, -88, 0.6], [-44, -106, 2.6], [-14, -134, 7], [26, -148, 13], [68, -146, 19.4], [106, -128, 25], [130, -96, 28.4], [124, -62, 29], [96, -50, 27.6], [74, -26, 23], [84, 6, 17], [106, 34, 10.6], [98, 66, 4.6], [110, 100, 0.8], [104, 138, 0], [68, 154, 0], [30, 142, 0], [2, 116, 0], [-32, 104, 1.4], [-66, 116, 4], [-96, 134, 1.2], [-130, 118, 0]],
  boxes: [0.1, 0.27, 0.5, 0.68, 0.91], pads: [[0.12, 0], [0.56, -1], [0.64, 0], [0.87, 0]], jumps: [0.18, 0.8] };
export default def;
