/** Mỗi bản đồ tỉnh thành một tệp đường đua ở đây và một tệp cảnh vật ở render/maps */
import type { TrackDef } from '../track.ts';
import dalat from './dalat.ts';
import vungtau from './vungtau.ts';
import phuquoc from './phuquoc.ts';
import cantho from './cantho.ts';
import halong from './halong.ts';
import tayninh from './tayninh.ts';
import ninhthuan from './ninhthuan.ts';
import hanoi from './hanoi.ts';
export type MapId = 'dalat' | 'vungtau' | 'phuquoc' | 'cantho' | 'halong' | 'tayninh' | 'ninhthuan' | 'hanoi';
export const MORE: TrackDef[] = [dalat, vungtau, phuquoc, cantho, halong, tayninh, ninhthuan, hanoi];
