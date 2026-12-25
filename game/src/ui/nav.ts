/** Đi giữa các nút bằng phím mũi tên trong lớp giao diện trên cùng */
/* Viền tiêu điểm chỉ hiện khi đang dùng phím */
addEventListener('keydown', () => { document.documentElement.dataset.by = 'key'; }, true); addEventListener('pointerdown', () => { document.documentElement.dataset.by = ''; }, true);
const FOCUS = 'button:not(:disabled),input:not(:disabled)';
export function navigate(code: string): boolean {
  const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[code]; if (!dir) return false;
  const layer = [...document.querySelectorAll<HTMLElement>('[data-layer]')].filter((l) => !l.closest('[inert]')).pop(); if (!layer) return false;
  const now = document.activeElement as HTMLElement | null, all = [...layer.querySelectorAll<HTMLElement>(FOCUS)].filter((e) => e.offsetParent);
  if (!now || !layer.contains(now) || now === layer) { (layer.querySelector<HTMLElement>('[data-first]') ?? all[0])?.focus(); return true; }
  if (now instanceof HTMLInputElement && dir[0]) return false; // thanh trượt tự xử lý trái phải
  const a = now.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, low = Infinity;
  for (const e of all) {
    if (e === now) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, along = dx * dir[0] + dy * dir[1];
    if (along < 4) continue; const cost = along + Math.abs(dir[0] ? dy : dx) * 2.4; if (cost < low) { low = cost; best = e; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' }); return true;
}
