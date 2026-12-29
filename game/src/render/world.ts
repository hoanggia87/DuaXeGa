import { cellOf, farOf, lite, split } from './lod.ts';
import * as THREE from 'three';
import { Mesher, matte, glow } from './mesher.ts';
import { Leaves, Sprites, leafMat, grassMat, grassGeo, waterNormal, speckle, wind, motes, NEUTRAL, type Grade, type MoteKind } from './soft.ts';
import { ARENA, type Race } from '../sim/race.ts';
import { Rng, clamp } from '../sim/math.ts';
import type { Track, Theme } from '../sim/track.ts';
import { FD, FW, field, hAt, HEIGHT, nearest, RIVER } from './terrain.ts';
import { ART, artOf, type MapArt } from './maps/index.ts';
import { PLACES } from './places.ts';
import { shared } from './materials.ts';
import { grove } from './nature.ts';
import { TET, trangTri } from './tet.ts';

export interface Look { top: string; mid: string; fog: string; sun: string; sunI: number; sky: string; gnd: string; hemi: number; dir: [number, number, number]; near: number; far: number; ground: string; ground2: string; shoulder: string; road: string; curb: [string, string]; exposure: number }
const LOOKS: Record<string, Look> = {
  saigon: { top: '#2f8fe0', mid: '#cfe9f8', fog: '#cfe3ee', sun: '#fff0d0', sunI: 3.1, sky: '#d6ecff', gnd: '#9a948a', hemi: 1.45, dir: [-80, 130, -70], near: 130, far: 520, ground: '#a9a49a', ground2: '#b8b2a6', shoulder: '#b9b0a2', road: '#5d6068', curb: ['#f5f5f0', '#d8362c'], exposure: 1 },
  benthanh: { top: '#3a95e0', mid: '#ffe7c0', fog: '#f4e2c4', sun: '#ffe9c0', sunI: 3.2, sky: '#fff0d8', gnd: '#b89a78', hemi: 1.9, dir: [70, 130, -60], near: 150, far: 520, ground: '#b9a78c', ground2: '#c6b59a', shoulder: '#c2a47c', road: '#a8957e', curb: ['#f6e7b8', '#2f8f6a'], exposure: 0.98 },
  hoian: { top: '#28306e', mid: '#f2895a', fog: '#9a6a7c', sun: '#ffb27a', sunI: 2.1, sky: '#d8a8d8', gnd: '#a8704a', hemi: 1.7, dir: [-110, 62, 50], near: 90, far: 430, ground: '#8f7f62', ground2: '#a08c68', shoulder: '#9a8468', road: '#7d7068', curb: ['#e9c46a', '#8a4a2e'], exposure: 1.08 },
  mientay: { top: '#2583e0', mid: '#a9dcf2', fog: '#f6e8c4', sun: '#ffe9b0', sunI: 3.2, sky: '#d8eeff', gnd: '#c0a040', hemi: 1.45, dir: [100, 105, 60], near: 120, far: 500, ground: '#f0c040', ground2: '#ffd95e', shoulder: '#8fae48', road: '#b98a5c', curb: ['#e9d3a0', '#a77a4a'], exposure: 1 },
  taybac: { top: '#4a90d8', mid: '#fbeee4', fog: '#e6edf2', sun: '#fff0d8', sunI: 3, sky: '#e2efff', gnd: '#6f8f58', hemi: 1.4, dir: [90, 130, -80], near: 110, far: 440, ground: '#5f9a48', ground2: '#93b850', shoulder: '#8b9a62', road: '#676d75', curb: ['#f5f5f0', '#e08a2e'], exposure: 1 },
  arena: { top: '#3a8fd8', mid: '#ffeeca', fog: '#f7e7c2', sun: '#fff0cc', sunI: 3, sky: '#dff0ff', gnd: '#a89050', hemi: 1.45, dir: [70, 130, 40], near: 120, far: 420, ground: '#d8b45c', ground2: '#e4c878', shoulder: '#d8b45c', road: '#d8b45c', curb: ['#fff', '#d44'], exposure: 1 },
};
export const GRADES: Record<string, Grade> = {
  saigon: { gain: [1.03, 1, 0.98], shade: [-0.02, 0.01, 0.07], sat: 1.03 }, benthanh: { gain: [1.03, 0.99, 0.93], shade: [0.03, 0, 0.05], sat: 1.02 }, hoian: { gain: [1, 0.98, 1.02], shade: [0, 0, 0.12], sat: 0.93 },
  mientay: { gain: [1.03, 1, 0.97], shade: [0, 0.02, 0.05], sat: 1.03 }, taybac: { gain: [0.99, 1.01, 1.04], shade: [-0.02, 0.02, 0.08], sat: 1.02 }, arena: NEUTRAL,
};
const MOTES: Record<string, MoteKind> = {
  saigon: { a: '#ffe27a', b: '#c8dc7a', n: 260, size: 0.13, fall: 0.7, drift: 0.9, sway: 0.7, petal: true }, benthanh: { a: '#ffe9b8', b: '#ffd890', n: 420, size: 0.07, fall: 0.08, drift: 0.25, sway: 0.5, glow: 0.3 }, hoian: { a: '#ffd27a', b: '#ffa860', n: 340, size: 0.13, fall: -0.18, drift: 0.2, sway: 0.9, glow: 2.2 },
  mientay: { a: '#ffe9a0', b: '#fff8e0', n: 420, size: 0.1, fall: 0.12, drift: 1.1, sway: 0.6, petal: true }, taybac: { a: '#ffb8d4', b: '#fff2f6', n: 520, size: 0.15, fall: 0.85, drift: 0.8, sway: 0.9, petal: true }, arena: { a: '#ffe08a', b: '#fff0c0', n: 360, size: 0.09, fall: 0.2, drift: 0.9, sway: 0.7, petal: true },
};
for (const [k, a] of Object.entries(ART)) { LOOKS[k] = a.look; GRADES[k] = a.grade; MOTES[k] = a.motes; HEIGHT[k as Theme] = a.height; }
/** Tô ruộng bậc thang theo độ cao thật của từng điểm ảnh: mặt ruộng vàng/xanh, vách cỏ sẫm, mép bờ sáng */
function paddies(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => { shared(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <color_fragment>', `
    { float q=wP.y/1.3,k=floor(q),u=q-k,plot=floor((wP.x+wP.z*.6+k*17.)/26.),h=fract(sin(k*12.9898+plot*78.233)*43758.5453);
      vec3 gold=vec3(.86,.60,.10),lime=vec3(.42,.62,.12),deep=vec3(.13,.36,.10),c=h<.5?mix(gold,vec3(.95,.74,.22),h*2.):h<.8?lime:mix(lime,gold,.45);
      float zone=smoothstep(-.35,.25,sin(wP.x*.021+1.)*cos(wP.z*.019)+.35),w=fwidth(q); c=mix(c,deep,smoothstep(.62-w,.62+w,u)*.85); c=mix(c,vec3(.62,.78,.24),smoothstep(.93-w,.97,u)*.7);
      c=mix(vColor.rgb,c,zone*step(-13.,wP.y)*smoothstep(58.,44.,wP.y)); diffuseColor.rgb*=c; }`); };
  m.customProgramCacheKey = () => 'paddies';
}
/** Sắc độ loang rộng theo tọa độ thế giới, phá cảm giác nền lát gạch lặp lại */
function macro(m: THREE.MeshStandardMaterial, amt: number, key: string) {
  const old = m.onBeforeCompile, k0 = key + (m.name || ''); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wM;').replace('#include <project_vertex>', '#include <project_vertex>\nwM=(modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wM;float mh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}').replace('#include <roughnessmap_fragment>', `{float n=mn(wM*.045)*.55+mn(wM*.16+7.)*.3+mn(wM*.7)*.15;diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.72,.76,.86),vec3(1.2,1.16,1.06),n),${amt.toFixed(2)});}\n#include <roughnessmap_fragment>`); };
  m.customProgramCacheKey = () => 'macro' + k0 + amt; return m;
}
const MIST = new THREE.Color('#c3d4e4'), CAVE = new THREE.Color('#5a4632');
const canvas = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
/** Mặt đường: ngang = từ mép trái sang mép phải (gồm cả lề), dọc = 8 mét */
function roadTex(theme: Theme, l: Look, half: number, limit: number, more?: MapArt['paintRoad']) {
  const r = new Rng(9), W = 512, H = 512, e = ((limit - half) / (2 * limit)) * W; // toạ độ vẽ; ảnh thật nét gấp đôi, dài 16 mét
  return canvas(W * 2, H * 2, (g) => {
    g.scale(2, 2); g.fillStyle = l.shoulder; g.fillRect(0, 0, W, H); const wrap = (y: number, f: (y: number) => void) => { f(y); f(y - H); f(y + H); };
    // Lề: vỉa hè lát gạch, hoặc cỏ và sỏi ở vùng quê
    for (const x0 of [0, W - e]) { g.save(); g.beginPath(); g.rect(x0, 0, e, H); g.clip();
      if (theme === 'saigon' || theme === 'benthanh') for (let y = 0; y < H; y += 16) for (let x = 0; x < e + 16; x += 16) { const v = r.range(-1, 1); g.fillStyle = v > 0 ? `rgba(255,250,235,${v * 0.2})` : `rgba(70,60,60,${-v * 0.16})`; g.fillRect(x0 + x + 0.7, y + 0.7, 14.6, 14.6); if ((x / 16 + y / 16) % 6 === 0) { g.fillStyle = theme === 'saigon' ? 'rgba(200,90,60,.35)' : 'rgba(60,130,100,.35)'; g.fillRect(x0 + x + 0.7, y + 0.7, 14.6, 14.6); } }
      else if (theme === 'hoian') for (let y = 0; y < H; y += 12) for (let x = -(y % 24) / 2; x < e; x += 24) { const v = r.range(-1, 1); g.fillStyle = v > 0 ? `rgba(255,220,170,${v * 0.24})` : `rgba(60,30,20,${-v * 0.24})`; g.fillRect(x0 + x + 0.6, y + 0.6, 22.8, 10.8); }
      else { for (let i = 0; i < 90; i++) wrap(r.range(0, H), (y) => { g.fillStyle = `rgba(${r.next() < 0.5 ? '150,110,60' : '60,100,30'},.16)`; g.beginPath(); g.ellipse(x0 + r.range(0, e), y, r.range(6, 22), r.range(4, 14), 0, 0, 7); g.fill(); }); for (let i = 0; i < 1500; i++) { const x = x0 + r.range(0, e), y = r.range(0, H), q = r.range(4, 10), v = r.next(); g.strokeStyle = v < 0.4 ? 'rgba(66,106,34,.6)' : v < 0.75 ? 'rgba(190,214,100,.55)' : 'rgba(128,160,62,.6)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r.range(-2, 2), y - q * 0.6, x + r.range(-4, 4), y - q); g.stroke(); } for (let i = 0; i < 34; i++) { const x = x0 + r.range(0, e), y = r.range(4, H - 4); g.fillStyle = ['#fff6da', '#ffd84a', '#ff9ac0'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 1.8, y + Math.sin(k * 1.257) * 1.8, 1.4, 0, 7); g.fill(); } } } g.restore(); }
    g.fillStyle = l.road; g.fillRect(e, 0, W - 2 * e, H); g.save(); g.beginPath(); g.rect(e, 0, W - 2 * e, H); g.clip();
    for (let i = 0; i < 46; i++) { const a = r.next() < 0.5, x = r.range(e, W - e), w = r.range(18, 70), h = r.range(14, 60); wrap(r.range(0, H), (y) => { const q = g.createRadialGradient(x, y, 0, x, y, w); q.addColorStop(0, a ? 'rgba(255,248,230,.075)' : 'rgba(20,16,40,.085)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.save(); g.translate(0, y); g.scale(1, h / w); g.translate(0, -y); g.fillRect(x - w, y - w, w * 2, w * 2); g.restore(); }); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r.next() < 0.5 ? `rgba(255,255,255,${r.range(0.02, 0.09)})` : `rgba(0,0,0,${r.range(0.02, 0.1)})`; const s = r.range(0.8, 3.4); g.fillRect(r.range(0, W), r.range(0, H - s), s, s * r.range(0.6, 1.3)); }
    if (theme === 'saigon' || theme === 'taybac') { // vết vá, vết nứt, vệt lốp
      for (const [x, y, w, h] of [[0.27, 60, 52, 84], [0.7, 330, 66, 58]]) { g.fillStyle = 'rgba(24,22,36,.17)'; g.beginPath(); g.roundRect(W * x, y, w, h, 5); g.fill(); g.strokeStyle = 'rgba(20,18,30,.3)'; g.lineWidth = 1.6; g.stroke(); }
      for (let i = 0; i < 7; i++) { let x = r.range(e + 20, W - e - 20), y = r.range(30, H - 120); g.strokeStyle = 'rgba(18,16,28,.3)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo((x += r.range(-10, 10)), (y += r.range(5, 16))); g.stroke(); }
      for (const x of [0.29, 0.44, 0.57, 0.72]) { const q = g.createLinearGradient(W * x - 13, 0, W * x + 13, 0); q.addColorStop(0, 'rgba(12,10,24,0)'); q.addColorStop(0.5, 'rgba(12,10,24,.15)'); q.addColorStop(1, 'rgba(12,10,24,0)'); g.fillStyle = q; g.fillRect(W * x - 13, 0, 26, H); } }
    const line = (x: number, w: number, k = 0.55) => { for (const y of [0, H / 2]) { g.fillStyle = 'rgba(255,248,225,.9)'; g.fillRect(x - w / 2, y, w, (H / 2) * k); g.fillStyle = 'rgba(90,90,100,.22)'; for (let i = 0; i < 16; i++) g.fillRect(x - w / 2 + r.range(0, w - 1.5), y + r.range(0, (H / 2) * k - 3), r.range(1, 2.5), r.range(1, 4)); } };
    if (theme === 'saigon') { line(W * 0.37, 7); line(W * 0.63, 7); g.fillStyle = 'rgba(255,205,70,.92)'; g.fillRect(W / 2 - 7, 0, 5, H); g.fillRect(W / 2 + 2, 0, 5, H); }
    if (theme === 'benthanh') for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { const q = ((x + y) / 32) % 2, v = r.range(-0.06, 0.06); g.fillStyle = q ? `rgba(255,240,205,${0.34 + v})` : `rgba(120,70,40,${0.2 + v})`; g.beginPath(); g.roundRect(x + 0.9, y + 0.9, 30.2, 30.2, 2.5); g.fill(); g.strokeStyle = 'rgba(255,252,240,.16)'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, 27, 27); }
    if (theme === 'hoian') for (let y = 0; y < H; y += 32) for (let x = -(y % 64) / 2; x < W; x += 34) { g.fillStyle = `rgba(${r.next() < 0.5 ? '235,205,165' : '50,32,26'},${r.range(0.05, 0.22)})`; g.beginPath(); g.roundRect(x + 2, y + 2, 30, 28, 7); g.fill(); }
    if (theme === 'mientay') { for (const x of [0.36, 0.64]) { const q = g.createLinearGradient(W * x - 22, 0, W * x + 22, 0); q.addColorStop(0, 'rgba(96,60,30,0)'); q.addColorStop(0.3, 'rgba(96,60,30,.32)'); q.addColorStop(0.7, 'rgba(96,60,30,.32)'); q.addColorStop(1, 'rgba(96,60,30,0)'); g.fillStyle = q; g.fillRect(W * x - 22, 0, 44, H); } for (let i = 0; i < 260; i++) { const x = r.range(e, W - e), y = r.range(3, H - 3), s = r.range(1.2, 4); g.fillStyle = 'rgba(70,42,22,.35)'; g.beginPath(); g.ellipse(x + 1, y + 1.2, s, s * 0.7, 0, 0, 7); g.fill(); g.fillStyle = ['#d8b48c', '#c0a080', '#a88a70'][i % 3]; g.beginPath(); g.ellipse(x, y, s, s * 0.7, 0, 0, 7); g.fill(); } for (let i = 0; i < 260; i++) { const x = W / 2 + r.range(-26, 26) * r.next(), y = r.range(8, H); g.strokeStyle = i % 2 ? 'rgba(110,140,50,.55)' : 'rgba(170,190,80,.5)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-3, 3), y - r.range(3, 8)); g.stroke(); } }
    if (theme === 'taybac') line(W / 2, 8); more?.(g, W, H, e, new Rng(31)); g.restore();
    // Bụi đọng sát lề rồi tới vạch sơn mép đường
    for (const [x, d] of [[e, 1], [W - e, -1]]) { const q = g.createLinearGradient(x, 0, x + d * 34, 0); q.addColorStop(0, 'rgba(150,120,84,.4)'); q.addColorStop(1, 'rgba(150,120,84,0)'); g.fillStyle = q; g.fillRect(Math.min(x, x + d * 34), 0, 34, H); }
    for (let i = 0; i < 8; i++) { g.fillStyle = l.curb[i % 2]; g.fillRect(e - 9, (i * H) / 8, 18, H / 8); g.fillRect(W - e - 9, (i * H) / 8, 18, H / 8); g.fillStyle = 'rgba(60,40,40,.14)'; for (const x of [e, W - e]) { g.fillRect(x - 9, (i * H) / 8, 18, 1.5); for (let k = 0; k < 5; k++) g.fillRect(x - 9 + r.range(0, 14), (i * H) / 8 + r.range(0, H / 8 - 5), r.range(1, 4), r.range(1, 5)); } }
  });
}
/** Gờ mặt đường tách khỏi màu sơn: trước đây vạch sơn trắng đỏ cũng bị coi là gờ nên lóa nắng */
function roadBump(theme: Theme) {
  const r = new Rng(23), t = canvas(512, 256, (g) => { g.fillStyle = '#888'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 2600; i++) { const v = r.range(90, 175) | 0, s = r.range(1, 4); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r.range(0, 508), r.range(0, 252), s, s); }
    if (theme === 'benthanh') { g.fillStyle = '#444'; for (let i = 0; i < 512; i += 32) g.fillRect(i - 1, 0, 2, 256); for (let i = 0; i < 256; i += 32) g.fillRect(0, i - 1, 512, 2); }
    if (theme === 'hoian') { g.fillStyle = '#3c3c3c'; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 32) for (let x = -(y % 64) / 2; x < 512; x += 34) { const v = r.range(125, 175) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.roundRect(x + 2, y + 2, 30, 28, 7); g.fill(); } }
    if (theme === 'mientay') for (const x of [0.36, 0.64]) { g.fillStyle = 'rgba(50,50,50,.45)'; g.fillRect(512 * x - 14, 0, 28, 256); } }); t.colorSpace = THREE.NoColorSpace; return t;
}
const PATCH = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const contactMat = (() => { const t = canvas(128, 128, (g) => { const d = g.createImageData(128, 128), e = (u: number) => { const k = clamp((1 - Math.abs(u)) / 0.42, 0, 1); return k * k * (3 - 2 * k); }; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; d.data[i] = 28; d.data[i + 1] = 24; d.data[i + 2] = 52; d.data[i + 3] = 150 * e(x / 63.5 - 1) * e(y / 63.5 - 1); } g.putImageData(d, 0, 0); }); return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); })();
export class World {
  group = new THREE.Group(); scene = new THREE.Scene(); look: Look; anim: ((t: number) => void)[] = []; sun: THREE.DirectionalLight; mini: { path: [number, number][]; box: [number, number, number, number] };
  /** Pháo hoa Tết */ phao: THREE.Mesh | null = null;
  geos: THREE.BufferGeometry[] = []; tex: THREE.Texture[] = [];
  env: THREE.WebGLRenderTarget; sprites: Sprites[] = []; hemi!: THREE.HemisphereLight; far: THREE.MeshBasicMaterial[] = []; skyU: { value: number } = { value: 0 }; envI = 0.5;
  /** Theo từng mét đường: mức sương mù và mức tối trong hầm, 0–1 */
  mist: Float32Array; dark: Float32Array; th: Theme | 'arena'; art?: MapArt;
  constructor(race: Race, rn: THREE.WebGLRenderer) {
    const t = race.track, theme = t ? t.def.theme : 'arena', art = (this.art = artOf(theme)); this.floor = theme === 'saigon' ? -0.3 : theme === 'benthanh' ? -0.15 : -99; const l = (this.look = LOOKS[theme]), s = this.scene; this.th = theme; s.add(this.group);
    this.mist = new Float32Array(t?.n ?? 1); this.dark = new Float32Array(t?.n ?? 1); if (t) for (const [a, b] of t.def.fog ?? []) for (let i = 0; i < t.n; i++) this.mist[i] = Math.max(this.mist[i], clamp(Math.min(i / t.n - a, b - i / t.n) * 40, 0, 1));
    s.fog = new THREE.Fog(l.fog, l.near, l.far); s.background = new THREE.Color(l.fog);
    let bx = [-70, 70, -70, 70] as [number, number, number, number];
    if (t) { bx = [1e9, -1e9, 1e9, -1e9]; for (const p of t.samples) bx = [Math.min(bx[0], p.x), Math.max(bx[1], p.x), Math.min(bx[2], p.z), Math.max(bx[3], p.z)]; }
    this.mini = { path: t ? t.samples.filter((_, i) => i % 5 === 0).map((p) => [p.x, p.z]) : [], box: bx };
    const cx = (bx[0] + bx[1]) / 2, cz = (bx[2] + bx[3]) / 2, R = Math.max(bx[1] - bx[0], bx[3] - bx[2]) / 2 + 40;
    s.add((this.hemi = new THREE.HemisphereLight(l.sky, l.gnd, l.hemi * 0.74)));
    const sun = (this.sun = new THREE.DirectionalLight(l.sun, l.sunI)); sun.position.set(cx + l.dir[0], l.dir[1], cz + l.dir[2]).add(new THREE.Vector3(l.dir[0], l.dir[1], l.dir[2])); sun.target.position.set(cx, 0, cz); s.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -R * 1.15; sc.right = R * 1.15; sc.top = R * 1.15; sc.bottom = -R * 1.15; sc.near = 10; sc.far = 700; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.5;
    this.sky(l, cx, cz, art ? !!art.night : theme === 'hoian');
    // Bầu trời chiếu sáng ngược lại mọi vật
    const pm = new THREE.PMREMGenerator(rn), es = new THREE.Scene(); const dome = this.group.children[0] as THREE.Mesh, back = dome.position.clone(); dome.position.set(0, 0, 0); es.add(dome); const gd = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: l.gnd })); gd.position.y = -20; es.add(gd); this.env = pm.fromScene(es, 0.03, 1, 2000); dome.position.copy(back); this.group.add(dome); pm.dispose(); gd.geometry.dispose(); (gd.material as THREE.Material).dispose(); s.environment = this.env.texture; s.environmentIntensity = this.envI = art ? (art.env ?? (art.night ? 0.9 : 0.5)) : theme === 'hoian' || theme === 'benthanh' ? 0.9 : 0.5;
    this.ridges(l, cx, cz, theme);
    if (t) { this.road(t, l); this.ground(t, l, cx, cz, theme as Theme); this.gate(t); this.marks(race); (art?.build ?? PLACES[theme as Theme]!)(this, t, new Rng(77), bx); } else this.arena(l);
    { const o = motes(MOTES[theme]); this.geos.push(o.geometry); s.add(o); }
    if (TET) trangTri(this, t, art ? !!art.night : theme === 'hoian');
    this.chunk();
    this.group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = o.userData.move === true; });
  }
  /** Vật tĩnh dài cả bản đồ (mặt đất, dây đèn, dãy nhà gộp) thì chia ô, mỗi ô chừng 4 nghìn tam giác, ít nhất 60 m */
  chunk() {
    for (const o of [...this.group.children] as THREE.Mesh[]) {
      const g = o.geometry; if (!o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || o.userData.move || !g.index || g.index.count < 6000 || o.material instanceof THREE.ShaderMaterial) continue; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere!.radius < 55) continue;
      const soft = o.material === matte || o.material === glow, far = soft ? lite(g, 0.16) : null; if (far) this.geos.push(far);
      if (!g.boundingBox) g.computeBoundingBox(); const e = g.boundingBox!.getSize(new THREE.Vector3()), size = Math.max(60, Math.sqrt((e.x * e.z * 12000) / g.index.count)), lo = far && split(far, size); o.updateMatrix(); this.group.remove(o);
      for (const [k, q] of split(g, size)) { const p = new THREE.Mesh(q, o.material); p.castShadow = o.castShadow; p.receiveShadow = o.receiveShadow; p.renderOrder = o.renderOrder; p.position.copy(o.position); p.quaternion.copy(o.quaternion); p.scale.copy(o.scale); this.geos.push(q); this.group.add(p); const b = lo?.get(k); if (b) { this.geos.push(b); const s = q.boundingSphere!; this.near.push({ o: p, c: s.center.clone().applyMatrix4(o.matrix), d: 1e6, full: q, lite: b, far: farOf(0.16) + s.radius * 0.6 }); } }
    }
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material = matte, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; this.geos.push(g); this.group.add(o); return o; }
  inst(g: THREE.BufferGeometry, list: { x: number; y: number; z: number; r?: number; s?: number }[], m: THREE.Material = matte, cast = true) {
    if (!list.length) return; // Chia cụm theo ô để máy bỏ qua phần ngoài khung hình
    const cells = new Map<string, typeof list>(); for (const p of list) { const k = `${Math.floor(p.x / 70)},${Math.floor(p.z / 70)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p); }
    const d = new THREE.Object3D(); this.geos.push(g); g.computeBoundingSphere(); const R = g.boundingSphere!.radius, reach = m === grassMat ? 78 : R < 1.3 ? 95 : R < 2.6 ? 135 : R < 4.6 ? 165 : 0, can = (m === matte || m === glow) && g.index && g.index.count > 900; let cut = cellOf(R), low = can ? lite(g, cut) : null; if (can && !low) low = lite(g, (cut *= 1.7)); if (low) this.geos.push(low);
    for (const c of cells.values()) { const o = new THREE.InstancedMesh(g, m, c.length); c.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.y = p.r ?? 0; d.scale.setScalar(p.s ?? 1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); this.group.add(o); if (reach || low) this.near.push({ o, c: o.boundingSphere!.center, d: reach ? reach + o.boundingSphere!.radius : 1e6, full: g, lite: low, far: farOf(cut) + o.boundingSphere!.radius * 0.6 }); }
    if (cast && this.th !== 'taybac' && !this.art?.slope) this.contact(g, list);
  }
  /** Cụm đồ nhỏ và cỏ: xa quá tầm này chỉ còn vài điểm ảnh nên không vẽ */
  near: { o: THREE.Mesh; c: THREE.Vector3; d: number; full: THREE.BufferGeometry; lite: THREE.BufferGeometry | null; far: number }[] = []; /** Mức chi tiết theo cài đặt hình ảnh, 1 là đầy đủ */ detail = 1;
  /** `all`: lần vẽ có tính bóng nên cần đủ mọi vật. `k`: tầm nhìn. `px`: chiều cao ô màn hình tính bằng điểm ảnh */
  cull(p: THREE.Vector3, all: boolean, k = 1, px = 900) { const D = this.detail, L = (px / 450) * D; for (const q of this.near) { const d = (q.c.x - p.x) ** 2 + (q.c.z - p.z) ** 2; q.o.visible = all || d < (q.d * k * D) ** 2; if (q.lite) q.o.geometry = all || d < (q.far * L) ** 2 ? q.full : q.lite; } }
  /** Quầng tối mềm dưới chân nhà, cây, sạp hàng: thiếu nó thì đồ vật trông như đặt hờ. Đất dốc ở Tây Bắc không dùng được tấm phẳng */
  contact(g: THREE.BufferGeometry, list: { x: number; y: number; z: number; r?: number; s?: number }[]) {
    const P = g.attributes.position; let x0 = 9, x1 = -9, z0 = 9, z1 = -9, n = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.7) { n++; x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); } if (!n || (x1 - x0) * (z1 - z0) < 0.12) return;
    const e = Math.min(1.6, 0.5 + Math.max(x1 - x0, z1 - z0) * 0.14), o = new THREE.InstancedMesh(PATCH, contactMat, list.length), d = new THREE.Object3D(), q = new THREE.Vector3(); d.rotation.order = 'YXZ';
    list.forEach((p, i) => { const s = p.s ?? 1, r = p.r ?? 0; q.set((x0 + x1) / 2, 0, (z0 + z1) / 2).multiplyScalar(s).applyAxisAngle(THREE.Object3D.DEFAULT_UP, r); d.position.set(p.x + q.x, Math.max(p.y, this.floor) + 0.05, p.z + q.z); d.rotation.set(0, r, 0); d.scale.set((x1 - x0) * s + e * 2, 1, (z1 - z0) * s + e * 2); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.renderOrder = 1; o.computeBoundingSphere(); this.group.add(o);
  }
  floor = -99;
  sky(l: Look, cx: number, cz: number, night: boolean) {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(l.top) }, b: { value: new THREE.Color(l.mid) }, c: { value: new THREE.Color(l.fog) }, sd: { value: new THREE.Vector3(...l.dir).normalize() }, n: { value: night ? 1 : 0 }, mi: this.skyU, uT: wind },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b,c,sd;uniform float n,mi,uT;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float F(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*N(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=v.y;vec3 k=mix(b,a,smoothstep(.02,.6,y));k=mix(c,k,smoothstep(-.02,.12,y));float s=max(dot(v,sd),0.);if(y>.03){vec2 q=v.xz/(y+.22)*vec2(1.1,2.4)+uT*.004;float w=F(q+F(q*.6)*1.4);w=smoothstep(.5,.86,w)*smoothstep(.03,.3,y);k=mix(k,mix(mix(b,vec3(1.),.75),vec3(1.,.62,.55),n*.75),w*mix(.5,.34,n));}k+=vec3(1.,.9,.7)*(pow(s,900.)*2.+pow(s,40.)*.2+pow(s,7.)*.13*(1.-n*.5));
      if(n>.5&&y>.05){vec2 g=vec2(atan(v.x,v.z)*60.,y*90.);vec2 i=floor(g);float r=h(i);vec2 f=fract(g)-.5;k+=vec3(1.,.95,.8)*step(.965,r)*smoothstep(.28,.0,length(f))*r;k+=vec3(1.,.93,.72)*smoothstep(.9966,.9974,dot(v,normalize(vec3(.4,.42,.8))));}
      gl_FragColor=vec4(mix(k,mix(vec3(.55,.665,.775),vec3(.86,.83,.86),smoothstep(.0,.34,y)*(.45+.55*s)),mi*.9),1.);\n#include <colorspace_fragment>\n}` });
    const o = this.mesh(new THREE.SphereGeometry(900, 32, 20), m, false, false); o.position.set(cx, 0, cz); o.renderOrder = -1;
    if (night) return; const r = new Rng(4), c = new THREE.Color(), hi = new THREE.Color('#ffffff'), lo = new THREE.Color(l.mid).lerp(new THREE.Color('#b9c6dc'), 0.45), S = new Sprites(720, false), sd = new THREE.Vector3(...l.dir).normalize(); let n = 0; (S.mesh.material as THREE.ShaderMaterial).depthTest = true; S.mesh.renderOrder = 0;
    // Mây tích: đáy phẳng ngả xanh, phía có nắng trắng ấm, nhiều chóp cao thấp
    for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283 + r.range(-0.14, 0.14), D = r.range(430, 610), x = cx + Math.sin(a) * D, z = cz + Math.cos(a) * D, y = r.range(85, 205), w = r.range(40, 92), tops = [r.range(-0.6, -0.2), r.range(-0.05, 0.2), r.range(0.3, 0.7)], hs = tops.map(() => r.range(0.5, 1)); for (let k = 0; k < 46; k++) { const u = r.range(-1, 1), lift = Math.max(...tops.map((q, j) => hs[j] * Math.max(0, 1 - ((u - q) / 0.42) ** 2)), 0.12), v = r.next() ** 0.8 * lift, ox = Math.cos(a) * u, oz = -Math.sin(a) * u, lit = 0.5 + 0.5 * (ox * sd.x + oz * sd.z) * 1.1; c.copy(lo).lerp(hi, clamp(v * 1.15 + lit * 0.42, 0, 1)); S.put(n++, x + ox * w, y + v * w * 0.52, z + oz * w, w * r.range(0.11, 0.25) * (1.15 - Math.abs(u) * 0.55), c, 0.62); } } S.done(n); this.sprites.push(S); this.scene.add(S.mesh);
  }
  /** Các lớp núi đồi xa mờ dần theo không khí */
  ridges(l: Look, cx: number, cz: number, th: string) {
    const T: Record<string, [string, number][]> = { saigon: [['#b4cfdd', 46], ['#9fc0cc', 26]], benthanh: [['#d0c4ae', 40], ['#b8ac90', 22]], hoian: [['#7a4f78', 74], ['#5a3a62', 40]], mientay: [['#b9d2d6', 58], ['#a8c48c', 14]], taybac: [['#bccde4', 210], ['#98b6cc', 150], ['#7ba596', 96]], arena: [['#b7d0c0', 55], ['#9cc37c', 28]] };
    (this.art?.ridges ?? T[th]).forEach(([col, H], k) => { const R = 560 - k * 70, N = 160, P: number[] = [], C: number[] = [], I: number[] = [], top = new THREE.Color(col), base = new THREE.Color(l.fog), r = new Rng(k * 9 + 3), f = [r.int(2, 4), r.int(5, 8), r.int(11, 15), r.int(23, 29)], ph = f.map(() => r.range(0, 6)); for (let i = 0; i <= N; i++) { const a = (i / N) * 6.283185; let h = 0.52; f.forEach((q, j) => (h += Math.sin(a * q + ph[j]) * [0.2, 0.17, 0.09, 0.04][j])); h = Math.max(0.12, h) * H; const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; P.push(x, -45, z, x, h * 0.35, z, x, h, z); C.push(base.r, base.g, base.b, base.r, base.g, base.b, top.r, top.g, top.b); if (i < N) for (const o of [0, 1]) { const q = i * 3 + o; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const mt = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true }); this.far.push(mt); this.mesh(g, mt, false, false).renderOrder = -1 + (k + 1) * 0.1; });
  }
  /** Cây = thân + tán lá, dùng chung danh sách vị trí */
  tree(trunk: THREE.BufferGeometry | null, leaves: THREE.BufferGeometry, l: { x: number; y: number; z: number; r?: number; s?: number }[]) { if (trunk) this.inst(trunk, l); this.inst(leaves, l, leafMat); }
  grass(t: Track, n: number, g: THREE.BufferGeometry, from: number, to: number, s = 1, ok: (x: number, z: number) => boolean = () => true) { const r = new Rng(91), out = []; for (let i = 0; i < n; i++) { const S = r.range(0, t.len), d = (t.limit + from + (to - from) * r.next() ** 1.5) * (r.next() < 0.5 ? -1 : 1), p = t.point(S, d); if (nearest(t, p.x, p.z)[0] < t.limit + from * 0.8) continue; const gy = hAt(t, this.th as Theme, p.x, p.z); if ((this.th === 'mientay' && gy < -0.9) || gy < (this.art?.water ?? -99) + 0.15 || !ok(p.x, p.z)) continue; out.push({ x: p.x, y: gy - 0.03, z: p.z, r: r.range(0, 6.28), s: s * r.range(0.7, 1.3) }); } this.inst(g, out, grassMat, false); }
  ribbon(t: Track, d0: number, d1: number, y0: number, y1: number, vLen: number) {
    const P: number[] = [], U: number[] = [], I: number[] = [], n = t.n, reps = Math.round(t.len / vLen);
    for (let i = 0; i <= n; i++) { const p = t.at(i); for (const [d, y, u] of [[d0, y0, 0], [d1, y1, 1]]) { P.push(p.x + p.rx * d, p.y + y, p.z + p.rz * d); U.push(u, (i / n) * reps); } if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  road(t: Track, l: Look) {
    const st0 = this.art?.road ?? t.def.theme, tx = roadTex(st0, l, t.half, t.limit, this.art?.paintRoad), bp = roadBump(st0); bp.repeat.set(1, 2); this.tex.push(tx, bp);
    this.mesh(this.ribbon(t, -t.limit - 0.6, t.limit + 0.6, 0.02, 0.02, 16), macro(new THREE.MeshStandardMaterial({ map: tx, bumpMap: bp, bumpScale: st0 === 'mientay' ? 1.6 : 2.2, roughness: st0 === 'hoian' ? 0.42 : 0.86, side: THREE.DoubleSide }), 0.6, 'road'), false);
    const st = canvas(16, 64, (g) => { g.fillStyle = l.curb[0]; g.fillRect(0, 0, 16, 64); g.fillStyle = l.curb[1]; g.fillRect(0, 0, 16, 32); }); this.tex.push(st);
    if (this.art ? this.art.rail !== false : t.def.theme !== 'mientay') for (const s of [-1, 1]) for (const y of t.def.theme === 'benthanh' ? [0.3] : [0.35, 0.95]) this.mesh(this.ribbon(t, s * (t.limit + 0.35), s * (t.limit + 0.38), y, y + 0.3, 4), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.8 }), false);
  }
  water(col: string, y: number, w: number, d: number, x: number, z: number, sp = 0.04, rep = 14, ns = 0.16) {
    const o = this.mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.waterMat(col, sp, ns, w / rep, d / rep), false); o.position.set(x, y, z); return o;
  }
  /** Mặt nước: hai lớp sóng chạy lệch hướng, chỗ nông sáng hơn, vệt sáng loang theo gió */
  waterMat(col: string, sp: number, ns: number, ru = 1, rv = 1) {
    const n = waterNormal(); n.repeat.set(ru, rv); this.tex.push(n); this.anim.push((q) => n.offset.set(q * sp * 0.6, q * sp)); const m = new THREE.MeshPhysicalMaterial({ color: col, normalMap: n, normalScale: new THREE.Vector2(ns, ns), roughness: 0.14, metalness: 0.05, envMapIntensity: this.th === 'hoian' || this.art?.night ? 1 : 1.35, clearcoat: 0.4 });
    m.onBeforeCompile = (s) => { shared(s); s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wW;').replace('#include <project_vertex>', '#include <project_vertex>\nwW=(modelMatrix*vec4(transformed,1.)).xz;');
      const L = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', N = THREE.ShaderChunk.normal_fragment_maps; if (!N.includes(L)) throw new Error('three đổi shader sóng');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wW;uniform float uT;float wh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{float a=wn(wW*.07+uT*.03),b=wn(wW*vec2(.35,.9)+uT*vec2(.25,.12));diffuseColor.rgb*=mix(.78,1.3,a);diffuseColor.rgb+=vec3(.1,.13,.12)*smoothstep(.72,.9,b)*a;}').replace('#include <normal_fragment_maps>', N.replace(L, L + '\n mapN=normalize(mapN+(texture2D(normalMap,vNormalMapUv*1.73+vec2(uT*.013,-uT*.021)).xyz*2.-1.)*vec3(.8,.8,.5));')); }; m.customProgramCacheKey = () => 'water'; return m;
  }
  ground(t: Track, l: Look, cx: number, cz: number, theme: Theme) {
    const S = 760, art = this.art, N = art ? (art.seg ?? 160) : theme === 'taybac' ? 230 : theme === 'mientay' || theme === 'hoian' ? 190 : 126, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3), a = new THREE.Color(l.ground), b = new THREE.Color(l.ground2), c = new THREE.Color(), hole = new Uint8Array(P.count);
    const steps = ['#5f9a48', '#c8b83e', '#86b84a', '#e6cf5e', '#6fae52'].map((q) => new THREE.Color(q)), rock = new THREE.Color('#7f7a62'), wood = new THREE.Color('#3f7a44');
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) + cx, z = P.getZ(i) + cz, h = hAt(t, theme, x, z); P.setY(i, h); c.copy(a).lerp(b, clamp(0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.cos(z * 0.09), 0, 1));
      if (theme === 'saigon') { const [d, y] = nearest(t, x, z); hole[i] = +(y < -0.2 && d < t.limit + 6); if (x > RIVER[1]) c.lerp(new THREE.Color('#7fb356'), 0.85); }
      if (theme === 'hoian' && Math.abs(z) > 78) c.lerp(new THREE.Color('#6f9a48'), 0.8);
      if (theme === 'mientay') { const f = field(x, z), bund = Math.min(Math.abs(((x + 13) / FW) % 1 - Math.round(((x + 13) / FW) % 1)) * FW, Math.abs(((z + 7) / FD) % 1 - Math.round(((z + 7) / FD) % 1)) * FD); if (f === 1) c.set('#8fae3c').lerp(a, 0.12); if (f === 2) c.set('#7a7448'); if (bund < 2.4 && Math.abs(x + 8) > 14) c.set('#6f9a3c'); if (h < -0.7) c.set('#6d7a3c'); }
      if (theme === 'taybac') { const q = Math.floor(h / 2.6 + 0.02); c.copy(steps[((q % 5) + 5) % 5]).lerp(a, 0.25); const dh = Math.abs(hAt(t, theme, x + 1.6, z) - h) + Math.abs(hAt(t, theme, x, z + 1.6) - h); c.lerp(h < -13 ? rock : wood, clamp(dh * 0.4, 0, 0.85)); if (h > 48) c.lerp(wood, 0.6); }
      art?.paint?.(t, x, z, h, c); C.set([c.r, c.g, c.b], i * 3);
    }
    if (theme === 'saigon') { const I = g.index!, out: number[] = []; for (let i = 0; i < I.count; i += 3) { const q = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (!q.some((v) => hole[v])) out.push(...q); } g.setIndex(out); }
    g.translate(cx, 0, cz); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
    // Miền Tây: từng thửa ruộng có hàng lúa và bờ cỏ
    const sp = theme === 'mientay' ? canvas(512, 512, (k) => { const r = new Rng(12); k.fillStyle = '#fff'; k.fillRect(0, 0, 512, 512); for (const [x, y, w, h] of [[0, 0, 300, 250], [300, 0, 212, 330], [0, 250, 300, 262], [300, 330, 212, 182]]) { const v = r.range(0.86, 1) * 255; k.fillStyle = `rgb(${v},${v * r.range(0.93, 1)},${v * 0.9})`; k.fillRect(x, y, w, h); k.fillStyle = 'rgba(150,95,20,.3)'; for (let i = 6; i < w; i += 9) k.fillRect(x + i, y, 3, h); k.strokeStyle = '#6fa03c'; k.lineWidth = 11; k.strokeRect(x, y, w, h); } }) : speckle(1500, 0.62);
    if (theme === 'mientay') sp.repeat.set(S / 62, S / 62); else sp.repeat.set(70, 70); this.tex.push(sp); const gm = new THREE.MeshStandardMaterial({ vertexColors: true, map: sp, roughness: 1 }); if (theme === 'taybac') paddies(gm); macro(gm, theme === 'mientay' ? 0.6 : 0.95, theme === 'taybac' ? 'pad' : 'gnd'); this.mesh(g, gm, false);
  }
  /** Dải mặt theo đường từ mẫu i0 tới i1; mỗi mép trả về [lệch ngang, độ cao tuyệt đối] */
  strip(t: Track, i0: number, i1: number, e0: (y: number) => [number, number], e1: (y: number) => [number, number], m: THREE.Material, vLen = 4, cast = false) {
    const P: number[] = [], U: number[] = [], I: number[] = []; for (let i = i0; i <= i1; i++) { const p = t.at(i), k = i - i0; for (const [f, u] of [[e0, 0], [e1, 1]] as const) { const [d, y] = f(p.y); P.push(p.x + p.rx * d, y, p.z + p.rz * d); U.push(u, k / vLen); } if (i < i1) { const a = k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return this.mesh(g, m, cast);
  }
  canvasTex(w: number, h: number, f: (g: CanvasRenderingContext2D) => void) { const t = canvas(w, h, f); this.tex.push(t); return t; }
  /** Bảng chữ hai mặt, tự sáng nhẹ */
  board(text: string, w: number, h: number, p: [number, number, number], ry: number, bg: string, fg: string, both = true) {
    const W = Math.min(2048, Math.round((w / h) * 128)), t = this.canvasTex(W, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, W, 128); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, 112); g.fillStyle = fg; g.font = '900 78px "Baloo 2","Arial Rounded MT Bold",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, 70, W - 40); });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }); for (const s of both ? [0, 1] : [0]) { const o = this.mesh(new THREE.PlaneGeometry(w, h), m, false); const a = ry + s * Math.PI; o.position.set(p[0] + Math.sin(a) * 0.13, p[1], p[2] + Math.cos(a) * 0.13); o.rotation.y = a; }
  }
  /** Đặt không khí cho một ô màn hình ngay trước khi vẽ */
  mood(mist: number, dark: number) {
    const l = this.look, f = this.scene.fog as THREE.Fog; f.color.set(l.fog).lerp(MIST, mist).lerp(CAVE, dark); f.near = l.near + (2 - l.near) * mist; f.far = l.far + (74 - l.far) * mist; this.hemi.intensity = l.hemi * 0.74 * (1 - dark * 0.25); this.sun.intensity = l.sunI * (1 - mist * 0.55); this.scene.environmentIntensity = this.envI * (1 - dark * 0.3); this.skyU.value = mist; for (const m of this.far) m.opacity = 1 - mist * 0.62;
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
    const out: { x: number; y: number; z: number; r: number; s: number }[] = []; for (let i = 0; i < n * 6 && out.length < n; i++) { const x = r.range(bx[0] - pad, bx[1] + pad), z = r.range(bx[2] - pad, bx[3] + pad), [d] = nearest(t, x, z); if (d > t.limit + gap && d < max && (this.art?.water === undefined || hAt(t, this.th as Theme, x, z) > this.art.water + 0.15) && out.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > gap * gap * 0.8)) out.push({ x, y: hAt(t, this.th as Theme, x, z), z, r: r.range(0, 6.28), s: r.range(0.8, 1.25) }); } return out;
  }
  along(t: Track, step: number, off: number, side: number[] = [-1, 1], jit = 0, r = new Rng(5)) {
    const out: { x: number; y: number; z: number; r: number; s: number }[] = []; const n = Math.floor(t.len / step);
    for (let i = 0; i < n; i++) for (const s of side) { const S = i * step, q = t.atS(S), o = s * (t.limit + off + r.range(0, jit)), p = t.point(S, o); if (nearest(t, p.x, p.z)[0] < t.limit + off - 1) continue; out.push({ ...p, y: p.y, r: q.h + (s > 0 ? Math.PI / 2 : -Math.PI / 2), s: 1 }); } return out;
  }
  /** Diều sáo lượn trên trời */
  balloons(bx: number[], r: Rng) {
    const cols = ['#e6503c', '#f2b632', '#3aa3d8', '#8e4fb8', '#4cb06a']; for (let i = 0; i < 6; i++) { const m = new Mesher(); m.add(new THREE.ConeGeometry(1, 1, 4), cols[i % 5], { s: [4, 3, 0.3] }, '#fff0c8'); m.add(new THREE.ConeGeometry(1, 1, 4), cols[(i + 2) % 5], { p: [0, -2.4, 0], s: [2.4, 1.8, 0.25], r: [0, 0, Math.PI] }); for (let k = 0; k < 4; k++) m.ball(cols[(i + k) % 5], [Math.sin(k) * 0.4, -4 - k * 1.3, 0], [0.5, 0.35, 0.1]); const o = this.mesh(m.build(), matte, false); o.userData.move = true; const x = r.range(bx[0], bx[1]), z = r.range(bx[2], bx[3]), y = r.range(34, 56); this.anim.push((q) => { o.position.set(x + Math.sin(q * 0.3 + i) * 7, y + Math.sin(q * 0.6 + i * 2) * 2.5, z + Math.cos(q * 0.24 + i) * 7); o.rotation.set(0.5, q * 0.1 + i, Math.sin(q * 0.8 + i) * 0.25); }); }
  }
  /** Dây cờ hoặc đèn vắt ngang đường */
  strings(t: Track, step: number, cols: string[], lit: boolean) {
    const m = new Mesher(), g = new Mesher(), P = new THREE.Vector3(); for (let s = step; s < t.len - 12; s += step) { const p = t.atS(s); if (this.th === 'hoian' && Math.abs(p.z) < 19) continue; const w = t.limit + 0.6; for (const q of [-1, 1]) m.cyl(lit ? '#5a3a34' : '#a5774a', [p.x + p.rx * w * q, p.y + 4, p.z + p.rz * w * q], 0.15, 0.2, 8, undefined, 7); for (let i = 1; i < 10; i++) { const u = i / 5 - 1; P.set(p.x + p.rx * w * u, p.y + 6.4 + u * u * 1.4, p.z + p.rz * w * u); const c = cols[(i + Math.round(s / step)) % cols.length]; if (lit) { g.silk(c, [P.x, P.y, P.z], 0.54); m.cyl('#5a3a34', [P.x, P.y + 0.62, P.z], 0.2, 0.2, 0.12, undefined, 8); } else m.add(new THREE.ConeGeometry(0.5, 1, 3), c, { p: [P.x, P.y, P.z], r: [Math.PI, p.h, 0], s: [1, 1, 0.2] }); } }
    this.mesh(m.build()); if (lit) this.mesh(g.build(), glow, false, false);
  }
  /** Vạt cây xa quây quanh bản đồ, che chỗ mặt đất gặp chân trời */
  grove(t: Track, bx: number[], n: number, dark: string, light: string, ok: (p: { x: number; z: number }) => boolean = () => true, from = 62) { const r = new Rng(63), l = this.scatter(t, r, bx, n, 13, 200).filter((p) => nearest(t, p.x, p.z)[0] > from && ok(p)).map((p) => ({ ...p, y: p.y - 0.4, s: r.range(0.75, 1.5) })); [0, 1, 2].forEach((k) => this.inst(grove(k, dark, light), l.filter((_, i) => i % 3 === k), leafMat, false)); }
  arena(l: Look) {
    const tx = canvas(512, 512, (g) => { g.fillStyle = l.ground; g.fillRect(0, 0, 512, 512); const r = new Rng(6); for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${r.next() < 0.5 ? '255,240,180' : '140,95,30'},.22)`; g.lineWidth = 2; const x = r.range(0, 512), y = r.range(0, 512), a = r.range(0, 3.14); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); g.stroke(); } }); tx.repeat.set(9, 9); this.tex.push(tx);
    this.mesh(new THREE.CircleGeometry(ARENA.R, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 }), false);
    const o = this.mesh(new THREE.CircleGeometry(500, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#86b548', roughness: 1 }), false); o.position.y = -0.3;
    const m = new Mesher(); for (let i = 0; i < 76; i++) { const a = (i / 76) * 6.283; m.add(new THREE.CylinderGeometry(1.2, 1.2, 4.4, 12).rotateZ(Math.PI / 2).rotateY(a), i % 2 ? '#e0ad3a' : '#eac056', { p: [Math.sin(a) * (ARENA.R + 1.3), 1, Math.cos(a) * (ARENA.R + 1.3)] }); }
    for (const [x, z, R] of ARENA.obs) { m.cone('#e2b13c', [x, R * 0.95, z], R, R * 1.9, undefined, 20, '#f9dd78'); m.cyl('#a8782f', [x, R * 1.05, z], 0.15, 0.15, R * 2.3); m.ball('#d8432b', [x, R * 2.25, z], 0.4); } this.mesh(m.build());
    const r = new Rng(21), trees: { x: number; y: number; z: number; s: number }[] = []; for (let i = 0; i < 90; i++) { const a = r.range(0, 6.283), D = r.range(70, 160); trees.push({ x: Math.sin(a) * D, y: -0.3, z: Math.cos(a) * D, s: r.range(0.9, 1.6) }); } m.cyl('#7a5a3a', [0, 1.6, 0], 0.3, 0.45, 3.4, undefined, 7); const L = new Leaves(9); for (const [x, y, z, s] of [[0, 4.9, 0, 2.5], [1.6, 4, 0.6, 1.7], [-1.5, 4.2, -0.5, 1.8]]) L.puff([x, y, z], [s, s * 0.85, s], Math.round(s * 26), 1, '#3f7f2e', '#b0dc5c'); this.tree(m.build(), L.build(), trees); const gr = []; for (let i = 0; i < 6000; i++) { const a = r.range(0, 6.283), D = ARENA.R + 3 + r.next() ** 2 * 40; gr.push({ x: Math.sin(a) * D, y: -0.3, z: Math.cos(a) * D, r: a, s: r.range(0.8, 1.6) }); } this.inst(grassGeo('#6a9c35', '#cbe06a', 0.9), gr, grassMat, false); const st = []; for (const [x, z, R] of ARENA.obs) for (let i = 0; i < R * 16; i++) { const a = r.range(0, 6.283), u = r.range(0, 0.92); st.push({ x: x + Math.sin(a) * R * (1 - u) * 1.01, y: u * R * 1.9, z: z + Math.cos(a) * R * (1 - u) * 1.01, r: r.range(0, 6.28), s: r.range(0.5, 0.9) }); } this.inst(grassGeo('#c08a28', '#ffe58a', 1, 9, 0.6), st, grassMat, false); this.balloons([-60, 60, -60, 60], r);
  }
  tick(q: number) { wind.value = q; this.anim.forEach((f) => f(q)); }
  dispose() { this.env.dispose(); this.sprites.forEach((x) => { x.mesh.geometry.dispose(); x.mesh.dispose(); }); this.geos.forEach((g) => g.dispose()); this.tex.forEach((t) => t.dispose()); this.sun.shadow.map?.dispose(); this.scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); const m = (o as THREE.Mesh).material; if (m && m !== matte && m !== glow && m !== leafMat && m !== grassMat && m !== contactMat && !KEEP.has(m as THREE.Material) && !Array.isArray(m)) m.dispose(); }); }
}
import { paint } from './mesher.ts';
import { furMat } from './soft.ts';
const KEEP = new Set<THREE.Material>([paint, furMat]);
