import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mesher, matte, glow } from './mesher.ts';
import { Leaves, Sprites, leafMat, grassMat, grassGeo, waterNormal, speckle, rim, wind } from './soft.ts';
import { ARENA, type Race } from '../sim/race.ts';
import { Rng, clamp } from '../sim/math.ts';
import type { Track, Theme } from '../sim/track.ts';

interface Look { top: string; mid: string; fog: string; sun: string; sunI: number; sky: string; gnd: string; hemi: number; dir: [number, number, number]; near: number; far: number; ground: string; ground2: string; shoulder: string; road: string; curb: [string, string]; exposure: number }
const LOOKS: Record<Theme | 'arena', Look> = {
  lang: { top: '#3f9be0', mid: '#d9f0f5', fog: '#d3ecea', sun: '#fff0cf', sunI: 3, sky: '#cfeaff', gnd: '#8aa04a', hemi: 1.5, dir: [90, 130, 50], near: 110, far: 460, ground: '#7fb241', ground2: '#a9c94f', shoulder: '#94b84d', road: '#c49a68', curb: ['#e9d3a0', '#a77a4a'], exposure: 1 },
  cho: { top: '#3f9ee0', mid: '#ffd9a0', fog: '#ffe0b4', sun: '#ffdca0', sunI: 3, sky: '#ffeccb', gnd: '#5f8f8a', hemi: 1.45, dir: [-110, 90, 60], near: 110, far: 470, ground: '#2f8f94', ground2: '#3aa3a0', shoulder: '#a97d4f', road: '#b98955', curb: ['#f4f0e2', '#d9573f'], exposure: 1 },
  pho: { top: '#0c1338', mid: '#51316e', fog: '#33285a', sun: '#a9b8ff', sunI: 1.5, sky: '#8c88d8', gnd: '#7a4a44', hemi: 1.5, dir: [-60, 130, -70], near: 80, far: 380, ground: '#4a4258', ground2: '#574b60', shoulder: '#6d5a62', road: '#5d5a6e', curb: ['#f0c65a', '#b8404a'], exposure: 1.15 },
  deo: { top: '#4b8fd6', mid: '#ffe9dc', fog: '#eef0f4', sun: '#fff2dc', sunI: 3.1, sky: '#e2efff', gnd: '#6f8f58', hemi: 1.4, dir: [100, 120, -70], near: 90, far: 400, ground: '#5f9a4c', ground2: '#86b355', shoulder: '#8b9a62', road: '#6e747c', curb: ['#f5f5f0', '#e08a2e'], exposure: 1 },
  arena: { top: '#3a8fd8', mid: '#ffeeca', fog: '#f7e7c2', sun: '#fff0cc', sunI: 3, sky: '#dff0ff', gnd: '#a89050', hemi: 1.45, dir: [70, 130, 40], near: 120, far: 420, ground: '#d8b45c', ground2: '#e4c878', shoulder: '#d8b45c', road: '#d8b45c', curb: ['#fff', '#d44'], exposure: 1 },
};
const canvas = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
/** Mặt đường: ngang = từ mép trái sang mép phải (gồm cả lề), dọc = 8 mét */
function roadTex(theme: Theme, l: Look, half: number, limit: number) {
  const r = new Rng(9), W = 512, H = 256, e = ((limit - half) / (2 * limit)) * W;
  return canvas(W, H, (g) => {
    g.fillStyle = l.shoulder; g.fillRect(0, 0, W, H); g.fillStyle = l.road; g.fillRect(e, 0, W - 2 * e, H);
    const speck = (x0: number, x1: number, n: number, a: number) => { for (let i = 0; i < n; i++) { g.fillStyle = r.next() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; const s = r.range(2, 7); g.fillRect(r.range(x0, x1 - s), r.range(0, H - s), s, s * r.range(0.5, 1.4)); } };
    speck(0, W, 900, 0.05);
    if (theme === 'cho') for (let y = 0; y < H; y += 32) { g.fillStyle = `rgba(${r.next() < 0.5 ? '255,220,160' : '60,30,10'},${r.range(0.04, 0.16)})`; g.fillRect(0, y, W, 30); g.fillStyle = 'rgba(50,28,12,.55)'; g.fillRect(0, y + 29, W, 3); }
    if (theme === 'pho') for (let y = 0; y < H; y += 32) for (let x = -(y % 64) / 2; x < W; x += 34) { g.fillStyle = `rgba(${r.next() < 0.5 ? '190,180,220' : '20,16,40'},${r.range(0.04, 0.2)})`; g.beginPath(); g.roundRect(x + 2, y + 2, 30, 28, 7); g.fill(); }
    if (theme === 'lang') for (const x of [0.36, 0.64]) { g.fillStyle = 'rgba(110,72,38,.25)'; g.fillRect(W * x - 16, 0, 32, H); }
    if (theme === 'deo') { g.fillStyle = 'rgba(255,240,190,.9)'; g.fillRect(W / 2 - 4, 0, 8, H * 0.55); }
    for (let i = 0; i < 4; i++) { g.fillStyle = l.curb[i % 2]; g.fillRect(e - 9, (i * H) / 4, 18, H / 4); g.fillRect(W - e - 9, (i * H) / 4, 18, H / 4); }
  });
}
export class World {
  group = new THREE.Group(); scene = new THREE.Scene(); look: Look; anim: ((t: number) => void)[] = []; sun: THREE.DirectionalLight; mini: { path: [number, number][]; box: [number, number, number, number] };
  geos: THREE.BufferGeometry[] = []; tex: THREE.Texture[] = [];
  env: THREE.WebGLRenderTarget; sprites: Sprites[] = []; th: Theme | 'arena';
  constructor(race: Race, rn: THREE.WebGLRenderer) {
    const t = race.track, theme = t ? t.def.theme : 'arena', l = (this.look = LOOKS[theme]), s = this.scene; this.th = theme; s.add(this.group);
    s.fog = new THREE.Fog(l.fog, l.near, l.far); s.background = new THREE.Color(l.fog);
    let bx = [-70, 70, -70, 70] as [number, number, number, number];
    if (t) { bx = [1e9, -1e9, 1e9, -1e9]; for (const p of t.samples) bx = [Math.min(bx[0], p.x), Math.max(bx[1], p.x), Math.min(bx[2], p.z), Math.max(bx[3], p.z)]; }
    this.mini = { path: t ? t.samples.filter((_, i) => i % 5 === 0).map((p) => [p.x, p.z]) : [], box: bx };
    const cx = (bx[0] + bx[1]) / 2, cz = (bx[2] + bx[3]) / 2, R = Math.max(bx[1] - bx[0], bx[3] - bx[2]) / 2 + 40;
    s.add(new THREE.HemisphereLight(l.sky, l.gnd, l.hemi * 0.62));
    const sun = (this.sun = new THREE.DirectionalLight(l.sun, l.sunI)); sun.position.set(cx + l.dir[0], l.dir[1], cz + l.dir[2]).add(new THREE.Vector3(l.dir[0], l.dir[1], l.dir[2])); sun.target.position.set(cx, 0, cz); s.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -R * 1.15; sc.right = R * 1.15; sc.top = R * 1.15; sc.bottom = -R * 1.15; sc.near = 10; sc.far = 700; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.5;
    this.sky(l, cx, cz, theme === 'pho');
    // Bầu trời chiếu sáng ngược lại mọi vật
    const pm = new THREE.PMREMGenerator(rn), es = new THREE.Scene(); const dome = this.group.children[0] as THREE.Mesh, back = dome.position.clone(); dome.position.set(0, 0, 0); es.add(dome); const gd = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: l.gnd })); gd.position.y = -20; es.add(gd); this.env = pm.fromScene(es, 0.03, 1, 2000); dome.position.copy(back); this.group.add(dome); pm.dispose(); s.environment = this.env.texture; s.environmentIntensity = theme === 'pho' ? 0.9 : 0.5;
    this.ridges(l, cx, cz, theme);
    if (t) { this.road(t, l); this.ground(t, l, cx, cz, theme as Theme); this.gate(t); this.marks(race); const r = new Rng(77); this[theme as Theme](t, r, bx, cx, cz); } else this.arena(l);
    this.group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = o.userData.move === true; });
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material = matte, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; this.geos.push(g); this.group.add(o); return o; }
  inst(g: THREE.BufferGeometry, list: { x: number; y: number; z: number; r?: number; s?: number }[], m: THREE.Material = matte, cast = true) {
    if (!list.length) return; // Chia cụm theo ô để máy bỏ qua phần ngoài khung hình
    const cells = new Map<string, typeof list>(); for (const p of list) { const k = `${Math.floor(p.x / 70)},${Math.floor(p.z / 70)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p); }
    const d = new THREE.Object3D(); this.geos.push(g);
    for (const c of cells.values()) { const o = new THREE.InstancedMesh(g, m, c.length); c.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.y = p.r ?? 0; d.scale.setScalar(p.s ?? 1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); this.group.add(o); }
  }
  sky(l: Look, cx: number, cz: number, night: boolean) {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(l.top) }, b: { value: new THREE.Color(l.mid) }, c: { value: new THREE.Color(l.fog) }, sd: { value: new THREE.Vector3(...l.dir).normalize() }, n: { value: night ? 1 : 0 } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b,c,sd;uniform float n;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){vec3 v=normalize(d);float y=v.y;vec3 k=mix(b,a,smoothstep(.02,.6,y));k=mix(c,k,smoothstep(-.02,.12,y));float s=max(dot(v,sd),0.);k+=vec3(1.,.9,.7)*(pow(s,900.)*2.+pow(s,14.)*.22*(1.-n*.7));
      if(n>.5&&y>.05){vec2 g=vec2(atan(v.x,v.z)*60.,y*90.);vec2 i=floor(g);float r=h(i);vec2 f=fract(g)-.5;k+=vec3(1.,.95,.8)*step(.965,r)*smoothstep(.28,.0,length(f))*r;k+=vec3(1.,.93,.72)*smoothstep(.9966,.9974,dot(v,normalize(vec3(.4,.42,.8))));}
      gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}` });
    const o = this.mesh(new THREE.SphereGeometry(900, 32, 20), m, false, false); o.position.set(cx, 0, cz); o.renderOrder = -1;
    if (night) return; const r = new Rng(4), c = new THREE.Color(), hi = new THREE.Color('#ffffff'), lo = new THREE.Color(l.mid).lerp(new THREE.Color('#b9c6dc'), 0.45), S = new Sprites(500, false); let n = 0; (S.mesh.material as THREE.ShaderMaterial).depthTest = true; S.mesh.renderOrder = 0;
    for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283 + r.range(-0.12, 0.12), D = r.range(420, 600), x = cx + Math.sin(a) * D, z = cz + Math.cos(a) * D, y = r.range(95, 220), w = r.range(35, 75); for (let k = 0; k < 28; k++) { const u = r.range(-1, 1), v = r.next() * (1 - u * u); c.copy(lo).lerp(hi, Math.min(1, v * 1.5 + 0.2)); S.put(n++, x + Math.cos(a) * u * w, y + v * w * 0.45, z - Math.sin(a) * u * w, w * r.range(0.16, 0.34), c, 0.55); } } S.done(n); this.sprites.push(S); this.scene.add(S.mesh);
  }
  /** Các lớp núi đồi xa mờ dần theo không khí */
  ridges(l: Look, cx: number, cz: number, th: string) {
    const T: Record<string, [string, number][]> = { lang: [['#9cc7c4', 62], ['#8fc08a', 36]], cho: [['#d9c3a8', 34], ['#8fae8a', 18]], pho: [['#2d2656', 70], ['#241d42', 38]], deo: [['#b9cbe2', 165], ['#98b8c8', 105], ['#7fae93', 52]], arena: [['#b7d0c0', 55], ['#9cc37c', 28]] };
    T[th].forEach(([col, H], k) => { const R = 560 - k * 70, N = 160, P: number[] = [], C: number[] = [], I: number[] = [], top = new THREE.Color(col), base = new THREE.Color(l.fog), r = new Rng(k * 9 + 3), f = [r.int(2, 4), r.int(5, 8), r.int(11, 15), r.int(23, 29)], ph = f.map(() => r.range(0, 6)); for (let i = 0; i <= N; i++) { const a = (i / N) * 6.283185; let h = 0.52; f.forEach((q, j) => (h += Math.sin(a * q + ph[j]) * [0.2, 0.17, 0.09, 0.04][j])); h = Math.max(0.12, h) * H; const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; P.push(x, -45, z, x, h * 0.35, z, x, h, z); C.push(base.r, base.g, base.b, base.r, base.g, base.b, top.r, top.g, top.b); if (i < N) for (const o of [0, 1]) { const q = i * 3 + o; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); this.mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), false, false); });
  }
  /** Cây = thân + tán lá, dùng chung danh sách vị trí */
  tree(trunk: THREE.BufferGeometry | null, leaves: THREE.BufferGeometry, l: { x: number; y: number; z: number; r?: number; s?: number }[]) { if (trunk) this.inst(trunk, l); this.inst(leaves, l, leafMat); }
  grass(t: Track, n: number, g: THREE.BufferGeometry, from: number, to: number, s = 1) { const r = new Rng(91), out = []; for (let i = 0; i < n; i++) { const S = r.range(0, t.len), d = (t.limit + from + (to - from) * r.next() ** 1.5) * (r.next() < 0.5 ? -1 : 1), p = t.point(S, d); if (nearest(t, p.x, p.z)[0] < t.limit + from * 0.8) continue; out.push({ x: p.x, y: hAt(t, this.th as Theme, p.x, p.z) - 0.03, z: p.z, r: r.range(0, 6.28), s: s * r.range(0.7, 1.3) }); } this.inst(g, out, grassMat, false); }
  ribbon(t: Track, d0: number, d1: number, y0: number, y1: number, vLen: number) {
    const P: number[] = [], U: number[] = [], I: number[] = [], n = t.n, reps = Math.round(t.len / vLen);
    for (let i = 0; i <= n; i++) { const p = t.at(i); for (const [d, y, u] of [[d0, y0, 0], [d1, y1, 1]]) { P.push(p.x + p.rx * d, p.y + y, p.z + p.rz * d); U.push(u, (i / n) * reps); } if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  road(t: Track, l: Look) {
    const tx = roadTex(t.def.theme, l, t.half, t.limit); this.tex.push(tx);
    this.mesh(this.ribbon(t, -t.limit - 0.6, t.limit + 0.6, 0.02, 0.02, 8), new THREE.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: t.def.theme === 'lang' ? 1.2 : 2.4, roughness: t.def.theme === 'pho' ? 0.42 : 0.86, side: THREE.DoubleSide }), false);
    const st = canvas(16, 64, (g) => { g.fillStyle = l.curb[0]; g.fillRect(0, 0, 16, 64); g.fillStyle = l.curb[1]; g.fillRect(0, 0, 16, 32); }); this.tex.push(st);
    if (t.def.theme !== 'lang') for (const s of [-1, 1]) for (const y of [0.35, 0.95]) this.mesh(this.ribbon(t, s * (t.limit + 0.35), s * (t.limit + 0.38), y, y + 0.3, 4), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.8 }), false);
  }
  ground(t: Track, l: Look, cx: number, cz: number, theme: Theme) {
    if (theme === 'cho') {
      const w = waterNormal(), w2 = w.clone(); w.repeat.set(38, 38); this.tex.push(w, w2); const o = this.mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#1c949c', normalMap: w, normalScale: new THREE.Vector2(0.16, 0.16), roughness: 0.16, metalness: 0.05, envMapIntensity: 1.5, clearcoat: 0.4 }), false); o.position.set(cx, -2.2, cz); this.anim.push((q) => w.offset.set(q * 0.03, q * 0.045)); return;
    }
    const S = 760, N = 120, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3), a = new THREE.Color(l.ground), b = new THREE.Color(l.ground2), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) + cx, z = P.getZ(i) + cz; const h = hAt(t, theme, x, z);
      P.setY(i, h); c.copy(a).lerp(b, clamp(0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.cos(z * 0.09), 0, 1)); if (theme === 'deo') c.lerp(new THREE.Color('#e6cf5e'), 0.5 * (0.5 + 0.5 * Math.sin(h * 1.4))); C.set([c.r, c.g, c.b], i * 3);
    }
    g.translate(cx, 0, cz); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); const sp = speckle(1500, 0.62); sp.repeat.set(70, 70); this.tex.push(sp); this.mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: sp, roughness: 1 }), false);
  }
  gate(t: Track) {
    const p = t.samples[0], m = new Mesher(), w = t.limit + 0.8; for (const s of [-1, 1]) { m.cyl('#b9793f', [s * w, 3.6, 0], 0.42, 0.5, 7.2); m.ball('#f4b942', [s * w, 7.5, 0], 0.65); } m.rbox('#d8432b', [0, 6.6, 0], [w * 2 + 1.6, 1.9, 0.5], 0.2);
    const o = this.mesh(m.build()); o.position.set(p.x, p.y, p.z); o.rotation.y = p.h;
    const tx = canvas(1920, 128, (g) => { g.fillStyle = '#d8432b'; g.fillRect(0, 0, 1920, 128); g.fillStyle = '#fff4d6'; g.font = '900 92px "Baloo 2","Arial Rounded MT Bold",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ĐUA XE GÀ', 960, 70); }); this.tex.push(tx);
    for (const s of [1, -1]) { const b = this.mesh(new THREE.PlaneGeometry(w * 2 + 0.6, 1.62), new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.45 }), false); b.position.set(p.x - s * p.tx * 0.28, p.y + 6.6, p.z - s * p.tz * 0.28); b.rotation.y = p.h + (s > 0 ? Math.PI : 0); }
    const ck = canvas(256, 64, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#1d1d24'; g.fillRect(x * 16, y * 16, 16, 16); } }); this.tex.push(ck);
    const f = this.mesh(new THREE.PlaneGeometry(t.half * 2, 3.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ck, polygonOffset: true, polygonOffsetFactor: -2 }), false); f.position.set(p.x, p.y + 0.05, p.z); f.rotation.y = p.h;
  }
  marks(r: Race) {
    const t = r.track!, tx = canvas(64, 64, (g) => { g.fillStyle = '#ff8a1f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffe66b'; for (const y of [0, 32]) { g.beginPath(); g.moveTo(6, y + 28); g.lineTo(32, y + 6); g.lineTo(58, y + 28); g.lineTo(58, y + 16); g.lineTo(32, y - 6); g.lineTo(6, y + 16); g.fill(); } }); this.tex.push(tx); this.anim.push((q) => (tx.offset.y = -(q * 2) % 1));
    const pm = new THREE.MeshBasicMaterial({ map: tx, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const p of r.pads) { const q = t.point(p.s, p.d), o = this.mesh(new THREE.PlaneGeometry(4.6, 5).rotateX(-Math.PI / 2), pm, false); o.position.set(q.x, q.y + 0.07, q.z); o.rotation.y = t.atS(p.s).h + Math.PI; }
    for (const s of r.jumps) { const p = t.atS(s), m = new Mesher(); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(4, 0); sh.lineTo(4, 0.75); m.add(new THREE.ExtrudeGeometry(sh, { depth: t.half * 2, bevelEnabled: false }).translate(-4, 0, -t.half).rotateY(-Math.PI / 2), '#e8a53a'); for (let i = -3; i <= 3; i++) m.box('#fff3cf', [i * 2, 0.62, -0.9], [0.5, 0.06, 1.2], [-0.19, 0, 0]); const o = this.mesh(m.build()); o.position.set(p.x, p.y, p.z); o.rotation.y = p.h; }
  }
  /** Rải ngẫu nhiên ngoài đường đua */
  scatter(t: Track, r: Rng, bx: number[], n: number, gap: number, pad: number, max = 999) {
    const out: { x: number; y: number; z: number; r: number; s: number }[] = []; for (let i = 0; i < n * 6 && out.length < n; i++) { const x = r.range(bx[0] - pad, bx[1] + pad), z = r.range(bx[2] - pad, bx[3] + pad), [d] = nearest(t, x, z); if (d > t.limit + gap && d < max && out.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > gap * gap * 0.8)) out.push({ x, y: hAt(t, this.th as Theme, x, z), z, r: r.range(0, 6.28), s: r.range(0.8, 1.25) }); } return out;
  }
  along(t: Track, step: number, off: number, side: number[] = [-1, 1], jit = 0, r = new Rng(5)) {
    const out: { x: number; y: number; z: number; r: number; s: number }[] = []; const n = Math.floor(t.len / step);
    for (let i = 0; i < n; i++) for (const s of side) { const S = i * step, q = t.atS(S), o = s * (t.limit + off + r.range(0, jit)), p = t.point(S, o); if (nearest(t, p.x, p.z)[0] < t.limit + off - 1) continue; out.push({ ...p, y: p.y, r: q.h + (s > 0 ? Math.PI / 2 : -Math.PI / 2), s: 1 }); } return out;
  }
  lang(t: Track, r: Rng, bx: number[]) {
    const m = new Mesher(), bl = new Leaves(3); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.5 + (i % 3) * 0.5; m.cyl('#7fae3c', [Math.sin(a) * q, 4.5, Math.cos(a) * q], 0.1, 0.16, 9, [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], 6, '#a9cf4e'); bl.puff([Math.sin(a) * (q + 1.1), 7.2 + (i % 3) * 1.3, Math.cos(a) * (q + 1.1)], [1.6, 1.5, 1.6], 20, 0.85, '#4f8f2c', '#b9e05e'); } const bamboo = m.build(), tk = m.cyl('#7a5a3a', [0, 1.7, 0], 0.32, 0.5, 3.6, undefined, 9).build(), rt = new Leaves(8).puff([0, 5, 0], [2.6, 2, 2.6], 70, 1.05, '#3c7a2c', '#a5d455').puff([1.7, 4.2, 0.7], [1.6, 1.3, 1.6], 30, 0.9, '#3c7a2c', '#a5d455').puff([-1.5, 4.3, -0.7], [1.7, 1.4, 1.7], 30, 0.9, '#44842e', '#b4de60').build();
    m.cone('#e2b13c', [0, 2.1, 0], 2.3, 4.2, undefined, 16, '#f7d76c'); m.cyl('#a8782f', [0, 2.8, 0], 0.13, 0.13, 5.6); m.cyl('#d8a433', [0, 0.35, 0], 2.4, 2.3, 0.7, undefined, 16); const hay = m.build();
    m.rbox('#e8cfa0', [0, 1.7, 0], [7, 3.4, 5], 0.15); m.cone('#b98743', [0, 4.7, 0], 5.6, 3.2, [0, Math.PI / 4, 0], 4, '#dcae62'); m.box('#7a4b2a', [0, 1.3, 2.55], [1.5, 2.6, 0.15]); m.pair('#4a7f86', [2.2, 1.9, 2.55], [0.6, 0.6, 0.1]); for (const x of [-3, 3]) m.cyl('#7a4b2a', [x, 1.6, 3.4], 0.13, 0.13, 3.2); const hut = m.build();
    const rice = grassGeo('#4f9a34', '#ecd968', 1.7, 16, 0.6, 0.06);
    m.cyl('#8a6a45', [0, 2.6, 0], 0.28, 0.4, 5.2, undefined, 8); for (let i = 0; i < 7; i++) { const a = i * 0.9; m.frond('#3f8f34', '#a6dc58', [0, 5.1, 0], a, 3.4, 0.62, 0.9); } const banana = m.build();
    m.cyl('#a5774a', [0, 0.75, 0], 0.11, 0.13, 1.5, undefined, 6); m.box('#c79a63', [2.6, 1.15, 0], [5.4, 0.14, 0.12]); m.box('#c79a63', [2.6, 0.6, 0], [5.4, 0.14, 0.12]); const fence = m.build();
    this.tree(bamboo, bl.build(), this.scatter(t, r, bx, 55, 7, 60)); this.tree(tk, rt, this.scatter(t, r, bx, 60, 8, 90)); this.grass(t, 15000, grassGeo('#6a9c35', '#c2dd62', 0.75), 0.9, 20); this.inst(hay, this.scatter(t, r, bx, 26, 6, 25, 45)); this.inst(hut, this.scatter(t, r, bx, 13, 12, 30, 60)); this.inst(banana, this.scatter(t, r, bx, 36, 5, 30, 50));
    const f: { x: number; y: number; z: number; r: number }[] = []; for (const [d, s] of [[t.limit + 0.4, 1], [-t.limit - 0.4, 1]]) for (let i = 0; i < t.len / 5; i++) { const a = t.point(i * 5, d * s), b = t.point(i * 5 + 5, d * s); f.push({ ...a, r: Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2 }); } this.inst(fence, f);
    this.inst(rice, this.scatter(t, r, bx, 1500, 2.2, 14, 40), grassMat, false);
    m.ball('#f4f1e8', [0, 1.5, 0], [0.4, 0.36, 0.7]); m.cyl('#f4f1e8', [0, 2.1, 0.6], 0.07, 0.1, 1, [0.3, 0, 0]); m.ball('#f4f1e8', [0, 2.65, 0.75], 0.17); m.cone('#eba032', [0, 2.63, 1.1], 0.06, 0.5, [1.57, 0, 0]); m.pair('#3a3a3a', [0.12, 0.6, 0], [0.03, 0.7, 0.03]); this.inst(m.build(), this.scatter(t, r, bx, 22, 6, 10, 34));
    this.balloons(bx, r);
  }
  /** Diều sáo lượn trên trời */
  balloons(bx: number[], r: Rng) {
    const cols = ['#e6503c', '#f2b632', '#3aa3d8', '#8e4fb8', '#4cb06a']; for (let i = 0; i < 6; i++) { const m = new Mesher(); m.add(new THREE.ConeGeometry(1, 1, 4), cols[i % 5], { s: [4, 3, 0.3] }, '#fff0c8'); m.add(new THREE.ConeGeometry(1, 1, 4), cols[(i + 2) % 5], { p: [0, -2.4, 0], s: [2.4, 1.8, 0.25], r: [0, 0, Math.PI] }); for (let k = 0; k < 4; k++) m.ball(cols[(i + k) % 5], [Math.sin(k) * 0.4, -4 - k * 1.3, 0], [0.5, 0.35, 0.1]); const o = this.mesh(m.build(), matte, false); o.userData.move = true; const x = r.range(bx[0], bx[1]), z = r.range(bx[2], bx[3]), y = r.range(34, 56); this.anim.push((q) => { o.position.set(x + Math.sin(q * 0.3 + i) * 7, y + Math.sin(q * 0.6 + i * 2) * 2.5, z + Math.cos(q * 0.24 + i) * 7); o.rotation.set(0.5, q * 0.1 + i, Math.sin(q * 0.8 + i) * 0.25); }); }
  }
  cho(t: Track, r: Rng, bx: number[]) {
    const m = new Mesher(); const boat = (fruit: string, roof: boolean) => { m.ball('#7d4b2c', [0, 0, 0], [1.7, 0.95, 5.6]); m.box('#a56f42', [0, 0.72, 0], [2.7, 0.18, 7.6]); m.ball('#d9573f', [0, 0.55, 5], [0.7, 0.55, 0.9]); m.pair('#ffffff', [0.5, 0.7, 5.35], [0.2, 0.28, 0.2]); m.pair('#1c1c22', [0.56, 0.72, 5.52], [0.1, 0.14, 0.1]); const q = new Rng(fruit.length + fruit.charCodeAt(1)); for (let i = 0; i < 20; i++) m.ball(fruit, [q.range(-1, 1), 1 + (i % 3) * 0.32, q.range(0.4, 3.4)], 0.36); if (roof) { m.add(new THREE.CylinderGeometry(1.6, 1.6, 3.4, 14, 1, true, 0, Math.PI), '#d9b566', { p: [0, 1, -1.8], r: [Math.PI / 2, 0, Math.PI / 2 + Math.PI] }); m.box('#b98d45', [0, 2.2, -1.8], [2.6, 0.5, 3.2]); } m.cyl('#a5774a', [0.9, 3.3, 3.6], 0.06, 0.08, 5.4); m.ball(fruit, [0.9, 6, 3.6], 0.55); return m.build(); };
    const boats = [boat('#e8463a', true), boat('#f29b2c', false), boat('#6cb33f', true), boat('#f4d23c', false)];
    boats.forEach((g, i) => { const l = this.scatter(t, r, bx, 14, 7, 30, 60).map((p) => ({ ...p, y: -1.7, r: p.r })); this.inst(g, l.slice(3)); l.slice(0, 3).forEach((p, k) => { const o = this.mesh(g); o.userData.move = true; this.anim.push((q) => { o.position.set(p.x + Math.sin(q * 0.2 + k) * 2, -1.7 + Math.sin(q * 1.3 + i + k) * 0.18, p.z); o.rotation.set(Math.sin(q + k) * 0.03, p.r, Math.sin(q * 0.9 + k) * 0.05); }); }); });
    const house = (wall: string, roof: string) => { for (const x of [-2.6, 2.6]) for (const z of [-2, 2]) m.cyl('#6b4a30', [x, -0.4, z], 0.16, 0.16, 5, undefined, 6); m.rbox(wall, [0, 3.7, 0], [6.4, 3.4, 4.8], 0.12); m.gable(roof, [0, 5.3, 0], 7.6, 6.4, 2.5, '#f0b080'); m.box('#5b3a22', [0, 3.3, 2.45], [1.4, 2.6, 0.12]); m.pair('#ffe9a8', [2, 4, 2.45], [0.55, 0.6, 0.08]); m.box('#a5774a', [0, 1.95, 3], [7, 0.2, 2]); return m.build(); };
    [house('#69a7a0', '#c2553d'), house('#e7b45c', '#8a4a34'), house('#d8806a', '#6b4f78')].forEach((g) => this.inst(g, this.scatter(t, r, bx, 16, 9, 40, 70).map((p) => ({ ...p, y: -0.6 }))));
    m.cyl('#8a6a45', [0, 4, 0], 0.25, 0.42, 9, [0.08, 0, 0.05], 8); for (let i = 0; i < 13; i++) m.frond('#2f8544', '#9bd45e', [-0.2, 8.4, 0.35], i * 0.485, 4.4 + (i % 3) * 0.4, 0.5, i % 2 ? 0.55 : 1.15); for (let i = 0; i < 4; i++) m.ball('#7ba83f', [Math.sin(i * 1.6) * 0.45, 7.9, Math.cos(i * 1.6) * 0.45 + 0.3], 0.35); m.ball('#6f9a4a', [0, -1.2, 0], [4, 1.3, 4]); this.inst(m.build(), this.scatter(t, r, bx, 46, 8, 70).map((p) => ({ ...p, y: -1.6 })));
    m.cyl('#6b4a30', [0, -1.4, 0], 0.22, 0.26, 4.6, undefined, 7); m.ball('#f4b942', [0, 1, 0], 0.3); this.inst(m.build(), this.along(t, 9, 0.35));
    m.cyl('#4d9a52', [0, 0, 0], 1.1, 1.1, 0.06, undefined, 14); for (let i = 0; i < 7; i++) m.ball('#f59ac0', [Math.sin(i * 0.9) * 0.3 + 1.2, 0.35, Math.cos(i * 0.9) * 0.3], [0.14, 0.4, 0.14], [Math.cos(i * 0.9) * 0.5, 0, -Math.sin(i * 0.9) * 0.5]); this.inst(m.build(), this.scatter(t, r, bx, 160, 3, 10, 50).map((p) => ({ ...p, y: -2.1 })), matte, false);
    this.strings(t, 38, ['#f2504a', '#ffd34d', '#47b8e0', '#6bcf6a'], false); this.balloons(bx, r);
  }
  /** Dây cờ hoặc đèn vắt ngang đường */
  strings(t: Track, step: number, cols: string[], lit: boolean) {
    const m = new Mesher(), g = new Mesher(), P = new THREE.Vector3(); for (let s = step; s < t.len - 12; s += step) { const p = t.atS(s), w = t.limit + 0.6; for (const q of [-1, 1]) m.cyl(lit ? '#5a3a34' : '#a5774a', [p.x + p.rx * w * q, p.y + 4, p.z + p.rz * w * q], 0.15, 0.2, 8, undefined, 7); for (let i = 1; i < 10; i++) { const u = i / 5 - 1; P.set(p.x + p.rx * w * u, p.y + 6.4 + u * u * 1.4, p.z + p.rz * w * u); const c = cols[(i + Math.round(s / step)) % cols.length]; if (lit) { g.ball(c, [P.x, P.y, P.z], [0.52, 0.6, 0.52], undefined, '#fff2c0'); m.cyl('#5a3a34', [P.x, P.y + 0.62, P.z], 0.2, 0.2, 0.12, undefined, 8); } else m.add(new THREE.ConeGeometry(0.5, 1, 3), c, { p: [P.x, P.y, P.z], r: [Math.PI, p.h, 0], s: [1, 1, 0.2] }); } }
    this.mesh(m.build()); if (lit) this.mesh(g.build(), glow, false, false);
  }
  pho(t: Track, r: Rng, bx: number[], cx: number, cz: number) {
    const m = new Mesher(), L = new Mesher(), hs: [THREE.BufferGeometry, THREE.BufferGeometry][] = []; const walls = ['#d99a3e', '#c9784a', '#5f8f9a', '#b85a56', '#8a7ab0'];
    walls.forEach((c, i) => { const w = 7.4, h = 6.6 + (i % 3) * 1.8, D = 6; m.rbox(c, [0, h / 2, 0], [w, h, D], 0.1); m.gable('#8a4038', [0, h, 0], w + 0.9, 8, 2.4, '#c8705a'); m.box('#5b3630', [0, 3.5, D / 2 + 0.6], [w, 0.22, 1.5]); for (const x of [-3, 0, 3]) m.box('#5b3630', [x, 1.75, D / 2 + 1.2], [0.2, 3.5, 0.2]); m.box('#4a2c2a', [0, 1.4, D / 2 + 0.03], [2, 2.8, 0.1]); m.box(['#e8b04a', '#58a08a', '#c2504a'][i % 3], [0, 3.95, D / 2 + 1.25], [w * 0.95, 0.7, 0.12]);
      L.box('#ffcf70', [0, 1.35, D / 2 + 0.09], [1.6, 2.4, 0.05], undefined, '#ffedb0'); for (const x of [-2.4, 2.4]) { L.box('#ffc766', [x, 1.8, D / 2 + 0.06], [1.1, 1.3, 0.05]); L.box('#ffd98a', [x, 5.2, D / 2 + 0.06], [1.1, 1.5, 0.05]); } L.ball(['#ff5a4d', '#ffb13d', '#ff7ac0'][i % 3], [2.9, 2.9, D / 2 + 1.3], [0.34, 0.42, 0.34], undefined, '#ffe6a8'); L.ball(['#ff5a4d', '#ffb13d', '#ff7ac0'][(i + 1) % 3], [-2.9, 2.9, D / 2 + 1.3], [0.34, 0.42, 0.34], undefined, '#ffe6a8'); hs.push([m.build(), L.build()]); });
    const row = this.along(t, 8, 5.4), by = walls.map(() => [] as typeof row); row.forEach((p) => by[r.int(0, 4)].push(p)); by.forEach((l, i) => { this.inst(hs[i][0], l); this.inst(hs[i][1], l, glow, false); });
    const far = this.scatter(t, r, bx, 110, 20, 50), fb = walls.map(() => [] as typeof far); far.forEach((p) => fb[r.int(0, 4)].push({ ...p, r: Math.round(p.r / 1.571) * 1.571 })); fb.forEach((l, i) => { this.inst(hs[i][0], l, matte, false); this.inst(hs[i][1], l, glow, false); });
    this.strings(t, 24, ['#ff5a4d', '#ffc23d', '#ff7ac0', '#5fd0ff', '#8be36a'], true);
    // Đèn ông sao khổng lồ
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, q = i % 2 ? 1.6 : 3.8; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
    const star = new Mesher().add(new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelSize: 0.3, bevelThickness: 0.3 }), '#ff3d55', {}, '#ffd84a').build(); for (let i = 0; i < 9; i++) { const o = this.mesh(star, glow, false, false); o.userData.move = true; const s = (i + 0.5) * (t.len / 9), p = t.atS(s); this.anim.push((q) => { o.position.set(p.x, p.y + 12 + Math.sin(q + i) * 0.5, p.z); o.rotation.set(0, p.h + Math.sin(q * 0.5 + i) * 0.5, Math.sin(q * 0.8 + i) * 0.1); }); }
    const sl = new Mesher().cyl('#ff9a3d', [0, 0, 0], 0.8, 0.55, 1.6, undefined, 10, '#ffdf8a').build(); const im = new THREE.InstancedMesh(sl, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 90), pos = Array.from({ length: 90 }, () => [r.range(bx[0] - 60, bx[1] + 60), r.range(0, 90), r.range(bx[2] - 60, bx[3] + 60)]), d = new THREE.Object3D(); im.frustumCulled = false; this.group.add(im); this.geos.push(sl); this.anim.push((q) => { pos.forEach((p, i) => { d.position.set(p[0] + Math.sin(q * 0.3 + i) * 2, 25 + ((p[1] + q * 1.4) % 90), p[2]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.instanceMatrix.needsUpdate = true; }); void cx; void cz;
  }
  deo(t: Track, r: Rng, bx: number[], cx: number, cz: number) {
    const m = new Mesher(); m.cyl('#6b4a33', [0, 1.4, 0], 0.26, 0.36, 2.8, undefined, 7); const pine = m.build(), pl = new Leaves(5); for (let i = 0; i < 5; i++) pl.puff([0, 2.3 + i * 1.15, 0], [2.3 - i * 0.44, 0.75, 2.3 - i * 0.44], 26 - i * 4, 0.8 - i * 0.07, '#1f5f41', '#6fbf78');
    m.ball('#8b8f94', [0, 0.5, 0], [1.9, 1.5, 1.6], [0.2, 0.3, 0.2], '#b9bdbf'); m.ball('#7e838a', [1.5, 0.2, 0.5], [1, 0.8, 0.9]); const rock = m.build();
    m.cyl('#6b4a33', [0, 1.5, 0], 0.22, 0.34, 3, undefined, 7); const bk = m.build(), bs = new Leaves(6); for (const [x, y, z, s] of [[0, 4.1, 0, 1.8], [1.2, 3.4, 0.4, 1.2], [-1.2, 3.5, -0.3, 1.3]]) bs.puff([x, y, z], [s, s * 0.85, s], Math.round(s * 24), 0.72, '#e76f9f', '#ffd9e8');
    for (const x of [-2.4, 2.4]) for (const z of [-1.8, 1.8]) m.cyl('#6b4a30', [x, 0.8, z], 0.15, 0.15, 3, undefined, 6); m.rbox('#9a6a42', [0, 3.2, 0], [6, 2.6, 4.6], 0.1); m.cone('#5a4634', [0, 6.2, 0], 5, 3.8, [0, Math.PI / 4, 0], 4, '#8a6a48'); m.box('#d8432b', [0, 4.3, 2.35], [6, 0.25, 0.1]); const stilt = m.build();
    this.tree(pine, pl.build(), this.scatter(t, r, bx, 190, 4.5, 60)); this.grass(t, 13000, grassGeo('#4f8a40', '#b5d466', 0.7), 0.8, 16); this.inst(rock, this.scatter(t, r, bx, 60, 3.5, 30, 50)); this.tree(bk, bs.build(), this.scatter(t, r, bx, 60, 4.5, 20, 40)); this.inst(stilt, this.scatter(t, r, bx, 14, 9, 20, 45));
    m.cyl('#f5f5f0', [0, 0.5, 0], 0.2, 0.22, 1.6, undefined, 8); m.cyl('#e0452e', [0, 1.05, 0], 0.21, 0.21, 0.3, undefined, 8); this.inst(m.build(), this.along(t, 5, 0.35));
    const S = new Sprites(500, false), w = new THREE.Color('#ffffff'); let n = 0; for (const p of this.scatter(t, r, bx, 45, 20, 90)) for (let i = 0; i < 9; i++) S.put(n++, p.x + r.range(-14, 14), p.y + r.range(-1, 2.5), p.z + r.range(-14, 14), r.range(5, 11), w, 0.16); S.done(n); this.sprites.push(S); this.scene.add(S.mesh); void cx; void cz;
  }
  arena(l: Look) {
    const tx = canvas(512, 512, (g) => { g.fillStyle = l.ground; g.fillRect(0, 0, 512, 512); const r = new Rng(6); for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${r.next() < 0.5 ? '255,240,180' : '140,95,30'},.22)`; g.lineWidth = 2; const x = r.range(0, 512), y = r.range(0, 512), a = r.range(0, 3.14); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); g.stroke(); } }); tx.repeat.set(9, 9); this.tex.push(tx);
    this.mesh(new THREE.CircleGeometry(ARENA.R, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 }), false);
    const o = this.mesh(new THREE.CircleGeometry(500, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#86b548', roughness: 1 }), false); o.position.y = -0.3;
    const m = new Mesher(); for (let i = 0; i < 76; i++) { const a = (i / 76) * 6.283; m.add(new THREE.CylinderGeometry(1.2, 1.2, 4.4, 12).rotateZ(Math.PI / 2).rotateY(a), i % 2 ? '#e0ad3a' : '#eac056', { p: [Math.sin(a) * (ARENA.R + 1.3), 1, Math.cos(a) * (ARENA.R + 1.3)] }); }
    for (const [x, z, R] of ARENA.obs) { m.cone('#e2b13c', [x, R * 0.95, z], R, R * 1.9, undefined, 20, '#f9dd78'); m.cyl('#a8782f', [x, R * 1.05, z], 0.15, 0.15, R * 2.3); m.ball('#d8432b', [x, R * 2.25, z], 0.4); } this.mesh(m.build());
    const r = new Rng(21), trees: { x: number; y: number; z: number; s: number }[] = []; for (let i = 0; i < 90; i++) { const a = r.range(0, 6.283), D = r.range(70, 160); trees.push({ x: Math.sin(a) * D, y: -0.3, z: Math.cos(a) * D, s: r.range(0.9, 1.6) }); } m.cyl('#7a5a3a', [0, 1.6, 0], 0.3, 0.45, 3.4, undefined, 7); const L = new Leaves(9); for (const [x, y, z, s] of [[0, 4.9, 0, 2.5], [1.6, 4, 0.6, 1.7], [-1.5, 4.2, -0.5, 1.8]]) L.puff([x, y, z], [s, s * 0.85, s], Math.round(s * 26), 1, '#3f7f2e', '#b0dc5c'); this.tree(m.build(), L.build(), trees); const gr = []; for (let i = 0; i < 6000; i++) { const a = r.range(0, 6.283), D = ARENA.R + 3 + r.next() ** 2 * 40; gr.push({ x: Math.sin(a) * D, y: -0.3, z: Math.cos(a) * D, r: a, s: r.range(0.8, 1.6) }); } this.inst(grassGeo('#6a9c35', '#cbe06a', 0.9), gr, grassMat, false); const st = []; for (const [x, z, R] of ARENA.obs) for (let i = 0; i < R * 16; i++) { const a = r.range(0, 6.283), u = r.range(0, 0.92); st.push({ x: x + Math.sin(a) * R * (1 - u) * 1.01, y: u * R * 1.9, z: z + Math.cos(a) * R * (1 - u) * 1.01, r: r.range(0, 6.28), s: r.range(0.5, 0.9) }); } this.inst(grassGeo('#c08a28', '#ffe58a', 1, 9, 0.6), st, grassMat, false); this.balloons([-60, 60, -60, 60], r);
  }
  tick(q: number) { wind.value = q; this.anim.forEach((f) => f(q)); }
  dispose() { this.env.dispose(); this.sprites.forEach((x) => { x.mesh.geometry.dispose(); x.mesh.dispose(); }); this.geos.forEach((g) => g.dispose()); this.tex.forEach((t) => t.dispose()); this.sun.shadow.map?.dispose(); this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && m !== matte && m !== glow && m !== leafMat && m !== grassMat && !KEEP.has(m as THREE.Material) && !Array.isArray(m)) m.dispose(); }); }
}
function nearest(t: Track, x: number, z: number): [number, number] { let b = 1e9, y = 0; for (let i = 0; i < t.n; i += 3) { const p = t.samples[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < b) { b = q; y = p.y; } } return [Math.sqrt(b), y]; }
void mergeGeometries; void rim;
/** Độ cao mặt đất ngoài đường đua */
function hAt(t: Track, th: Theme, x: number, z: number) { const [d, y] = nearest(t, x, z), k = clamp((d - t.limit - 6) / 60, 0, 1), w = Math.sin(x * 0.043) * Math.cos(z * 0.037); let h = y - 0.35; if (th === 'deo') { h += k * (w * 16 - 12); if (d > t.limit + 6) { const q = h / 2.2, f = Math.floor(q), u = q - f; h = Math.min(y - 0.4, (f + u ** 5) * 2.2); } } else if (th === 'lang') h += k * k * Math.max(0, w + 0.2) * 12; return h; }
import { paint } from './mesher.ts';
import { furMat } from './soft.ts';
const KEEP = new Set<THREE.Material>([paint, furMat]);
