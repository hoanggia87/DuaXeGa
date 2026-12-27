import type { TrackDef } from '../track.ts';
// Phố và quảng trường Đại Đoàn Kết → chùa Minh Thành → vòng quanh miệng Biển Hồ → hàng thông trăm tuổi, đồi chè, chùa Bửu Minh → leo sườn núi lửa Chư Đăng Ya → làng Gia Rai → thác Phú Cường → về phố
const def: TrackDef = { id: 'gialai', name: 'Gia Lai', desc: 'Vòng quanh Biển Hồ, leo núi lửa Chư Đăng Ya vàng rực hoa dã quỳ', theme: 'gialai', half: 7.5, shoulder: 2.6,
  pts: [[-60, 133, 0], [-25, 133, 0], [12, 130, 0.4], [50, 121, 1.8], [84, 104, 3.8], [120, 93, 5.4], [155, 83, 6], [183, 56, 6], [193, 20, 6], [184, -17, 6], [160, -43, 6.2], [128, -54, 6.4], [96, -51, 6.6], [66, -40, 6.6], [36, -43, 7], [6, -64, 8.6], [-16, -92, 11.6], [-42, -113, 15], [-76, -123, 18.4], [-110, -121, 20.4], [-140, -102, 20], [-157, -70, 17], [-161, -34, 12.6], [-153, 2, 8.4], [-149, 38, 5], [-153, 74, 2.4], [-143, 106, 0.8], [-118, 126, 0], [-90, 132, 0]],
  boxes: [0.115, 0.3, 0.47, 0.66, 0.86], pads: [[0.22, 0], [0.4, -2], [0.565, 2], [0.76, 0]], jumps: [0.795], fog: [] };
export default def;
