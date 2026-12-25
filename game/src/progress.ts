import { load, save } from './storage.ts';
import type { Cfg } from './proto.ts';
import type { CupId } from './sim/track.ts';

export interface TrackRecord { stars: number; best: number }
/** Giải đấu đang dở: chặng kế tiếp, điểm từng tay đua và lựa chọn của người chơi */
export interface SavedCup { next: number; points: [string, number][]; diff: Cfg['diff']; bots: number; picks: Record<number, [string, string]> }
export interface Progress { races: number; wins: number; cups: number; tracks: Record<string, TrackRecord>; /** Mỗi giải giữ riêng một lượt đang dở */ saves: Partial<Record<CupId, SavedCup>>; /** Bản lưu kiểu cũ, chỉ có một giải */ cup?: SavedCup | null }

const KEY = 'duaxega:progress';
export const progress: Progress = load<Progress>(KEY, { races: 0, wins: 0, cups: 0, tracks: {}, saves: {} });
if (progress.cup) progress.saves = { vung: progress.cup, ...progress.saves }; delete progress.cup;
export const saveProgress = () => save(KEY, progress);
/** Nhất 3 sao, nhì 2 sao, ba 1 sao */
export const starsFor = (rank: number) => Math.max(0, 4 - rank);
export const totalStars = () => Object.values(progress.tracks).reduce((sum, t) => sum + t.stars, 0);

/** Ghi kết quả một trận, trả về số sao mới thêm và có phá kỷ lục hay không. `score`: giây về đích, hoặc số bông lúa. */
export function record(id: string, rank: number, score: number, higherIsBetter: boolean) {
  const was = progress.tracks[id], stars = starsFor(rank);
  const better = score > 0 && (!was?.best || (higherIsBetter ? score > was.best : score < was.best));
  progress.tracks[id] = { stars: Math.max(was?.stars ?? 0, stars), best: better ? score : (was?.best ?? 0) };
  progress.races++; if (rank === 1) progress.wins++;
  saveProgress();
  return { gained: Math.max(0, stars - (was?.stars ?? 0)), newBest: better };
}
