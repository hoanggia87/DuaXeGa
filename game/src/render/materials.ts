import * as THREE from 'three';

// ---------- Bóng xe ----------
// Bản đồ bóng của cảnh chỉ tính một lần vì cảnh đứng yên. Xe chạy có tấm bóng riêng: mỗi xe một ô nhỏ
// chụp từ hướng nắng, mọi vật liệu có nhận bóng đều tra thêm tấm này, nên bóng xe đổ đúng lên đường, lề và xe khác.
const HALF = 3.4, CELL = 160, GX = 4, GY = 2, DEEP = 8;
const U = { kV: { value: new THREE.Matrix4() }, kC: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, kT: { value: null as THREE.Texture | null } };
const C = THREE.ShaderChunk;
C.shadowmap_pars_vertex += '\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nuniform mat4 kV; varying vec3 vKS;\n#endif\n';
C.shadowmap_vertex += '\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nvKS = ( kV * worldPosition ).xyz;\n#endif\n';
C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
varying vec3 vKS; uniform vec4 kC[ 8 ]; uniform sampler2D kT;
float kartShade() {
  float lit = 1.;
  for ( int i = 0; i < 8; i ++ ) {
    vec3 d = vKS - kC[ i ].xyz; if ( kC[ i ].w < .5 || max( abs( d.x ), abs( d.y ) ) > ${(HALF * 0.94).toFixed(2)} || d.z < -9. || d.z > 3.5 ) continue;
    vec2 c = vec2( float( i % ${GX} ), float( i / ${GX} ) ), g = vec2( ${GX}., ${GY}. ); float z = max( .004, d.z / ${DEEP}. + .5 + .022 ), s = 0.; /* ô trống = 0, phải luôn nhỏ hơn z */
    /* 9 mẫu có trọng số theo phần lẻ của điểm ảnh: mép bóng mềm liên tục, hết răng cưa */
    vec2 q = ( .5 + d.xy / ${(HALF * 2).toFixed(1)} ) * ${CELL}., b = floor( q ), f = q - b; vec3 wx = vec3( 1. - f.x, 1., f.x ), wy = vec3( 1. - f.y, 1., f.y );
    for ( int y = 0; y < 3; y ++ ) for ( int x = 0; x < 3; x ++ ) s += wx[ x ] * wy[ y ] * step( z, texture2D( kT, ( c + ( b + vec2( x, y ) - .5 ) / ${CELL}. ) / g ).r );
    lit = min( lit, 1. - s / 4. * smoothstep( -9., -4., d.z ) );
  }
  return lit;
}
#endif
`;
{ const a = 'vDirectionalShadowCoord[ i ] ) : 1.0;'; if (!C.lights_fragment_begin.includes(a)) throw new Error('three đổi shader bóng'); C.lights_fragment_begin = C.lights_fragment_begin.replace(a, a + '\n\t\tif ( receiveShadow ) directLight.color *= kartShade();'); }
type Shader = THREE.WebGLProgramParametersWithUniforms;
/** Mọi onBeforeCompile tự viết phải gọi hàm này trước */
export const shared = (s: Shader) => { Object.assign(s.uniforms, U); };
THREE.Material.prototype.onBeforeCompile = shared;

const VERT = `uniform mat4 kV; uniform vec3 c; uniform vec2 cell; varying vec3 r;
void main() { r = ( kV * modelMatrix * vec4( position, 1. ) ).xyz - c; gl_Position = vec4( ( cell + .5 + r.xy / ${(HALF * 2).toFixed(1)} ) / vec2( ${GX}., ${GY}. ) * 2. - 1., -r.z / ${DEEP}., 1. ); }`;
const FRAG = `varying vec3 r; void main() { if ( max( abs( r.x ), abs( r.y ) ) > ${(HALF * 0.98).toFixed(2)} ) discard; gl_FragColor = vec4( r.z / ${DEEP}. + .5, 0., 0., 1. ); }`;
export class KartShadows {
  rt = new THREE.WebGLRenderTarget(CELL * GX, CELL * GY, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  scene = new THREE.Scene(); cam = new THREE.Camera(); list: { src: THREE.Mesh; mesh: THREE.Mesh; roots: THREE.Object3D[] }[] = []; mats: THREE.ShaderMaterial[]; roots: THREE.Object3D[]; p = new THREE.Vector3();
  constructor(roots: THREE.Object3D[], sun: THREE.DirectionalLight) {
    this.roots = roots; this.scene.matrixWorldAutoUpdate = false; const eye = new THREE.Object3D(); eye.position.copy(sun.position); const look = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)); eye.quaternion.setFromRotationMatrix(look); eye.updateMatrixWorld(); U.kV.value.copy(eye.matrixWorld).invert(); U.kT.value = this.rt.texture;
    this.mats = roots.map((root, i) => { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { kV: U.kV, c: { value: new THREE.Vector3() }, cell: { value: new THREE.Vector2(i % GX, Math.floor(i / GX)) } } });
      root.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh || (q.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry || q.userData.noCast) return; const mesh = new THREE.Mesh(q.geometry, m); mesh.matrixAutoUpdate = false; mesh.matrixWorld = q.matrixWorld; mesh.frustumCulled = false; const up: THREE.Object3D[] = []; for (let a: THREE.Object3D | null = q; a && a !== root; a = a.parent) up.push(a); this.list.push({ src: q, mesh, roots: up }); this.scene.add(mesh); }); return m; });
  }
  render(rn: THREE.WebGLRenderer) {
    U.kC.value.forEach((v, i) => { const o = this.roots[i]; if (!o) { v.w = 0; return; } o.updateMatrixWorld(); this.p.copy(o.position); this.p.y += 1.2; this.p.applyMatrix4(U.kV.value); v.set(this.p.x, this.p.y, this.p.z, 1); this.mats[i].uniforms.c.value.copy(this.p); });
    for (const q of this.list) q.mesh.visible = q.roots.every((o) => o.visible); const old = rn.getRenderTarget(); rn.setRenderTarget(this.rt); rn.clear(); rn.render(this.scene, this.cam); rn.setRenderTarget(old);
  }
  dispose() { this.rt.dispose(); this.mats.forEach((m) => m.dispose()); for (const v of U.kC.value) v.w = 0; }
}

// ---------- Chất liệu ----------
export type Kind = 'plain' | 'wood' | 'tile' | 'wall' | 'cloth' | 'metal' | 'glass' | 'stone' | 'rubber' | 'straw' | 'gloss';
const KINDS: Kind[] = ['plain', 'wood', 'tile', 'wall', 'cloth', 'metal', 'glass', 'stone', 'rubber', 'straw', 'gloss'];
export const kindId = (k: Kind) => KINDS.indexOf(k);
const set = (s: string) => new Set(s.split(' ').map((c) => '#' + c));
const GLASS = set('6f8fa8 b8dcec 7a8a9a 5f8fb4 a8d4ec 4f8fb4 76b0cc 6f9fc0 c8e6f4 4f7f8f 9adbd8 7a8fa0 d4e2ea 3a5a78 33475a 22303c'), STONE = set('8b8f94 7e838a c4bba8 cfc6ae 8a7a6a 8f8272 c9ccd0 b8bcc2 e4e7ea cfc8a8'), WALL = set('f2d48a a8d0c4 f0b8a0 e6e2d8 b8c8e8 f6e6b8 eab03c f0bf52 e2a035 f3cc74 d8963a efc766 f2cd70 f6e3b0 f6c85a fff3d2 fff0cf f4f1ea e8dcc0 e8e2d4 fff6e0 b8583c'), TILE = set('8f4630 b8502f c0563a b8452f 6f4a3a a8462f'), STRAW = set('e2b13c d8a433 f0dfa8 f3e2ae b98d45 e0ad3a eac056 c8a45a a8843c');
const hsl = { h: 0, s: 0, l: 0 }, col = new THREE.Color();
/** Đoán chất liệu theo màu: bảng màu của game đủ nhất quán để làm vậy, chỗ nào sai thì đặt Mesher.kind */
export function kindOf(c: string | number): Kind {
  if (typeof c === 'string') { if (GLASS.has(c)) return 'glass'; if (STONE.has(c)) return 'stone'; if (WALL.has(c)) return 'wall'; if (TILE.has(c)) return 'tile'; if (STRAW.has(c)) return 'straw'; }
  col.set(c).getHSL(hsl, THREE.SRGBColorSpace); const h = hsl.h * 360, { s, l } = hsl;
  if (l < 0.21 && s < 0.25) return 'rubber'; if (s < 0.2 && l > 0.42 && l < 0.92 && (h > 180 && h < 260)) return 'metal'; if (h > 14 && h < 40 && s > 0.18 && s < 0.62 && l > 0.15 && l < 0.56) return 'wood'; return 'plain';
}
const NOISE = 'float nh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(nh(i),nh(i+vec3(1,0,0)),f.x),mix(nh(i+vec3(0,1,0)),nh(i+vec3(1,1,0)),f.x),f.y),mix(mix(nh(i+vec3(0,0,1)),nh(i+vec3(1,0,1)),f.x),mix(nh(i+vec3(0,1,1)),nh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
/** Một vật liệu chung cho mọi khối: mỗi đỉnh mang mã chất liệu, shader tự đổi vân và độ bóng nên không tốn thêm lệnh vẽ */
export function rich<T extends THREE.MeshStandardMaterial>(m: T, o: { rim?: number; car?: boolean } = {}): T {
  const k = o.rim ?? 0.35;
  m.onBeforeCompile = (s) => {
    shared(s); s.uniforms.rimC = { value: new THREE.Color('#fff1d8').multiplyScalar(k) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kd;flat varying float vK;varying vec3 vP;varying vec3 vQ;varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kd;vP=position;vQ=normal;\n#ifdef USE_INSTANCING\nvG=1.;\n#else\nvG=0.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 rimC;flat varying float vK;varying vec3 vP;varying vec3 vQ;varying float vG;float kR=-1.,kM=0.;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ int k=int(vK+.5);vec3 q=vP,an=abs(vQ);float px=length(fwidth(q)),near=1.-smoothstep(.03,.16,px),mid=1.-smoothstep(.12,.6,px);vec3 c=diffuseColor.rgb;
if(k==1){ vec3 g=an.y>.7?vec3(2.,1.,14.):vec3(14.,1.1,14.);float n=mid>0.?vn(q*g):.5;c*=mix(1.,.74+.5*n,mid);if(near>0.)c*=mix(1.,.9+.2*vn(q*g*2.7),near);kR=${o.car ? '.42' : '.68'}; }
else if(k==2){ float side=an.x>an.z?q.z:q.x,row=q.y*2.6,f=fract(row),u=fract(side*1.7+.5*mod(floor(row),2.)),d=(u-.5)*2.;float edge=smoothstep(.0,.35,f-.28*d*d);c*=mix(1.,(.62+.45*edge)*(.86+.28*nh(vec3(floor(side*1.7+.5*mod(floor(row),2.)),floor(row),3.))),mid);kR=.6; }
else if(k==3){ float n=mid>0.?vn(q*.9)*.6+vn(q*3.3)*.4:.5;c*=mix(1.,.86+.26*n,mid);kR=.92; }
else if(k==4){ float w=sin(q.x*70.)*sin(q.y*70.+q.z*70.);c*=mix(1.,.95+.1*w,near)*(.86+.2*vn(q*2.2));kR=.96; }
else if(k==5){ kR=.34;kM=.72;c*=1.12; }
else if(k==6){ kR=.12;kM=.35;c*=.92+.16*vn(q*vec3(.5,.18,.5)); }
else if(k==7){ c*=mix(1.,.82+.34*(vn(q*1.4)*.6+vn(q*7.)*.4),mid);kR=.9; }
else if(k==8){ kR=.78; }
else if(k==9){ vec3 g=an.y>.8?vec3(9.,2.,9.):vec3(16.,2.,16.);c*=mix(1.,.72+.52*vn(q*g),mid);kR=.95; }
else if(k==10){ kR=.24; }
c*=mix(vec3(1.),mix(vec3(.55,.56,.66),vec3(1.),smoothstep(-.1,1.3,q.y)),vG);diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(kR>=0.)roughnessFactor=kR;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,kM);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rm=1.-saturate(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*rimC*rm*rm*rm*(.55+.45*normal.y)*2.;');
  };
  const key = `rich${k}${o.car}`; m.customProgramCacheKey = () => key; return m;
}
