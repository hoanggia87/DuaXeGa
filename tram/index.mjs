// Trạm chuyển tín hiệu khi điện thoại không nối thẳng được tới màn hình lớn (4G, Wi-Fi chặn). Không lưu gì, không ghi nhật ký.
// Màn hình lớn: /r/<mã phòng>?host=<khóa riêng>. Điện thoại: /r/<mã phòng>.
// Màn hình nhận và gửi "<số máy>|<tin>"; "<số máy>-" là máy đó đã đi, hoặc màn hình cho máy đó ra. Điện thoại nhận "ok" khi phòng có màn hình.
import { DurableObject } from 'cloudflare:workers';
const bye = (p) => { p.send('bye'); p.close(4004); }; /* gửi tin trước, vì tín hiệu đóng có khi tới rất trễ */
const MAX = 8, SIZE = 8192, RATE = 150;
export default {
  async fetch(req, env) {
    const u = new URL(req.url), code = /^\/r\/([A-Z]{10})$/.exec(u.pathname)?.[1];
    if (!code) return new Response('Không có gì ở đây', { status: 404 });
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
    if (!env.ORIGINS.split(',').includes(req.headers.get('origin') ?? '')) return new Response('Không cho phép', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
  },
};
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); /* giữ kết nối mà không đánh thức trạm */ }
  of(role) { return this.ctx.getWebSockets().filter((w) => w.readyState === 1 && w.deserializeAttachment()?.role === role); }
  async fetch(req) {
    const key = new URL(req.url).searchParams.get('host'), [client, server] = Object.values(new WebSocketPair()), no = (c) => { server.accept(); server.close(c); return new Response(null, { status: 101, webSocket: client }); };
    const host = this.of('host')[0], pads = this.of('pad');
    if (key !== null) {
      if (!/^[a-f0-9]{32}$/.test(key) || (host && host.deserializeAttachment().key !== key)) return no(4001);
      if (host) { host.serializeAttachment({ role: 'cu' }); host.close(4000); } pads.forEach(bye);
      this.ctx.acceptWebSocket(server); server.serializeAttachment({ role: 'host', key });
    } else {
      if (!host) return no(4004); if (pads.length >= MAX) return no(4003);
      this.ctx.acceptWebSocket(server); server.serializeAttachment({ role: 'pad', n: crypto.getRandomValues(new Uint32Array(1))[0] }); server.send('ok');
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, raw) {
    const a = ws.deserializeAttachment(); if (typeof raw !== 'string' || raw.length > SIZE) return ws.close(1009);
    const t = Math.floor(Date.now() / 1000), r = this.rate.get(ws); if (r?.t === t) { if (++r.n > (a.role === 'host' ? RATE * 4 : RATE)) return ws.close(1008); } else this.rate.set(ws, { t, n: 1 });
    if (a.role === 'pad') { this.of('host')[0]?.send(`${a.n}|${raw}`); return; }
    if (a.role !== 'host') return; const m = /^(\d+)([|-])/.exec(raw); if (!m) return;
    const p = this.of('pad').find((w) => w.deserializeAttachment().n === Number(m[1])); if (!p) return; if (m[2] === '-') p.close(4000); else p.send(raw.slice(m[0].length));
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    this.rate.delete(ws); const a = ws.deserializeAttachment(); if (!a) return; try { ws.close(1000); } catch { /* đã đóng */ }
    if (a.role === 'host') this.of('pad').forEach(bye); else if (a.role === 'pad') this.of('host')[0]?.send(`${a.n}-`);
  }
}
