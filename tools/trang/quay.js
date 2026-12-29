// Dựng cảnh cho trang giới thiệu bằng chính bộ dựng hình của game. Mỗi cảnh là một hàm trả về { n, ve(f) }: số khung và cách vẽ khung f.
import * as THREE from 'three';
import '../../game/src/font.css';
import { View } from '../../game/src/render/view.ts'; import { GRADES } from '../../game/src/render/world.ts'; import { NEUTRAL, Post } from '../../game/src/render/soft.ts'; import { Stage } from '../../game/src/render/stage.ts'; import { loadModels } from '../../game/src/render/model.ts';
import { Race } from '../../game/src/sim/race.ts'; import { TRACKS } from '../../game/src/sim/track.ts'; import { CHARACTERS, charById } from '../../game/src/sim/characters.ts';
/* 60 hình: nhiều phim 30 hình cùng trang thì Chrome khoá cả trang ở 30 khung/giây */ const FPS = 60, STEP = 1 / 60, canvas = document.querySelector('#gl'), rn = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
rn.toneMapping = THREE.NeutralToneMapping; rn.shadowMap.enabled = true; rn.shadowMap.type = THREE.PCFShadowMap; rn.shadowMap.autoUpdate = false; const post = new Post(rn); post.samples = 4; let W = 0, H = 0;
const size = (w, h) => { W = w; H = h; rn.setPixelRatio(1); rn.setSize(w, h, false); post.size(w, h, 1); };
const lerp = (a, b, u) => a + (b - a) * u, ease = (u) => u * u * (3 - 2 * u);
/** Đoàn xe nhân vật chính, gà luôn đi đầu */
const DOAN = [['ga', 'cua'], ['ho', 'catlua'], ['rong', 'nguasat'], ['trau', 'voi'], ['meo', 'com'], ['heo', 'dua'], ['chuot', 'cacom'], ['khi', 'xichlo']];
let old = null;
function tran(track, mode = 'race', human = 0, n = 8) {
  old?.dispose(); const race = new Race({ mode, track: TRACKS.find((t) => t.id === track), laps: 99, diff: 'normal', seed: 5, entrants: DOAN.slice(0, n).map(([char, kart], i) => ({ char, kart, human: i < human, slot: i < human ? i : -1, name: charById(char).name })) });
  for (const k of race.karts) k.auto = true; const view = (old = new View(race, rn)), w = view.world; w.detail = 1.4; w.sun.shadow.mapSize.set(4096, 4096); post.bloom.strength = w.art?.bloom ?? (w.th === 'hoian' || w.art?.night ? 0.2 : 0.3); rn.toneMappingExposure = w.look.exposure; rn.shadowMap.needsUpdate = true; post.grade(GRADES[w.th]); race.time = 5; return { race, view, w };
}
const go = ({ race, view }, dt) => { for (let q = 0; q < Math.round(dt / STEP); q++) { race.step(STEP); for (const e of race.evs) view.event(e); race.evs = []; } view.update(dt, 1); view.cues.length = 0; for (const v of view.karts) v.tilt.visible = true; };
/** Xếp đoàn xe đang chạy quanh vị trí f của vòng đua. L: [lùi, lệch ngang] từng xe */
const place = ({ race }, f, v, L) => race.karts.forEach((k, i) => { const tr = race.track, [bk, d] = L[i] ?? [22 + i * 6, (i % 3 - 1) * 3], s = f * tr.len - bk, p = tr.point(s, d); k.x = k.px = p.x; k.z = k.pz = p.z; k.h = k.ph = tr.atS(s).h; k.loc = tr.locate(p.x, p.z); k.y = k.py = tr.height(k.loc); k.dist = s; k.v = v; k.vy = 0; k.air = false; k.mul = v / k.max; k.lane = d; k.laneT = 99; });
/** Chọn độ mịn lông, ẩn vật khuất cho máy quay tự do */
const mood = ({ race, view, w }, cam, i, near = 1.8) => () => { w.mood(w.mist[i % race.track.n] * 0.6, w.dark[i % race.track.n]); w.cull(cam.position, true, 3, H); for (const v of view.karts) { const d = v.root.position.distanceTo(cam.position), z = (1.6 * H) / (d * 2 * Math.tan((cam.fov * Math.PI) / 360)), n = z > 150 ? 0 : z > 70 ? 1 : z > 28 ? 2 : 3; v.root.visible = d > near; v.ribbon.visible = true; v.rim.visible = !v.bike; for (const m of v.furs) { m.visible = n < (m.userData.small ? 2 : 3); if (m.visible) m.geometry = m.userData.fur[n]; } } };
const cam = new THREE.PerspectiveCamera(50, 1, 0.2, 1600);
const lech = (x, y) => { cam.aspect = W / H; cam.setViewOffset(1000, 1000, x, y, 1000, 1000); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };

