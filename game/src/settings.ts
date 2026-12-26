import { load, save } from './storage.ts';

export type Quality = 'auto' | 'high' | 'mid' | 'low';
export type KeyAct = 'left' | 'right' | 'brake' | 'drift' | 'nitro' | 'item' | 'look';
export interface Settings {
  music: number; sfx: number; muted: boolean;
  quality: Quality; tilt: boolean;
  /** Ít chuyển động: bỏ rung, bỏ nghiêng, bỏ hiệu ứng giao diện */ calm: boolean;
  text: 'm' | 'l' | 'xl'; contrast: boolean;
  keys: Record<KeyAct, string[]>;
}

export const KEY_ACTS: [KeyAct, string][] = [['left', 'Rẽ trái'], ['right', 'Rẽ phải'], ['brake', 'Phanh, lùi'], ['drift', 'Drift'], ['nitro', 'Xả Nitro'], ['item', 'Dùng món đồ'], ['look', 'Nhìn lại sau']];
export const defaultKeys = (): Settings['keys'] => ({ left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], brake: ['ArrowDown', 'KeyS'], drift: ['Space'], nitro: ['ArrowUp', 'KeyW'], item: ['ShiftLeft', 'KeyE'], look: ['KeyQ'] });
/** Phím đã có việc riêng, không cho gán lại */
export const RESERVED = ['Escape', 'Enter', 'KeyP', 'KeyM', 'KeyF', 'Tab'];
export const TOUCH = matchMedia('(pointer:coarse)').matches;
/** Điện thoại: màn nhỏ, chạm. Máy tính bảng vẫn tính là màn hình lớn */
export const PHONE = TOUCH && Math.min(screen.width, screen.height) < 600;

const KEY = 'duaxega:settings', media = (q: string) => matchMedia(q).matches;
const old = load('duaxega:prefs', { roll: true });
export const settings: Settings = load<Settings>(KEY, { music: 70, sfx: 70, muted: false, quality: 'auto', tilt: old.roll, calm: media('(prefers-reduced-motion:reduce)'), text: 'm', contrast: media('(prefers-contrast:more)'), keys: defaultKeys() });
{ /* bản cũ có phím Ga: giờ xe tự chạy, phím đó chuyển sang xả Nitro */ const { gas, ...rest } = settings.keys as Settings['keys'] & { gas?: string[] }; settings.keys = { ...defaultKeys(), ...(gas ? { nitro: gas } : {}), ...rest }; }
export const saveSettings = () => save(KEY, settings);

/** Gán phím mới; phím đang thuộc việc khác thì hai việc đổi phím cho nhau */
export function rebind(keys: Settings['keys'], act: KeyAct, i: number, code: string): Settings['keys'] {
  const next = structuredClone(keys), was = next[act][i];
  for (const list of Object.values(next)) { const at = list.indexOf(code); if (at >= 0) { if (was) list[at] = was; else list.splice(at, 1); } }
  next[act][i] = code; return next;
}
const NAMES: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Cách', ShiftLeft: 'Shift trái', ShiftRight: 'Shift phải', ControlLeft: 'Ctrl trái', ControlRight: 'Ctrl phải', AltLeft: 'Alt trái', AltRight: 'Alt phải', MetaLeft: 'Cmd trái', MetaRight: 'Cmd phải', Backspace: 'Xoá', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
export const keyName = (code: string) => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Số ');
