import { CUPS, TRACKS } from '../../sim/track.ts';
import { Button, Layer, Pic, vars } from '../kit.tsx';
import { Comb, Icon } from '../icons.tsx';
import { act, useUi } from '../store.ts';
import { Qr } from './Qr.tsx';

const TILT = [-5, 3, -2, 4, -4, 5, -3];
export const Logo = () => {
  let n = 0;
  return <h1 className="logo" aria-label="Đua Xe Gà">{['ĐUA', 'XE', 'GÀ'].map((w) => <span key={w} className={w === 'GÀ' ? 'hen' : ''} aria-hidden="true">{w === 'GÀ' && <Comb />}{[...w].map((c) => <i key={c} data-c={c} style={vars({ '--r': `${TILT[n]}deg`, '--i': n++ })}>{c}</i>)}</span>)}</h1>;
};
/** Bật/tắt tiếng, toàn màn hình, cài đặt: có mặt ở mọi màn ngoài đường đua */
export function Tools() {
  const muted = useUi((s) => s.settings.muted), full = useUi((s) => s.fullscreen), can = useUi((s) => s.canFullscreen);
  return <div className="tools">
    <Button look="night" icon={muted ? 'mute' : 'sound'} label={muted ? 'Bật tiếng' : 'Tắt tiếng'} onClick={() => act.set({ muted: !muted })} />
    {can && <Button look="night" icon={full ? 'shrink' : 'full'} label={full ? 'Thoát toàn màn hình' : 'Toàn màn hình'} onClick={act.fullscreen} />}
    <Button look="night" icon="gear" label="Cài đặt" onClick={() => act.settings(true)} />
  </div>;
}
export function Home() {
  const p = useUi((s) => s.progress), players = useUi((s) => s.players), stars = Object.values(p.tracks).reduce((a, t) => a + t.stars, 0), max = (TRACKS.length + 1) * 3;
  return <Layer className="home" label="Màn chính">
    <div className="home-main">
      <Logo />
      <p className="lead">Mỗi người một iPhone, cả nhà chung một màn hình.</p>
      <nav>
        <Button look="gold" size="xl" icon="play" first onClick={act.play}>Chơi</Button>
        {CUPS.map((c) => { const s = p.saves[c.id]; return s && <Button key={c.id} size="l" icon="trophy" className="cont" onClick={() => act.continueCup(c.id)}>Đua tiếp giải {c.name}<small>Chặng {s.next + 1}/{c.tracks.length} · {c.tracks[s.next].name}</small></Button>; })}
        <div className="pair trio"><Button size="l" icon="help" onClick={() => act.guide(true)}>Cách chơi</Button><Button size="l" icon="map" onClick={act.tracks}>Đường đua</Button><Button size="l" icon="gear" onClick={() => act.settings(true)}>Cài đặt</Button></div>
      </nav>
      {p.races > 0 && <div className="tally" aria-label="Thành tích"><span><Icon name="star" /><b>{stars}</b>/{max} sao</span><span><Icon name="flag" /><b>{p.wins}</b> lần về nhất</span>{p.cups > 0 && <span><Icon name="trophy" /><b>{p.cups}</b> cúp</span>}</div>}
    </div>
    <aside className="scan"><Qr />{players.length > 0 ? <div className="here">{players.map((q) => <i key={q.slot} style={vars({ '--c': q.color })}><Pic dir="chars" id={q.char} /></i>)}</div> : <p>Quét bằng iPhone<br />để vào chơi ngay</p>}</aside>
    <Tools />
  </Layer>;
}
