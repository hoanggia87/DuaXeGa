import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Rng } from '../sim/math.ts';
import { shared } from './materials.ts';

/** Đồng hồ gió dùng chung cho cỏ, lá và mặt nước */
export const wind = { value: 0 };
const canvas = (n: number, f: (g: CanvasRenderingContext2D) => void, srgb = true) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

const SWAY = 'vec3 wp=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;\n#ifdef USE_INSTANCING\nwp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\n#endif\n';
function sway(m: THREE.Material, code: string, key: string) { m.onBeforeCompile = (s) => { shared(s); s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY + code); if (m.side === THREE.DoubleSide) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => key; }

const leafTex = canvas(256, (g) => {
  const r = new Rng(17); for (let i = 0; i < 46; i++) { const a = r.range(0, 6.283), d = r.range(0, 88), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, L = r.range(24, 38), v = Math.round(r.range(185, 255)); g.save(); g.translate(x, y); g.rotate(a + r.range(-0.9, 0.9)); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-L * 0.5, 0); g.quadraticCurveTo(0, -L * 0.42, L * 0.6, 0); g.quadraticCurveTo(0, L * 0.42, -L * 0.5, 0); g.fill(); g.strokeStyle = 'rgba(90,90,90,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L * 0.4, 0); g.lineTo(L * 0.5, 0); g.stroke(); g.restore(); }
});
export const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true });
sway(leafMat, 'float sw=uT*1.5+wp.x*.12+wp.z*.09;transformed.x+=sin(sw+position.y*.5)*.035*position.y;transformed.z+=cos(sw*.8+position.x)*.025*position.y;transformed+=normal*sin(uT*3.+position.x*4.+position.z*3.)*.03;', 'leaf');
export const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
sway(grassMat, 'float gw=sin(uT*1.7+wp.x*.16+wp.z*.1)+.5*sin(uT*3.1+wp.x*.4);transformed.x+=gw*.16*position.y*position.y;transformed.z+=gw*.09*position.y*position.y;', 'grass');

