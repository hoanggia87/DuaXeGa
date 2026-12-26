import { useState } from 'react';
import { Button, Layer } from '../kit.tsx';
import { act, useUi } from '../store.ts';

/** Khách mở bằng điện thoại: cách đưa game lên màn hình lớn, kèm nút gửi đường dẫn */
export function Family() {
  const online = useUi((s) => s.online), base = online ? 'https://duaxega.lol' : location.origin, url = online ? `${base}/chiase` : base, [note, setNote] = useState('');
  const send = async () => {
    act.shared();
    try { if (navigator.share) { await navigator.share({ title: 'Đua Xe Gà', text: 'Đua xe thú cả nhà: mở trên máy tính hoặc TV, điện thoại làm tay cầm.', url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); setNote('Đã chép đường dẫn, dán vào Zalo hoặc Messenger để gửi.'); } catch { setNote('Máy này không cho chép. Gõ địa chỉ bên trên vào máy tính nhé.'); }
  };
  return <Layer className="veil" label="Cả nhà cùng chơi" modal><div className="sheet family">
    <header><h2>Cả nhà cùng chơi</h2><Button icon="close" label="Đóng" sound="back" onClick={() => act.family(false)} /></header>
    <ol><li><b>Mở trên máy tính hoặc TV</b>{base.replace(/^https?:\/\//, '')}</li><li><b>Mỗi người quét mã QR</b>Điện thoại thành tay cầm, không cần cài gì.</li><li><b>Đua chung một màn hình</b>Tối đa 4 người.</li></ol>
    <Button look="gold" size="l" icon="phone" first onClick={() => void send()}>Gửi đường dẫn</Button><p className="note" role="status">{note}</p>
    <Button size="m" onClick={() => { act.family(false); act.play(); }}>Dùng máy này làm màn hình</Button>
  </div></Layer>;
}
