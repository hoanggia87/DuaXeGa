import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { asset } from '../net.ts';
import { Icon, type IconName } from './icons.tsx';
import { act } from './store.ts';

export const vars = (v: Record<string, string | number>) => v as CSSProperties;
export const Pic = ({ dir, id }: { dir: 'chars' | 'karts' | 'items' | 'tracks'; id: string }) => <img src={asset(`${dir}/${id}.${dir === 'tracks' ? 'jpg' : 'png'}`)} alt="" draggable={false} />;

interface ButtonProps { children?: ReactNode; icon?: IconName; look?: 'gold' | 'cream' | 'night' | 'red'; size?: 's' | 'm' | 'l' | 'xl'; onClick(): void; disabled?: boolean; first?: boolean; label?: string; className?: string; sound?: 'ok' | 'back' }
/** Nút nổi: đủ trạng thái thường, rê chuột, đang bấm, đang chọn bằng phím và khoá */
export const Button = ({ children, icon, look = 'cream', size = 'm', onClick, disabled, first, label, className = '', sound = 'ok' }: ButtonProps) => (
  <button type="button" className={`btn ${look} ${size}${children ? '' : ' round'} ${className}`} disabled={disabled} data-first={first || undefined} aria-label={label} title={label} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !disabled) act.tick('hover'); }}
    onClick={(e) => { act.tick(sound); const b = e.currentTarget; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); onClick(); }}>{icon && <Icon name={icon} />}{children && <span>{children}</span>}</button>
);

export function Choice<T extends string>({ label, items, value, onChange }: { label: string; items: readonly (readonly [T, string])[]; value: T; onChange(v: T): void }) {
  const at = Math.max(0, items.findIndex(([v]) => v === value));
  return <div className="choice" role="radiogroup" aria-label={label} style={vars({ '--n': items.length, '--at': at })}>{items.map(([v, text]) => <button type="button" key={v} role="radio" aria-checked={v === value} onClick={() => { act.tick('ok'); onChange(v); }}>{text}</button>)}</div>;
}
export const Switch = ({ label, on, onChange, disabled }: { label: string; on: boolean; onChange(v: boolean): void; disabled?: boolean }) => <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => { act.tick(on ? 'back' : 'ok'); onChange(!on); }}><i /></button>;
export const Slider = ({ label, value, onChange, onDone, disabled }: { label: string; value: number; onChange(v: number): void; onDone?(): void; disabled?: boolean }) => <div className="slider"><input type="range" min={0} max={100} step={5} value={value} disabled={disabled} aria-label={label} style={vars({ '--v': `${value}%` })} onChange={(e) => onChange(+e.target.value)} onPointerUp={onDone} onKeyUp={onDone} /><output>{value}</output></div>;
export const Stars = ({ n, of = 3 }: { n: number; of?: number }) => <span className="stars" role="img" aria-label={`${n} trên ${of} sao`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} style={vars({ '--i': i })}><Icon name="star" /></i>)}</span>;

/** Số chạy từ `from` tới `to`, nhanh lúc đầu rồi chậm lại. Người bật Ít chuyển động thấy ngay số cuối */
export function Count({ from = 0, to, wait = 0, ms = 900, show = (v) => `${Math.round(v)}` }: { from?: number; to: number; wait?: number; ms?: number; show?(v: number): string }) {
  const el = useRef<HTMLSpanElement>(null), text = useRef(show); text.current = show;
  useEffect(() => {
    const put = (v: number) => { if (el.current) el.current.textContent = text.current(v); }; if (document.documentElement.classList.contains('calm') || from === to) return put(to);
    let id = 0, shown = ''; const t0 = performance.now() + wait * 1000; put(from);
    const step = (now: number) => { const u = Math.max(0, Math.min(1, (now - t0) / ms)); put(from + (to - from) * (1 - (1 - u) ** 3)); const s = el.current?.textContent ?? ''; if (u > 0 && s !== shown) { shown = s; act.sting('count'); } if (u < 1) id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [from, to, wait, ms]);
  return <span ref={el}>{show(to)}</span>;
}
/** Giữ phần tử thêm một nhịp để chạy hiệu ứng đóng */
export function Presence({ show, ms = 200, children }: { show: boolean; ms?: number; children: ReactNode }) {
  const [gone, setGone] = useState(!show), kept = useRef<ReactNode>(null); if (show) kept.current = children;
  useEffect(() => { if (show) { setGone(false); return; } const t = setTimeout(() => setGone(true), ms); return () => clearTimeout(t); }, [show, ms]);
  return !show && gone ? null : <div className="presence" data-out={!show || undefined} inert={!show}>{kept.current}</div>;
}
/** Một lớp màn hình: tự đưa tiêu điểm vào nút chính, đóng thì trả lại chỗ cũ */
export function Layer({ className = '', label, modal, children, style }: { className?: string; label: string; modal?: boolean; children: ReactNode; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null; (box.current?.querySelector<HTMLElement>('[data-first]') ?? box.current)?.focus({ preventScroll: true });
    if (!modal) return; // chặn Tab chạy ra lớp bên dưới
    const trap = (e: KeyboardEvent) => { if (e.key !== 'Tab' || !box.current || box.current.closest('[inert]')) return; const all = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')], a = all[0], z = all[all.length - 1], now = document.activeElement; if (!box.current.contains(now)) { e.preventDefault(); a?.focus(); } else if (e.shiftKey && now === a) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && now === z) { e.preventDefault(); a?.focus(); } };
    addEventListener('keydown', trap); return () => { removeEventListener('keydown', trap); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [modal]);
  return <div ref={box} className={className} data-layer tabIndex={-1} role={modal ? 'dialog' : 'group'} aria-modal={modal || undefined} aria-label={label} style={style}>{children}</div>;
}