/** Tán lá: nhiều thẻ lá nhỏ bọc quanh khối elip, pháp tuyến tròn để ánh sáng mềm */
export class Leaves {
  P: number[] = []; N: number[] = []; U: number[] = []; C: number[] = []; r: Rng;
  constructor(seed = 1) { this.r = new Rng(seed); }
  puff(c: [number, number, number], s: [number, number, number], n: number, size: number, dark: string, light: string) {
    const r = this.r, a = new THREE.Color(dark), b = new THREE.Color(light), col = new THREE.Color(), o = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, f = i * 2.39996, w = Math.sqrt(1 - y * y); o.set(Math.cos(f) * w, y, Math.sin(f) * w); const k = r.range(0.72, 1), px = c[0] + o.x * s[0] * k, py = c[1] + o.y * s[1] * k, pz = c[2] + o.z * s[2] * k;
      q.setFromUnitVectors(Z, v.copy(o).add(new THREE.Vector3(r.range(-0.7, 0.7), r.range(-0.3, 0.8), r.range(-0.7, 0.7))).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Z, r.range(0, 6.28))); const S = size * r.range(0.75, 1.25); col.copy(a).lerp(b, Math.min(1, Math.max(0, 0.5 + y * 0.45 + r.range(-0.2, 0.2))));
      const nx = o.x * 0.8, ny = o.y * 0.8 + 0.35, nz = o.z * 0.8, L = Math.hypot(nx, ny, nz);
      for (const [x, z, u, t] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { v.set(x * S, z * S, 0).applyQuaternion(q); this.P.push(px + v.x, py + v.y, pz + v.z); this.N.push(nx / L, ny / L, nz / L); this.U.push(u, t); this.C.push(col.r, col.g, col.b); }
    } return this;
  }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.U, 2], ['color', this.C, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g; }
}
export function grassGeo(base: string, tip: string, h = 1, blades = 9, spread = 0.75, w = 0.065) {
  const P: number[] = [], N: number[] = [], C: number[] = [], r = new Rng(7), a = new THREE.Color(base), b = new THREE.Color(tip), m = a.clone().lerp(b, 0.55);
  for (let i = 0; i < blades; i++) { const t = r.range(0, 6.283), d = r.range(0, spread), x = Math.cos(t) * d, z = Math.sin(t) * d, f = r.range(0, 6.283), H = h * r.range(0.6, 1.15), W = w * r.range(0.8, 1.3), bx = Math.cos(f) * W, bz = Math.sin(f) * W, l = r.range(0.1, 0.4) * H, lx = -Math.sin(f) * l, lz = Math.cos(f) * l, p = [[x - bx, 0, z - bz, a], [x + bx, 0, z + bz, a], [x + bx * 0.75 + lx * 0.35, H * 0.55, z + bz * 0.75 + lz * 0.35, m], [x - bx * 0.75 + lx * 0.35, H * 0.55, z - bz * 0.75 + lz * 0.35, m], [x + lx, H, z + lz, b]] as [number, number, number, THREE.Color][]; for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { const q = p[k]; P.push(q[0], q[1], q[2]); N.push(0, 1, 0); C.push(q[3].r, q[3].g, q[3].b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}

/** Lông mềm: vẽ nhiều lớp vỏ mỏng xếp chồng, càng ra ngoài càng thưa */
export const SHELLS = [9, 6, 3];
/** Chỉ giữ phần da có lông, bỏ mắt mũi râu; ba mức dày mỏng theo khoảng cách */
export function furry(src: THREE.BufferGeometry) {
  const F = src.attributes.fur, I = src.index!, at = new Map<number, number>(), from: number[] = [], out: number[] = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (!t.some((v) => F.getX(v) > 0)) continue; for (const v of t) { let k = at.get(v); if (k === undefined) { at.set(v, (k = from.length)); from.push(v); } out.push(k); } }
  const A: Record<string, THREE.BufferAttribute> = {}; for (const k of ['position', 'normal', 'color', 'fur']) { const a = src.attributes[k], n = a.itemSize, d = new Float32Array(from.length * n); from.forEach((v, i) => { for (let c = 0; c < n; c++) d[i * n + c] = a.array[v * n + c]; }); A[k] = new THREE.BufferAttribute(d, n); }
  return SHELLS.map((N) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(out); for (const k in A) g.setAttribute(k, A[k]); g.instanceCount = N; g.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N }, (_, i) => (i + 1) / N)), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2); return g; });
}
export const furMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
furMat.onBeforeCompile = (s) => {
  shared(s); s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell;attribute float fur;varying vec3 vO;varying float vS;varying float vF;uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vS=shell;vF=fur;transformed+=normal*fur*shell;transformed.y-=fur*shell*shell*.45;transformed.z-=fur*shell*shell*.35;transformed.x+=sin(uT*7.+position.y*6.)*fur*shell*shell*.12;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying float vS;varying float vF;float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <color_fragment>', '#include <color_fragment>\nif(vF<.004)discard;vec3 fp=vO*36.+vec3(sin(vO.y*23.+vO.z*17.),sin(vO.z*21.+vO.x*19.),sin(vO.x*25.+vO.y*15.))*.8;float rn=hh(floor(fp));float dd=length(fract(fp)-.5);if(dd>.78*(1.-vS*(.45+.55*rn)))discard;diffuseColor.rgb*=mix(.72,1.16,vS)*(.9+.2*rn);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rm=1.-saturate(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.82)*rm*rm*.55;');
}; furMat.customProgramCacheKey = () => 'fur';

