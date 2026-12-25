import QR from 'qrcode';
import { useEffect, useState } from 'react';
import { useUi } from '../store.ts';

const memo = new Map<string, Promise<string>>();
export function Qr() {
  const url = useUi((s) => s.room.url), [src, setSrc] = useState('');
  useEffect(() => {
    if (!url) return; let live = true; let p = memo.get(url); if (!p) memo.set(url, (p = QR.toDataURL(url, { margin: 1, width: 640, color: { dark: '#2a1a3a', light: '#ffffff' } })));
    void p.then((u) => { if (live) setSrc(u); }); return () => { live = false; };
  }, [url]);
  return <div className="qr">{src ? <img src={src} alt="Mã QR vào phòng" /> : <span>Đang tạo phòng…</span>}</div>;
}
