/** Đường dự phòng qua trạm trên Cloudflare (thư mục tram/), chỉ dùng khi điện thoại không nối thẳng được tới màn hình lớn. */
import type { Ev, Sock } from './net.ts';
export const TRAM = import.meta.env.VITE_TRAM ?? '';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
/** Phần chung của kết nối PeerJS và kết nối qua trạm mà màn hình lớn cần */
export interface Link { readonly open: boolean; send(m: Any): unknown; close(): void; on(e: 'data' | 'close' | 'error', f: (v?: Any) => void): unknown }
const parse = (s: string): Any => { try { return JSON.parse(s); } catch { return null; } };

class TramLink implements Link {
  open = true; out: (s: string) => void; data: (v: Any) => void = () => {}; gone: () => void = () => {};
  constructor(out: (s: string) => void) { this.out = out; }
  send(m: Any) { if (this.open) this.out('|' + JSON.stringify(m)); }
  close() { if (this.open) { this.out('-'); this.end(); } }
  end() { if (this.open) { this.open = false; this.gone(); } }
  on(e: 'data' | 'close' | 'error', f: (v?: Any) => void) { if (e === 'data') this.data = f; else if (e === 'close') this.gone = f; }
}
/** Màn hình lớn chờ sẵn ở trạm. Lúc không có ai đi đường này thì chỉ có "ping" thưa, trạm tự trả lời và không tính lượt. */
export class HostTram {
  code: string; accept: (c: Link) => void; ws: WebSocket | null = null; links = new Map<string, TramLink>(); off = false; wait = 1000; heard = 0; beat: ReturnType<typeof setInterval>;
  constructor(code: string, accept: (c: Link) => void) {
    this.code = code; this.accept = accept; this.open();
    this.beat = setInterval(() => { const w = this.ws; if (w?.readyState !== 1) return; if (performance.now() - this.heard > 65000) return this.drop(w); w.send('ping'); }, 25000);
  }
  key() { let k = ''; try { k = sessionStorage.getItem('duaxega:tram') ?? ''; if (!/^[a-f0-9]{32}$/.test(k)) { k = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('duaxega:tram', k); } } catch { /* trình duyệt chặn lưu */ } return k; }
  open() {
    const w = (this.ws = new WebSocket(`${TRAM}/r/${this.code}?host=${this.key()}`)); w.onopen = () => { this.heard = performance.now(); };
    w.onmessage = (e) => {
      this.heard = performance.now(); this.wait = 1000; const s = String(e.data), m = /^(\d+)([|-])/.exec(s); if (!m) return; let l = this.links.get(m[1]);
      if (m[2] === '-') { this.links.delete(m[1]); l?.end(); return; }
      if (!l) { l = new TramLink((o) => { if (w.readyState === 1) w.send(m[1] + o); }); this.links.set(m[1], l); this.accept(l); } l.data(parse(s.slice(m[0].length)));
    }; w.onclose = () => this.drop(w);
  }
  drop(w: WebSocket) { if (this.ws !== w) return; this.ws = null; w.close(); for (const l of this.links.values()) l.end(); this.links.clear(); if (!this.off) { setTimeout(() => { if (!this.off && !this.ws) this.open(); }, this.wait); this.wait = Math.min(60000, this.wait * 2); } }
  close() { this.off = true; clearInterval(this.beat); const w = this.ws; if (w) this.drop(w); }
}
/** Tay cầm qua trạm. Gộp cần lái còn khoảng 25 tin mỗi giây và đo độ trễ mỗi giây một lần để tiết kiệm lượt miễn phí; bấm nút thì gửi ngay. */
export function padTram(code: string, ev: Ev): Sock {
  const w = new WebSocket(`${TRAM}/r/${code}`); let ok = false, done = false, b = -1, at = 0, pinged = 0, wait: Any = null, t: ReturnType<typeof setTimeout> | undefined;
  const end = (k: number) => { if (done) return; done = true; clearTimeout(t); w.close(); ev.close(k); }, put = (m: Any) => { if (w.readyState === 1) w.send(JSON.stringify(m)); };
  const flush = () => { clearTimeout(t); t = undefined; if (!wait) return; at = performance.now(); b = wait.b; put(wait); wait = null; };
  w.onmessage = (e) => { if (e.data === 'ok') { ok = true; ev.open?.(); } else if (e.data === 'bye') end(4004); else { const m = parse(String(e.data)); if (m) ev.msg(m); } };
  w.onclose = (e) => end(e.code === 4004 ? 4004 : ok ? 1006 : 4003);
  return { close: () => end(1000), open: () => !done, send: (m) => {
    if (m.t === 'i') { wait = m; const d = 40 - (performance.now() - at); if (m.b !== b || d <= 0) flush(); else t ??= setTimeout(flush, d); return; }
    if (m.t === 'p') { const n = performance.now(); if (n - pinged < 1000) return; pinged = n; } put(m);
  } };
}
