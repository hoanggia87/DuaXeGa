/** Thợ dựng nhạc: chạy ở luồng riêng để tay lái không khựng */
import { BAI, Ban } from './bai.ts';
const me = self as unknown as { onmessage: (e: { data: string }) => void; postMessage(m: unknown, t?: Transferable[]): void };
me.onmessage = ({ data: id }) => { const s = BAI.find((b) => b.id === id); if (!s) return me.postMessage({ id }); const b = new Ban(s, s.bars, s.per); s.ve(b); const { L, R } = b.xuat(); me.postMessage({ id, L, R }, [L.buffer, R.buffer]); };
