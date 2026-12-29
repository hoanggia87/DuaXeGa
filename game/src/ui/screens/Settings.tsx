import { useEffect, useState, type ReactNode } from 'react';
import { KEY_ACTS, RESERVED, TOUCH, defaultKeys, keyName, rebind, type KeyAct } from '../../settings.ts';
import { Button, Choice, Layer, Slider, Switch } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { act, useUi } from '../store.ts';
import { HAS_GA, gaOn, setGa } from '../../ga.ts';

const TABS = [['sound', 'Âm thanh', 'sound'], ['picture', 'Hình ảnh', 'screen'], ['keys', 'Điều khiển', TOUCH ? 'touch' : 'keyboard'], ['ease', 'Dễ dùng', 'eye']] as const;
type Tab = (typeof TABS)[number][0];
const Row = ({ name, hint, children, wide }: { name: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) => <div className={`set${wide ? ' wide' : ''}`}><div><b>{name}</b>{hint && <small>{hint}</small>}</div>{children}</div>;

function Keys() {
  const keys = useUi((s) => s.settings.keys), [wait, setWait] = useState<{ act: KeyAct; i: number } | null>(null), [bad, setBad] = useState('');
  useEffect(() => {
    if (!wait) return;
    const grab = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') return setWait(null); if (RESERVED.includes(e.code)) return setBad(`Phím ${keyName(e.code)} đã có việc khác, chọn phím khác nhé.`); act.set({ keys: rebind(keys, wait.act, wait.i, e.code) }); act.tick('ok'); setBad(''); setWait(null); };
    addEventListener('keydown', grab, true); return () => removeEventListener('keydown', grab, true);
  }, [wait, keys]);
  return <><div className="keys">{KEY_ACTS.map(([a, name]) => <div key={a}><span>{name}</span>{[0, 1].map((i) => { const on = wait?.act === a && wait.i === i; if (i > keys[a].length) return null; return <button type="button" key={i} className={`key${on ? ' wait' : ''}${keys[a][i] ? '' : ' none'}`} aria-label={`${name}, phím ${i + 1}: ${keys[a][i] ? keyName(keys[a][i]) : 'chưa có'}`} onClick={() => { setBad(''); setWait(on ? null : { act: a, i }); }}>{on ? 'Bấm phím…' : keys[a][i] ? keyName(keys[a][i]) : '+'}</button>; })}</div>)}</div>
    <div className="keyfoot"><p role="status">{bad || 'Bấm vào một ô rồi nhấn phím muốn dùng. P tạm dừng, M tắt tiếng, F toàn màn hình.'}</p><Button size="s" icon="replay" onClick={() => { setWait(null); act.set({ keys: defaultKeys() }); }}>Về mặc định</Button></div></>;
}
export function Settings() {
  const s = useUi((u) => u.settings), full = useUi((u) => u.fullscreen), can = useUi((u) => u.canFullscreen), [tab, setTab] = useState<Tab>('sound'), [ga, showGa] = useState(gaOn), test = () => act.tick('ok');
  return <Layer className="veil" label="Cài đặt" modal><div className="sheet settings">
    <header><h2>Cài đặt</h2><Button icon="close" label="Đóng" sound="back" onClick={() => act.settings(false)} /></header>
    <nav role="tablist">{TABS.map(([id, name, icon], i) => <button type="button" key={id} role="tab" aria-selected={tab === id} data-first={i === 0 || undefined} onClick={() => { act.tick('move'); setTab(id); }}><Icon name={icon} /><span>{name}</span></button>)}</nav>
    <div className="body" role="tabpanel" key={tab}>
      {tab === 'sound' && <><Row name="Tiếng của game" hint={s.muted ? 'Đang tắt hết' : 'Đang bật'}><Switch label="Tiếng của game" on={!s.muted} onChange={(v) => act.set({ muted: !v })} /></Row>
        <Row name="Âm lượng nhạc"><Slider label="Âm lượng nhạc" value={s.music} disabled={s.muted} onChange={(music) => act.set({ music })} /></Row>
        <Row name="Âm lượng hiệu ứng" hint="Tiếng máy, va chạm, nút bấm"><Slider label="Âm lượng hiệu ứng" value={s.sfx} disabled={s.muted} onChange={(sfx) => act.set({ sfx })} onDone={test} /></Row></>}
      {tab === 'picture' && <><Row wide name="Chất lượng hình" hint={{ auto: 'Tự giảm độ nét khi máy chạy không kịp.', high: 'Nét nhất, cần máy khoẻ.', mid: 'Nhẹ hơn, vẫn giữ ánh sáng đẹp.', low: 'Nhẹ nhất: bỏ quầng sáng, bóng thô hơn.' }[s.quality]}><Choice label="Chất lượng hình" items={[['auto', 'Tự động'], ['high', 'Đẹp nhất'], ['mid', 'Vừa'], ['low', 'Nhẹ']]} value={s.quality} onChange={(quality) => act.set({ quality })} /></Row>
        <Row name="Toàn màn hình" hint={can ? (TOUCH ? 'Ẩn thanh địa chỉ của trình duyệt' : 'Phím tắt: F') : 'Trình duyệt này không hỗ trợ'}><Switch label="Toàn màn hình" on={full} disabled={!can} onChange={act.fullscreen} /></Row>
        <Row name="Nghiêng khung hình khi cua" hint={s.calm ? 'Đang tắt vì bật Ít chuyển động' : 'Tắt nếu nhìn bị chóng mặt'}><Switch label="Nghiêng khung hình khi cua" on={s.tilt && !s.calm} disabled={s.calm} onChange={(tilt) => act.set({ tilt })} /></Row></>}
      {tab === 'keys' && <>{!TOUCH && <Keys />}<p className="note">Xe tự chạy, không cần giữ ga. Drift cho đầy ống Nitro rồi bấm nút Nitro để phóng.</p></>}
      {tab === 'ease' && <><Row wide name="Cỡ chữ"><Choice label="Cỡ chữ" items={[['m', 'Vừa'], ['l', 'Lớn'], ['xl', 'Rất lớn']]} value={s.text} onChange={(text) => act.set({ text })} /></Row>
        <Row name="Ít chuyển động" hint="Bỏ rung màn hình, vệt gió, pháo giấy và hiệu ứng chuyển cảnh"><Switch label="Ít chuyển động" on={s.calm} onChange={(calm) => act.set({ calm })} /></Row>
        <Row name="Tương phản cao" hint="Nền đặc và chữ rõ hơn trong lúc đua"><Switch label="Tương phản cao" on={s.contrast} onChange={(contrast) => act.set({ contrast })} /></Row>
        {HAS_GA && <Row name="Thống kê lượt chơi" hint={<>Giúp biết đường nào được chơi nhiều, không gửi tên. <a href="/privacy.html" style={{ color: "inherit" }} target="_blank" rel="noreferrer">Quyền riêng tư</a></>}><Switch label="Thống kê lượt chơi" on={ga} onChange={(v) => { setGa(v); showGa(v); }} /></Row>}
        <Row name="Gặp lỗi hoặc muốn góp ý?" hint="Mở trang hỗ trợ ở thẻ mới"><Button size="s" onClick={() => window.open('/ho-tro/', '_blank', 'noopener')}>Báo lỗi</Button></Row></>}
    </div></div></Layer>;
}
