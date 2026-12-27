import { useEffect, useRef, useState } from 'react';
import { DIFFS, MODES } from '../../proto.ts';
import { cupById, CUPS, TRACKS, trackById, type CupId } from '../../sim/track.ts';
import { Button, Choice, Layer, Pic, Stars, vars } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { fmt } from '../format.ts';
import { act, holes, useUi } from '../store.ts';
import { Tools } from './Home.tsx';
import { Qr } from './Qr.tsx';

/** Sơ đồ vòng đua: đường trắng, mũi tên vàng là vạch xuất phát và chiều chạy */
function Loop() {
  const t = useUi((s) => s.track); if (!t?.path.length) return null;
  const [x0, x1, z0, z1] = t.box, at = ([x, z]: [number, number]) => [x - x0 + 24, z - z0 + 24], d = t.path.map((p, i) => `${i ? 'L' : 'M'}${at(p).map((v) => v.toFixed(1)).join(' ')}`).join('') + 'Z', [a, b] = t.path, [ax, ay] = at(a);
  return <svg className="loop" viewBox={`0 0 ${x1 - x0 + 48} ${z1 - z0 + 48}`} aria-hidden="true"><path d={d} className="edge" /><path d={d} className="road" /><path className="dash" d={d} pathLength={100} /><g transform={`translate(${ax} ${ay}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`}><path d="M22 0L-13 -17L-13 17Z" className="start" /></g></svg>;
}
/** `browse`: xem đường từ màn chính, chưa có người chơi */
export function Setup({ browse }: { browse?: boolean }) {
  const cfg = useUi((s) => s.cfg), players = useUi((s) => s.players), progress = useUi((s) => s.progress), info = useUi((s) => s.track), resume = useUi((s) => s.resume);
  const live = useRef<HTMLDivElement>(null), rice = cfg.mode === 'rice', cup = cfg.mode === 'cup' && cupById(cfg.cup), saved = cup && progress.saves[cup.id], def = trackById(cfg.track), keyboard = players.find((p) => p.keyboard), rec = progress.tracks[rice ? 'rice' : cfg.track];
  /* Các đường xếp theo nhóm trùng với giải đấu; điện thoại vuốt ngang qua hết nên không cần thẻ nhóm */ const home = CUPS.find((c) => c.tracks.some((t) => t.id === cfg.track))!.id, [group, setGroup] = useState<CupId>(home), shown = cup || cupById(group); useEffect(() => setGroup(home), [home]);
  useEffect(() => { holes.live = live.current; return () => { holes.live = null; }; }, []);
  /* Màn hẹp: dải đường đua cuộn ngang, luôn đưa đường đang chọn vào giữa */ useEffect(() => { const e = document.querySelector<HTMLElement>('.track.on'), l = e?.parentElement; if (e && l && l.scrollWidth > l.clientWidth + 4) l.scrollTo({ left: e.offsetLeft - l.offsetLeft - (l.clientWidth - e.offsetWidth) / 2, behavior: 'smooth' }); }, [cfg.track, cfg.mode]);
  return <Layer className="setup" label="Chọn đường đua">
    <header className="top"><Button look="night" icon="back" label="Về màn chính" sound="back" onClick={act.home} /><h2>{cup ? `Giải ${cup.name}` : rice ? 'Giành Lúa' : 'Chọn đường đua'}</h2>{!cup && <Choice<CupId> label="Nhóm đường" items={CUPS.map((c): [CupId, string] => [c.id, `${c.name} ${c.tracks.length}`])} value={group} onChange={setGroup} />}</header>
    <div className={`tracks all n${shown.tracks.length}${rice ? ' off' : ''}`}>{(cup ? cup.tracks : TRACKS).map((t, i) => {
      const r = progress.tracks[t.id], on = !rice && !cup && t.id === cfg.track, past = cup && resume !== null && i < resume, far = !shown.tracks.includes(t);
      return <button type="button" key={t.id} className={`track${on ? ' on' : ''}${past ? ' past' : ''}${far ? ' far' : ''}`} aria-pressed={on} onClick={() => { act.tick('move'); act.choose({ track: t.id, ...(rice || cup ? { mode: 'quick' } : {}) }); }}>
        <Pic dir="tracks" id={t.id} />{cup && <em>{past ? <Icon name="check" /> : i + 1}</em>}<span><b>{t.name}</b><Stars n={r?.stars ?? 0} /></span></button>;
    })}{!browse && players.length < 4 && <div className="scanin"><Qr /><small>Quét mã để thêm người chơi</small></div>}</div>
    <div className="live" ref={live}>{!rice && <Loop />}<div className="cap" key={rice ? 'rice' : def.id}><b>{rice ? 'Giành Lúa' : def.name}</b><span>{rice ? 'Hai phút trong sân rơm, ai giữ nhiều bông lúa vàng nhất thì thắng.' : def.desc}</span>
      <ul>{rice ? <><li><Icon name="clock" />2 phút</li><li><Icon name="hit" />Trúng đòn là rơi lúa</li>{!!rec?.best && <li className="best"><Icon name="trophy" />{rec.best} bông</li>}</> : <><li><Icon name="flag" />3 vòng × {info?.len ?? 0} m</li>{(info?.climb ?? 0) > 3 && <li><Icon name="next" />Chênh cao {info!.climb} m</li>}{!!rec?.best && <li className="best"><Icon name="trophy" />{fmt(rec.best)}</li>}</>}</ul></div></div>
    <div className={`sheet plan${cup ? ' cup' : ''}`}>
      <div className="field"><label>Chế độ</label><Choice label="Chế độ" items={MODES} value={cfg.mode} onChange={(mode) => act.choose({ mode })} /></div>
      {cup && <div className="field"><label>Giải</label><Choice label="Giải" items={CUPS.map((c): [CupId, string] => [c.id, c.name])} value={cup.id} onChange={(id) => act.choose({ cup: id })} /></div>}
      <div className="field"><label>Đối thủ</label><Choice label="Đối thủ" items={DIFFS} value={cfg.diff} onChange={(diff) => act.choose({ diff })} /></div>
      {cup && <p className="note">{resume !== null ? `Đua tiếp từ chặng ${resume + 1}: ${cup.tracks[resume].name}. Điểm cũ được giữ nguyên.` : saved && !browse ? `Giải này đang dở ở chặng ${saved.next + 1}. Muốn đua tiếp thì chọn ở màn chính; xuất phát ở đây là đua lại từ đầu.` : cup.note}</p>}
      {!browse && <div className="crew">{players.map((p) => <div key={p.slot} style={vars({ '--c': p.color })}><Pic dir="chars" id={p.char} /><span>{p.name}</span></div>)}{keyboard && <Button size="s" icon="replay" onClick={() => act.command(keyboard.slot, 'back')}>Đổi xe</Button>}{players.length < 4 && <div className="add"><Qr /><small>Quét mã để<br />thêm người chơi</small></div>}</div>}
      <div className="go"><Button look="gold" size="xl" icon={browse ? 'play' : 'flag'} first onClick={browse ? act.play : act.start}>{browse ? 'Chơi đường này' : 'Xuất phát'}</Button></div>
    </div>
    <Tools />
  </Layer>;
}
