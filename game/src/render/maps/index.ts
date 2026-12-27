import type * as THREE from 'three';
import type { Track } from '../../sim/track.ts';
import type { MapId } from '../../sim/tracks/index.ts';
import type { Rng } from '../../sim/math.ts';
import type { Grade, MoteKind } from '../soft.ts';
import type { World, Look } from '../world.ts';
import dalat from './dalat.ts';
import vungtau from './vungtau.ts';
import phuquoc from './phuquoc.ts';
import cantho from './cantho.ts';
import halong from './halong.ts';
import tayninh from './tayninh.ts';
import ninhthuan from './ninhthuan.ts';
import hanoi from './hanoi.ts';
import caobang from './caobang.ts';
import langson from './langson.ts';
import yenbai from './yenbai.ts';
import thanhhoa from './thanhhoa.ts';
import kontum from './kontum.ts';
import gialai from './gialai.ts';
import phuyen from './phuyen.ts';
import daknong from './daknong.ts';
import binhthuan from './binhthuan.ts';
import dongnai from './dongnai.ts';
/** Toàn bộ phần nhìn và nghe của một bản đồ. world.ts, view.ts, audio.ts chỉ đọc từ đây, không rẽ nhánh theo tên bản đồ */
export interface MapArt {
  look: Look; grade: Grade; motes: MoteKind; /** Các lớp núi xa [màu, cao], từ xa tới gần */ ridges: [string, number][];
  /** Kiểu mặt đường mượn của đường có sẵn: saigon = nhựa phố hai làn vạch vàng đôi, vỉa hè gạch; benthanh = gạch ô; hoian = đá lát, hơi bóng; mientay = đất đỏ; taybac = nhựa một vạch giữa, lề cỏ */
  road: 'saigon' | 'benthanh' | 'hoian' | 'mientay' | 'taybac';
  /** Vẽ thêm lên mặt đường. Khung 512×512 = ngang cả lề × dọc 16 m; phần lòng đường từ x=e tới W−e */
  paintRoad?(g: CanvasRenderingContext2D, W: number, H: number, e: number, r: Rng): void;
  /** Hàng rào sơn hai bên, mặc định có */ rail?: boolean;
  /** Trời tối có sao và trăng; `env` độ sáng phản chiếu; `bloom` độ lóa đèn */ night?: boolean; env?: number; bloom?: number;
  /** Đất dốc: bỏ quầng tối phẳng dưới chân vật */ slope?: boolean;
  /** Số ô lưới mặt đất mỗi chiều (760 m), mặc định 160, tối đa 230 */ seg?: number;
  /** Mực nước: cỏ và đồ rải ngẫu nhiên tránh chỗ thấp hơn mức này */ water?: number;
  /** Độ cao mặt đất ngoài đường. Sát đường phải thấp hơn mặt đường chừng 0,3 m */ height(t: Track, x: number, z: number): number;
  /** Tô màu từng đỉnh đất; `c` đã có màu nền */ paint?(t: Track, x: number, z: number, h: number, c: THREE.Color): void;
  /** Hai cảnh bay giới thiệu [vị trí 0–1, cao, quay phải] */ fly: [number, number, number][];
  /** Ảnh chọn đường [vị trí 0–1, cao, lùi, quay phải] */ thumb: [number, number, number, number];
  song: { bpm: number; root: number; scale: 'penta' | 'minor'; seed: number; chords: number[]; lead: OscillatorType };
  /** Dựng địa danh và cảnh vật */ build(w: World, t: Track, r: Rng, bx: number[]): void;
}
export const ART: Record<MapId, MapArt> = { dalat, vungtau, phuquoc, cantho, halong, tayninh, ninhthuan, hanoi, caobang, langson, yenbai, thanhhoa, kontum, gialai, phuyen, daknong, binhthuan, dongnai };
export const artOf = (id: string) => (ART as Record<string, MapArt | undefined>)[id];
