import { shared } from './materials.ts';
import * as THREE from 'three';
import { Mesher } from './mesher.ts';
import { Leaves, motes, wind } from './soft.ts';
import { Rng } from '../sim/math.ts';
import type { Track } from '../sim/track.ts';
import type { World } from './world.ts';
import { CHO, CO } from './tet-cho.ts';
// Trang trí Tết: mai vàng miền Nam, đào hồng miền Bắc, cờ hoa dọc đường, biển chúc mừng trên cổng, pháo hoa trên trời.
/** Hết Tết thì đổi thành false là mọi đường trở lại như thường ngày */
export const TET = true;
/** Năm ghi trên biển chúc mừng */
const NAM = 2027;
type V3 = [number, number, number];
/** Các tỉnh phía Bắc chưng đào; miền Trung, Tây Nguyên, miền Nam chưng mai */
const DAO = new Set(['hanoi', 'halong', 'caobang', 'langson', 'yenbai', 'taybac', 'thanhhoa']);
export const laDao = (theme: string) => DAO.has(theme);

/** Một bông năm cánh hơi khum, thấy được cả hai mặt */
const bong = (() => { const P: number[] = []; for (let k = 0; k < 5; k++) { const a = k * 1.2566, at = (r: number, e: number, y: number): V3 => [Math.cos(a + e) * r, y, Math.sin(a + e) * r], o: V3 = [0, 0, 0], l = at(0.72, -0.5, 0.12), t = at(1, 0, 0.26), r = at(0.72, 0.5, 0.12); for (const f of [[o, t, l], [o, r, t], [o, l, t], [o, t, r]]) for (const p of f) P.push(...p); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
const nhuy = new THREE.OctahedronGeometry(0.22, 0);
const HOA = { mai: { than: '#5b4636', la: ['#ffd000', '#fff27a'], non: ['#8fae3a', '#d3e070'], bong: ['#ffe11f', '#ffd400', '#fff06a'], tam: '#f08a1a' }, dao: { than: '#4e3830', la: ['#ff7fa9', '#ffe0ea'], non: ['#8fb04a', '#cfe08a'], bong: ['#ff8fb4', '#ffabc8', '#ffd3e1'], tam: '#e0406a' } };
/** Cây hoa: chậu sứ hoặc trồng đất, cành uốn, cụm hoa dày, bông to ở mặt ngoài, treo lì xì */
function cay(loai: 'mai' | 'dao', k: number, chau: boolean) {
  const c = HOA[loai], m = new Mesher(), L = new Leaves(120 + k + (loai === 'dao' ? 9 : 0)), q = new Rng(k * 7 + 3), y0 = chau ? 0.62 : -0.25, cot = (a: V3, b: V3, r1: number, r2: number) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, d.clone().normalize())); m.cyl(c.than, [A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2], r2, r1, d.length() * 1.04, [e.x, e.y, e.z], 6); };
  if (chau) { const men = ['#c62f24', '#2f62a8', '#b8322a'][k % 3]; m.kind = 'gloss'; m.cyl(men, [0, 0.33, 0], 0.62, 0.42, 0.66, undefined, 16); m.torus('#ffd45a', [0, 0.65, 0], 0.62, 0.055, [Math.PI / 2, 0, 0]); m.torus('#ffd45a', [0, 0.36, 0], 0.535, 0.03, [Math.PI / 2, 0, 0]); m.kind = 'plain'; m.cyl('#6a4a34', [0, 0.62, 0], 0.55, 0.55, 0.06, undefined, 14); /* hai chậu cúc hai bên */ for (const s of [-1, 1]) { m.cyl('#b5532e', [s * 0.98, 0.16, 0.12], 0.24, 0.17, 0.34, undefined, 10); L.puff([s * 0.98, 0.5, 0.12], [0.3, 0.22, 0.3], 26, 0.14, s > 0 ? '#f0a000' : '#d8481e', s > 0 ? '#ffe45a' : '#ffb04a'); } }
  m.kind = 'plain'; const nga: V3 = [0.12, y0 + 0.75, 0.05], ngon: V3 = [-0.1, y0 + 1.5, -0.06]; cot([0, y0 - 0.05, 0], nga, 0.15, 0.11); cot(nga, ngon, 0.11, 0.075); const N = 9;
  for (let i = 0; i < N; i++) {
    const a = i * 2.4 + k * 1.3, u = i / (N - 1), r = (loai === 'mai' ? 1.12 - u * 0.75 : 0.95 - Math.abs(u - 0.4) * 0.9) * q.range(0.85, 1.12), p: V3 = [Math.cos(a) * r, y0 + 1.05 + u * 1.55, Math.sin(a) * r], g = i % 2 ? nga : ngon; cot(g, p, 0.055, 0.03); const s = q.range(0.42, 0.56);
    L.puff(p, [s, s * 0.78, s], 30, 0.2, c.la[0], c.la[1]); if (i % 3 === 0) L.puff([p[0], p[1] + 0.1, p[2]], [s, s * 0.7, s], 4, 0.14, c.non[0], c.non[1]);
    for (let j = 0; j < 15; j++) { const f = j * 2.4 + i, h = q.range(-0.6, 0.95), w = Math.sqrt(1 - h * h), n = new THREE.Vector3(Math.cos(f) * w, h, Math.sin(f) * w), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, n)), z = q.range(0.15, 0.215), at: V3 = [p[0] + n.x * s * 1.1, p[1] + n.y * s * 0.9, p[2] + n.z * s * 1.1]; m.add(bong, c.bong[j % 3], { p: at, r: [e.x, e.y, e.z], s: [z, z, z] }); m.add(nhuy, c.tam, { p: [at[0] + n.x * 0.02, at[1] + n.y * 0.02, at[2] + n.z * 0.02], s: [z, z, z] }); }
    if (i % 2 === 0) { const y = p[1] - s * 0.8 - 0.12; m.cyl('#ffd45a', [p[0], y + 0.16, p[2]], 0.008, 0.008, 0.16, undefined, 4); m.box('#d3231c', [p[0], y, p[2]], [0.13, 0.2, 0.02], [0, a, 0]); m.box('#ffd84a', [p[0], y, p[2]], [0.06, 0.06, 0.03], [0, a, 0]); }
  } return [m.build(), L.build()] as const;
}
/** Cán cờ cặm sát lan can */
const canCo = () => { const m = new Mesher(); m.kind = 'gloss'; m.cyl('#f1ead8', [0, 2.2, 0], 0.035, 0.05, 5, undefined, 6); m.ball('#ffd45a', [0, 4.76, 0], 0.085); return m.build(); };
/** Lá cờ bay: cạnh trong buộc vào cán, càng ra ngoài càng lượn mạnh */
function laCo(w: World, hoi: boolean) {
  const W = hoi ? 1.3 : 1.65, H = hoi ? 1.3 : 1.1, g = new THREE.PlaneGeometry(W, H, 9, 2).translate(W / 2 + 0.04, 4.62 - H / 2, 0);
  const tx = w.canvasTex(hoi ? 256 : 384, 256, (c) => { if (hoi) { ['#2f9a4a', '#fff6e0', '#2a62c0', '#ffd21a', '#d3231c'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 25, i * 25, 256 - i * 50, 256 - i * 50); }); return; } c.fillStyle = '#da251d'; c.fillRect(0, 0, 384, 256); c.fillStyle = '#ffee00'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 76.8 * 0.382 : 76.8, a = (i * Math.PI) / 5; c.lineTo(192 + Math.sin(a) * r, 128 - Math.cos(a) * r); } c.fill(); });
  const m = new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.3 });
  m.onBeforeCompile = (s) => { shared(s); s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=float(gl_InstanceID)*1.7+instanceMatrix[3][0]*.31;transformed.z+=sin(position.x*4.2-uT*6.5+ph)*.13*position.x;transformed.y+=sin(position.x*2.6-uT*4.+ph)*.05*position.x;'); }; m.customProgramCacheKey = () => 'laco'; return [g, m] as const;
}
const HAT = 60, DUOI = 7, QUA = 16;
/** Pháo hoa: vẽ như vật của bầu trời, đi theo máy quay nên khung nào cũng thấy; núi và nhà vẫn che được. Toàn bộ chuyển động tính trên card hình */
export function phaoHoa(dem: boolean) {
  const g = new THREE.InstancedBufferGeometry(), n = QUA * HAT * DUOI, D = new Float32Array(n * 4), r = new Rng(8); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); let o = 0;
  for (let q = 0; q < QUA; q++) for (let i = 0; i < HAT; i++) { const y = 1 - (2 * (i + 0.5)) / HAT, f = i * 2.39996 + r.range(-0.15, 0.15); for (let k = 0; k < DUOI; k++) { D.set([y, f, q + k / 16, r.next()], o); o += 4; } }
  g.setAttribute('d', new THREE.InstancedBufferAttribute(D, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: dem ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: wind, sang: { value: dem ? 1.6 : 1.25 }, tr: { value: dem ? 0.6 : 0.15 } },
    vertexShader: `attribute vec4 d;uniform float uT;varying vec4 c;varying vec2 v;float h(float n){return fract(sin(n*91.345)*47453.21);}
    vec3 mau(float k){k=fract(k)*6.;return k<1.?vec3(1.,.02,.015):k<2.?vec3(1.,.4,.01):k<3.?vec3(1.,.03,.28):k<4.?vec3(.02,.62,.07):k<5.?vec3(.02,.2,1.):vec3(.36,.05,1.);}
    void main(){v=position.xy;float q=floor(d.z),tail=fract(d.z)*16.,T=3.6+h(q+3.)*1.4,t0=uT+h(q+1.)*20.,w=floor(t0/T),t=t0-w*T-tail*.026,s=q*7.13+w*3.77;
      /* chia đều quanh trời, mỗi lượt lệch đi một chút */float a=(q+h(s)*.9)/${QUA}.*6.2832,R=135.+h(s+1.)*45.;vec3 C=cameraPosition+vec3(sin(a)*R,24.+h(s+2.)*22.,cos(a)*R),p;float al,z;float kieu=h(s+4.);vec3 m1=mau(h(s+5.)),m2=kieu<.4?m1:mau(h(s+6.));
      if(t<1.){float u=max(0.,t);p=C-vec3(0.,(1.-u)*(1.-u)*46.,0.);p.x+=sin(u*19.+q)*.5;al=step(0.,t)*step(d.w,.12)*(1.-tail*.12);z=.8;c=vec4(1.,.85,.5,al);}
      else{float u=t-1.,L=kieu>.72?2.6:1.9,e=(1.-exp(-2.6*u))*(17.+h(s+7.)*11.);float y=d.x,f=d.y,w2=sqrt(1.-y*y);vec3 n=vec3(cos(f)*w2,y,sin(f)*w2);if(kieu>.4&&kieu<.56){/* vòng nhẫn */float g=f*3.;n=normalize(vec3(cos(g),sin(g)*.35+.1*y,sin(g)));}
        float trong=step(.62,d.w)*step(kieu,.72);n*=mix(1.,.52,trong);p=C+n*e*(.92+.16*d.w);p.y-=(kieu>.72?3.2:1.7)*u*u;float k=clamp(u/L,0.,1.);al=(1.-k*k)*(1.-tail*.13);if(k>.55)al*=.3+.7*step(.35,fract(d.w*17.+uT*9.));vec3 b=kieu>.72?vec3(1.,.36,.03):mix(m1,m2,trong);c=vec4(mix(vec3(1.,.97,.85),b,smoothstep(0.,.22,u)),al);z=(1.15-.4*k)*(1.-tail*.12);}
      vec4 e4=viewMatrix*vec4(p,1.);e4.xy+=position.xy*z*(al>.01?1.:0.);gl_Position=projectionMatrix*e4;}`,
    fragmentShader: `uniform float sang,tr;varying vec4 c;varying vec2 v;void main(){float r=length(v);if(r>1.)discard;float k=smoothstep(1.,.35,r);gl_FragColor=vec4(mix(c.rgb,vec3(1.),smoothstep(.4,0.,r)*tr)*sang,c.a*k);\n#include <colorspace_fragment>\n}` });
  const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 3; return x;
}
/** Gọi sau khi dựng xong bản đồ */
export function trangTri(w: World, t: Track | null, dem: boolean) {
  const ph = phaoHoa(dem); w.geos.push(ph.geometry); w.scene.add(ph); w.phao = ph; if (!t) return; const n0 = w.group.children.length, th = t.def.theme, loai = laDao(th) ? 'dao' : 'mai';
  const S = CHO[th] ?? [], nho: { x: number; y: number; z: number; r: number; s: number }[] = [], to: typeof nho = [], co: (typeof nho)[] = [[], []], ham = (s: number) => w.dark[Math.round((s / t.len) * t.n) % t.n] > 0.2;
  for (let i = 0; i < S.length; i += 4) { const [s, d, y, k] = [S[i], S[i + 1] / 10, S[i + 2] / 10, S[i + 3]], p = t.point(s, d), h = t.atS(s).h, o = { x: p.x, y, z: p.z, r: h + i * 0.7, s: 0.95 + (i % 5) * 0.04 };
    if (ham(s)) continue; if (k === 2) to.push({ ...o, s: 1.45 + (i % 7) * 0.05 }); else nho.push(o); }
  [0, 1, 2].forEach((k) => { const [a, b] = cay(loai, k, true); w.tree(a, b, nho.filter((_, i) => i % 3 === k)); }); [3, 4].forEach((k) => { const [a, b] = cay(loai, k, false); w.tree(a, b, to.filter((_, i) => i % 2 === k - 3)); });
  // Phố treo cờ ngày Tết: hai hàng cờ đỏ sao vàng, cứ sáu lá xen một cờ hội
  (CO[th] ?? []).forEach((v, i) => { const s = Math.abs(v), d = Math.sign(v) * (t.limit + 0.55); if (ham(s)) return; /* cờ vươn vào phía lòng đường, mặt nhìn về phía xe tới */ const p = t.point(s, d), q = t.atS(s), trong = -Math.sign(d) * (q.rx * Math.cos(q.h) - q.rz * Math.sin(q.h)); co[+(i % 7 === 6)].push({ x: p.x, y: p.y, z: p.z, r: trong > 0 ? q.h : q.h + Math.PI, s: 1 }); });
  { const n1 = w.near.length; w.inst(canCo(), [...co[0], ...co[1]]); co.forEach((l, i) => { const [g, m] = laCo(w, !!i); w.inst(g, l, m, false); }); for (const o of w.near.slice(n1)) o.d = 230; }
  // Biển chúc mừng trên cổng xuất phát
  { const p = t.samples[0], W = Math.min(t.limit * 1.85, 17), m = new Mesher(); for (const s of [-1, 1]) { m.cyl('#b9793f', [s * W * 0.42, 7.9, 0], 0.1, 0.1, 1.2); m.ball('#ffd45a', [s * (W / 2 + 0.05), 9.5, 0], 0.2); } m.rbox('#ffd45a', [0, 8.7, 0], [W + 0.24, 1.6, 0.2], 0.08); const o = w.mesh(m.build()); o.position.set(p.x, p.y, p.z); o.rotation.y = p.h; w.board(`CHÚC MỪNG NĂM MỚI ${NAM}`, W, 1.38, [p.x, p.y + 8.7, p.z], p.h, '#d3231c', '#ffe27a');
    const hoa = new Mesher(), c = HOA[loai]; for (let i = 0; i < 40; i++) { const x = (i / 39 - 0.5) * (W + 0.3), z = 0.2 + (i % 4) * 0.04; for (const f of [-1, 1]) hoa.add(bong, c.bong[i % 3], { p: [x, 9.52 + Math.sin(i * 1.7) * 0.1, f * 0.12], r: [f * 1.1, i, 0], s: [z, z, z] }); } const h = w.mesh(hoa.build()); h.position.copy(o.position); h.rotation.copy(o.rotation); }
  { const o = motes(loai === 'mai' ? { a: '#ffcf1f', b: '#ffe768', n: 240, size: 0.15, fall: 0.75, drift: 0.8, sway: 0.8, petal: true } : { a: '#ff86ad', b: '#ffd0de', n: 300, size: 0.15, fall: 0.75, drift: 0.8, sway: 0.8, petal: true }); w.geos.push(o.geometry); w.scene.add(o); }
  for (const o of w.group.children.slice(n0)) o.userData.tet = true;
}
