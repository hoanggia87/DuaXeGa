/** Số liệu mỗi khung hình đi thẳng tới phần tử HUD, không qua React để không tốn thời gian vẽ */
export interface HudView { rank: number; total: number; lap: number; laps: number; part: number; time: number; left: number; rice: number | null; speed: number; item: string; count: number; rolling: boolean; drift: number; tier: number; nitro: number; /** ống đầy, bấm được */ full: boolean; boost: boolean; warn: string }
export type Tone = 'good' | 'bad' | 'gold' | 'info';
export interface HudHandle { apply(v: HudView, dt: number): void; say(text: string, secs: number): void; /** thẻ nhỏ dưới ô vật phẩm, xếp hàng lần lượt */ toast(text: string, tone: Tone): void; map: HTMLCanvasElement }
export const huds = new Map<number, HudHandle>();
/** Bản đồ lớn ở ô trống khi có 3 người */
export const spare: { map: HTMLCanvasElement | null } = { map: null };
/** Nút cảm ứng trên màn hình, main đọc mỗi bước giống như đọc bàn phím */
export const touch = { x: 0, bits: 0 };
