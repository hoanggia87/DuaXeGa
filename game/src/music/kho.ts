/** Kho bản nhạc vùng miền: nhờ thợ dựng, giữ lại hai bản gần nhất */
export interface BanThu { L: Float32Array<ArrayBuffer>; R: Float32Array<ArrayBuffer> }
const kho = new Map<string, Promise<BanThu>>(), cho = new Map<string, [(b: BanThu) => void, (e: Error) => void]>(); let tho: Worker | null = null;
const hong = () => { tho?.terminate(); tho = null; for (const [id, [, no]] of cho) { kho.delete(id); no(new Error('không dựng được nhạc')); } cho.clear(); };
export function banNhac(id: string): Promise<BanThu> {
  const co = kho.get(id); if (co) { kho.delete(id); kho.set(id, co); return co; }
  const p = new Promise<BanThu>((ok, no) => {
    cho.set(id, [ok, no]); if (!tho) { tho = new Worker(new URL('./tho.ts', import.meta.url), { type: 'module' }); tho.onerror = hong; tho.onmessage = ({ data: d }) => { const c = cho.get(d.id); cho.delete(d.id); if (d.L) c?.[0](d); else { kho.delete(d.id); c?.[1](new Error('chưa có bài ' + d.id)); } }; } tho.postMessage(id);
  });
  p.catch(() => {}); kho.set(id, p); if (kho.size > 2) kho.delete(kho.keys().next().value!); return p;
}
