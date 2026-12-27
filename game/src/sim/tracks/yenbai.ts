import type { TrackDef } from '../track.ts';
// Thị trấn Tú Lệ → vòng trên cao quanh đồi Mâm Xôi, đồi Móng Ngựa → rừng trúc Púng Luông → đỉnh đèo Khau Phạ → chè cổ thụ Suối Giàng → cánh đồng Mường Lò → hồ Thác Bà → về thị trấn
const def: TrackDef = { id: 'yenbai', name: 'Yên Bái', desc: 'Ruộng bậc thang Mù Cang Chải mùa nước đổ, đèo Khau Phạ dù lượn, hồ Thác Bà', theme: 'yenbai', half: 7.5, shoulder: 2.8,
  pts: [[-146, 52, 6], [-148, 16, 7], [-142, -22, 9.6], [-120, -56, 13], [-84, -78, 16.4], [-44, -86, 18.6], [-6, -80, 20.4], [28, -66, 22.4], [60, -72, 25], [90, -94, 28.6], [126, -98, 32], [152, -76, 34.6], [156, -42, 35], [136, -16, 32.4], [104, -10, 28], [82, 12, 23], [92, 42, 17.4], [122, 58, 11.6], [150, 78, 6], [150, 110, 2.4], [122, 130, 1.4], [84, 130, 1.2], [46, 122, 1.2], [8, 122, 1.2], [-30, 134, 1.2], [-70, 140, 1.6], [-108, 128, 3], [-136, 94, 5]],
  boxes: [0.05, 0.25, 0.425, 0.66, 0.87], pads: [[0.055, 0], [0.18, 2], [0.7, 0], [0.8, -2]], jumps: [0.03, 0.74] };
export default def;
