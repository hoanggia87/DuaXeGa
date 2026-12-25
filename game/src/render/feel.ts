import type { Race } from '../sim/race.ts';
import { clamp } from '../sim/math.ts';

/** Những khoảnh khắc luật đua không báo ra nhưng người chơi cảm nhận được. `v`: độ mạnh 0–1, hoặc hạng mới */
export type CueType = 'hop' | 'jump' | 'touch' | 'land' | 'up' | 'down' | 'slide' | 'go';
export interface Cue { t: CueType; k: number; v: number; x: number; y: number; z: number }
interface Memo { air: boolean; vy: number; drift: number; rank: number; hold: number }

/** So trạng thái từng xe với khung hình trước để tìm lúc bật nhảy, chạm đất, vượt hạng. Chỉ đọc, không sửa trận đấu. */
export class Feel {
  was: Memo[]; out: Cue[] = [];
  constructor(r: Race) { this.was = r.karts.map((k) => ({ air: k.air, vy: 0, drift: 0, rank: k.rank, hold: 0 })); }
  step(r: Race, dt: number): Cue[] {
    this.out = []; if (dt <= 0) return this.out;
    r.karts.forEach((k, i) => {
      const m = this.was[i], add = (t: CueType, v: number) => this.out.push({ t, k: i, v, x: k.x, y: k.y, z: k.z });
      if (k.air && !m.air) add(k.vy > 5.5 ? 'jump' : 'hop', clamp(k.vy / 10, 0, 1)); else if (!k.air && m.air) { const v = clamp(-m.vy / 14, 0, 1); add(v > 0.45 ? 'land' : 'touch', v); }
      if (k.drifting && !m.drift) add('slide', 1);
      m.air = k.air; m.vy = k.air ? k.vy : 0; m.drift = k.drifting;
      // Hạng phải giữ được 0,5 giây mới báo, kẻo hai xe kè nhau nhấp nháy liên tục
      if (r.time < 4 || k.finished) { m.rank = k.rank; m.hold = 0; } else if (k.rank === m.rank) m.hold = 0; else if ((m.hold += dt) > 0.5) { add(k.rank < m.rank ? 'up' : 'down', k.rank); m.rank = k.rank; m.hold = 0; }
    });
    return this.out;
  }
}
