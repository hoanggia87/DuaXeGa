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
export type MapId = 'dalat' | 'vungtau' | 'phuquoc' | 'cantho' | 'halong' | 'tayninh' | 'ninhthuan' | 'hanoi' | 'caobang' | 'langson' | 'yenbai' | 'thanhhoa' | 'kontum' | 'gialai' | 'phuyen' | 'daknong' | 'binhthuan' | 'dongnai';
export const MORE: TrackDef[] = [dalat, vungtau, phuquoc, cantho, halong, tayninh, ninhthuan, hanoi];
/** Mười tỉnh cảnh đẹp, xếp từ Bắc vào Nam */
export const SCENIC: TrackDef[] = [caobang, langson, yenbai, thanhhoa, kontum, gialai, phuyen, daknong, binhthuan, dongnai];
