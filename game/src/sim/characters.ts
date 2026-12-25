/** 12 con giáp Việt Nam, đúng thứ tự Tý Sửu Dần Mão Thìn Tỵ Ngọ Mùi Thân Dậu Tuất Hợi */
export type CharId = 'chuot' | 'trau' | 'ho' | 'meo' | 'rong' | 'ran' | 'ngua' | 'de' | 'khi' | 'ga' | 'cho' | 'heo';
export interface Character {
  id: CharId; name: string; tag: string; color: string; accent: string;
  /** Thang 1–5 */
  speed: number; accel: number; turn: number; drift: number; weight: number;
}
export const CHARACTERS: Character[] = [
  { id: 'chuot', name: 'Chuột Nhắt', tag: 'Nhỏ mà bốc', color: '#7f8fb5', accent: '#ffd166', speed: 2, accel: 5, turn: 4, drift: 3, weight: 1 },
  { id: 'trau', name: 'Trâu Mộng', tag: 'Nặng, khó xô', color: '#5b8c3a', accent: '#e9d8a6', speed: 4, accel: 2, turn: 2, drift: 2, weight: 5 },
  { id: 'ho', name: 'Hổ Vằn', tag: 'Nhanh, dũng mãnh', color: '#ef8a2b', accent: '#3a2a22', speed: 5, accel: 3, turn: 2, drift: 2, weight: 3 },
  { id: 'meo', name: 'Mèo Mướp', tag: 'Dễ lái', color: '#e86a92', accent: '#fff1d6', speed: 3, accel: 4, turn: 4, drift: 3, weight: 1 },
  { id: 'rong', name: 'Rồng Con', tag: 'Vua tốc độ', color: '#1fa67a', accent: '#ffcf4a', speed: 5, accel: 2, turn: 3, drift: 3, weight: 2 },
  { id: 'ran', name: 'Rắn Lục', tag: 'Vua drift', color: '#7cc043', accent: '#e8455a', speed: 3, accel: 3, turn: 4, drift: 5, weight: 1 },
  { id: 'ngua', name: 'Ngựa Tía', tag: 'Phi nước đại', color: '#a8552b', accent: '#f6e2b0', speed: 4, accel: 4, turn: 2, drift: 2, weight: 3 },
  { id: 'de', name: 'Dê Núi', tag: 'Leo dốc khỏe', color: '#7aa7c7', accent: '#ffffff', speed: 3, accel: 3, turn: 3, drift: 3, weight: 3 },
  { id: 'khi', name: 'Khỉ Con', tag: 'Bẻ lái khéo', color: '#9a5b34', accent: '#ffd9b0', speed: 2, accel: 4, turn: 5, drift: 3, weight: 2 },
  { id: 'ga', name: 'Gà Đông Tảo', tag: 'Cân bằng', color: '#d8432b', accent: '#f4b942', speed: 3, accel: 3, turn: 3, drift: 3, weight: 3 },
  { id: 'cho', name: 'Cún Vàng', tag: 'Trung thành', color: '#d99a3d', accent: '#fff3dc', speed: 3, accel: 4, turn: 3, drift: 4, weight: 2 },
  { id: 'heo', name: 'Heo Ủn Ỉn', tag: 'Lì đòn', color: '#f2899f', accent: '#ffd0d8', speed: 3, accel: 3, turn: 2, drift: 3, weight: 5 },
];
export const charById = (id: string) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
