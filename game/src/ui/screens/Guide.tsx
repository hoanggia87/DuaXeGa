import { useState, type ReactNode } from 'react';
import { ITEMS, ITEM_IDS } from '../../sim/items.ts';
import { CUPS } from '../../sim/track.ts';
import { KEY_ACTS, PHONE, TOUCH, keyName } from '../../settings.ts';
import { Button, Layer, Pic, vars } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { act, useUi } from '../store.ts';

const TABS = [['start', 'Vào chơi', 'phone'], ['pad', 'Nút bấm', 'keyboard'], ['items', 'Món đồ', 'gift'], ['tips', 'Mẹo hay', 'star'], ['modes', 'Chế độ', 'trophy']] as const;
type Tab = (typeof TABS)[number][0];
const Step = ({ mark, name, children }: { mark: ReactNode; name: string; children: ReactNode }) => <div className="step"><i>{mark}</i><div><b>{name}</b><p>{children}</p></div></div>;
/** Tay cầm thu nhỏ: đúng chỗ, đúng màu nút như trên điện thoại (pad/pad.ts) */
const PAD = [['NITRO', 79, 82, '#e0532a'], ['PHANH', 67, 55, '#d8503c'], ['DRIFT', 91, 55, '#1f86b8'], ['ĐỒ', 79, 28, '#c98a00']] as const;
const Phone = () => <div className="phone" role="img" aria-label="Tay cầm trên điện thoại: bên trái là cần lái, bên phải là bốn nút Đồ, Phanh, Drift và Nitro"><em style={{ left: '5%' }}>NHÌN SAU</em><em style={{ right: '3%' }}>DRIFT</em><span className="lever"><Icon name="back" /><i /><Icon name="next" /></span>{PAD.map(([t, x, y, c]) => <b key={t} style={vars({ left: `${x}%`, top: `${y}%`, '--c': c })}>{t}</b>)}</div>;

export function Guide() {
  const keys = useUi((s) => s.settings.keys), online = useUi((s) => s.online), [tab, setTab] = useState<Tab>('start'), at = TABS.findIndex(([id]) => id === tab), next = TABS[at + 1];
  return <Layer className="veil" label="Cách chơi" modal><div className="sheet settings guide">
    <header><h2>Cách chơi</h2><Button icon="close" label="Đóng" sound="back" onClick={() => act.guide(false)} /></header>
    <nav role="tablist">{TABS.map(([id, name, icon], i) => <button type="button" key={id} role="tab" aria-selected={tab === id} data-first={i === 0 || undefined} onClick={() => { act.tick('move'); setTab(id); }}><Icon name={icon} /><span>{name}</span></button>)}</nav>
    <div className="body" role="tabpanel" key={tab}>
      {tab === 'start' && <><Step mark="1" name="Quét mã QR trên màn hình lớn">Mở Camera của điện thoại, chĩa vào mã rồi bấm vào đường dẫn. Không cần cài gì thêm. {!online && 'Điện thoại phải dùng chung Wi-Fi với máy này. '}Tối đa 4 người, thiếu người thì máy đua cùng.</Step>
        <Step mark="2" name="Chọn thú và xe trên điện thoại">Mỗi người một con thú, không trùng nhau. Xe nào cũng về nhất được: xe thì vọt nhanh, xe thì ôm cua giỏi.</Step>
        <Step mark="3" name="Người số 1 chọn đường rồi bấm Xuất phát">Xoay ngang điện thoại để cầm lái. Ai về đích trước sau 3 vòng thì thắng.</Step>
        <Step mark={<Icon name="keyboard" />} name="Chơi một mình?">{PHONE ? 'Bấm Đua ngay ở màn chính, lái luôn trên điện thoại này.' : TOUCH ? 'Bấm Chơi rồi chọn Chơi trên máy này.' : 'Bấm Chơi rồi chọn Chơi bằng bàn phím.'}</Step></>}
      {tab === 'pad' && <><div className="duo"><Phone /><p className="say">Kéo ngón trái sang hai bên để lái. Xe <b>tự chạy</b>, không cần giữ ga. Nút <b>NITRO</b> sáng lên khi ống đầy, bấm vào là phóng.</p></div>
        <h3>Bàn phím</h3><div className="keys">{KEY_ACTS.map(([a, name]) => <div key={a}><span>{name}</span>{keys[a].map((k) => <kbd className="key" key={k}>{keyName(k)}</kbd>)}</div>)}<div><span>Tạm dừng</span><kbd className="key">P</kbd></div></div></>}
      {tab === 'items' && <><p className="say">Tông vào <b>hộp quà</b> trên đường để nhận một món, bấm <b>ĐỒ</b> để dùng. Ai chạy sau hay được món mạnh hơn.</p>
        <div className="goods">{ITEM_IDS.map((id) => <div key={id}><Pic dir="items" id={id} /><div><b>{ITEMS[id].name}</b><small>{ITEMS[id].desc}</small></div></div>)}</div></>}
      {tab === 'tips' && <><Step mark={<Icon name="bolt" />} name="Đầy ống Nitro thì xả">Mỗi lần drift, ống Nitro đầy thêm một chút. Đầy rồi thì nút NITRO sáng lên, bấm để phóng thật nhanh. Dành cho đoạn thẳng là lợi nhất.</Step>
        <Step mark={<Icon name="drift" />} name="Drift để vọt">Đang rẽ thì giữ DRIFT. Tia lửa đổi màu <span className="sparks"><i style={{ background: '#4fb4ff' }} />xanh <i style={{ background: '#ff9a2e' }} />cam <i style={{ background: '#ff5fb0' }} />hồng</span>, càng về sau thả ra vọt càng lâu.</Step>
        <Step mark={<Icon name="flag" />} name="Xuất phát nhanh">Bấm DRIFT ngay trước lúc hiện chữ CHẠY! để phóng lên trước.</Step>
        <Step mark={<Icon name="next" />} name="Núp gió">Bám sát sau lưng xe khác khoảng một giây rưỡi, xe bạn sẽ tự vọt lên.</Step>
        <Step mark={<Icon name="star" />} name="Chạy qua ô tăng tốc, tránh chạy ra cỏ">Ô vàng trên đường giúp xe vọt. Ra khỏi mặt đường thì xe chậm hẳn.</Step></>}
      {tab === 'modes' && <><Step mark={<Icon name="flag" />} name="Đua nhanh">Chọn một đường bất kỳ, chạy 3 vòng.</Step>
        <Step mark={<Icon name="trophy" />} name="Giải đấu">{CUPS.map((c) => `${c.name} ${c.tracks.length} chặng`).join(', ')}. Cộng điểm từng chặng, ai nhiều điểm nhất thì vô địch. Nghỉ giữa chừng thì lần sau bấm Đua tiếp ở màn chính.</Step>
        <Step mark={<Pic dir="items" id="lua" />} name="Giành Lúa">Hai phút trong sân rơm. Nhặt bông lúa vàng, trúng đòn thì rơi bớt. Ai giữ nhiều nhất thì thắng.</Step></>}
      <div className="turn">{next ? <Button icon="next" onClick={() => setTab(next[0])}>{`Tiếp: ${next[1]}`}</Button> : <Button look="gold" icon="check" onClick={() => act.guide(false)}>Đã hiểu</Button>}</div>
    </div></div></Layer>;
}
