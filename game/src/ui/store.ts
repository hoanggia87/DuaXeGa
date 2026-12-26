import type { CupId } from '../sim/track.ts';
import { useSyncExternalStore } from 'react';
import type { Cfg } from '../proto.ts';
import type { Settings } from '../settings.ts';
import type { Progress } from '../progress.ts';

/** Cầu nối giữa game và giao diện: game ghi trạng thái vào `ui`, giao diện chỉ đọc và gọi `act`. */
export interface UiPlayer { slot: number; tag: string; name: string; char: string; kart: string; step: number; ping: number; color: string; keyboard: boolean }
export interface TrackInfo { len: number; climb: number; path: [number, number][]; box: [number, number, number, number] }
export interface Racer { slot: number; name: string; color: string; touch: boolean }
export interface ResultRow { id: string; char: string; name: string; color: string | null; score: string; points: number | null; gain: number }
export interface Result {
  key: number; tone: 'win' | 'podium' | 'lose'; title: string; line: string; rank: number; stars: number; from: number;
  gained: number; newBest: boolean; totalStars: number; stage: string; rows: ResultRow[];
  facts: { icon: string; label: string; value: string }[]; primary: 'next' | 'replay' | 'finish'; nextName: string; cup: boolean;
}
export interface Ui {
  phase: 'lobby' | 'race' | 'pause' | 'results'; at: 'home' | 'play' | 'tracks'; dialog: 'settings' | 'guide' | 'family' | null;
  players: UiPlayer[]; cfg: Cfg; room: { code: string; url: string }; online: boolean; track: TrackInfo | null;
  settings: Settings; progress: Progress; fullscreen: boolean; canFullscreen: boolean; resume: number | null;
  loading: { name: string; track: string | null; tip: string; crew: string[] } | null; intro: { stage: string; name: string; desc: string } | null;
  racers: Racer[]; big: string; curtain: number; result: Result | null;
}
export interface Actions {
  play(): void; keyboard(): void; home(): void; back(): void; tracks(): void; continueCup(id: CupId): void; start(): void;
  command(slot: number, k: string, v?: string): void; choose(patch: Partial<Cfg>): void;
  pause(): void; resume(): void; skip(): void; restart(): void; lobby(): void; next(): void; nextTrack(): void;
  set(patch: Partial<Settings>): void; fullscreen(): void; settings(open: boolean): void; guide(open: boolean): void; family(open: boolean): void; shared(): void; quick(): void; solo(): void; tick(kind: 'move' | 'ok' | 'back' | 'hover'): void; sting(kind: 'star' | 'record' | 'count', n?: number): void;
}
export const act = {} as Actions;

const subs = new Set<() => void>();
let state = {} as Ui;
export const ui = {
  get now() { return state; },
  set(patch: Partial<Ui>) { state = { ...state, ...patch }; subs.forEach((f) => f()); },
};
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Đọc một phần trạng thái; hàm chọn phải trả về đúng giá trị đang có trong kho, không tạo mới */
export const useUi = <T,>(pick: (s: Ui) => T): T => useSyncExternalStore(subscribe, () => pick(state));

/** Các ô trên giao diện mà cảnh 3D phải vẽ vào đúng chỗ */
export const holes: { panes: Map<number, HTMLElement>; live: HTMLElement | null } = { panes: new Map(), live: null };
