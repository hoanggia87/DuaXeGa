// Phục vụ game + chuyển tiếp tín hiệu giữa iPhone và màn hình lớn, chỉ dùng trong mạng nhà.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { join, normalize, extname, resolve, sep } from 'node:path';
import { randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';

const PORT = Number(process.env.PORT ?? 4910), DIST = resolve(import.meta.dirname, '../dist'), MAX = 4;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
export function lanIp() {
  const all = Object.entries(networkInterfaces()).flatMap(([n, l]) => l.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ n, ip: a.address })));
  const score = (a) => (/^en\d/.test(a.n) ? 0 : 2) + (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(a.ip) ? 0 : 1);
  return all.sort((a, b) => score(a) - score(b))[0]?.ip ?? 'localhost';
}
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p === '/qr.svg') { const c = (u.searchParams.get('r') ?? '').replace(/[^A-Z0-9]/g, '').slice(0, 4); res.writeHead(200, { 'content-type': TYPES['.svg'], 'cache-control': 'no-store' }); return res.end(await QRCode.toString(joinUrl(c), { type: 'svg', margin: 1, color: { dark: '#2a1a3a', light: '#ffffff' } })); }
    if (p.endsWith('/')) p += 'index.html'; if (p === '/c') p = '/pad.html';
    const f = normalize(join(DIST, p)); if (!f.startsWith(DIST + sep)) { res.writeHead(403); return res.end(); }
    const b = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'max-age=31536000' : 'no-cache' }); res.end(b);
  } catch { res.writeHead(404); res.end('Không tìm thấy'); }
});
const joinUrl = (c) => `http://${lanIp()}:${PORT}/c?r=${c}`;
/** @type {Map<string,{key:string,host:any,pads:Map<number,{id:string,ws:any}>,t:any}>} */
const rooms = new Map();
const send = (ws, m) => { if (ws?.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const newCode = () => { const A = 'ABCDEFGHKLMNPQRSTUVXY'; let c; do c = Array.from({ length: 4 }, () => A[randomInt(A.length)]).join(''); while (rooms.has(c)); return c; };

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384, perMessageDeflate: false });
wss.on('connection', (ws, req) => {
  req.socket.setNoDelay(true); ws.alive = true; ws.on('pong', () => (ws.alive = true)); ws.on('error', () => {});
  let room = null, code = '', slot = -1, host = false;
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (host) {
      if (m.t === 'to') send(room.pads.get(m.s)?.ws, m.m);
      else if (m.t === 'all') { const s = JSON.stringify(m.m); for (const p of room.pads.values()) send(p.ws, s); }
      else if (m.t === 'drop') room.pads.delete(m.s);
      return;
    }
    if (room) { m.s = slot; send(room.host, m); return; }
    if (m.t === 'host') {
      const old = rooms.get(m.code);
      if (old && old.key === m.key) { room = old; code = m.code; clearTimeout(old.t); if (old.host !== ws) old.host?.close(4001); } else { code = newCode(); room = { key: randomUUID(), host: null, pads: new Map(), t: null }; rooms.set(code, room); }
      room.host = ws; host = true; send(ws, { t: 'room', code, key: room.key, url: joinUrl(code) });
      for (const [s, p] of room.pads) if (p.ws?.readyState === 1) send(ws, { t: 'join', s, id: p.id, name: p.name });
    } else if (m.t === 'join') {
      code = String(m.r ?? '').toUpperCase().slice(0, 4); const r = rooms.get(code), id = String(m.id ?? '').slice(0, 64), name = String(m.name ?? '').trim().slice(0, 14);
      if (!r || !id) { send(ws, { t: 'err', m: 'Không thấy phòng này. Quét lại mã QR trên màn hình nhé.' }); return; }
      let s = [...r.pads].find(([, p]) => p.id === id)?.[0];
      if (s === undefined) { for (let i = 0; i < MAX; i++) if (!r.pads.has(i)) { s = i; break; } if (s === undefined) { send(ws, { t: 'err', m: 'Phòng đủ 4 người rồi.' }); return; } }
      const prev = r.pads.get(s)?.ws; room = r; slot = s; r.pads.set(s, { id, ws, name }); if (prev && prev !== ws) prev.close(4000);
      send(ws, { t: 'joined', s }); send(r.host, { t: 'join', s, id, name });
    }
  });
  ws.on('close', () => {
    if (host && room.host === ws) { room.host = null; for (const p of room.pads.values()) send(p.ws, { t: 'nohost' }); room.t = setTimeout(() => { for (const p of room.pads.values()) p.ws?.close(4002); rooms.delete(code); }, 60000); }
    else if (room && !host && room.pads.get(slot)?.ws === ws) send(room.host, { t: 'left', s: slot });
  });
});
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 4000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`\n  🐔 ĐUA XE GÀ\n  Màn hình lớn : http://localhost:${PORT}\n  Máy khác/TV  : http://${lanIp()}:${PORT}\n`));
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang bận. Có thể game đã chạy sẵn, hãy mở http://localhost:${PORT}` : e); process.exit(1); });
