import type { Character } from './characters.ts';
export type KartId = 'cacom' | 'saigon' | 'cua' | 'rali' | 'voi' | 'nguasat' | 'com' | 'catlua' | 'caocao' | 'ghe' | 'xichlo' | 'congnong' | 'chuon' | 'dua' | 'guoc' | 'phao';
export interface KartDef { id: KartId; name: string; tag: string; speed: number; accel: number; turn: number; drift: number; weight: number }
export const KARTS: KartDef[] = [
  { id: 'cacom', name: 'Cá Cơm', tag: 'Cân bằng', speed: 3, accel: 3, turn: 3, drift: 3, weight: 3 },
  { id: 'saigon', name: 'Sài Gòn 60', tag: 'Êm và nhanh', speed: 4, accel: 2, turn: 2, drift: 4, weight: 3 },
  { id: 'cua', name: 'Cua Biển', tag: 'Bẻ lái khéo', speed: 2, accel: 4, turn: 5, drift: 3, weight: 2 },
  { id: 'rali', name: 'Rali Sương', tag: 'Drift đẹp', speed: 3, accel: 3, turn: 3, drift: 5, weight: 2 },
  { id: 'voi', name: 'Voi Bản Đôn', tag: 'Bánh khủng', speed: 4, accel: 1, turn: 2, drift: 2, weight: 5 },
  { id: 'nguasat', name: 'Ngựa Sắt', tag: 'Mô tô chắc', speed: 4, accel: 3, turn: 2, drift: 3, weight: 3 },
  { id: 'com', name: 'Xe Ga Cốm', tag: 'Bốc, dễ lái', speed: 2, accel: 5, turn: 4, drift: 3, weight: 1 },
  { id: 'catlua', name: 'Cắt Lửa', tag: 'Nhanh nhất', speed: 5, accel: 3, turn: 3, drift: 2, weight: 1 },
  { id: 'caocao', name: 'Cào Cào', tag: 'Nhảy nhót', speed: 2, accel: 5, turn: 5, drift: 2, weight: 1 },
  { id: 'ghe', name: 'Ghe Ba Lá', tag: 'Drift dài', speed: 3, accel: 2, turn: 3, drift: 5, weight: 2 },
  { id: 'xichlo', name: 'Xích Lô', tag: 'Vào cua gắt', speed: 2, accel: 4, turn: 5, drift: 3, weight: 1 },
  { id: 'congnong', name: 'Công Nông', tag: 'Nặng, lì đòn', speed: 4, accel: 1, turn: 2, drift: 3, weight: 5 },
  { id: 'chuon', name: 'Chuồn Chuồn', tag: 'Nhẹ, dễ lái', speed: 3, accel: 4, turn: 4, drift: 3, weight: 1 },
  { id: 'dua', name: 'Vỏ Dưa Hấu', tag: 'Bứt tốc', speed: 2, accel: 5, turn: 4, drift: 2, weight: 2 },
  { id: 'guoc', name: 'Guốc Mộc', tag: 'Dễ làm quen', speed: 3, accel: 3, turn: 4, drift: 3, weight: 2 },
  { id: 'phao', name: 'Pháo Tre', tag: 'Phóng thẳng', speed: 5, accel: 3, turn: 1, drift: 2, weight: 4 },
];
export const kartById = (id?: string) => KARTS.find((k) => k.id === id) ?? KARTS[0];
export type Stat = 'speed' | 'accel' | 'turn' | 'drift' | 'weight';
export const STATS: [Stat, string][] = [['speed', 'Tốc độ'], ['accel', 'Tăng tốc'], ['turn', 'Bẻ lái'], ['drift', 'Drift'], ['weight', 'Sức nặng']];
/** Chỉ số thật = trung bình của tay đua và xe */
export const mix = (c: Character, k: KartDef, s: Stat) => (c[s] + k[s]) / 2;
