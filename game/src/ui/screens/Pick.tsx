import { useEffect, useRef } from 'react';
import { CHARACTERS, charById } from '../../sim/characters.ts';
import { KARTS, STATS, kartById, mix } from '../../sim/karts.ts';
import { Button, Layer, Pic, vars } from '../kit.tsx';
import { act, holes, useUi, type UiPlayer } from '../store.ts';
import { Tools } from './Home.tsx';
import { Qr } from './Qr.tsx';

const Stat = ({ name, value }: { name: string; value: number }) => <><span>{name}</span><div className="stat">{[1, 2, 3, 4, 5].map((i) => <i key={i} style={vars({ '--f': Math.max(0, Math.min(1, value - i + 1)) })} />)}</div></>;

function Pane({ p, all }: { p: UiPlayer; all: UiPlayer[] }) {
  const el = useRef<HTMLElement>(null), kart = p.step > 0, done = p.step === 2, mine = p.keyboard && !done;
  useEffect(() => { holes.panes.set(p.slot, el.current!); return () => { holes.panes.delete(p.slot); }; }, [p.slot]);
  const list: { id: string; name: string; tag: string }[] = kart ? KARTS : CHARACTERS, at = list.findIndex((q) => q.id === (kart ? p.kart : p.char)), per = kart ? 8 : 12, page = Math.floor(at / per), c = charById(p.char), k = kartById(p.kart);
  return <section ref={el} className={`pane${done ? ' done' : ''}`} style={vars({ '--c': p.color })}>
    <div className="pick">
      <div className="who"><em>{p.tag}</em><span>{kart ? 'Chọn xe' : 'Chọn tay đua'}</span></div>
      <div className="title" key={list[at].id}><b>{list[at].name}</b><small>{list[at].tag}</small></div>
      <div className={kart ? 'grid karts' : 'grid'}>{list.slice(page * per, page * per + per).map((q) => {
        const other = !kart && all.find((o) => o !== p && o.char === q.id), on = q === list[at];
        return <button type="button" key={q.id} tabIndex={mine ? 0 : -1} disabled={!!other} aria-pressed={on} aria-label={q.name} className={`cell${on ? ' on' : ''}${mine ? '' : ' far'}`} onClick={() => { if (mine) { act.tick('move'); act.command(p.slot, kart ? 'kart' : 'char', q.id); } }}><Pic dir={kart ? 'karts' : 'chars'} id={q.id} />{other && <i style={vars({ '--c': other.color })}>{other.tag}</i>}</button>;
      })}</div>
      {list.length > per && <div className="dots">{Array.from({ length: list.length / per }, (_, n) => <button type="button" key={n} disabled={!mine} aria-label={`Trang ${n + 1}`} aria-current={n === page || undefined} onClick={() => act.command(p.slot, 'kart', list[n * per + (at % per)].id)} />)}</div>}
      <div className="stats">{STATS.map(([s, name]) => <Stat key={s} name={name} value={kart ? mix(c, k, s) : c[s]} />)}</div>
      {mine && <div className="bar">{kart && <Button size="s" icon="back" sound="back" onClick={() => act.command(p.slot, 'back')}>Quay lại</Button>}<Button size="s" look="gold" icon="check" onClick={() => act.command(p.slot, 'ok')}>Chọn</Button></div>}
    </div>
    {done && <div className="ready">Sẵn sàng!</div>}
    <div className="strip"><b>{p.name}</b>{kart && <span>{c.name}</span>}{p.ping > 0 && <small>{p.ping} ms</small>}</div>
  </section>;
}
export function Pick() {
  const players = useUi((s) => s.players), n = players.length;
  return <Layer className={`panes n${n}`} label="Chọn tay đua và xe">
    {players.map((p) => <Pane key={p.slot} p={p} all={players} />)}
    {n === 3 && <div className="pane empty"><Qr /><p>Còn một chỗ, quét để vào chơi</p></div>}
    {n < 3 && <aside className="scan mini"><Qr /><p>Thêm người</p></aside>}
    <Button look="night" className="leave" icon="back" label="Về màn chính" sound="back" onClick={act.home} />
    {n === 1 && <Tools />}
  </Layer>;
}
