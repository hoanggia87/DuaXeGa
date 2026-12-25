export type CharId = 'ga' | 'trau' | 'raica' | 'tete' | 'vooc' | 'saola' | 'coc' | 'meo';
export interface Character {
  id: CharId; name: string; tag: string; color: string; accent: string;
  /** Thang 1–5 */
  speed: number; accel: number; turn: number; drift: number; weight: number;
}
export const CHARACTERS: Character[] = [
  { id: 'ga', name: 'Gà Đông Tảo', tag: 'Cân bằng', color: '#d8432b', accent: '#f4b942', speed: 3, accel: 3, turn: 3, drift: 3, weight: 3 },
  { id: 'trau', name: 'Trâu Mộng', tag: 'Nặng, khó xô', color: '#5b8c3a', accent: '#e9d8a6', speed: 4, accel: 2, turn: 2, drift: 2, weight: 5 },
  { id: 'raica', name: 'Rái Cá', tag: 'Vua drift', color: '#1f8fb5', accent: '#ffd166', speed: 3, accel: 3, turn: 3, drift: 5, weight: 2 },
  { id: 'tete', name: 'Tê Tê', tag: 'Lì đòn', color: '#b5702f', accent: '#5a3a22', speed: 3, accel: 3, turn: 2, drift: 3, weight: 4 },
  { id: 'vooc', name: 'Voọc Chà Vá', tag: 'Bẻ lái khéo', color: '#8e3b8a', accent: '#f0a04b', speed: 2, accel: 4, turn: 5, drift: 3, weight: 2 },
  { id: 'saola', name: 'Sao La', tag: 'Nhanh nhất', color: '#2f5fb3', accent: '#e8eef7', speed: 5, accel: 2, turn: 2, drift: 2, weight: 3 },
  { id: 'coc', name: 'Cóc Tía', tag: 'Bứt tốc', color: '#e3a51a', accent: '#4e8f4a', speed: 2, accel: 5, turn: 4, drift: 2, weight: 3 },
  { id: 'meo', name: 'Mèo Mướp', tag: 'Dễ lái', color: '#e86a92', accent: '#fff1d6', speed: 3, accel: 4, turn: 4, drift: 3, weight: 1 },
];
export const charById = (id: string) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
