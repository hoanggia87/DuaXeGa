import type { TrackDef } from '../track.ts';
// Ôm hồ Hoàn Kiếm → Nhà hát Lớn → phố cổ → chợ Đồng Xuân → qua lòng cầu Long Biên → Hoàng thành → quảng trường Ba Đình → hồ Tây
const def: TrackDef = { id: 'hanoi', name: 'Hà Nội', desc: 'Hồ Gươm, phố cổ, cầu Long Biên, quảng trường Ba Đình và chùa Trấn Quốc', theme: 'hanoi', half: 7.5, shoulder: 2.8,
  pts: [[-166, 2, 0], [-166, -38, 0], [-158, -82, 0], [-126, -112, 0], [-84, -104, 0], [-62, -68, 0], [-54, -26, 0], [-22, 2, 0], [22, -4, 0], [50, -34, 0], [56, -78, 0], [80, -110, 0], [120, -114, 0.6], [148, -90, 3.4], [154, -46, 6], [154, 0, 6], [146, 44, 3], [118, 74, 0.2], [76, 82, 0], [34, 80, 0], [-10, 89, 0], [-56, 94, 0], [-100, 94, 0], [-140, 86, 0], [-164, 52, 0]],
  boxes: [0.06, 0.27, 0.42, 0.62, 0.9], pads: [[0.1, 0], [0.42, 0], [0.5, 0]], jumps: [0.64] };
export default def;
