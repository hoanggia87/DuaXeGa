import { useEffect, useRef } from 'react';
import { ITEMS, ITEM_IDS, type ItemId } from '../../sim/items.ts';
import { asset } from '../../net.ts';
import { Button, vars } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { fmt } from '../format.ts';
import { act, useUi, type Racer } from '../store.ts';
import { huds, spare, type HudView, type Tone } from './bus.ts';
import { Touch } from './Touch.tsx';

export const rects = (n: number): [number, number, number, number][] => n <= 1 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
const pct = (v: number) => `${v * 100}%`;

function Pane({ r, i, n, rice, laps }: { r: Racer; i: number; n: number; rice: boolean; laps: number }) {
  const root = useRef<HTMLDivElement>(null), [x, y, w, h] = rects(n)[i];
  useEffect(() => {
    const el = root.current!, q = (s: string) => el.querySelector<HTMLElement>(s)!, was: Record<string, unknown> = {}, changed = (k: string, v: unknown) => was[k] !== v && ((was[k] = v), true); let msgLeft = 0, chipLeft = 0; const queue: [string, Tone][] = [];
    const rk = q('.rank'), num = q('.rank b'), time = q('.time'), lap = q('.lapno'), item = q('.item'), img = q('.item img') as HTMLImageElement, count = q('.item b'), speed = q('.speed b'), msg = q('.msg'), warn = q('.warn'), chip = q('.chip'), pips = [...el.querySelectorAll<HTMLElement>('.pips i')], arc = [...el.querySelectorAll<HTMLElement>('.drift i')], drift = q('.drift'), tube = q('.nitro'), tap = el.querySelector<HTMLElement>('.k-item');
    const kick = (e: HTMLElement, c: string) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
    huds.set(r.slot, {
      map: q('canvas') as HTMLCanvasElement,
      toast(text, tone) { if (queue.length > 2) queue.shift(); queue.push([text, tone]); },
      say(text, secs) { chip.classList.remove('on'); chipLeft = 0; msg.textContent = text; kick(msg, 'say'); msgLeft = secs; },
      apply(v: HudView, dt) {
        const first = was.rank === undefined; if (changed('rank', v.rank)) { num.textContent = `${v.rank}`; rk.dataset.p = `${Math.min(4, v.rank)}`; if (!first) kick(rk, 'chg'); }
        if (changed('time', v.rice === null ? fmt(v.time) : `${v.left}`)) time.textContent = v.rice === null ? fmt(v.time) : `${v.left} giây`; if (v.rice !== null) el.classList.toggle('hurry', v.left <= 15);
        if (changed('lap', v.rice ?? v.lap)) { lap.textContent = v.rice === null ? `Vòng ${v.lap}/${v.laps}` : `${v.rice}`; if (v.rice !== null && !first) kick(lap, 'chg'); }
        pips.forEach((p, k) => { const f = Math.round((k < v.lap - 1 ? 1 : k > v.lap - 1 ? 0 : v.part) * 50) / 50; if (changed('p' + k, f)) p.style.setProperty('--f', `${f}`); });
        if (changed('speed', v.speed)) speed.textContent = `${v.speed}`; el.classList.toggle('bst', v.boost);
        const id = v.rolling ? ITEM_IDS[Math.floor(performance.now() / 80) % ITEM_IDS.length] : v.item; if (v.item && !v.rolling && was.had !== v.item) kick(item, 'got'); was.had = v.rolling ? '' : v.item; if (was.count !== undefined && v.count < (was.count as number) && !v.rolling) kick(item, 'used'); if (changed('item', id)) { img.hidden = !id; if (id) img.src = asset(`items/${id}.webp`); } if (changed('count', v.count)) count.textContent = v.count > 1 ? `×${v.count}` : '';
        item.classList.toggle('roll', v.rolling); item.classList.toggle('has', !!v.item && !v.rolling);
        if (tap && changed('tap', v.rolling ? '' : v.item)) { const id = v.rolling ? '' : v.item; el.classList.toggle('armed', !!id); tap.querySelector('img')!.src = asset(`items/${id || 'qua'}.webp`); tap.querySelector('b')!.textContent = id ? ITEMS[id as ItemId].name : 'ĐỒ'; if (id) kick(tap, 'got'); } if (tap && changed('tapn', v.count)) tap.querySelector('u')!.textContent = v.count > 1 ? `×${v.count}` : '';
        const d = Math.round(v.drift * 60) / 60; if (changed('drift', d)) { drift.classList.toggle('on', d > 0); arc.forEach((a, k) => a.style.setProperty('--f', `${Math.max(0, Math.min(1, d - k))}`)); } if (changed('tier', v.tier)) { drift.dataset.t = `${v.tier}`; if (v.tier) kick(drift, 'beat'); }
        const nt = Math.round(v.nitro * 100) / 100; if (changed('nitro', nt)) el.style.setProperty('--n', `${nt}`); if (changed('full', v.full)) { el.classList.toggle('full', v.full); if (v.full) kick(tube, 'beat'); }
        if (chipLeft > 0) { if ((chipLeft -= dt) <= 0) chip.classList.remove('on'); } else if (queue.length && msgLeft <= 0 && (chipLeft -= dt) < -0.16) { const [text, tone] = queue.shift()!; chip.textContent = text; chip.dataset.tone = tone; kick(chip, 'on'); chipLeft = queue.length ? 0.8 : 1.3; }
        if (msgLeft > 0 && (msgLeft -= dt) <= 0) msg.textContent = ''; if (changed('warn', v.warn)) warn.textContent = v.warn;
      },
    });
    return () => { huds.delete(r.slot); };
  }, [r.slot, rice]);
  return <div ref={root} className={`hud${r.touch ? ' touch' : ''}${n > 1 ? ' split' : ''}`} style={vars({ '--c': r.color, left: pct(x), top: pct(y), width: pct(w), height: pct(h) })}><div className="in">
    <div className="wind" />
    <div className="info"><div className="lap">{rice && <img src={asset('items/lua.webp')} alt="Lúa" />}<b className="lapno" />{!rice && <span className="pips">{Array.from({ length: laps }, (_, k) => <i key={k} />)}</span>}</div><span className="time" />{n > 1 && <span className="name">{r.name}</span>}</div>
    <div className="item"><img alt="" hidden /><b /></div>
    <div className="map"><canvas width={240} height={240} /></div>
    <div className="rank"><b /><small>/8</small></div>
    <div className="speed"><b /><small>km/h</small></div>
    <div className="nitro"><Icon name="bolt" /><span><i /></span></div>
    <div className="drift"><i /><i /><i /></div>
    <div className="chip" /><div className="msg" /><div className="warn" />
    {r.touch && <Touch />}
  </div></div>;
}
export function Huds({ hidden }: { hidden: boolean }) {
  const racers = useUi((s) => s.racers), big = useUi((s) => s.big), rice = useUi((s) => s.cfg.mode === 'rice'), key = useUi((s) => s.curtain), box = useRef<HTMLDivElement>(null);
  // Nút tạm dừng chỉ hiện khi chuột vừa nhúc nhích, để không che đường đua
  useEffect(() => { let t = 0; const wake = () => { box.current?.classList.add('awake'); clearTimeout(t); t = window.setTimeout(() => box.current?.classList.remove('awake'), 2200); }; addEventListener('pointermove', wake); return () => { removeEventListener('pointermove', wake); clearTimeout(t); }; }, []);
  const n = racers.length;
  return <div ref={box} id="huds" className={hidden ? 'hide' : ''} data-n={n}>
    {racers.map((r, i) => <Pane key={`${r.slot}-${key}`} r={r} i={i} n={n} rice={rice} laps={3} />)}
    {n === 3 && <div className="hud spare"><canvas width={480} height={480} ref={(c) => { spare.map = c; return () => { spare.map = null; }; }} /></div>}
    {n > 1 && <div className={`seams s${n}`} />}
    <Button look="night" icon="pause" label="Tạm dừng" className={`stop${racers.some((r) => r.touch) ? ' always' : ''}`} sound="back" onClick={act.pause} />
    {big && <div className="big" key={big}><span className={big.length > 1 ? 'shout go' : 'shout'}>{big}</span></div>}
  </div>;
}
