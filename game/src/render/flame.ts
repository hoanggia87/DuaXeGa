import * as THREE from 'three';
import { wind } from './soft.ts';

/** Lửa ống xả: khối giọt nước có lõi trắng vàng, viền cam, đuôi nhọn vẫy. Mỗi xe hai ngọn, tất cả một lệnh vẽ */
const drop = (() => { const P: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; P.push(new THREE.Vector2(Math.max(0.0001, (0.62 + 0.38 * Math.sin(Math.min(1, u * 3.4) * 1.57)) * (1 - u ** 1.7)), u)); } return new THREE.LatheGeometry(P, 14).rotateX(-Math.PI / 2); })();
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: wind },
  vertexShader: `attribute float pw;uniform float uT;varying float l,f,p,b;void main(){l=-position.z;p=fract(pw*.5)*2.;b=step(1.,pw*.5);float id=float(gl_InstanceID);vec3 q=position;q.xy*=1.+.1*sin(uT*46.+l*11.+id*2.);q.x+=sin(uT*31.-l*7.+id*1.7)*.32*l*l;q.y+=sin(uT*27.-l*6.+id*2.9)*.26*l*l;q.z*=.9+.14*sin(uT*39.+id*3.1);
    vec4 e=modelViewMatrix*instanceMatrix*vec4(q,1.);vec3 n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*(normal*vec3(1.,1.,.25)));f=abs(dot(n,normalize(-e.xyz)));gl_Position=projectionMatrix*e;}`,
  fragmentShader: `varying float l,f,p,b;void main(){float k=f*(1.12-l);vec3 c=mix(vec3(1.,.2,.03),vec3(1.,.55,.06),smoothstep(.12,.42,k));c=mix(c,vec3(1.,.86,.36),smoothstep(.42,.62,k));c=mix(c,vec3(1.,.98,.86),smoothstep(.68,.86,k));/* xả Nitro: lửa xanh */c=mix(c,mix(vec3(.05,.3,1.),vec3(.75,.97,1.),smoothstep(.2,.7,k)),b);gl_FragColor=vec4(c*(1.15+.7*smoothstep(.55,.9,k)),smoothstep(.02,.34,f)*smoothstep(1.,.62,l)*p);}` });
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), B = new THREE.Matrix4(), A = new THREE.Vector3();
export class Flames {
  g = drop.clone(); mesh: THREE.InstancedMesh; w: number[]; pw: THREE.InstancedBufferAttribute;
  constructor(n: number) { this.w = Array(n).fill(0); this.pw = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 1); this.g.setAttribute('pw', this.pw); this.mesh = new THREE.InstancedMesh(this.g, mat, n * 2); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.count = 0; }
  /** Bùng nhanh, tắt êm. `at` đếm số ngọn đang cháy trong khung này */
  private at = 0; begin() { this.at = 0; }
  kart(i: number, on: boolean, dt: number, root: THREE.Object3D, bike: boolean, nitro = false) {
    const w = (this.w[i] += ((on ? 1 : 0) - this.w[i]) * (1 - Math.exp(-dt * (on ? 16 : 9)))); if (w < 0.04) return; A.set(1, 1, 1); B.compose(root.position, root.quaternion, A);
    for (const s of [-1, 1]) { M.makeTranslation(s * (bike ? 0.16 : 0.37), 0.66, -1.62).multiply(R.makeScale(0.27 * (0.5 + w * 0.5), 0.27 * (0.5 + w * 0.5), (nitro ? 2.6 : 1.75) * w)); M.premultiply(B); this.pw.setX(this.at, Math.min(0.99, w) + (nitro ? 2 : 0)); this.mesh.setMatrixAt(this.at++, M); }
  }
  end() { this.mesh.count = this.at; this.mesh.instanceMatrix.needsUpdate = true; this.pw.needsUpdate = true; }
  dispose() { this.g.dispose(); this.mesh.dispose(); }
}