/** Phim mở màn: [đường, vị trí, giây, từ [góc, cách, cao, nhìn cao, fov] tới …] */
const L0 = [[0, 0], [2.5, 3.1], [7, -3.2], [10, 1.2], [15, 4], [17, -2], [22, 2], [27, -3]];
/** Quay từ phía sau thì các xe khác chạy phía trước cho khỏi che */ const L1 = [[0, 0], [-7, -3], [-11, 1.5], [-15, -1.5], [-20, 3], [-25, 0], [-30, -3], [-35, 2]];
const PHIM = [
  ['saigon', 0.985, 2.8, [Math.PI - 0.75, 8.5, 1.5, 1.7, 46], [Math.PI - 0.2, 5.6, 1.9, 1.7, 50]],
  ['hoian', 0.02, 2.4, [Math.PI + 0.7, 7.4, 1.2, 2, 56], [Math.PI + 0.1, 5.8, 1.5, 2, 58]],
  ['caobang', 0.055, 2.6, [-0.95, 9.5, 3.2, 2.2, 58], [-0.45, 8, 3.6, 2.2, 60], L1],
  ['taybac', 0.09, 2.4, [Math.PI + 0.35, 6.2, 1.3, 1.8, 54], [Math.PI - 0.35, 7.2, 3.1, 1.6, 54]],
];
function phim() {
  const starts = []; let sum = 0; for (const p of PHIM) { starts.push(sum); sum += Math.round(p[2] * FPS); } let cur = -1, S, head = 0;
  return { n: sum, ve(f) {
    const i = starts.findLastIndex((s) => f >= s), [track, at, T, a, b, xep = L0] = PHIM[i], u = (f - starts[i]) / (T * FPS - 1), moi = i !== cur;
    if (moi) { cur = i; S = tran(track); for (const x of S.race.boxes) x.cd = 1e9; place(S, at, 27, xep); for (let q = 0; q < 24; q++) go(S, STEP); }
    const k = S.race.karts[0]; if (u > 0.3) k.boost = Math.max(k.boost, 0.4); go(S, 1 / FPS); const p = S.view.karts[0].root.position, [ang, dist, hi, nhin, fov] = a.map((x, j) => lerp(x, b[j], ease(u))); let d = k.h - head; d = Math.atan2(Math.sin(d), Math.cos(d)); head = moi ? k.h : head + d * 0.072;
    cam.fov = W > H ? fov : fov * 1.25; cam.position.set(p.x - Math.sin(head + ang) * dist, p.y + hi, p.z - Math.cos(head + ang) * dist); cam.lookAt(p.x, p.y + nhin, p.z); W > H ? lech(-170, 0) : lech(0, 215);
    post.render([{ scene: S.w.scene, cam, pre: mood(S, cam, k.loc.i), r: [0, 0, 1, 1] }]);
  } };
}
/** Bốn người chung màn hình, máy quay y như trong game */
function bon() { const S = tran('hoian', 'race', 4), R = [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]]; place(S, 0.99, 26, [[6, 0], [0, 3], [12, -3], [17, 2], [-8, -2], [-14, 2], [-20, 0], [24, 0]]); for (let q = 0; q < 60; q++) { go(S, STEP); for (let i = 0; i < 4; i++) S.view.camera(i, W / H, STEP, 1); }
  return { n: 5 * FPS, ve() { go(S, 1 / FPS); post.render(R.map((r, i) => ({ scene: S.w.scene, cam: S.view.camera(i, W / H, 1 / FPS, 1), r, pre: () => S.view.mood(i, H / 2) }))); } }; }