/** Hạt mềm luôn quay mặt về camera: lửa, khói, mây */
export class Sprites {
  mesh: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute; col: THREE.InstancedBufferAttribute;
  constructor(max: number, glowing: boolean) {
    const g = new THREE.PlaneGeometry(2, 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ps', this.a); g.setAttribute('pc', this.col);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 ps;attribute vec4 pc;varying vec2 u;varying vec4 c;void main(){u=position.xy;c=pc;vec4 p=viewMatrix*vec4(ps.xyz,1.);c*=${glowing ? 'smoothstep(1.5,7.5,-p.z)' : '1.'};p.xy+=position.xy*ps.w;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 u;varying vec4 c;void main(){float d=length(u);if(d>1.)discard;float a=${glowing ? 'pow(1.-d,1.4)' : 'smoothstep(1.,.25,d)'}*abs(c.a);gl_FragColor=vec4(c.rgb*a,c.a<0.?a*.15:a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 5;
  }
  /** a âm = phát sáng cộng dồn */
  put(i: number, x: number, y: number, z: number, s: number, c: THREE.Color, a: number, k = 1) { this.a.setXYZW(i, x, y, z, s); this.col.setXYZW(i, c.r * k, c.g * k, c.b * k, a); }
  done(n: number) { this.mesh.count = n; this.a.needsUpdate = true; this.col.needsUpdate = true; }
}
/** Hạt không khí từng vùng (cánh hoa, bụi nắng, đom đóm…): GPU tự cuốn quanh camera nên mỗi ô chỉ tốn một lệnh vẽ */
export interface MoteKind { a: string; b: string; n: number; size: number; fall: number; drift: number; sway: number; petal?: boolean; glow?: number }
export function motes(k: MoteKind) {
  const r = new Rng(31), P = new Float32Array(k.n * 3), S = new Float32Array(k.n); for (let i = 0; i < k.n; i++) { P.set([r.range(0, 48), r.range(0, 20), r.range(0, 48)], i * 3); S[i] = r.next(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('sd', new THREE.BufferAttribute(S, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: wind, a: { value: new THREE.Color(k.a) }, b: { value: new THREE.Color(k.b) }, z: { value: k.size }, v: { value: new THREE.Vector3(k.drift, -k.fall, k.sway) }, gl: { value: k.glow ?? 0 }, px: { value: 1 } },
    vertexShader: `attribute float sd;uniform float uT,z,gl,px;uniform vec3 v;uniform vec3 a,b;varying vec4 c;varying float r;void main(){float t=uT*(.7+sd*.6);vec3 B=vec3(48.,20.,48.),p=position+vec3(v.x*t+sin(t*1.3+sd*40.)*v.z,v.y*t,v.x*.4*t+cos(t+sd*70.)*v.z);p=mod(p-cameraPosition,B)-B*.5;float e=max(max(abs(p.x),abs(p.z))/24.,abs(p.y)/10.),d=length(p);vec4 q=viewMatrix*vec4(p+cameraPosition,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(26.*px,z*(.6+sd*.8)*projectionMatrix[1][1]*px/max(.5,-q.z));float k=smoothstep(1.,.75,e)*smoothstep(1.5,4.,d);if(gl>0.)k*=.25+.75*pow(.5+.5*sin(uT*(1.5+sd*2.)+sd*60.),2.);c=vec4(mix(a,b,fract(sd*7.))*(1.+gl),k);r=uT*(1.+sd*3.)+sd*20.;}`,
    fragmentShader: `varying vec4 c;varying float r;void main(){vec2 u=gl_PointCoord*2.-1.;${k.petal ? 'float s=sin(r),q=cos(r);u=mat2(q,-s,s,q)*u;u.y/=.35+.3*abs(sin(r*1.7));float d=length(u);if(d>1.)discard;float a=smoothstep(1.,.8,d);' : 'float d=length(u);if(d>1.)discard;float a=pow(1.-d,1.5);'}gl_FragColor=vec4(c.rgb,c.a*a);}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.onBeforeRender = (rn, _s, _c) => { const t = rn.getCurrentViewport(VP); m.uniforms.px.value = t.w / 2; m.uniformsNeedUpdate = true; }; return o;
}
const VP = new THREE.Vector4();
export const waterNormal = () => canvas(256, (g) => {
  const W = 256, d = g.createImageData(W, W), T = Math.PI * 2 / W, H = (x: number, y: number) => Math.sin((3 * x + 2 * y) * T) + 0.7 * Math.sin((-4 * x + 5 * y) * T + 1) + 0.5 * Math.sin((7 * x + 6 * y) * T + 2.3) + 0.35 * Math.sin((-11 * x + 8 * y) * T + 4) + 0.25 * Math.sin((13 * x - 15 * y) * T);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = 5.5, a = (H(x + 1, y) - H(x - 1, y)) * k, b = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(a, b, 1), i = (y * W + x) * 4; d.data[i] = (-a / l * 0.5 + 0.5) * 255; d.data[i + 1] = (-b / l * 0.5 + 0.5) * 255; d.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
}, false);
export const speckle = (n: number, lo: number, seed = 2) => canvas(256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); const r = new Rng(seed); for (let i = 0; i < n; i++) { const v = Math.round(r.range(lo, 1) * 255); g.fillStyle = `rgba(${v},${v},${Math.round(v * 0.94)},.5)`; const s = r.range(2, 13); g.beginPath(); g.ellipse(r.range(0, 256), r.range(0, 256), s, s * 0.5, r.range(0, 3), 0, 7); g.fill(); } });

export interface Shot { scene: THREE.Scene; cam: THREE.Camera; r: [number, number, number, number]; pre?: () => void }
class Shots extends Pass { list: Shot[] = []; constructor() { super(); this.needsSwap = false; }
  render(rn: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, t: THREE.WebGLRenderTarget) { const W = t.width, H = t.height, ac = rn.autoClear; rn.autoClear = false; t.scissorTest = false; rn.setRenderTarget(t); rn.clear(); /* 3 người: ô thứ tư không vẽ, phải xoá rác */ t.scissorTest = true; for (const s of this.list) { const [x, y, w, h] = s.r, a = [Math.round(x * W), Math.round((1 - y - h) * H), Math.round(w * W), Math.round(h * H)] as const; t.viewport.set(...a); t.scissor.set(...a); rn.setRenderTarget(t); rn.clear(); s.pre?.(); rn.render(s.scene, s.cam); } t.scissorTest = false; t.viewport.set(0, 0, W, H); t.scissor.set(0, 0, W, H); rn.autoClear = ac; } }
/** Một điểm ảnh NaN/vô cực sẽ bị quầng sáng loang trắng cả màn hình, nên lọc trước (so bit vì trình dịch có thể bỏ qua isnan) */
const CLEAN = { uniforms: { tDiffuse: { value: null }, uG: { value: new THREE.Vector3(1, 1, 1) }, uL: { value: new THREE.Vector3() }, uS: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uG,uL;uniform float uS;bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}bool bad3(vec3 c){return bad(c.r)||bad(c.g)||bad(c.b);}
void main(){vec3 c=texture2D(tDiffuse,u).rgb;if(bad3(c)){vec2 p=1.5/vec2(textureSize(tDiffuse,0));c=texture2D(tDiffuse,u+vec2(p.x,0.)).rgb;if(bad3(c))c=texture2D(tDiffuse,u-vec2(p.x,p.y)).rgb;if(bad3(c))c=vec3(.3);}
/* Phân màu riêng từng vùng: sắc nắng, sắc bóng râm, độ rực */ float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,uS))*uG+uL*exp(-l*7.)*l*2.5;gl_FragColor=vec4(clamp(c,0.,24.),1.);}` };
export interface Grade { gain: [number, number, number]; shade: [number, number, number]; sat: number }
export const NEUTRAL: Grade = { gain: [1, 1, 1], shade: [0, 0, 0], sat: 1 };
/** Vẽ mọi ô màn hình vào một khung HDR rồi thêm quầng sáng một lần duy nhất */
export class Post {
  c: EffectComposer; shots = new Shots(); bloom: UnrealBloomPass; clean = new ShaderPass(CLEAN);
  constructor(r: THREE.WebGLRenderer) { this.c = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, samples: 4, resolveDepthBuffer: false }));
    /* Chỉ tấm vẽ cảnh (số 2) cần khử răng cưa và độ sâu; tấm hậu kỳ mà cũng có thì tốn thêm gần 1/4 thời gian vẽ */ this.c.renderTarget1.samples = 0; this.c.renderTarget1.depthBuffer = false; this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.32, 0.55, 1.2); this.c.addPass(this.shots); this.c.addPass(this.clean); this.c.addPass(this.bloom); this.c.addPass(new OutputPass()); }
  size(w: number, h: number, pr: number) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.bloom.setSize((w * pr) / 2, (h * pr) / 2); }
  grade(g: Grade) { const u = this.clean.uniforms; u.uG.value.set(...g.gain); u.uL.value.set(...g.shade); u.uS.value = g.sat; }
  set samples(n: number) { const t = this.c.renderTarget2; if (t.samples !== n) { t.samples = n; t.dispose(); } }
  get samples() { return this.c.renderTarget2.samples; }
  render(l: Shot[]) { this.shots.list = l; this.c.render(); }
}
