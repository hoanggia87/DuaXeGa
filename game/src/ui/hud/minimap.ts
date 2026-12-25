import { asset } from '../../net.ts';

export interface Dot { x: number; z: number; color: string; char: string; human: boolean; me: boolean }
export interface MapShape { path: [number, number][]; box: [number, number, number, number] }
const faces = new Map<string, HTMLImageElement>();
function face(id: string) { let f = faces.get(id); if (!f) { f = new Image(); f.src = asset(`chars/${id}.webp`); faces.set(id, f); } return f; }

export function drawMap(canvas: HTMLCanvasElement, m: MapShape, dots: Dot[]) {
  const g = canvas.getContext('2d')!, S = canvas.width, [a, b, c, d] = m.box, k = (S * 0.84) / Math.max(b - a, d - c), X = (x: number) => S / 2 - (x - (a + b) / 2) * k, Y = (z: number) => S / 2 - (z - (c + d) / 2) * k;
  g.clearRect(0, 0, S, S); g.lineJoin = 'round'; g.beginPath(); if (m.path.length) m.path.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); else g.arc(S / 2, S / 2, 56 * k, 0, 7); g.closePath();
  g.strokeStyle = 'rgba(33,22,58,.85)'; g.lineWidth = S * 0.075; g.stroke(); g.strokeStyle = '#fff8e8'; g.lineWidth = S * 0.042; g.stroke();
  if (m.path.length) { const [[x0, z0], [x1, z1]] = m.path; g.save(); g.translate(X(x0), Y(z0)); g.rotate(Math.atan2(-(z1 - z0), -(x1 - x0))); g.fillStyle = '#f0553c'; g.fillRect(-S * 0.012, -S * 0.045, S * 0.024, S * 0.09); g.restore(); }
  for (const q of [...dots].sort((p, r) => +p.me - +r.me || +p.human - +r.human)) {
    const r = S * (q.me ? 0.082 : q.human ? 0.066 : 0.032), x = X(q.x), y = Y(q.z); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = q.human ? q.color : '#a79bbd'; g.fill(); g.strokeStyle = q.me ? '#ffd75e' : '#33214a'; g.lineWidth = S * 0.016; g.stroke();
    const f = q.human && face(q.char); if (f && f.complete && f.naturalWidth) { const w = f.naturalWidth, z = r * 1.15; g.drawImage(f, w * 0.19, w * 0.06, w * 0.62, w * 0.56, x - z, y - z * 0.95, z * 2, z * 1.8); }
  }
}
