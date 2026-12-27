import { useEffect, useRef, type PointerEvent } from 'react';
import { BIT } from '../../proto.ts';
import { BOOST_KEY, ITEM_KEY } from '../../pad/keys.ts';
import '../../pad/keys.css';
import { Icon } from '../icons.tsx';
import { touch } from './bus.ts';

const Boost = { __html: BOOST_KEY }, Item = { __html: ITEM_KEY };
/** Lái ngay trên màn cảm ứng, cùng kiểu với tay cầm: cần lái đứng yên bên trái, hai nút theo cung bên phải */
export function Touch() {
  const knob = useRef<HTMLElement>(null), finger = useRef<number | null>(null), hold = useRef<Record<string, number>>({});
  useEffect(() => () => { touch.x = touch.bits = 0; }, []);
  const steer = (v: number) => { const x = Math.max(-1, Math.min(1, v)), a = Math.abs(x); touch.x = a < 0.12 ? 0 : Math.sign(x) * ((a - 0.12) / 0.88) ** 1.25; knob.current?.style.setProperty('--x', `${x}`); };
  const at = (e: PointerEvent) => { const r = knob.current!.getBoundingClientRect(); steer((e.clientX - r.left - r.width / 2) / (r.width * 0.31)); };
  const down = (e: PointerEvent) => { if (finger.current !== null) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current = e.pointerId; at(e); };
  const up = (e: PointerEvent) => { if (finger.current !== e.pointerId) return; finger.current = null; steer(0); };
  /* Ống đầy thì chính nút Drift thành nút xả; việc của nút chốt lúc đặt ngón xuống */
  const key = (cls: string, label: string, html: { __html: string }, bit: (e: HTMLElement) => number) => { const off = (e: PointerEvent) => { touch.bits &= ~(hold.current[cls] ?? 0); e.currentTarget.classList.remove('on'); }; return <button type="button" className={`k ${cls}`} aria-label={label} dangerouslySetInnerHTML={html} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.bits |= hold.current[cls] = bit(e.currentTarget); e.currentTarget.classList.add('on'); }} onPointerUp={off} onPointerCancel={off} onContextMenu={(e) => e.preventDefault()} />; };
  return <div className="pads"><div className="stick" onPointerDown={down} onPointerMove={(e) => { if (finger.current === e.pointerId) at(e); }} onPointerUp={up} onPointerCancel={up}><em ref={knob}><Icon name="back" /><i /><Icon name="next" /></em></div>
    {key('k-item', 'Dùng đồ', Item, () => BIT.item)}{key('k-boost', 'Drift, hoặc xả Nitro khi ống đầy', Boost, (e) => (e.closest('.full') ? BIT.nitro : BIT.drift))}</div>;
}
