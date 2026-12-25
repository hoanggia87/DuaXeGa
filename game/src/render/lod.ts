import * as THREE from 'three';

/** Bản nhẹ để vẽ khi ở xa: gộp các đỉnh cùng ô, cùng hướng mặt, cùng màu rồi bỏ tam giác đã dẹp. Chỉ có bảng chỉ số là mới, đỉnh dùng chung với bản gốc */
export function lite(g: THREE.BufferGeometry, cell: number): THREE.BufferGeometry | null {
  const I = g.index, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; if (!I || !N || !C) return null;
  const at = new Map<number, number>(), to = new Uint32Array(P.count), q = (v: number) => (Math.floor(v / cell) & 8191);
  for (let i = 0; i < P.count; i++) {
    const x = N.getX(i), y = N.getY(i), z = N.getZ(i), a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), side = a > b && a > c ? +(x > 0) : b > c ? 2 + +(y > 0) : 4 + +(z > 0);
    const hue = Math.round(C.getX(i) * 7) * 64 + Math.round(C.getY(i) * 7) * 8 + Math.round(C.getZ(i) * 7), key = (((q(P.getX(i)) * 8192 + q(P.getY(i))) * 8192 + q(P.getZ(i))) * 4096) + side * 512 + (hue & 511), k = at.get(key); if (k === undefined) { at.set(key, i); to[i] = i; } else to[i] = k;
  }
  const out: number[] = []; for (let i = 0; i < I.count; i += 3) { const a = to[I.getX(i)], b = to[I.getX(i + 1)], c = to[I.getX(i + 2)]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return out.length && out.length < I.count * 0.7 ? share(g, out) : null;
}
/** Geometry mới cùng đỉnh, khác bảng chỉ số */
function share(g: THREE.BufferGeometry, index: number[]) {
  const o = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) o.setAttribute(n, a); o.setIndex(new THREE.BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; return o;
}
/** Cắt vật dài cả bản đồ thành từng ô để máy bỏ được phần ngoài khung hình */
export function split(g: THREE.BufferGeometry, size: number): Map<string, THREE.BufferGeometry> {
  const I = g.index!, P = g.attributes.position, cells = new Map<string, number[]>();
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2), k = `${Math.floor((P.getX(a) + P.getX(b) + P.getX(c)) / 3 / size)},${Math.floor((P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 / size)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(a, b, c); }
  const v = new THREE.Vector3(); return new Map([...cells].map(([k, l]) => { const o = share(g, l), box = new THREE.Box3(); for (const i of l) box.expandByPoint(v.fromBufferAttribute(P, i)); o.boundingBox = box; o.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return [k, o]; }));
}
export const cellOf = (radius: number) => Math.min(0.4, Math.max(0.07, radius * 0.045));
/** Khoảng cách mà sai lệch của bản nhẹ còn chừng 1,5 điểm ảnh trong ô màn hình cao 450 điểm */
export const farOf = (cell: number) => cell * 270;
