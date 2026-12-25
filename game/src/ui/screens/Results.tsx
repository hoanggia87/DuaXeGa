import { useEffect, useMemo } from 'react';
import { TRACKS } from '../../sim/track.ts';
import { Button, Count, Layer, Pic, Stars, vars } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { act, type Result } from '../store.ts';

const COLORS = ['#ffc83a', '#f0553c', '#5fc7f2', '#8bd96a', '#ff8fc0'];
function Confetti({ n }: { n: number }) {
  const bits = useMemo(() => Array.from({ length: n }, (_, i) => vars({ '--x': `${Math.random() * 100}%`, '--t': `${2.6 + Math.random() * 2.4}s`, '--d': `${0.3 + Math.random() * 2.6}s`, '--s': `${Math.random() * 14 - 7}vw`, '--k': COLORS[i % COLORS.length], '--z': 0.6 + Math.random() * 0.8 })), [n]);
  return <div className="confetti" aria-hidden="true">{bits.map((s, i) => <i key={i} style={s} />)}</div>;
}
export function Results({ r }: { r: Result }) {
  // Tiếng sao rơi khớp với từng ngôi sao hiện ra trên màn hình
  useEffect(() => { const t = Array.from({ length: r.stars }, (_, i) => setTimeout(() => act.sting('star', i), 850 + i * 220)); if (r.newBest) t.push(setTimeout(() => act.sting('record'), 1700)); return () => t.forEach(clearTimeout); }, [r]);
  const next = <Button key="n" look={r.primary === 'next' ? 'gold' : 'cream'} size="l" icon="next" first={r.primary === 'next'} onClick={r.cup ? act.next : act.nextTrack}>{r.cup ? 'Chặng tiếp theo' : 'Đường tiếp theo'}</Button>;
  const again = <Button key="a" look={r.primary === 'replay' ? 'gold' : 'cream'} size="l" icon="replay" first={r.primary === 'replay'} onClick={act.restart}>Đua lại</Button>;
  const finish = <Button key="f" look="gold" size="l" icon="trophy" first onClick={act.next}>Kết thúc</Button>;
  return <Layer className={`results ${r.tone}`} label="Kết quả">
    {r.tone !== 'lose' && <Confetti n={r.tone === 'win' ? 46 : 22} />}
    <div className="verdict">{r.stage && <small>{r.stage}</small>}<h2 className="shout">{r.title}</h2><Stars n={r.stars} /></div>
    <p className="caption">{r.line}</p>
    <div className="sheet board">
      {(r.gained > 0 || r.newBest) && <div className="gifts">{r.newBest && <span className="new"><Icon name="trophy" />Kỷ lục mới</span>}{r.gained > 0 && <span><Icon name="star" />Thêm {r.gained} sao</span>}</div>}
      <ol>{r.rows.map((q, i) => <li key={q.id} className={q.color ? 'me' : ''} style={vars({ '--i': r.rows.length - i, ...(q.color ? { '--c': q.color } : {}) })}><em>{i + 1}</em><Pic dir="chars" id={q.char} /><b>{q.name}</b><span>{q.score}</span>{q.points !== null && <span className="pt">{q.gain > 0 && <i>+{q.gain}</i>}<Count from={q.points - q.gain} to={q.points} wait={1.1} show={(v) => `${Math.round(v)} đ`} /></span>}</li>)}</ol>
      {r.facts.length > 0 && <dl>{r.facts.map((f) => <div key={f.label}><Icon name={f.icon} /><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
      <div className="total"><span>Bộ sưu tập sao</span><div><i style={vars({ '--from': r.from / ((TRACKS.length + 1) * 3), '--v': r.totalStars / ((TRACKS.length + 1) * 3) })} /></div><b><Count from={r.from} to={r.totalStars} wait={1.5} ms={700} />/{(TRACKS.length + 1) * 3}</b></div>
      <footer><div className="ends">{r.primary === 'finish' ? finish : r.cup ? next : r.primary === 'next' ? [next, again] : [again, next]}</div>
      <div className="ends quiet"><Button size="s" icon="map" onClick={act.lobby}>Đổi đường</Button><Button size="s" icon="home" sound="back" onClick={act.home}>Màn chính</Button></div></footer>
    </div>
  </Layer>;
}
