// Gà Đông Tảo, bản tròn mũm mĩm. Nhìn về +z, chân chạm y = 0, cao khoảng 2,4.
import * as THREE from 'three'; import { shared } from '../../game/src/render/materials.ts';
import { Dat, chat, clamp, cong, det, elip, guong, len, mix, ong, pha, smax, smin, step } from './nan.js';
export const MAU = { vang: '#ffd84f', kem: '#ffea92', cam: '#ff9f36', mao: '#f0532b', do: '#d92f26', mo: '#ffa51f', mat: '#2a1512', khan: '#1f9c86' };
const M = MAU, tau = Math.PI * 2;
// ----- Đầu (gốc xoay ở cổ: 0, 1.22, 0) -----
const SO = (x, y, z) => smin(elip([0, 1.68, 0.02], [0.56, 0.48, 0.5])(x, y, z), elip([0, 1.53, 0.08], [0.575, 0.36, 0.48])(x, y, z), 0.12);
/** Điểm trên mặt đầu theo góc ngang và độ cao */
const tren = (a, y, up = 0) => { const s = Math.sin(a), c = Math.cos(a); let r = 0.8; for (let i = 0; i < 60; i++) r -= SO(s * r, y, c * r) * 0.8; return [s * (r + up), y, c * (r + up)]; };
const MA = tren(0.86, 1.5);
function dau() {
  const D = new Dat(), mau = (x, y, z) => { let c = pha(M.vang, M.kem, step(1.35, 2.0, y) * 0.7 + step(0.1, 0.5, z) * 0.25); c = pha(c, M.cam, step(1.42, 1.18, y) * 0.75 + step(0, -0.5, z) * 0.22); return pha(c, '#ff9a5c', Math.exp(-((len(Math.abs(x) - MA[0], y - MA[1], z - MA[2]) / 0.125) ** 4)) * 0.62); }, o = { nham: 0.78 };
  D.them(SO, mau, o);
  // chỏm tóc trước mào
  for (const [x, l, y] of [[0, 0.3, 2.2], [0.1, 0.24, 2.17], [-0.1, 0.24, 2.17]]) D.them(ong(cong([[x * 0.6, 2.06, 0.24, 0.085], [x, y - 0.02, 0.16, 0.075], [x * 1.5, y + 0.035, 0.2 - l, 0.02]], 10)), mau, { ...o, k: 0.05 });
  // lông tơ hai bên cổ: nhỏ, ôm sát
  for (const [a, y, n] of [[1.35, 1.31, 1], [1.02, 1.25, 0.75]]) for (const s of [1, -1]) { const X = Math.sin(a) * s, Z = Math.cos(a); D.them(ong(cong([[X * 0.44, y + 0.07, Z * 0.42 + 0.04, 0.11 * n], [X * 0.54, y, Z * 0.5 + 0.04, 0.075 * n], [X * (0.55 + 0.1 * n), y - 0.012, Z * (0.52 + 0.08 * n) + 0.04, 0.026]], 16)), mau, { ...o, k: 0.09 }); }
  return D;
}
function mao() { // ba thuỳ vuốt ra sau
  const D = new Dat(), c = (x, y, z) => pha(M.do, M.mao, step(1.95, 2.4, y + z * 0.2)), L = [[[0.15, 2.04, 0.12], [0.08, 2.24, 0.15], [-0.17, 2.36, 0.12], [-0.45, 2.44, 0.034]], [[0, 2.06, 0.1], [-0.2, 2.19, 0.125], [-0.42, 2.21, 0.1], [-0.65, 2.23, 0.034]], [[-0.18, 1.98, 0.1], [-0.37, 2.02, 0.11], [-0.54, 1.99, 0.085], [-0.71, 1.93, 0.034]]];
  L.forEach((P, i) => D.them(det(ong(cong(P.map(([z, y, r]) => [0, y, z, r]), 36)), [0, 0, 0], [1, 0, 0], 0.85), c, { k: 0.05, nham: 0.5 })); return D;
}
const CUOI = (x) => 1.553 + x * x * 1.6, MOZ = 0.5;
const MO = (x, y, z) => smin(elip([0, 1.565, MOZ], [0.15, 0.105, 0.13])(x, y, z), ong(cong([[0, 1.585, MOZ + 0.02, 0.095], [0, 1.58, MOZ + 0.13, 0.06], [0, 1.545, MOZ + 0.215, 0.02]], 10))(x, y, z), 0.04);
function moTren() { const D = new Dat(); D.them((x, y, z) => smax(MO(x, y, z), CUOI(x) - y, 0.022), (x, y) => pha(M.mo, '#ffc552', step(1.6, 1.67, y)), { nham: 0.42 }); D.khoet(guong(elip([0.035, 1.655, MOZ + 0.085], [0.01, 0.01, 0.018])), 0.01); return D; }
function moDuoi() { return new Dat().them((x, y, z) => smax(smax(elip([0, 1.548, MOZ + 0.02], [0.125, 0.085, 0.145])(x, y, z), y - CUOI(x) + 0.004, 0.018), -elip([0, 1.572, MOZ + 0.03], [0.093, 0.05, 0.11])(x, y, z), 0.012), '#ff9a1c', { nham: 0.42 }); }
function hong() { return new Dat().them(elip([0, 1.535, MOZ - 0.02], [0.105, 0.065, 0.12]), '#8a2320', { nham: 0.6 }).them(elip([0, 1.512, MOZ + 0.045], [0.066, 0.028, 0.085]), '#ff6a4d', { nham: 0.45, k: 0 }); }
// ----- Thân quả lê -----
const THAN = (x, y, z) => smin(elip([0, 0.73, 0], [0.655, 0.54, 0.61])(x, y, z), elip([0, 1.08, 0.03], [0.5, 0.36, 0.46])(x, y, z), 0.26);
function than() {
  const D = new Dat(), mau = (x, y, z) => { const b = y - 0.55 - 0.05 * Math.sin(Math.atan2(x, z) * 5) - step(0.1, -0.5, z) * 0.22; return pha(pha(M.cam, M.vang, step(-0.2, 0.2, b)), M.kem, step(0.5, 1.0, y) * step(0, 0.5, z) * 0.5); };
  D.them(THAN, mau, { nham: 0.78 });
  for (const [a, y, r] of [[1.75, 0.36, 1], [2.15, 0.42, 0.85]]) for (const s of [1, -1]) { const X = Math.sin(a) * s, Z = Math.cos(a); D.them(ong(cong([[X * 0.48, y + 0.07, Z * 0.46, 0.11 * r], [X * 0.6, y, Z * 0.57, 0.07 * r], [X * 0.69, y + 0.01, Z * 0.66, 0.026]], 16)), mau, { k: 0.08, nham: 0.78 }); }
  return D;
}
/** Cánh: gốc ở vai, buông xuống −y, mặt ngoài +x, mép trước +z */
function canh() {
  const D = new Dat(), c = (x, y, z) => pha(pha(M.cam, M.vang, step(-0.56, -0.28, y)), M.kem, step(-0.3, 0.0, y) * 0.55), o = { nham: 0.76 };
  D.them(det(elip([0, -0.2, 0], [0.135, 0.29, 0.235]), [0, 0, 0], [1, 0, 0], 0.62), c, o);
  for (const [z0, z1, y, r] of [[0.08, 0.13, -0.47, 0.072], [0, 0.0, -0.58, 0.08], [-0.09, -0.15, -0.55, 0.074]]) D.them(det(ong(cong([[0, -0.2, z0, 0.13], [0.01, (y - 0.2) / 2, mix(z0, z1, 0.6), 0.115], [0.035, y, z1, r * 0.62]], 30)), [0, 0, 0], [1, 0, 0], 0.62), c, { ...o, k: 0.022 });
  return D;
}
/** Chân ngắn, bàn chân dày: chút dấu Đông Tảo. Gốc ở háng (0.23, 0.36, 0) */
function chan() {
  const D = new Dat(), c = (x, y) => pha('#ff8f1f', '#ffb13a', step(0.02, 0.3, y)), o = { nham: 0.5 };
  D.them(ong([[0, 0.36, 0, 0.095], [0, 0.2, 0.0, 0.062], [0, 0.09, 0.01, 0.07]]), c, o);
  for (const a of [-0.62, 0, 0.62]) { const s = Math.sin(a), k = Math.cos(a), L = a ? 0.23 : 0.27; D.them(ong(cong([[0, 0.085, 0, 0.066], [s * L * 0.6, 0.066, k * L * 0.6, 0.056], [s * L, 0.058, k * L, 0.056]], 6)), c, { ...o, k: 0.04 }); }
  D.them(ong([[0, 0.08, 0, 0.055], [0, 0.055, -0.15, 0.045]]), c, { ...o, k: 0.04 }); return D.khoet((x, y) => y - 0.004, 0.015);
}
function duoi() { // ba chỏm lông đỏ
  const D = new Dat(); for (const [x, P] of [[0, [[0.06, -0.02, 0.1], [-0.16, 0.2, 0.15], [-0.27, 0.45, 0.115], [-0.29, 0.68, 0.02]]], [0.12, [[0.04, -0.04, 0.09], [-0.2, 0.08, 0.13], [-0.38, 0.22, 0.095], [-0.48, 0.38, 0.018]]], [-0.12, [[0.04, -0.04, 0.09], [-0.2, 0.08, 0.13], [-0.38, 0.22, 0.095], [-0.48, 0.38, 0.018]]], [0, [[0.04, -0.1, 0.09], [-0.18, -0.06, 0.11], [-0.36, 0.0, 0.075], [-0.48, 0.1, 0.016]]]]) D.them(det(ong(cong(P.map(([z, y, r], i) => [x * i * 0.55, y, z, r]), 36)), [x, 0, 0], [1, 0, 0], 0.72), (px, y) => pha(M.do, M.mao, step(-0.05, 0.45, y)), { k: 0.03, nham: 0.5 }); return D;
}
/** Khăn quàng tay đua (đồ mặc thêm) */
function khan() { const D = new Dat(), c = (x, y, z) => pha('#167a6a', M.khan, step(1.05, 1.25, y)); D.them((x, y, z) => { const a = Math.atan2(x, z), q = len(x / 1.04, z - 0.02) - 0.5, h = y - 1.2 + 0.02 * Math.cos(a); return (len(q, h * 0.95) - 0.088 - 0.007 * Math.sin(a * 9 + h * 20)) * 0.8; }, c, { nham: 0.85 }); D.them(elip([0.2, 1.15, 0.56], [0.085, 0.08, 0.075]), c, { k: 0.03, nham: 0.85 }); for (const [x, y] of [[0.13, 0.9], [0.31, 0.95]]) D.them(det(ong(cong([[0.2, 1.14, 0.57, 0.045], [mix(0.2, x, 0.6), 1.03, 0.625, 0.085], [x, y, 0.64, 0.066]], 24)), [0.2, 1, 0.62], [0, 0, 1], 0.42), c, { k: 0.015, nham: 0.85 }); return D; }
// ----- Dựng -----
const G = new Map(), PHAN = { dau: [dau, [-0.8, 0.95, -0.7], [0.8, 2.4, 0.75], 0.015], mao: [mao, [-0.2, 1.75, -0.82], [0.2, 2.75, 0.4], 0.0105], moTren: [moTren, [-0.22, 1.42, 0.3], [0.22, 1.74, 0.82], 0.0065], moDuoi: [moDuoi, [-0.18, 1.42, 0.3], [0.18, 1.62, 0.75], 0.0065], hong: [hong, [-0.16, 1.42, 0.3], [0.16, 1.64, 0.7], 0.0085], than: [than, [-0.75, 0.12, -0.75], [0.75, 1.55, 0.75], 0.0155], canh: [canh, [-0.2, -0.72, -0.32], [0.25, 0.15, 0.32], 0.0085], chan: [chan, [-0.3, -0.03, -0.26], [0.3, 0.5, 0.4], 0.0085], duoi: [duoi, [-0.4, -0.28, -0.6], [0.4, 0.78, 0.24], 0.0105], khan: [khan, [-0.65, 0.75, -0.62], [0.65, 1.4, 0.75], 0.0105] };
export function luoi(k, h = 1) { const key = k + h; if (!G.has(key)) { const [f, a, b, s] = PHAN[k]; G.set(key, f().luoi(a, b, s * h)); } return G.get(key); }
const da = chat({ vl: { sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe9b0') } }), sung = chat({ vl: { clearcoat: 0.2, clearcoatRoughness: 0.4 } });
const matMat = () => { const m = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 }); m.onBeforeCompile = (s) => { shared(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', 'vec2 p=normalize(vO).xy;diffuseColor.rgb=mix(vec3(.018,.006,.005),vec3(.2,.055,.02),smoothstep(-.05,-.95,p.y)*smoothstep(.98,.6,length(p)));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat h1=1.-smoothstep(.27,.31,length((p-vec2(-.12,.43))*vec2(1.12,1.))),h2=1.-smoothstep(.1,.135,length(p-vec2(.3,-.36)));totalEmissiveRadiance+=vec3(1.)*max(h1,h2*.8);'); }; m.customProgramCacheKey = () => 'mat2'; return m; };
/** Nét mặt: mắt (tron | cong | nham), cỡ, mi [mức, nghiêng], há mỏ, mày [cao, nghiêng] hoặc không có mày */
export const NET = {
  vui: { ha: 0.62 }, cuoi: { mat: 'cong', ha: 0.85 }, gay: { mat: 'cong', ha: 1 }, nhay: { mat: 'nhay', ha: 0.7 }, lim: { mat: 'nham', ha: 0 },
  tapTrung: { mi: [0.36, 0.42], ha: 0, may: [0.0, 0.42] }, ngac: { co: 1.16, ha: 0.9, may: [0.06, -0.12] }, buon: { mi: [0.42, -0.42], ha: 0, may: [0.02, -0.42] },
};
const ER = [0.122, 0.165, 0.058];
export function ga({ h = 1, khan: ck = false } = {}) {
  const root = new THREE.Group(), T = new THREE.Group(), dau = new THREE.Group(), D = new THREE.Group(); root.add(T); T.add(dau); dau.position.y = 1.22; D.position.y = -1.22; dau.add(D);
  const them = (cha, k, m, goc = [0, 0, 0]) => { const o = new THREE.Mesh(luoi(k, h), m); o.position.set(...goc); o.castShadow = o.receiveShadow = true; cha.add(o); return o; };
  them(T, 'than', da); const K = ck ? them(T, 'khan', da) : null; them(D, 'dau', da); const mao = new THREE.Group(); mao.position.set(0, 2.05, 0); D.add(mao); them(mao, 'mao', da, [0, -2.05, 0]); them(D, 'moTren', sung); them(D, 'hong', da); const ham = new THREE.Group(); ham.position.set(0, 1.555, 0.42); D.add(ham); them(ham, 'moDuoi', sung, [0, -1.555, -0.42]);
  const muc = new THREE.MeshStandardMaterial({ color: M.mat, roughness: 0.45 }), hongM = new THREE.MeshStandardMaterial({ color: '#f0603c', roughness: 0.7 }), daM = new THREE.MeshStandardMaterial({ color: '#ffdf6e', roughness: 0.8, side: THREE.DoubleSide }), cau = new THREE.SphereGeometry(1, 40, 28), mi = new THREE.SphereGeometry(1.09, 36, 18, 0, tau, 0, Math.PI / 2), vien = new THREE.TorusGeometry(1.08, 0.06, 8, 40).rotateX(Math.PI / 2);
  const net3 = (P, r, m) => { const c = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), n = 20, g = new THREE.TubeGeometry(c, n, 1, 8), A = g.attributes.position, N = g.attributes.normal; for (let i = 0; i <= n; i++) { const w = r * (0.35 + 0.65 * Math.sin(Math.PI * clamp(i / n, 0.04, 0.96)) ** 0.6), q = c.getPointAt(i / n); for (let j = 0; j <= 8; j++) { const v = i * 9 + j; A.setXYZ(v, q.x + N.getX(v) * w, q.y + N.getY(v) * w, q.z + N.getZ(v) * w); } } return new THREE.Mesh(g, m); };
  const mat = [1, -1].map((s) => {
    const a = 0.5, p = tren(a, 1.725, -0.012), e = new THREE.Group(); e.position.set(p[0] * s, p[1], p[2]); e.rotation.set(-0.12, s * (a + 0.05), 0, 'YXZ'); D.add(e);
    const tron = new THREE.Group(); tron.scale.set(...ER); const c = new THREE.Mesh(cau, matMat()); tron.add(c); const miG = new THREE.Group(), mv = new THREE.Mesh(vien, muc); miG.add(new THREE.Mesh(mi, daM), mv); tron.add(miG); e.add(tron);
    const lash = net3([[s * 0.098, 0.09, 0.03], [s * 0.137, 0.118, 0.016], [s * 0.18, 0.13, -0.02]], 0.015, muc); e.add(lash);
    const cong = net3([[-0.105, -0.035, 0.0], [-0.06, 0.042, 0.028], [0, 0.07, 0.034], [0.06, 0.042, 0.028], [0.105, -0.035, 0.0]], 0.022, muc), nham = net3([[-0.1, 0.02, 0.0], [-0.055, -0.035, 0.026], [0, -0.052, 0.032], [0.055, -0.035, 0.026], [0.1, 0.02, 0.0]], 0.02, muc); e.add(cong, nham);
    const may = net3([[-0.06, 0, 0.0], [0, 0.014, 0.012], [0.06, 0, 0.0]], 0.017, muc); e.add(may);
    for (const [dx, l] of [[-0.032, 0.03], [0.032, 0.03]]) { const q = tren(0.86 + dx * 1.6, 1.5 + dx * 0.2, 0.004), v = net3([[-0.018, -l, 0], [0, 0, 0.004], [0.018, l, 0]], 0.0095, hongM); v.position.set(q[0] * s, q[1], q[2]); v.rotation.set(0.06, s * 0.86, 0, 'YXZ'); D.add(v); }
    return { s, e, tron, miG, lash, cong, nham, may };
  });
  const W = [1, -1].map((s) => { const v = new THREE.Group(); v.position.set(0.5 * s, 1.1, -0.03); T.add(v); them(v, 'canh', da); v.scale.set(s * 1.12, 1.12, 1.12); return v; }), C = [1, -1].map((s) => { const v = new THREE.Group(); v.position.set(0.25 * s, 0.32, 0); root.add(v); them(v, 'chan', sung, [0, -0.32, 0]); return v; }), du = new THREE.Group(); du.position.set(0, 0.86, -0.5); T.add(du); them(du, 'duoi', da);
  const net = (k) => { const n = NET[k]; ham.rotation.x = n.ha * 0.5; for (const m of mat) { const kieu = n.mat === 'nhay' ? (m.s < 0 ? 'cong' : 'tron') : n.mat ?? 'tron'; m.tron.visible = m.lash.visible = kieu === 'tron'; m.cong.visible = kieu === 'cong'; m.nham.visible = kieu === 'nham'; const c = n.co ?? 1; m.tron.scale.set(ER[0] * c, ER[1] * c, ER[2]); m.miG.visible = !!n.mi; if (n.mi) { m.miG.rotation.set(mix(-1.3, 1.0, n.mi[0]), 0, m.s * n.mi[1], 'ZYX'); m.lash.visible = false; } m.may.visible = !!n.may; if (n.may) { m.may.position.set(0, 0.23 + n.may[0], -0.02); m.may.rotation.z = m.s * n.may[1]; } } };
  const dang = (p = {}) => { T.rotation.set(...(p.than ?? [0, 0, 0])); T.scale.set(...(p.gian ?? [1, 1, 1])); dau.rotation.set(...(p.dau ?? [0, 0, 0])); (p.canh ?? [[0.12, 0, 0.3], [0.12, 0, 0.3]]).forEach(([x, y, z], i) => { const s = i ? -1 : 1; W[i].rotation.set(x, y * s, z * s, 'YXZ'); }); (p.chan ?? [[0, 0.2, 0], [0, 0.2, 0]]).forEach(([x, y, z, dy = 0, dz = 0], i) => { const s = i ? -1 : 1; C[i].rotation.set(x, y * s, z * s, 'YXZ'); C[i].position.set(0.25 * s, 0.32 + dy, dz); }); root.position.y = p.y ?? 0; du.rotation.set(...(p.duoi ?? [0, 0, 0])); mao.rotation.set(...(p.mao ?? [0, 0, 0])); net(p.net ?? 'vui'); return root; };
  dang(); return { root, than: T, dau, dang, net, W, C, K, tris: () => { let n = 0; root.traverse((o) => { if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return n; } };
}
