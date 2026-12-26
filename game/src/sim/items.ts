import type { Rng } from './math.ts';
export type ItemId = 'mia' | 'dua' | 'bun' | 'non' | 'vit' | 'trong';
export const ITEMS: Record<ItemId, { name: string; icon: string; desc: string }> = {
  mia: { name: 'Nước Mía', icon: '🥤', desc: 'Tăng tốc' },
  dua: { name: 'Dừa Lăn', icon: '🥥', desc: 'Lăn tới người phía trước' },
  bun: { name: 'Vũng Bùn', icon: '🟤', desc: 'Thả phía sau, ai cán vào thì chậm lại' },
  non: { name: 'Nón Lá', icon: '👒', desc: 'Đỡ một đòn' },
  vit: { name: 'Thả Thú', icon: '🐾', desc: 'Thả ngẫu nhiên một con thú qua đường, chặn người dẫn đầu' },
  trong: { name: 'Trống Hội', icon: '🥁', desc: 'Chấn động mọi người ở gần' },
};
export type HerdId = 'cho' | 'bo' | 'vit' | 'de' | 'meo' | 'chuot' | 'ran';
/** Món Thả Thú: mỗi lần thả đúng một con, ngẫu nhiên loài. hit: bình phương bán kính va chạm */
export const HERD: { id: HerdId; name: string; hit: number }[] = [
  { id: 'cho', name: 'chó', hit: 3 }, { id: 'bo', name: 'bò', hit: 4.4 }, { id: 'vit', name: 'vịt', hit: 3 }, { id: 'de', name: 'dê', hit: 3.2 },
  { id: 'meo', name: 'mèo', hit: 2.8 }, { id: 'chuot', name: 'chuột', hit: 2.3 }, { id: 'ran', name: 'rắn', hit: 3 },
];
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
// Trọng số [người đầu, giữa đoàn, người cuối]
const W: Record<ItemId, [number, number, number]> = {
  mia: [10, 24, 40], dua: [8, 26, 20], bun: [40, 16, 4], non: [36, 14, 8], vit: [0, 8, 14], trong: [6, 12, 14],
};
/** pos: 0 = dẫn đầu, 1 = cuối đoàn */
export function rollItem(pos: number, rng: Rng): { id: ItemId; n: number } {
  const w = (i: ItemId) => { const [a, b, c] = W[i]; return pos < 0.5 ? a + (b - a) * pos * 2 : b + (c - b) * (pos - 0.5) * 2; };
  let r = rng.next() * ITEM_IDS.reduce((s, i) => s + w(i), 0);
  for (const id of ITEM_IDS) if ((r -= w(id)) <= 0) return { id, n: id === 'mia' && pos > 0.8 ? 3 : 1 };
  return { id: 'mia', n: 1 };
}
