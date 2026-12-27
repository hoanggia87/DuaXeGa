import { Peer, type DataConnection } from 'peerjs';
import { TRAM, HostTram, padTram, type Link } from './tram.ts';
/** Bản online (GitHub Pages) không có server: điện thoại nối thẳng tới màn hình bằng WebRTC. PeerJS chỉ dùng để hai bên tìm thấy nhau. */
export const ONLINE = import.meta.env.MODE === 'pages';
export const asset = (p: string) => import.meta.env.BASE_URL + p;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Msg = any;
export interface Sock { send(m: Msg): void; close(): void; open(): boolean }
export interface Ev { open?(): void; msg(m: Msg): void; close(code: number): void }
const PRE = 'duaxega-';
/** Máy chủ giúp hai bên tìm đường nối thẳng. Không dùng danh sách sẵn của PeerJS: các máy *.turn.peerjs.com đã mất tên miền (12/2026). Cloudflare có IPv6, nhờ vậy 4G với Wi-Fi nhà dễ nối hơn. */
const ICE = { config: { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] } };
const wsUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
function viaWs(ev: Ev): Sock { const w = new WebSocket(wsUrl()); w.onopen = () => ev.open?.(); w.onmessage = (e) => ev.msg(JSON.parse(e.data)); w.onclose = (e) => ev.close(e.code); return { send: (m) => { if (w.readyState === 1) w.send(JSON.stringify(m)); }, close: () => w.close(), open: () => w.readyState <= 1 }; }