/** Màn chọn tay đua: chạy ra, nhảy lên trống, chào, rồi nhảy mừng */
function thu(id) { const S = tran('saigon'), st = new Stage(), c = charById(id); post.grade(NEUTRAL); return { n: 5 * FPS, ve(f) { post.render(st.shots([{ slot: 0, char: id, kart: 'cua', driverOnly: true, color: c.color, done: f > 3 * FPS }], new Map([[0, [0, 0, 1, 1]]]), S.w.env.texture, W / H, 1 / FPS)); } }; }
/** Đua một mình trên đèo, góc máy của game */
function don() { const S = tran('caobang', 'race', 1); place(S, 0.04, 26, [[10, 0], [2, 3], [-4, -2], [-10, 1], [-16, 3], [-22, -2], [-28, 1], [30, 0]]); for (let q = 0; q < 60; q++) { go(S, STEP); S.view.camera(0, W / H, STEP, 1); } return { n: 5 * FPS, ve() { go(S, 1 / FPS); post.render([{ scene: S.w.scene, cam: S.view.camera(0, W / H, 1 / FPS, 1), r: [0, 0, 1, 1], pre: () => S.view.mood(0, H) }]); } }; }
function lua() { const S = tran('saigon', 'rice', 1); for (let q = 0; q < 200; q++) { go(S, STEP); S.view.camera(0, W / H, STEP, 1); } return { n: 5 * FPS, ve() { go(S, 1 / FPS); post.render([{ scene: S.w.scene, cam: S.view.camera(0, W / H, 1 / FPS, 1), r: [0, 0, 1, 1], pre: () => S.view.mood(0, H) }]); } }; }
function cup() { const S = tran('saigon'), st = new Stage(); post.grade(NEUTRAL); return { n: 7 * FPS, ve(f) { if (st.pod) st.pod.at = performance.now(); const s = st.podium(['ga', 'ho', 'rong'].map((c) => ({ char: c, color: charById(c).color })), S.w.env.texture, W / H, f ? 1 / FPS : 0.3); s.cam.setViewOffset(1000, 1000, W > H ? -190 : 0, W > H ? -30 : W < H ? -170 : 60, 1000, 1000); s.cam.aspect = W / H; s.cam.updateProjectionMatrix(); post.render([s]); } }; }
/** Ảnh lớn từng đường: đúng góc của ảnh thẻ chọn đường, thêm đoàn xe chạy phía trước */
const V = { saigon: [0.2, 5.5, 8, 0.05], benthanh: [0.095, 4.2, 9, 0], hoian: [0.02, 5.5, 8, -0.18], mientay: [0.9, 6, 8, 0.12], taybac: [0.1, 8, 7, 0.55] };
function duong(id) { return { n: 1, ve() { const S = tran(id), [f, hi, back, yaw] = V[id] ?? S.w.art.thumb, t = S.race.track, i = Math.round(f * t.n), p = t.at(i), q = t.at(i + 14); place(S, f, 24, [[-13, -1.6], [-17, 2.4], [-23, -2.8], [-29, 1], [-36, -1], [-43, 2.5], [-50, -2], [-57, 1]]); for (let n = 0; n < 6; n++) go(S, STEP);
  cam.clearViewOffset(); cam.fov = 60; cam.aspect = W / H; cam.position.set(p.x - p.tx * back, p.y + hi, p.z - p.tz * back); cam.lookAt(q.x, p.y + 2 + (q.y - p.y) * 0.5, q.z); cam.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -yaw * 0.8); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.render([{ scene: S.w.scene, cam, pre: mood(S, cam, i), r: [0, 0, 1, 1] }]); } }; }
const CANH = { phim, bon, thu, don, lua, cup, duong };
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const seed = () => { let q = 40013; Math.random = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; }; };
window.anh = (ten, arg, w, h, at) => { seed(); size(w, h); const c = CANH[ten](arg), out = [], want = new Set(at.map((u) => Math.min(c.n - 1, Math.round(u * c.n)))); for (let f = 0; f < c.n; f++) { c.ve(f); if (want.has(f)) out.push(canvas.toDataURL('image/png')); } return out; };
window.quay = async (ten, arg, w, h) => {
  seed(); size(w, h); const c = CANH[ten](arg); let err = null, chain = Promise.resolve(); const enc = new VideoEncoder({ output: (k) => { const u = new Uint8Array(k.byteLength); k.copyTo(u); chain = chain.then(() => window.nhan(b64(u))); }, error: (e) => { err = e; } });
  enc.configure({ codec: 'avc1.640034', width: w, height: h, bitrate: 40e6, framerate: FPS, avc: { format: 'annexb' }, hardwareAcceleration: 'prefer-hardware', latencyMode: 'quality' });
  for (let f = 0; f < c.n; f++) { if (err) throw err; c.ve(f); const v = new VideoFrame(canvas, { timestamp: (f * 1e6) / FPS, duration: 1e6 / FPS }); enc.encode(v, { keyFrame: f % 60 === 0 }); v.close(); while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2)); } await enc.flush(); await chain; return c.n;
};
window.CON = CHARACTERS.map((c) => c.id); window.DUONG = TRACKS.map((t) => t.id); await loadModels(); window.san = true;
