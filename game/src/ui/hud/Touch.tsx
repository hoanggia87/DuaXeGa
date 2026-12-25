import { useEffect, useRef, type PointerEvent } from 'react';
import { BIT } from '../../proto.ts';
import { Icon } from '../icons.tsx';
import { useUi } from '../store.ts';
import { touch } from './bus.ts';

/** Lái ngay trên màn cảm ứng: vuốt nửa trái để lái, nút bên phải */
export function Touch() {
  const auto = useUi((s) => s.settings.autoGas), knob = useRef<HTMLElement>(null), from = useRef<{ id: number; x: number } | null>(null);
  useEffect(() => () => { touch.x = touch.bits = 0; }, []);
  const steer = (x: number) => { touch.x = Math.max(-1, Math.min(1, x)); knob.current?.style.setProperty('--x', `${touch.x}`); };
  const down = (e: PointerEvent) => { if (from.current) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { id: e.pointerId, x: e.clientX }; };
  const move = (e: PointerEvent) => { if (from.current?.id === e.pointerId) steer((e.clientX - from.current.x) / 52); };
  const up = (e: PointerEvent) => { if (from.current?.id !== e.pointerId) return; from.current = null; steer(0); };
  const hold = (bit: number, cls: string, label: string, icon: string) => { const off = (e: PointerEvent) => { touch.bits &= ~bit; e.currentTarget.classList.remove('down'); }; return <button type="button" className={`tb ${cls}`} aria-label={label} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.bits |= bit; e.currentTarget.classList.add('down'); }} onPointerUp={off} onPointerCancel={off} onContextMenu={(e) => e.preventDefault()}><Icon name={icon} /><span>{label}</span></button>; };
  return <div className="pads"><div className="stick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><em ref={knob}><Icon name="back" /><i /><Icon name="next" /></em></div>
    {hold(BIT.item, 'use', 'Đồ', 'gift')}{hold(BIT.drift, 'dr', 'Drift', 'drift')}{hold(BIT.brake, 'br', 'Phanh', 'brake')}{!auto && hold(BIT.gas, 'gas', 'Ga', 'play')}</div>;
}
