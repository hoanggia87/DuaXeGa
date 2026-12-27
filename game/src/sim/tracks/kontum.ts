import type { TrackDef } from '../track.ts';
// Phố và nhà thờ gỗ → tòa giám mục → nhà rông Kon Klor → cầu treo qua sông Đăk Bla → leo đèo vào rừng thông Măng Đen, hồ Đăk Ke → thác Pa Sỹ → làng Kon Pring → đổ dốc, cầu thấp, bãi mía ven sông → về phố
const def: TrackDef = { id: 'kontum', name: 'Kon Tum', desc: 'Nhà thờ gỗ, nhà rông, cầu treo Kon Klor rồi leo vào rừng thông Măng Đen', theme: 'kontum', half: 7.5, shoulder: 2.6,
  pts: [[-152, 64, 0], [-153, 34, 0], [-151, 2, 0], [-139, -28, 0], [-137, -60, 0.2], [-126, -92, 1.2], [-98, -112, 3.2], [-62, -116, 5.4], [-26, -116, 6], [12, -116, 6], [48, -120, 7.6], [84, -128, 12.8], [114, -118, 18.8], [126, -90, 24], [108, -64, 26.6], [82, -46, 27.2], [78, -16, 27.8], [102, 6, 28], [134, 12, 27.6], [157, 34, 26], [155, 64, 23.4], [130, 80, 20], [104, 84, 16.6], [80, 100, 13], [54, 120, 9.2], [18, 128, 5.6], [-20, 126, 3.8], [-56, 119, 2.6], [-88, 124, 0.8], [-120, 126, 0], [-144, 100, 0]],
  boxes: [0.105, 0.3, 0.5, 0.7, 0.92], pads: [[0.255, 0], [0.4, 2], [0.76, 0], [0.88, -2]], jumps: [0.86], fog: [[0.345, 0.4]] };
export default def;