/** Màn hình lớn. Ở bản online, lớp này làm luôn việc chia chỗ mà server local vẫn làm. */
export function hostSock(ev: Ev): Sock { return ONLINE ? new HostP2P(ev) : viaWs(ev); }
class HostP2P implements Sock {
  ev: Ev; peer: Peer | null = null; code = ''; tries = 0; pads = new Map<number, { id: string; c: Link; seen: number; on: boolean }>(); tram: HostTram | null = null;
  constructor(ev: Ev) {
    this.ev = ev; try { this.code = JSON.parse(sessionStorage.getItem('duaxega:room') ?? '{}').code ?? ''; } catch { /* phòng mới */ } if (!/^[A-Z]{10}$/.test(this.code)) this.fresh(); this.start();
    setInterval(() => { const t = performance.now(); if (!document.hidden) for (const [s, p] of this.pads) if (p.on && t - p.seen > 6000) this.lost(s, p.c); }, 1500);
    document.addEventListener('visibilitychange', () => { for (const p of this.pads.values()) p.seen = performance.now(); });
  }
  // Mã dài để người lạ không đoán được phòng
  fresh() { const A = 'ABCDEFGHKLMNPQRSTUVXY'; this.code = Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => A[n % A.length]).join(''); }
  start() {
    const p = (this.peer = new Peer(PRE + this.code, ICE)); p.on('open', () => { this.tries = 0; if (TRAM && this.tram?.code !== this.code) { this.tram?.close(); this.tram = new HostTram(this.code, (c) => this.accept(c)); } this.ev.msg({ t: 'room', code: this.code, key: '', url: new URL(asset('pad.html') + '?r=' + this.code, location.href).href }); });
    p.on('connection', (c) => this.accept(c)); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    p.on('error', (e) => { if (e.type === 'unavailable-id') { p.destroy(); if (++this.tries > 4) { this.tries = 0; this.fresh(); } setTimeout(() => this.start(), 1500); } else setTimeout(() => { if (p.destroyed && this.peer === p) this.start(); }, 3000); /* mất mạng ngay lúc mở trang: PeerJS tự hủy, phải mở lại */ });
    p.on('close', () => {});
  }
  accept(c: Link) {
    let slot = -1; c.on('data', (raw) => {
      const m = raw as Msg; if (!m || typeof m !== 'object') return; const cur = this.pads.get(slot);
      if (cur?.c === c) { cur.seen = performance.now(); if (!cur.on) { cur.on = true; this.ev.msg({ t: 'join', s: slot, id: cur.id, name: '' }); } if (['i', 'p', 'c'].includes(m.t)) this.ev.msg({ ...m, s: slot }); return; }
      if (m.t !== 'join') return; const id = String(m.id ?? '').slice(0, 64), name = String(m.name ?? '').trim().slice(0, 14); if (!id) return;
      let s = [...this.pads].find(([, p]) => p.id === id)?.[0]; if (s === undefined) for (let i = 0; i < 4; i++) if (!this.pads.has(i)) { s = i; break; } if (s === undefined) { void c.send({ t: 'err', m: 'Phòng đủ 4 người rồi.' }); return; }
      const old = this.pads.get(s)?.c; slot = s; this.pads.set(s, { id, c, seen: performance.now(), on: true }); if (old && old !== c) old.close(); void c.send({ t: 'joined', s }); this.ev.msg({ t: 'join', s, id, name });
    }); c.on('close', () => this.lost(slot, c)); c.on('error', () => this.lost(slot, c));
  }
  lost(s: number, c: Link) { const p = this.pads.get(s); if (p?.c === c && p.on) { p.on = false; this.ev.msg({ t: 'left', s }); } }
  send(m: Msg) { if (m.t === 'to') this.tx(m.s, m.m); else if (m.t === 'all') for (const s of this.pads.keys()) this.tx(s, m.m); else if (m.t === 'drop') this.pads.delete(m.s); }
  tx(s: number, m: Msg) { const c = this.pads.get(s)?.c; if (c?.open) void c.send(m); }
  close() { const p = this.peer; this.peer = null; p?.destroy(); this.tram?.close(); this.tram = null; } open() { return true; }
}
let useTram = false; // đã phải qua trạm thì nối lại cũng qua trạm; tải lại trang mới thử nối thẳng lần nữa
/** Tay cầm: thử nối thẳng trước, 5 giây chưa được hoặc báo lỗi thì mở thêm đường qua trạm, đường nào thông trước thì dùng */
export function padSock(code: string, ev: Ev): Sock {
  if (!ONLINE) return viaWs(ev); const ways = new Set<Sock>(); let live: Sock | null = null, done = false, why = 0, tried = false;
  const end = (k: number) => { if (done) return; done = true; clearTimeout(late); clearTimeout(t); for (const w of ways) w.close(); ev.close(k); };
  const add = (make: (e: Ev) => Sock) => {
    const w: Sock = make({
      open: () => { if (done || live) return; live = w; useTram = w === tram; clearTimeout(late); clearTimeout(t); for (const o of ways) if (o !== w) o.close(); ev.open?.(); },
      msg: (m) => { if (w === live) ev.msg(m); },
      close: (k) => { ways.delete(w); if (done) return; if (w === live) return end(k); if (live) return; why = why === 4003 || k === 4003 ? 4003 : Math.max(why, k); if (!tried) relay(); else if (!ways.size) { useTram = false; end(why); } },
    }); ways.add(w); return w;
  };
  let tram: Sock | null = null; const relay = () => { if (tried || done || live) return; tried = true; if (TRAM) tram = add((e) => padTram(code, e)); else if (!ways.size) end(why); };
  const late = setTimeout(relay, 5000), t = setTimeout(() => { useTram = false; end(ways.size ? 4003 : why); }, 14000); if (useTram && TRAM) relay(); else add((e) => direct(code, e));
  return { send: (m) => live?.send(m), close: () => end(1000), open: () => !done };
}
function direct(code: string, ev: Ev): Sock {
  let c: DataConnection | null = null, done = false; const p = new Peer(ICE); const end = (k: number) => { if (done) return; done = true; p.destroy(); ev.close(k); };
  p.on('open', () => { if (c || done) return; c = p.connect(PRE + code, { reliable: true }); c.on('open', () => ev.open?.()); c.on('data', (m) => ev.msg(m)); c.on('close', () => end(1006)); c.on('error', () => end(c?.open ? 1006 : 4003)); });
  p.on('error', (e) => { if (!c?.open) end(e.type === 'peer-unavailable' ? 4004 : 1006); }); return { send: (m) => { if (c?.open) void c.send(m); }, close: () => end(1000), open: () => !done };
}
