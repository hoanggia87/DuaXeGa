import type { TrackDef } from '../track.ts';
// Bờ tây (Bãi Trước, Bạch Dinh) → leo Núi Nhỏ, cua khuỷu quanh hải đăng → đổ xuống mũi → Bãi Sau thẳng tắp → ôm chân Núi Lớn về
const def: TrackDef = { id: 'vungtau', name: 'Vũng Tàu', desc: 'Leo dốc lên hải đăng, qua tượng Chúa, đổ xuống Bãi Sau rồi vòng Núi Lớn', theme: 'vungtau', half: 7.6, shoulder: 2.6,
  pts: [[-100, -62, 1], [-95, -30, 1], [-95, 4, 1.4], [-100, 36, 3], [-88, 64, 6], [-58, 74, 10], [-30, 60, 14], [0, 52, 17.4], [20, 72, 18], [12, 102, 14.6], [-14, 118, 10], [-32, 142, 5.4], [-16, 168, 2.4], [20, 174, 1.5], [58, 158, 1.2], [86, 126, 1], [101, 86, 1], [106, 44, 1], [106, 4, 1.6], [116, -32, 4], [110, -68, 3], [92, -104, 2], [58, -122, 2.4], [24, -146, 3.6], [-20, -158, 4], [-64, -148, 3], [-96, -122, 1.6], [-103, -92, 1]],
  boxes: [0.09, 0.27, 0.46, 0.64, 0.86], pads: [[0.04, 0], [0.4, 0], [0.5, -2], [0.6, 0]], jumps: [0.56] };
export default def;
