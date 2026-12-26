import type { CupId } from './sim/track.ts';
/** Bit 1 từng là nút ga; giờ xe tự chạy, để trống vì app iPhone bản cũ vẫn gửi nó */
export const BIT = { brake: 2, drift: 4, item: 8, look: 16, nitro: 32 };
export const SLOT_COLORS = ['#e2452f', '#2f7fe0', '#2fa35a', '#a04ad0', '#e08a1f'];
export type GameMode = 'quick' | 'cup' | 'rice';
export interface Cfg { mode: GameMode; cup: CupId; track: string; diff: 'easy' | 'normal' | 'hard' }
export interface PubPlayer { s: number; name: string; char: string; kart: string; step: number; ready: boolean; conn: boolean }
export interface PubState { t: 's'; phase: 'lobby' | 'race' | 'pause' | 'results'; host: number; cfg: Cfg; players: PubPlayer[]; more: boolean }
export const MODES: [GameMode, string][] = [['quick', 'Đua nhanh'], ['cup', 'Giải đấu'], ['rice', 'Giành Lúa']];
export const DIFFS: [Cfg['diff'], string][] = [['easy', 'Dễ'], ['normal', 'Vừa'], ['hard', 'Khó']];
