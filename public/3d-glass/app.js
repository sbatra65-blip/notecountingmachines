
import * as THREE from './vendor/three/three.module.js';
import { OrbitControls } from './vendor/three/addons/controls/OrbitControls.js';
import { TransformControls } from './vendor/three/addons/controls/TransformControls.js';
import { RoundedBoxGeometry } from './vendor/three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from './vendor/three/addons/objects/Reflector.js';
import { EffectComposer } from './vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './vendor/three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from './vendor/three/addons/postprocessing/OutputPass.js';
import { mergeVertices, mergeGeometries } from './vendor/three/addons/utils/BufferGeometryUtils.js';
import { ParametricGeometry } from './vendor/three/addons/geometries/ParametricGeometry.js';
import { ParametricGeometries } from './vendor/three/addons/geometries/ParametricGeometries.js';
import { TextGeometry } from './vendor/three/addons/geometries/TextGeometry.js';
import { FontLoader } from './vendor/three/addons/loaders/FontLoader.js';
import { OBJLoader } from './vendor/three/addons/loaders/OBJLoader.js';
import { STLLoader } from './vendor/three/addons/loaders/STLLoader.js';
import { GLTFLoader } from './vendor/three/addons/loaders/GLTFLoader.js';
import * as CANNON from './vendor/cannon-es.js';

const $ = id => document.getElementById(id);
const canvas = $('c');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
camera.position.set(0.5, 5.2, 12.5);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2.6, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxDistance = 40; controls.minDistance = 2;
controls.autoRotateSpeed = 0.6;
controls.listenToKeyEvents(window);
controls.keyPanSpeed = 18;

// ---------- sky ----------
const skyFrag = `
uniform float uTime; uniform vec3 uZen,uMid,uHor,uCdark,uClit,uSea; uniform float uClouds,uStars,uAurora,uSeaAmt,uPlanet,uMode; varying vec3 vDir;
float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*n3(p); p=p*2.02+vec3(1.7,9.2,3.1); a*=.5; } return v; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 lava(vec3 d){
  float t = uTime*.05; vec3 q = d*1.3;
  float a = fbm(q + vec3(t,-t*.8,t*.5));
  float b = fbm(q*1.2 + vec3(a*1.6, t*1.2, -t));
  float c = fbm(q*.9 + vec3(-t, b*1.4, t*.7));
  vec3 col = mix(uZen, uMid, smoothstep(.35,.65,a));
  col = mix(col, uHor, smoothstep(.42,.68,b));
  return mix(col, uSea, smoothstep(.5,.72,c));
}
vec3 city(vec3 d){
  float y = d.y, t = uTime;
  vec3 col = mix(vec3(.30,.12,.36), vec3(.02,.02,.08), smoothstep(0.,.55,y));
  col += vec3(.9,.35,.55)*.22*exp(-max(y,0.)*9.);
  float az = atan(d.z, d.x);
  for (int L = 0; L < 2; L++) {
    float fl = float(L), k = 70. + fl*50.;
    float id = floor(az*k/6.2831);
    float h = (.025 + .12*pow(h3(vec3(id, fl, 3.)), 2.)) * (1. + fl*.35);
    if (y > 0. && y < h) {
      vec3 bc = mix(vec3(.04,.03,.10), vec3(.12,.08,.22), fl);
      vec2 w = vec2(az*k*6./6.2831, y*280.); vec2 wi = floor(w), wf = fract(w);
      float on = step(.6, h3(vec3(wi, fl + 7.))) * step(.25,wf.x)*step(wf.x,.75)*step(.3,wf.y)*step(wf.y,.7);
      vec3 wc = mix(vec3(1.,.75,.4), vec3(.6,.85,1.), h3(vec3(wi, 2.)));
      col = bc + wc*on*(1. - fl*.45);
      break;
    }
  }
  if (y < 0.) {
    vec2 p = d.xz/max(-y,.01)*2.;
    vec2 g = abs(fract(p) - .5);
    float street = smoothstep(.07,.0,min(g.x,g.y));
    vec2 bi = floor(p*4.);
    float lt = step(.8, h3(vec3(bi,5.))) * smoothstep(.35,.0,length(fract(p*4.)-.5));
    vec3 gc = vec3(.03,.02,.07) + vec3(1.,.6,.3)*street*.55 + mix(vec3(1.,.8,.5), vec3(.5,.8,1.), h3(vec3(bi,9.)))*lt*.8;
    col = mix(vec3(.32,.14,.34), gc, smoothstep(0.,.28,-y));
  }
  vec3 bp = d*5.; vec3 bi3 = floor(bp); vec3 bf = fract(bp) - .5;
  float hb = h3(bi3 + 11.);
  if (hb > .55) {
    vec3 o = (vec3(h3(bi3+1.), h3(bi3+2.), h3(bi3+3.)) - .5)*.4;
    vec3 v = bf - o; float r = length(v - d*dot(v, d));
    float sz = .1 + .16*h3(bi3 + 4.);
    float disc = smoothstep(sz, sz - .025, r), rim = smoothstep(sz - .05, sz, r)*disc;
    vec3 bc2 = mix(mix(vec3(1.,.3,.6), vec3(.3,.8,1.), h3(bi3+5.)), vec3(1.,.75,.35), step(.7, h3(bi3+6.)));
    col += bc2*(disc*.22 + rim*.28)*(.75 + .25*sin(t*.8 + hb*30.))*smoothstep(-.05,.1,y);
  }
  return col;
}
float caus(vec2 uv, float time){
  vec2 p = mod(uv*6.28318, 6.28318) - 250.;
  vec2 i = p; float c = 1., inten = .005;
  for (int n = 0; n < 4; n++) {
    float tt = time*(1. - (3.5/float(n+1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1./length(vec2(p.x/(sin(i.x + tt)/inten), p.y/(cos(i.y + tt)/inten)));
  }
  c /= 4.; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.), 0., 2.);
}
float y_(vec3 d){ return d.y; }
vec3 whiteRoom(vec3 d){
  float y = d.y;
  vec3 col = mix(vec3(.90,.90,.92), vec3(1.), smoothstep(-.15,.55,y));
  return col - vec3(.05)*exp(-abs(y)*18.);
}
vec3 diamonds(vec3 d){
  float az = atan(d.z, d.x), el = asin(clamp(d.y, -1., 1.));
  vec2 p = vec2(az*8./3.14159, el*8./3.14159);
  vec2 q = vec2(p.x + p.y, p.x - p.y);
  vec2 f = abs(fract(q) - .5);
  float alt = mod(floor(q.x) + floor(q.y), 2.);
  vec3 col = mix(vec3(1.,1.,1.), vec3(.90,.88,.97), alt);
  float edge = smoothstep(.47,.5,max(f.x, f.y));
  col = mix(col, vec3(.80,.77,.92), edge*.8);
  return col * mix(.94, 1., smoothstep(-.6,.4,y_(d)));
}
vec3 under(vec3 d){
  float y = d.y, t = uTime*.6;
  vec3 col = mix(vec3(.02,.17,.30), vec3(.05,.42,.55), smoothstep(-.4,.2,y));
  col = mix(col, vec3(.45,.9,.92), smoothstep(.2,.95,y));
  if (y > 0.) col += vec3(.6,1.,1.)*caus(d.xz/y*.8, t)*.45*smoothstep(.1,.7,y);
  vec2 hd = normalize(d.xz + 1e-5);
  float ray = n3(vec3(hd*9., t*.12)) * n3(vec3(hd*23., t*.08 + 3.));
  col += vec3(.6,.95,1.)*pow(ray, 2.)*.7*smoothstep(-.15,.5,y)*(1. - smoothstep(.6,1.,y));
  if (y < 0.) {
    vec2 fp = d.xz/max(-y,.02)*.9;
    float sand = .5 + .5*n3(vec3(fp*3., 0.));
    vec3 sc = mix(vec3(.72,.66,.5), vec3(.92,.86,.66), sand)*.7 + vec3(.6,1.,.95)*caus(fp, t)*.55;
    col = mix(col, sc, smoothstep(0.,.35,-y)*.9);
  }
  float az = atan(d.z, d.x);
  vec2 bu = vec2(az*14., y*14. - uTime*.8); vec2 bi = floor(bu), bf = fract(bu) - .5;
  if (h3(vec3(bi,3.)) > .8) {
    float r = length(bf - vec2((h3(vec3(bi,4.)) - .5)*.5, 0.)), sz = .08 + .12*h3(vec3(bi,5.));
    col += vec3(.8,1.,1.)*(smoothstep(sz, sz-.03, r) - smoothstep(sz-.04, sz-.07, r))*.7*smoothstep(-.3,.2,y);
  }
  return col;
}
void main(){
  vec3 d = normalize(vDir);
  if (uMode > .5) { vec3 sc = uMode < 1.5 ? lava(d) : uMode < 2.5 ? city(d) : uMode < 3.5 ? under(d) : uMode < 4.5 ? whiteRoom(d) : uMode < 5.5 ? diamonds(d) : vec3(0.); gl_FragColor = vec4(lin(sc), 1.); return; }
  float y = d.y; float t = uTime*0.004;
  vec3 zen = uZen, mid = uMid, hor = uHor;
  vec3 sky = mix(hor, mid, smoothstep(.0,.22,y)); sky = mix(sky, zen, smoothstep(.18,.85,y));
  // puffy upper clouds, denser near the horizon
  vec3 q = d*vec3(2.3,5.0,2.3) + vec3(t,0.,t*.5);
  float c = fbm(q), c2 = fbm(q + vec3(0.,.22,0.));
  float low = 1. - smoothstep(.0,.55,y);
  float cov = mix(.64,.40,low);
  float m = smoothstep(cov, cov+.2, c) * smoothstep(-.02,.06,y) * uClouds;
  vec3 sp = d*160.; float sh = h3(floor(sp));
  sky += uStars * step(.965, sh) * smoothstep(.22,.0,length(fract(sp)-.5)) * smoothstep(.0,.25,y) * (.6+.4*sin(uTime*2.+sh*60.));
  float af = fbm(vec3(d.x*1.6, uTime*.03, d.z*1.6));
  float cur = exp(-pow((y - .28 - af*.22)*7.,2.)) * smoothstep(.0,.1,y) * (.5+.8*fbm(vec3(d.xz*9., uTime*.05)));
  sky += uAurora * cur * mix(vec3(.2,1.,.65), vec3(1.,.35,.8), smoothstep(.2,.55,y+af*.2)) * .8;
  float lit = clamp(.62 + (c-c2)*3.2, 0., 1.);
  vec3 cloud = mix(uCdark, uClit, lit);
  cloud = mix(cloud, hor, low*.3);
  if (uPlanet > 0.) {
    vec3 P = normalize(vec3(-.17,.13,-.95));
    vec3 rt = normalize(cross(P, vec3(0.,1.,0.))), vu = cross(rt, P);
    float z = dot(d, P);
    if (z > 0.) {
      vec2 q = vec2(dot(d, rt), dot(d, vu)) / z / .13;
      float ca = cos(.38), sa = sin(.38);
      vec2 qr = vec2(ca*q.x - sa*q.y, sa*q.x + ca*q.y);
      float rr = length(vec2(qr.x, qr.y/.26));
      float ring = smoothstep(1.32,1.38,rr) * (1. - smoothstep(2.22,2.32,rr));
      ring *= clamp(.55 + .3*sin(rr*40.) + .35*(n3(vec3(rr*24.,1.,1.)) - .5), 0., 1.);
      ring *= 1. - .7*smoothstep(1.86,1.9,rr)*(1. - smoothstep(1.94,1.98,rr));
      vec3 rc = mix(vec3(1.,.84,.92), vec3(.82,.80,1.), smoothstep(1.4,2.2,rr));
      float pr = length(q);
      vec3 c0 = sky + vec3(1.,.8,.95)*.14*exp(-max(pr-1.,0.)*2.5)*step(1.,pr);
      if (qr.y > 0.) c0 = mix(c0, rc, ring*.9);
      if (pr < 1.) {
        vec3 n = vec3(q, sqrt(1. - pr*pr));
        float band = sin(q.y*8. + fbm(vec3(q*2.2, 2.))*3.2);
        vec3 pc = mix(vec3(1.,.70,.84), vec3(.76,.72,1.), band*.5+.5);
        pc = mix(pc, vec3(1.,.92,.82), smoothstep(.55,1.,sin(q.y*21.+1.))*.4);
        float dif = clamp(dot(n, normalize(vec3(-.45,.5,.75))), 0., 1.);
        float shadow = 1. - .35*smoothstep(.1,.0,abs(qr.y + .12)) * step(0., -qr.y + .2);
        pc *= (.42 + .72*dif) * shadow;
        pc += vec3(1.,.82,.95) * pow(1. - n.z, 3.) * .55;
        c0 = mix(c0, pc, smoothstep(1., .985, pr));
      }
      if (qr.y <= 0.) c0 = mix(c0, rc, ring*.9);
      sky = mix(sky, c0, uPlanet);
    }
  }
  vec3 up = mix(sky, cloud, m);
  // cloud sea below with gaps of ocean blue
  float ny = max(-y, .015);
  vec2 p = d.xz/ny*.55 + vec2(t*6., t*3.);
  float s = fbm(vec3(p*.9, 1.3)), s2 = fbm(vec3(p*.9 + vec2(.06,.06), 1.3));
  float gap = smoothstep(.33,.43,s);
  float slit = clamp(.6 + (s - s2)*3.5, 0., 1.);
  vec3 sea = mix(uSea, mix(uCdark, uClit, slit), gap*uClouds);
  sea = mix(sea, mix(hor, mid*.55, smoothstep(.0,.7,-y)), 1. - uSeaAmt);
  sea = mix(sea, hor, 1. - smoothstep(.0,.32,-y));
  vec3 col = mix(sea, up, smoothstep(-.02,.02,y));
  col += hor*.15*exp(-abs(y)*14.);
  gl_FragColor = vec4(lin(col), 1.);
}`;
const skyVert = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const THEMES = {
  'Aurora night': { zen: [.02,.03,.10], mid: [.06,.07,.20], hor: [.22,.15,.38], cd: [.09,.09,.20], cl: [.34,.32,.55], sea: [.03,.07,.18], clouds: .65, stars: 1.4, aurora: 1, seaAmt: 1, envInt: 1.5, lights: [[0x3dffb0, 5, -18, 16, -22, 8], [0xff5ec8, 5, 22, 12, -12, 7], [0x8fa4ff, 2.5, 0, -22, 20, 10], [0xffffff, 4, -20, 26, 20, 3]], floor: 0xb9b2ff, css: 'linear-gradient(#060a22,#16245a 45%,#3be3a6 62%,#ff5ec8)' },
  'Studio': { zen: [.07,.06,.11], mid: [.15,.13,.21], hor: [.33,.28,.42], cd: [0,0,0], cl: [0,0,0], sea: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, envInt: 1.4, lights: [[0xffffff, 7, -20, 18, 16, 7], [0xffd6ec, 5, 22, 10, -18, 5], [0xffffff, 3, 0, 32, 0, 9], [0xb9a6ff, 1.6, 18, -10, 18, 8]], floor: 0xd8d0ff, css: 'radial-gradient(circle at 50% 70%,#55487a,#120e1e 75%)' },
  'Lava lamp': { mode: 1, zen: [.30,.10,.64], mid: [1,.30,.62], hor: [1,.62,.26], sea: [.20,.72,1], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: .45, animEnv: true, lights: [[0xffffff, 5, -20, 28, 18, 3], [0xffc2e0, 2.5, 22, 8, -16, 5]], floor: 0xffffff, css: 'radial-gradient(circle at 30% 35%,#ff5aa0,transparent 45%),radial-gradient(circle at 72% 68%,#38b8ff,transparent 50%),radial-gradient(circle at 70% 25%,#ffa040,transparent 40%),#4a1aa0' },
  'City night': { mode: 2, zen: [0,0,0], mid: [0,0,0], hor: [0,0,0], sea: [0,0,0], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: .35, envInt: 1.5, lights: [[0xff3d9a, 7, -26, 6, -8, 6], [0x3dd6ff, 7, 26, 7, -4, 6], [0xffa64d, 3, 0, -30, 6, 16], [0xffffff, 3.5, -10, 28, 22, 3], [0xb06bff, 3, 0, 10, -30, 6]], floor: 0xc8b8ff, css: 'radial-gradient(circle at 25% 30%,#ff5c9a 0 7%,transparent 8%),radial-gradient(circle at 70% 38%,#5ccfff 0 9%,transparent 10%),radial-gradient(circle at 52% 22%,#ffc061 0 5%,transparent 6%),linear-gradient(#070818 35%,#3a1844 62%,#ffb25a 64%,#120a1e 68%)' },
  'Underwater': { mode: 3, zen: [0,0,0], mid: [0,0,0], hor: [0,0,0], sea: [0,0,0], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: 0, fog: [0x1d7891, 0.03], animEnv: true, envInt: 1.4, lights: [[0xb8fbff, 6, 0, 34, 0, 16], [0xffffff, 4, -16, 26, 14, 4], [0x5ce0d0, 2, 0, -24, 0, 14]], floor: 0xbff4ff, css: 'radial-gradient(ellipse 30% 60% at 40% 0,rgba(220,255,255,.7),transparent),linear-gradient(#7fe3ea,#1d7d99 55%,#d9c99a)' },
  'White': { mode: 4, zen: [0,0,0], mid: [0,0,0], hor: [0,0,0], sea: [0,0,0], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: 0, envInt: 1.1, lights: [[0xffffff, 5, -20, 22, 16, 6], [0xffffff, 3, 22, 14, -14, 5], [0x000000, 0, 0, 2, -32, 13], [0x000000, 0, 32, -4, 6, 9], [0x000000, 0, -30, 6, -6, 7]], floor: 0xffffff, css: 'linear-gradient(#ffffff,#e8e8ee)' },
  'Diamonds': { mode: 5, zen: [0,0,0], mid: [0,0,0], hor: [0,0,0], sea: [0,0,0], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: 0, envInt: 1.1, lights: [[0xffffff, 5, -20, 24, 16, 5], [0xe6dcff, 2.5, 22, 12, -16, 5], [0x2a2340, 1, 0, 0, -32, 9]], floor: 0xf1ecff, css: 'repeating-conic-gradient(from 45deg,#ffffff 0 25%,#e2daf7 0 50%) 0 0/14px 14px' },
  'Prism void': { mode: 6, zen: [0,0,0], mid: [0,0,0], hor: [0,0,0], sea: [0,0,0], cd: [0,0,0], cl: [0,0,0], clouds: 0, stars: 0, aurora: 0, seaAmt: 0, grid: 0, envMix: 1, bloom: 0.08, envInt: 1.2, envBlur: 0.09, lights: [[0xffffff, 8, 24.4, 6, 8.9, 9, 20, 1], [0x2a55ff, 4.5, 11.0, 2, 23.6, 9, 20, 1], [0xffffff, 6, -8.9, -3, 24.4, 9, 20, 1], [0xffa98a, 2.5, -23.6, 8, 11.0, 9, 20, 1], [0xffffff, 7, -24.4, 0, -8.9, 9, 20, 1], [0x6a55ff, 4, -11.0, -5, -23.6, 9, 20, 1], [0xffffff, 6, 8.9, 4, -24.4, 9, 20, 1], [0x5fd0ff, 3.5, 23.6, 1, -11.0, 9, 20, 1], [0xffffff, 4, 0, 28, 0, 16, 1, 10]], floor: 0x9aa4ff, css: 'linear-gradient(90deg,#000 20%,#1f4dff 24%,#000 28%,#000 48%,#ff2bd6 52%,#000 56%,#000 72%,#2ee6ff 76%,#000 80%)' },
  'Mint dream': { zen: [.50,.84,.86], mid: [.85,.95,.90], hor: [1,.95,.84], cd: [.68,.84,.84], cl: [1,1,.97], sea: [.42,.84,.78], clouds: 1, stars: 0, aurora: 0, seaAmt: 1, floor: 0xe6fff6, css: 'linear-gradient(#7fd6db,#dcf3e6 55%,#fff1d6)' },
};
const skyMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uZen: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uCdark: { value: new THREE.Vector3() }, uClit: { value: new THREE.Vector3() }, uSea: { value: new THREE.Vector3() }, uClouds: { value: 1 }, uPlanet: { value: 0 }, uMode: { value: 0 }, uStars: { value: 0 }, uAurora: { value: 0 }, uSeaAmt: { value: 1 } }, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, toneMapped: true });
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), skyMat);
sky.renderOrder = -10;
scene.add(sky);

// environment map from the same sky (reflections + refraction lighting)
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), skyMat));
const envLights = new THREE.Group(); envScene.add(envLights);
// [colour, intensity, x, y, z, size]: bright shapes baked into the reflections, acting as the background's light sources
const DEFAULT_LIGHTS = [[0xfff2f6, 6, -20, 30, 18, 3], [0xcdbbff, 2, 25, 12, -20, 4]];
function setEnvLights(list) {
  for (const m of [...envLights.children]) { envLights.remove(m); m.geometry.dispose(); m.material.dispose(); }
  for (const [c, i, x, y, z, r, sy, sz] of (list || DEFAULT_LIGHTS)) {
    const geo = sy ? new THREE.BoxGeometry(r, sy, sz) : new THREE.SphereGeometry(r, 24, 16);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }));
    m.position.set(x, y, z); m.lookAt(0, y, 0); envLights.add(m);
  }
}
let envRT = null, panoTex = null, curTheme = null, envT = 0;
function regenEnv() { const old = envRT; envRT = pmrem.fromScene(envScene, curTheme?.envBlur ?? 0.02, 0.1, 100); scene.environment = envRT.texture; if (old) old.dispose(); }
function setTheme(name) {
  const T = THEMES[name], u = skyMat.uniforms;
  u.uZen.value.fromArray(T.zen); u.uMid.value.fromArray(T.mid); u.uHor.value.fromArray(T.hor);
  u.uCdark.value.fromArray(T.cd); u.uClit.value.fromArray(T.cl); u.uSea.value.fromArray(T.sea);
  u.uClouds.value = T.clouds; u.uStars.value = T.stars; u.uAurora.value = T.aurora; u.uSeaAmt.value = T.seaAmt; u.uPlanet.value = T.planet || 0; u.uMode.value = T.mode || 0;
  curTheme = T;
  if (window.skyGlass) window.skyGlass.uEnvMix.value = T.envMix ?? 0;
  if (window.skyBloom) window.skyBloom.strength = T.bloom ?? 0.28;
  setEnvLights(T.lights);
  scene.environmentIntensity = T.envInt ?? 1.15;
  scene.fog = T.fog ? new THREE.FogExp2(T.fog[0], T.fog[1]) : null;
  if (window.skyFloor) window.skyFloor.material.uniforms.uGrid.value = window.skyGrid ? 0.12 : 0;
  sky.visible = true; scene.background = null;
  if (panoTex) { panoTex.dispose(); panoTex = null; }
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, T.envBlur ?? 0.02, 0.1, 100);
  scene.environment = envRT.texture;
  if (window.skyFloor) window.skyFloor.material.uniforms.color.value.set(T.floor);
}
const DEFAULT_THEME = 'Prism void';
setTheme(DEFAULT_THEME);
scene.environmentIntensity = 1.15;

// ---------- mirror floor with grid ----------
const FloorShader = {
  name: 'FloorShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uReflect: { value: 1 }, uGrid: { value: 1 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vPos;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){ vUv = textureMatrix*vec4(position,1.); vPos = position.xy;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uReflect, uGrid; varying vec4 vUv; varying vec2 vPos;
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      vec4 base = texture2DProj(tDiffuse, vUv);
      float r = length(vPos);
      float fade = 1. - smoothstep(5., 21., r);
      vec2 g = abs(fract(vPos - .5) - .5) / fwidth(vPos);
      float line = 1. - min(min(g.x, g.y), 1.);
      vec3 c = mix(vec3(1.), base.rgb*color, uReflect);
      float a = uReflect*.42*fade;
      c = mix(c, vec3(1.), line*.9*uGrid);
      a = max(a, line*.7*fade*uGrid);
      a = max(a, .05*fade);
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};
const floor = new Reflector(new THREE.PlaneGeometry(60, 60), {
  shader: FloorShader, color: 0xf3ecff, clipBias: 0.003,
  textureWidth: innerWidth * DPR * 0.5, textureHeight: innerHeight * DPR * 0.5
});
floor.material.transparent = true;
floor.material.uniforms.color.value.set(THEMES[DEFAULT_THEME].floor);
window.skyFloor = floor;
floor.material.uniforms.uGrid.value = 0;
floor.material.depthWrite = false;
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const floorRender = floor.onBeforeRender;
floor.onBeforeRender = (...a) => { if (state.mirror) floorRender.apply(floor, a); };

// ---------- post-processing ----------
const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.55, 0.88);
window.skyBloom = bloom; bloom.strength = curTheme?.bloom ?? 0.28;
composer.addPass(bloom);
const caPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.012 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv;
    void main(){ vec2 d = vUv - .5; vec2 o = d*amount*length(d)*2.;
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(texture2D(tDiffuse, vUv + o).r, c.g, texture2D(tDiffuse, vUv - o).b, c.a); }`
});
composer.addPass(caPass);
composer.addPass(new OutputPass());

// ---------- materials ----------
const PRESETS = {
  'Liquid':  { color: '#ffffff', transmission: 1, thickness: 1.2, roughness: 0.03, ior: 1.33, dispersion: 7, iridescence: 0, metalness: 0, density: 0.05 },
  'Candy':   { color: '#ff3d97', transmission: 1, thickness: 1.6, roughness: 0.06, ior: 1.42, dispersion: 4, iridescence: 0.15, metalness: 0, density: 0.75 },
  'Bubble':  { color: '#ffffff', transmission: 1, thickness: 0.08, roughness: 0, ior: 1.12, dispersion: 1.5, iridescence: 1, metalness: 0, density: 0 },
  'Peach':   { color: '#ff9a52', transmission: 1, thickness: 1.8, roughness: 0.1, ior: 1.45, dispersion: 3, iridescence: 0.1, metalness: 0, density: 0.6 },
  'Aqua':    { color: '#3fc6ff', transmission: 1, thickness: 1.5, roughness: 0.04, ior: 1.33, dispersion: 5, iridescence: 0.3, metalness: 0, density: 0.55 },
  'Grape':   { color: '#8a5cff', transmission: 1, thickness: 1.4, roughness: 0.05, ior: 1.5, dispersion: 6, iridescence: 0.35, metalness: 0, density: 0.7 },
  'Frosted': { color: '#f4ecff', transmission: 1, thickness: 1.2, roughness: 0.42, ior: 1.5, dispersion: 2, iridescence: 0.1, metalness: 0, density: 0.1 },
  'Holo':    { color: '#efe2ff', transmission: 0, thickness: 0.5, roughness: 0.08, ior: 1.5, dispersion: 0, iridescence: 0.95, metalness: 1, density: 0 },
  'Prism':   { color: '#ffffff', transmission: 1, thickness: 2.2, roughness: 0.03, ior: 1.8, dispersion: 12, iridescence: 0.4, metalness: 0, density: 0 },
  'Neon':    { color: '#ff3d9a', transmission: 1, thickness: 1.2, roughness: 0.05, ior: 1.45, dispersion: 4, iridescence: 0.1, metalness: 0, density: 0.35, glow: 0.75 },
  'Glow':    { color: '#4fe6ff', transmission: 1, thickness: 1.2, roughness: 0.05, ior: 1.45, dispersion: 4, iridescence: 0.2, metalness: 0, density: 0.3, glow: 0.7 },
};
const SWATCH_CSS = {
  Liquid: 'radial-gradient(circle at 30% 28%,#fff 0 14%,#e6f1ff 35%,#b9c8ff 70%,#ffd4ea)',
  Candy: 'radial-gradient(circle at 30% 28%,#fff 0 12%,#ff9ccb 35%,#ff3d97 70%,#c01868)',
  Bubble: 'radial-gradient(circle at 30% 28%,#fff 0 12%,rgba(255,255,255,.4) 40%,#b8f0ff 62%,#ffb3e6 80%,#fff2a8)',
  Peach: 'radial-gradient(circle at 30% 28%,#fff 0 12%,#ffd0a8 35%,#ff9a52 70%,#e0652a)',
  Aqua: 'radial-gradient(circle at 30% 28%,#fff 0 12%,#a8e8ff 35%,#3fc6ff 70%,#1c7fc4)',
  Grape: 'radial-gradient(circle at 30% 28%,#fff 0 12%,#c9b1ff 35%,#8a5cff 70%,#5a2fd0)',
  Frosted: 'radial-gradient(circle at 30% 28%,#fdfbff 0 25%,#e8def8 60%,#cbbde6)',
  Holo: 'conic-gradient(from 40deg,#ffc6e9,#c7d7ff,#b8fff0,#fff3b0,#ffc6e9)',
  Prism: 'radial-gradient(circle at 38% 34%,#fff 0 8%,transparent 20%),conic-gradient(from 200deg,#1f4dff,#2ee6ff,#fff,#ff2bd6,#6a3dff,#1f4dff);box-shadow:inset 0 0 0 6px #000',
  Neon: 'radial-gradient(circle at 40% 38%,#fff 0 10%,#ffb0d6 28%,#ff3d9a 60%,#ff3d9a);box-shadow:0 0 14px 3px rgba(255,61,154,.7)',
  Glow: 'radial-gradient(circle at 40% 38%,#fff 0 10%,#b8f6ff 28%,#4fe6ff 60%,#4fe6ff);box-shadow:0 0 14px 3px rgba(79,230,255,.7)'
};
Object.entries(PRESETS).forEach(([k, p]) => { p.glow ??= 0; p.name = k; });
let params = { ...PRESETS.Liquid };
let presetName = 'Liquid';
const WHITE = new THREE.Color(1, 1, 1);

// Original soft glass everywhere. On backgrounds with envMix (Prism void) the glass also refracts the
// surrounding lights through its body, so it fills with soft bent colour instead of thin outline reflections.
const glassShared = { uEnvMix: { value: curTheme?.envMix ?? 0 } };
window.skyGlass = glassShared;
function applyParams(m, p) {
  const tint = new THREE.Color(p.color), g = m.userData.g;
  m.color.copy(WHITE).lerp(tint, p.metalness > 0.5 ? 1 : 0.3 + p.density * 0.35);
  m.attenuationColor.copy(tint);
  m.attenuationDistance = p.density > 0.001 ? 1.4 / p.density : Infinity;
  m.transmission = p.transmission;
  m.thickness = p.thickness;
  m.roughness = p.roughness;
  m.ior = p.ior;
  m.dispersion = p.dispersion;
  m.iridescence = p.iridescence;
  m.metalness = p.metalness;
  g.uGlass.value = p.metalness > 0.5 ? 0 : p.transmission;
  g.uIor.value = p.ior; g.uThick.value = p.thickness; g.uDisp.value = p.dispersion; g.uRough.value = p.roughness;
  g.uTint.value.copy(WHITE).lerp(tint, Math.min(1, 0.15 + p.density * 1.1));
  m.emissive.set(p.color);
  m.emissiveIntensity = (p.glow || 0) * 2.2;
  m.needsUpdate = true;
}
function makeMaterial(p) {
  const m = new THREE.MeshPhysicalMaterial({
    side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1,
    iridescenceIOR: 1.3, iridescenceThicknessRange: [120, 720], envMapIntensity: 1.25
  });
  m.userData.g = { uGlass: { value: 1 }, uIor: { value: 1.5 }, uThick: { value: 1 }, uDisp: { value: 0 }, uRough: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, glassShared, m.userData.g);
    sh.fragmentShader = 'uniform float uGlass, uIor, uThick, uDisp, uRough, uEnvMix; uniform vec3 uTint;\n' +
      sh.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef ENVMAP_TYPE_CUBE_UV
      if (uGlass * uEnvMix > 0.0 && gl_FrontFacing) {
        vec3 vd = normalize(vViewPosition), nn = normalize(normal);
        float f = 1.0 - clamp(abs(dot(nn, vd)), 0.0, 1.0);
        vec3 I = -vd, bend = nn * (0.5 + uThick * 0.3);
        float er = max(uRough, 0.12), d = 0.22 + uDisp * 0.03;
        vec3 rg = refract(I, nn, 1.0 / uIor);
        vec3 dR = envMapRotation * inverseTransformDirection(normalize(rg - bend * (1.0 - d)), viewMatrix);
        vec3 dG = envMapRotation * inverseTransformDirection(normalize(rg - bend), viewMatrix);
        vec3 dB = envMapRotation * inverseTransformDirection(normalize(rg - bend * (1.0 + d)), viewMatrix);
        vec3 envR = vec3(textureCubeUV(envMap, dR, er).r, textureCubeUV(envMap, dG, er).g, textureCubeUV(envMap, dB, er).b) * envMapIntensity;
        float F = 0.04 + 0.96 * pow(f, 5.0);
        outgoingLight += envR * uTint * (1.0 - F) * uGlass * uEnvMix * 0.75;
      }
      #endif
      #include <opaque_fragment>`);
  };
  applyParams(m, p);
  return m;
}

// ---------- geometry ----------
function tubeGeometry(points, R, radial = 28) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  curve.arcLengthDivisions = Math.max(200, points.length * 10);
  const L = curve.getLength();
  const cap = Math.min(R, L / 2), steps = 9;
  const rings = [];
  for (let i = 0; i <= steps; i++) { const a = i / steps * Math.PI / 2; rings.push({ s: cap * (1 - Math.cos(a)), r: R * Math.sin(a), sa: Math.sin(a), ax: -Math.cos(a) }); }
  const midLen = L - 2 * cap;
  const mid = Math.min(900, Math.max(1, Math.ceil(midLen / (R * 0.45))));
  for (let j = 1; j < mid; j++) rings.push({ s: cap + midLen * j / mid, r: R, sa: 1, ax: 0 });
  for (let i = steps; i >= 0; i--) { const a = i / steps * Math.PI / 2; rings.push({ s: L - cap * (1 - Math.cos(a)), r: R * Math.sin(a), sa: Math.sin(a), ax: Math.cos(a) }); }

  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  const prevT = new THREE.Vector3(), axis = new THREE.Vector3(), dir = new THREE.Vector3(), n = new THREE.Vector3();
  rings.forEach((rg, i) => {
    const u = L > 0 ? Math.min(1, Math.max(0, rg.s / L)) : 0;
    curve.getPointAt(u, P); curve.getTangentAt(u, T).normalize();
    if (i === 0) {
      const pick = Math.abs(T.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      N.crossVectors(T, pick).normalize();
    } else {
      axis.crossVectors(prevT, T);
      const len = axis.length();
      if (len > 1e-6) N.applyAxisAngle(axis.divideScalar(len), Math.acos(THREE.MathUtils.clamp(prevT.dot(T), -1, 1)));
      N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();
    }
    prevT.copy(T);
    B.crossVectors(T, N);
    for (let k = 0; k <= radial; k++) {
      const th = k / radial * Math.PI * 2;
      dir.copy(N).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
      pos.push(P.x + dir.x * rg.r, P.y + dir.y * rg.r, P.z + dir.z * rg.r);
      n.copy(dir).multiplyScalar(rg.sa).addScaledVector(T, rg.ax).normalize();
      nor.push(n.x, n.y, n.z);
      uv.push(u, k / radial);
    }
  });
  const W = radial + 1;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < radial; k++) {
    const a = i * W + k, b = (i + 1) * W + k, c = b + 1, d = a + 1;
    idx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function blobGeometry(seed) {
  let g = new THREE.IcosahedronGeometry(1, 20);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  const r1 = seed * 6.1, r2 = seed * 3.7;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.16 * Math.sin(2.6 * v.x + r1) * Math.sin(2.2 * v.y + r2) * Math.sin(2.9 * v.z + 1.3) + 0.08 * Math.sin(4.5 * v.y + r1 + v.x * 2);
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const font = new FontLoader().parse(JSON.parse(document.getElementById('fontData').textContent));
function textGeometry(str) {
  const g = new TextGeometry(str || ' ', { font, size: 1, depth: 0.34, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.055, bevelSegments: 6 });
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox();
  return g;
}
function puffy(shape, depth = 0.3, bev = 0.22) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 10, curveSegments: 48 });
  g.center(); return g;
}
function heartGeometry() {
  const h = new THREE.Shape();
  h.moveTo(0, -0.95);
  h.bezierCurveTo(-0.2, -0.72, -1.1, -0.25, -1.0, 0.32);
  h.bezierCurveTo(-0.92, 0.86, -0.28, 1.02, 0, 0.55);
  h.bezierCurveTo(0.28, 1.02, 0.92, 0.86, 1.0, 0.32);
  h.bezierCurveTo(1.1, -0.25, 0.2, -0.72, 0, -0.95);
  return puffy(h, 0.3, 0.26);
}
function starGeometry() {
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? st.lineTo(x, y) : st.moveTo(x, y);
  }
  return puffy(st, 0.2, 0.24);
}
function gemGeometry() {
  const pts = [[0, -1], [0.9, 0.12], [0.66, 0.46], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
  let g = new THREE.LatheGeometry(pts, 10);
  g = g.toNonIndexed(); g.computeVertexNormals(); g.center();
  return g;
}
class FlowerCurve extends THREE.Curve {
  getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2, r = 0.82 + 0.16 * Math.sin(a * 6); return o.set(Math.cos(a) * r, Math.sin(a) * r, 0.08 * Math.sin(a * 12)); }
}
function flowerGeometry() {
  const c = new FlowerCurve();
  const g = new THREE.TubeGeometry(c, 360, 0.2, 28, true);
  g.userData = { path: c.getSpacedPoints(30), R: 0.2 };
  return g;
}
function dropGeometry() {
  const pts = [];
  for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI; pts.push(new THREE.Vector2(0.78 * Math.sin(a) * Math.pow(Math.sin(a / 2), 1.3), Math.cos(a) * 1.1)); }
  const g = new THREE.LatheGeometry(pts.reverse(), 72); g.center();
  return g;
}
function springGeometry() {
  const pts = [];
  for (let i = 0; i <= 140; i++) { const t = i / 140, a = t * Math.PI * 2 * 3.2; pts.push(new THREE.Vector3(Math.cos(a) * 0.62, t * 2.1, Math.sin(a) * 0.62)); }
  const g = tubeGeometry(pts, 0.17);
  g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
  const cv = new THREE.CatmullRomCurve3(pts);
  g.userData = { path: cv.getSpacedPoints(36).map(q => q.sub(c)), R: 0.17 };
  return g;
}
function fit(g, size = 2) {
  g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z); const k = size / Math.max(d.x, d.y, d.z); g.scale(k, k, k);
  if (g.userData.path) g.userData.path = g.userData.path.map(q => q.sub(c).multiplyScalar(k));
  if (g.userData.R) g.userData.R *= k;
  const n = g.attributes.normal;
  if (n) for (let i = 0; i < n.count; i++) {
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = Math.hypot(x, y, z);
    if (!isFinite(l) || l < 1e-6) n.setXYZ(i, 0, 1, 0);
  }
  g.computeBoundingSphere(); return g;
}
function coilGeometry() {
  const turns = 5.5, H = 2.0;
  const g = new ParametricGeometry((u, v, t) => {
    const a = u * turns * Math.PI * 2, th = v * Math.PI * 2;
    const taper = Math.max(0.06, Math.sqrt(Math.min(1, u * turns * 3, (1 - u) * turns * 3)));
    const R = 0.62 + 0.06 * Math.sin(u * Math.PI * 3);
    const cx = R * Math.cos(a) + 0.28 * Math.sin(u * Math.PI), cz = R * Math.sin(a), cy = u * H;
    const w = 0.42 * taper, h = 0.13 * taper;
    t.set(cx + Math.cos(a) * w * Math.cos(th), cy + h * Math.sin(th), cz + Math.sin(a) * w * Math.cos(th));
  }, 700, 36);
  return fit(g, 2.3);
}
function jellyGeometry() {
  const prof = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; prof.push(new THREE.Vector2(Math.sin(a), Math.cos(a) * 0.78)); }
  prof.push(new THREE.Vector2(0.99, -0.07), new THREE.Vector2(0.92, -0.1), new THREE.Vector2(0.84, -0.04));
  for (let i = 24; i >= 0; i--) { const a = i / 24 * Math.PI / 2; prof.push(new THREE.Vector2(Math.sin(a) * 0.8, Math.cos(a) * 0.56)); }
  const bell = new THREE.LatheGeometry(prof, 96);
  const bp = bell.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), th = Math.atan2(z, x);
    const w = 1 - THREE.MathUtils.smoothstep(y, 0, 0.5), k = 1 + 0.07 * Math.sin(th * 8) * w;
    bp.setXYZ(i, x * k, y - 0.05 * Math.cos(th * 8) * w, z * k);
  }
  bell.computeVertexNormals();
  const parts = [bell];
  const strand = (r0, th, len, R, wav, ph, radial) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, y = 0.05 - t * len, sw = wav * t;
      pts.push(new THREE.Vector3(Math.cos(th) * r0 * (1 - 0.25 * t) + Math.sin(t * 7 + ph) * sw, y, Math.sin(th) * r0 * (1 - 0.25 * t) + Math.cos(t * 6 + ph * 1.7) * sw));
    }
    parts.push(tubeGeometry(pts, R, radial));
  };
  for (let i = 0; i < 10; i++) strand(0.86, i / 10 * Math.PI * 2 + 0.2, 1.7 + 0.5 * Math.sin(i * 2.3), 0.035, 0.16, i * 1.9, 10);
  for (let i = 0; i < 4; i++) strand(0.22, i / 4 * Math.PI * 2, 1.25 + 0.2 * Math.cos(i * 3.1), 0.1, 0.22, i * 2.4 + 1, 16);
  return fit(mergeGeometries(parts), 2.8);
}
function mobiusGeometry() {
  const g = new ParametricGeometry((u, v, t) => {
    const a = u * Math.PI * 2, th = v * Math.PI * 2;
    const cs = 0.42 * Math.cos(th), sn = 0.09 * Math.sin(th), h = a / 2;
    const pr = cs * Math.cos(h) - sn * Math.sin(h), pz = cs * Math.sin(h) + sn * Math.cos(h);
    t.set((1 + pr) * Math.cos(a), (1 + pr) * Math.sin(a), pz);
  }, 240, 28);
  g.userData = { path: Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return new THREE.Vector3(Math.cos(a), Math.sin(a), 0); }), R: 0.3 };
  return fit(g, 2.3);
}
function kleinGeometry() { return fit(new ParametricGeometry(ParametricGeometries.klein, 160, 64), 2.2); }
function shellGeometry() {
  const g = new ParametricGeometry((u, v, t) => {
    const U = u * 6 * Math.PI, V = v * 2 * Math.PI, e6 = Math.exp(U / (6 * Math.PI)), c2 = Math.cos(V / 2) ** 2;
    t.set(2 * (1 - e6) * Math.cos(U) * c2, 2 * (-1 + e6) * Math.sin(U) * c2, 1 - Math.exp(U / (3 * Math.PI)) - Math.sin(V) + e6 * Math.sin(V));
  }, 220, 48);
  g.rotateX(-Math.PI / 2);
  return fit(g, 2.1);
}
function chainGeometry() {
  const parts = [], path = [];
  [[-0.78, 0, 0], [0, Math.PI / 2, 0], [0.78, 0, 0]].forEach(([x, rx]) => {
    const t = new THREE.TorusGeometry(0.55, 0.15, 32, 96); t.rotateX(rx); t.translate(x, 0, 0); parts.push(t);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; path.push(new THREE.Vector3(x + Math.cos(a) * 0.55, rx ? 0 : Math.sin(a) * 0.55, rx ? Math.sin(a) * 0.55 : 0)); }
  });
  const g = mergeGeometries(parts); g.userData = { path, R: 0.15 };
  return fit(g, 2.4);
}
function bloomGeometry() {
  const sf = (a, m, n1, n2, n3) => Math.pow(Math.pow(Math.abs(Math.cos(m * a / 4)), n2) + Math.pow(Math.abs(Math.sin(m * a / 4)), n3), -1 / n1);
  const g = new ParametricGeometry((u, v, t) => {
    const th = u * Math.PI * 2 - Math.PI, ph = v * Math.PI - Math.PI / 2;
    const r1 = sf(th, 6, 1.2, 1.4, 1.4), r2 = sf(ph, 4, 1.6, 1.2, 1.2);
    t.set(r1 * Math.cos(th) * r2 * Math.cos(ph), r2 * Math.sin(ph), r1 * Math.sin(th) * r2 * Math.cos(ph));
  }, 180, 120);
  return fit(g, 2);
}
function twistGeometry() {
  const sh = new THREE.Shape(), r = 0.42, w = 0.5;
  sh.moveTo(-w + r, -w); sh.lineTo(w - r, -w); sh.absarc(w - r, -w + r, r, -Math.PI / 2, 0); sh.lineTo(w, w - r);
  sh.absarc(w - r, w - r, r, 0, Math.PI / 2); sh.lineTo(-w + r, w); sh.absarc(-w + r, w - r, r, Math.PI / 2, Math.PI);
  sh.lineTo(-w, -w + r); sh.absarc(-w + r, -w + r, r, Math.PI, Math.PI * 1.5);
  let g = new THREE.ExtrudeGeometry(sh, { depth: 2, steps: 80, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 6, curveSegments: 16 });
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const a = v.z * 1.4; pos.setXYZ(i, v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a), v.z); }
  g.rotateX(-Math.PI / 2); g.computeVertexNormals();
  return fit(g, 2.2);
}
const SHAPES = {
  sphere: () => new THREE.SphereGeometry(0.9, 72, 48),
  ring: () => new THREE.TorusGeometry(0.85, 0.32, 48, 128),
  cube: () => new RoundedBoxGeometry(1.3, 1.3, 1.3, 6, 0.28),
  capsule: () => new THREE.CapsuleGeometry(0.48, 1.1, 16, 48),
  knot: () => new THREE.TorusKnotGeometry(0.7, 0.24, 240, 36),
  blob: () => blobGeometry(Math.random()),
  heart: heartGeometry,
  star: starGeometry,
  gem: gemGeometry,
  flower: flowerGeometry,
  drop: dropGeometry,
  spring: springGeometry,
  jelly: jellyGeometry,
  coil: coilGeometry,
  mobius: mobiusGeometry,
  klein: kleinGeometry,
  shell: shellGeometry,
  chain: chainGeometry,
  bloom: bloomGeometry,
  twist: twistGeometry,
};

// ---------- objects ----------
const art = new THREE.Group(); scene.add(art);
const history = [];
let rand = Math.random;
function wrap(mesh, kind, p) {
  const g = new THREE.Group();
  g.add(mesh);
  g.userData = { art: true, kind, params: { ...p }, phase: rand() * Math.PI * 2, spin: (rand() - 0.5) * 0.5, born: clock.elapsedTime };
  mesh.userData.root = g;
  return g;
}
function addShape(kind, at, scale, p = params, rot) {
  const geo = SHAPES[kind]();
  const mesh = new THREE.Mesh(geo, makeMaterial(p));
  const g = wrap(mesh, kind, p);
  if (geo.userData.path) { g.userData.path = geo.userData.path; g.userData.R = geo.userData.R; }
  g.position.copy(at); g.scale.setScalar(scale);
  if (rot) g.rotation.copy(rot);
  else g.rotation.set((rand() - 0.5) * 1.2, rand() * Math.PI, (rand() - 0.5) * 1.2);
  art.add(g);
  return g;
}
function addText(str, at, scale, p = params, quat = camera.quaternion) {
  const geo = textGeometry(str);
  const g = wrap(new THREE.Mesh(geo, makeMaterial(p)), 'text', p);
  g.userData.text = str; g.userData.spin = 0;
  g.userData.bbox = geo.boundingBox.getSize(new THREE.Vector3());
  g.position.copy(at); g.quaternion.copy(quat); g.scale.setScalar(scale);
  art.add(g);
  return g;
}
function addStroke(points, R, p = params) {
  const geo = tubeGeometry(points, R);
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -c.y, -c.z);
  const g = wrap(new THREE.Mesh(geo, makeMaterial(p)), 'stroke', p);
  g.position.copy(c);
  g.userData.spin = 0;
  const cv = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const n = THREE.MathUtils.clamp(Math.ceil(cv.getLength() / (R * 1.1)), 2, 60);
  g.userData.path = cv.getSpacedPoints(n).map(q => q.sub(c));
  g.userData.R = R;
  art.add(g);
  return g;
}
function disposeObj(g) { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }

// ---------- state & UI ----------
const state = { shape: 'sphere', tool: 'draw', float: true, mirror: true, size: 0.55, depth: 0, ca: 0.012, physics: false };
const clock = new THREE.Clock();
let selected = null;

const tc = new TransformControls(camera, canvas);
tc.setSize(0.85);
scene.add(tc.getHelper());
tc.addEventListener('dragging-changed', e => { controls.enabled = !e.value; });

const MAT_SLIDERS = [
  ['transmission', 'Transparency', 0, 1, 0.01],
  ['thickness', 'Thickness', 0, 4, 0.05],
  ['roughness', 'Frost', 0, 1, 0.01],
  ['ior', 'Refraction', 1, 2.33, 0.01],
  ['dispersion', 'Aberration', 0, 12, 0.1],
  ['glow', 'Glow', 0, 1, 0.01],
  ['iridescence', 'Iridescence', 0, 1, 0.01],
  ['density', 'Tint depth', 0, 1, 0.01],
  ['metalness', 'Metal', 0, 1, 0.01],
];
function sliderHTML(id, label, min, max, step, val) {
  return `<div class="row"><label for="s_${id}">${label}</label><output id="o_${id}">${(+val).toFixed(2)}</output><input type="range" id="s_${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
}
$('matSliders').innerHTML = MAT_SLIDERS.map(s => sliderHTML(s[0], s[1], s[2], s[3], s[4], params[s[0]])).join('');
$('brushSliders').innerHTML = sliderHTML('size', 'Brush size', 0.1, 1, 0.01, state.size) + sliderHTML('bthick', 'Thickness', 0, 4, 0.05, params.thickness) + sliderHTML('depth', 'Draw depth', -5, 5, 0.1, state.depth);
$('sceneSliders').innerHTML = sliderHTML('ca', 'Lens fringe', 0, 0.05, 0.001, state.ca) + sliderHTML('exp', 'Exposure', 0.6, 1.6, 0.01, 1);
$('physSliders').innerHTML = sliderHTML('bounce', 'Bounciness', 0, 0.95, 0.01, 0.55);
$('bgs').innerHTML = Object.keys(THEMES).map((k, i) => `<button data-bg="${k}" class="${k === DEFAULT_THEME ? 'on' : ''}" aria-label="${k} background"><b style="background:${THEMES[k].css}"></b>${k.split(' ')[0]}</button>`).join('');
$('bgs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('#bgs button').forEach(x => x.classList.toggle('on', x === b));
  setTheme(b.dataset.bg);
  $('bgSwatch').style.background = THEMES[b.dataset.bg].css;
});
$('pano').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f);
  new THREE.TextureLoader().load(url, tex => {
    tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    if (panoTex) panoTex.dispose();
    panoTex = tex; scene.background = tex; sky.visible = false;
    if (envRT) envRT.dispose();
    envRT = pmrem.fromEquirectangular(tex); scene.environment = envRT.texture;
    document.querySelectorAll('#bgs button').forEach(x => x.classList.remove('on'));
    $('bgSwatch').style.background = '#777';
    URL.revokeObjectURL(url);
  });
  e.target.value = '';
});
$('swatches').innerHTML = Object.keys(PRESETS).map(k => `<button data-p="${k}" class="${k === presetName ? 'on' : ''}" aria-label="${k} preset"><b style="background:${SWATCH_CSS[k]}"></b>${k}</button>`).join('');

function target() { return selected ? selected.userData.params : params; }
function paintRange(el) { el.style.setProperty('--v', `calc(5px + ${(el.value - el.min) / (el.max - el.min)} * (100% - 10px))`); }
function paintAll() { document.querySelectorAll('input[type=range]').forEach(paintRange); }
document.addEventListener('input', e => { if (e.target.type === 'range') paintRange(e.target); });
function syncUI(p) {
  MAT_SLIDERS.forEach(([k]) => { $('s_' + k).value = p[k]; $('o_' + k).textContent = (+p[k]).toFixed(2); });
  $('tint').value = p.color;
  $('selMatSwatch').setAttribute('style', 'background:' + (SWATCH_CSS[p.name] || '#888'));
  document.querySelectorAll('#swatches button').forEach(x => x.classList.toggle('on', x.dataset.p === p.name));
  $('s_bthick').value = p.thickness; $('o_bthick').textContent = (+p.thickness).toFixed(2);
  paintAll();
}
function pushToSelection() { if (selected) applyParams(selected.children[0].material, selected.userData.params); }
MAT_SLIDERS.forEach(([k]) => $('s_' + k).addEventListener('input', e => {
  const v = +e.target.value; target()[k] = v; $('o_' + k).textContent = v.toFixed(2); pushToSelection();
}));
$('tint').addEventListener('input', e => { target().color = e.target.value; pushToSelection(); });
$('swatches').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  presetName = b.dataset.p;
  document.querySelectorAll('#swatches button').forEach(x => x.classList.toggle('on', x === b));
  const p = { ...PRESETS[presetName] };
  if (selected) { selected.userData.params = p; pushToSelection(); } else params = p;
  syncUI(p);
});
$('s_bthick').addEventListener('input', e => { const t = $('s_thickness'); t.value = e.target.value; t.dispatchEvent(new Event('input', { bubbles: true })); $('o_bthick').textContent = (+e.target.value).toFixed(2); });
$('s_thickness').addEventListener('input', e => { const b = $('s_bthick'); b.value = e.target.value; $('o_bthick').textContent = (+e.target.value).toFixed(2); paintRange(b); });
$('brushBtn').addEventListener('click', e => {
  const f = $('brushFly'), r = e.currentTarget.getBoundingClientRect();
  if (innerWidth > 760) { f.style.left = (r.left - 46) + 'px'; f.style.bottom = (innerHeight - r.top + 14) + 'px'; }
  $('fly').classList.remove('on'); $('matFly').classList.remove('on'); f.classList.toggle('on');
  if (state.tool !== 'draw') setTool('draw');
});
$('matSw').innerHTML = Object.keys(PRESETS).map(k => `<button data-p="${k}" class="${k === presetName ? 'on' : ''}" aria-label="${k} material"><b style="background:${SWATCH_CSS[k]}"></b>${k}</button>`).join('');
$('matSwatch').setAttribute('style', 'background:' + SWATCH_CSS[presetName]);
$('bgSwatch').style.background = THEMES[DEFAULT_THEME].css;
$('selMatBtn').addEventListener('click', e => {
  const f = $('selMatFly'), r = e.currentTarget.getBoundingClientRect();
  if (innerWidth > 760) { f.style.left = ($('panel').getBoundingClientRect().right + 8) + 'px'; f.style.bottom = 'auto'; f.style.top = Math.max(16, r.top - 10) + 'px'; }
  f.classList.toggle('on');
});
$('bgBtn').addEventListener('click', e => {
  const f = $('bgFly'), r = e.currentTarget.getBoundingClientRect();
  if (innerWidth > 760) { f.style.left = ($('panel').getBoundingClientRect().right + 8) + 'px'; f.style.bottom = 'auto'; f.style.top = Math.max(16, r.top - 10) + 'px'; }
  f.classList.toggle('on');
});
$('matBtn').addEventListener('click', () => {
  const f = $('matFly'), r = $('brushFly').getBoundingClientRect();
  if (innerWidth > 760) { f.style.left = (r.right + 8) + 'px'; f.style.bottom = (innerHeight - r.bottom) + 'px'; }
  f.classList.toggle('on');
});
$('matSw').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  params = { ...PRESETS[b.dataset.p] };
  document.querySelectorAll('#matSw button').forEach(x => x.classList.toggle('on', x === b));
  $('matSwatch').setAttribute('style', 'background:' + SWATCH_CSS[b.dataset.p]);
  if (!selected) syncUI(params);
});
$('s_size').addEventListener('input', e => { state.size = +e.target.value; $('o_size').textContent = state.size.toFixed(2); });
$('s_depth').addEventListener('input', e => { state.depth = +e.target.value; $('o_depth').textContent = state.depth.toFixed(2); });
$('s_ca').addEventListener('input', e => { caPass.uniforms.amount.value = +e.target.value; $('o_ca').textContent = (+e.target.value).toFixed(3); });
$('s_exp').addEventListener('input', e => { renderer.toneMappingExposure = +e.target.value; $('o_exp').textContent = (+e.target.value).toFixed(2); });
$('mirror').addEventListener('change', e => { state.mirror = e.target.checked; floor.material.uniforms.uReflect.value = state.mirror ? 1 : 0; });
$('grid').addEventListener('change', e => { window.skyGrid = e.target.checked; floor.material.uniforms.uGrid.value = e.target.checked ? 0.12 : 0; });
$('bloom').addEventListener('change', e => bloom.enabled = e.target.checked);
$('autorot').addEventListener('change', e => controls.autoRotate = e.target.checked);
$('s_bounce').addEventListener('input', e => { world.defaultContactMaterial.restitution = +e.target.value; $('o_bounce').textContent = (+e.target.value).toFixed(2); });
$('physics').addEventListener('change', e => setPhysics(e.target.checked));
$('physBtn')?.addEventListener('click', () => setPhysics(!state.physics));
$('zerog').addEventListener('change', e => world.gravity.set(0, e.target.checked ? 0 : -12, 0));
$('textIn').addEventListener('input', e => {
  if (selected && selected.userData.kind === 'text') {
    const m = selected.children[0], str = e.target.value || ' ';
    m.geometry.dispose(); m.geometry = textGeometry(str);
    selected.userData.text = str; selected.userData.bbox = m.geometry.boundingBox.getSize(new THREE.Vector3());
    selected.userData.bodyDirty = true;
  }
});
$('importBtn').addEventListener('click', () => $('modelIn').click());
$('modelIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const msg = $('modelMsg'); msg.hidden = false; msg.textContent = 'Loading ' + f.name + '…';
  clearTimeout(msg._t);
  try {
    const ext = f.name.split('.').pop().toLowerCase(); let root;
    if (ext === 'obj') root = new OBJLoader().parse(await f.text());
    else if (ext === 'stl') root = new THREE.Mesh(new STLLoader().parse(await f.arrayBuffer()));
    else root = (await new GLTFLoader().parseAsync(await f.arrayBuffer(), '')).scene;
    root.updateMatrixWorld(true);
    const chunks = [], v = new THREE.Vector3(); let total = 0;
    root.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
      total += n; if (total > 4500000) throw new Error('That model is too detailed. Try one under 1.5 million triangles.');
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
      chunks.push(arr);
    });
    if (!total) throw new Error('No meshes found in that file.');
    const all = new Float32Array(total * 3); let off = 0;
    for (const c of chunks) { all.set(c, off); off += c.length; }
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(all, 3));
    geo = mergeVertices(geo, 1e-5); geo.computeVertexNormals(); fit(geo, 2.6);
    const g = wrap(new THREE.Mesh(geo, makeMaterial(params)), 'model', params);
    g.userData.spin = 0;
    g.position.copy(controls.target); g.scale.setScalar(0.35 + state.size * 1.3);
    art.add(g); history.push({ type: 'add', obj: g });
    msg.textContent = 'Added ' + f.name + '. Use the select tool to move, rotate or scale it.';
  } catch (err) { msg.textContent = 'Could not load that file: ' + (err.message || err); }
  msg._t = setTimeout(() => { msg.hidden = true; }, 6000);
});
$('toggleP').addEventListener('click', () => $('panel').classList.toggle('closed'));
$('collapse').addEventListener('click', () => $('panel').classList.add('closed'));
$('collapse2').addEventListener('click', () => $('panel').classList.add('closed'));
if (innerWidth < 760) $('panel').classList.add('closed');
document.querySelectorAll('.panel h3').forEach(h => {
  h.tabIndex = 0; h.setAttribute('role', 'button');
  const tog = () => h.parentElement.classList.toggle('shut');
  h.addEventListener('click', tog);
  h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
});

function select(g) {
  selected = g;
  $('textSec').hidden = !(g && g.userData.kind === 'text');
  $('ctrlCard').hidden = !g; $('sceneCard').hidden = !!g;
  if (g) { tc.attach(g); syncUI(g.userData.params); if (g.userData.kind === 'text') $('textIn').value = g.userData.text; $('selInfo').innerHTML = `Editing selected <b>${g.userData.kind}</b> · Del removes · W/E/R move/rotate/scale`; }
  else { tc.detach(); syncUI(params); $('selInfo').textContent = 'Applies to new objects'; }
}
function setTool(t) {
  state.tool = t;
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  if (t !== 'select') select(null);
  updateOrbitButtons();
  canvas.style.cursor = t === 'select' ? 'default' : 'crosshair';
  if (t === 'text') $('panel').classList.remove('closed');
  setHint();
}
function setHint() {
  const t = state.tool;
  const ph = state.physics ? ' · <b style="color:#8fe3ff">Physics on:</b> grab objects to throw them' : ' · <kbd>P</kbd> physics';
  $('hint').innerHTML = (t === 'select'
    ? 'Click an object to select · Drag to orbit · <kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> move/rotate/scale · <kbd>Del</kbd> remove'
    : t === 'draw'
      ? 'Drag to draw in the sky · <kbd>Right-drag</kbd> or hold <kbd>Space</kbd> to orbit · Scroll to zoom · Start a stroke on an object to draw from its surface'
      : t === 'text'
        ? 'Type in the Text box, then click the sky to place it · Select a text object to edit its words'
        : 'Click to place · <kbd>Right-drag</kbd> or hold <kbd>Space</kbd> to orbit · Draw depth slider pushes objects nearer or farther') + ph;
}
let spaceHeld = false;
function updateOrbitButtons() {
  const orbitLeft = state.tool === 'select' || spaceHeld;
  controls.mouseButtons = { LEFT: orbitLeft ? THREE.MOUSE.PAN : null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: orbitLeft ? THREE.TOUCH.PAN : null, TWO: THREE.TOUCH.DOLLY_ROTATE };
}
const SHAPE_LIST = [
  ['sphere', 'Sphere', '<circle cx="12" cy="12" r="8"/><path d="M8.5 9a4 4 0 0 1 3-2"/>'],
  ['heart', 'Heart', '<path d="M12 20s-8-5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z"/>'],
  ['star', 'Star', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'],
  ['gem', 'Gem', '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16 3-16"/>'],
  ['ring', 'Ring', '<ellipse cx="12" cy="12" rx="9" ry="6"/><ellipse cx="12" cy="12" rx="3.5" ry="2"/>'],
  ['flower', 'Flower', '<path d="M12 4c2 0 2 3 4 3s3-1 4 1-1 3-1 4 2 2 1 4-3 1-4 2-1 3-4 3-2-3-4-3-3 1-4-1 1-3 1-4-2-2-1-4 3-1 4-2 1-3 4-3z"/>'],
  ['drop', 'Drop', '<path d="M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z"/>'],
  ['spring', 'Spring', '<path d="M7 5h10M7 5c0 2 10 1 10 3S7 9 7 11s10 1 10 3-10 1-10 3 10 1 10 3"/>'],
  ['knot', 'Knot', '<path d="M12 4c4 0 6 3 4 6s-8 3-8 7 6 4 8 1M12 4C8 4 6 7 8 10s8 3 8 7-6 4-8 1"/>'],
  ['cube', 'Cube', '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'],
  ['capsule', 'Capsule', '<rect x="8" y="3" width="8" height="18" rx="4"/>'],
  ['blob', 'Blob', '<path d="M6 8c2-5 9-5 12-1s1 6 1 8-4 6-8 5-7-2-7-6 0-4 2-6z"/>'],
  ['coil', 'Coil', '<ellipse cx="12" cy="5" rx="7" ry="2"/><ellipse cx="12" cy="10" rx="7" ry="2"/><ellipse cx="12" cy="15" rx="7" ry="2"/><ellipse cx="12" cy="20" rx="6" ry="1.6"/>'],
  ['mobius', 'Möbius', '<path d="M12 12c-2-3-4-5-7-5a5 5 0 0 0 0 10c3 0 5-2 7-5s4-5 7-5a5 5 0 0 1 0 10c-3 0-5-2-7-5z"/>'],
  ['klein', 'Klein', '<path d="M9 21c-4 0-5-4-3-8s2-7 0-9M9 21c4 0 6-3 6-7V8a3 3 0 0 1 6 0c0 3-4 3-6 3"/>'],
  ['shell', 'Shell', '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1-2 8 8 8 0 1 1 12-6"/>'],
  ['chain', 'Chain', '<rect x="2" y="9" width="9" height="6" rx="3"/><rect x="13" y="9" width="9" height="6" rx="3"/><path d="M9 12h6"/>'],
  ['bloom', 'Bloom', '<path d="M12 3c2 3 2 5 0 7-2-2-2-4 0-7zM21 12c-3 2-5 2-7 0 2-2 4-2 7 0zM12 21c-2-3-2-5 0-7 2 2 2 4 0 7zM3 12c3-2 5-2 7 0-2 2-4 2-7 0z"/>'],
  ['twist', 'Twist', '<path d="M8 3h8M8 21h8M9 3c0 5 6 4 6 9s-6 4-6 9M15 3c0 5-6 4-6 9s6 4 6 9"/>'],
];
$('fly').innerHTML = SHAPE_LIST.map(([k, n, ic], i) => `<button role="menuitem" data-shape="${k}" title="${n}${i < 9 ? ' (' + (i + 1) + ')' : ''}"><svg viewBox="0 0 24 24">${ic}</svg>${n}</button>`).join('');
function pickShape(k) {
  state.shape = k;
  $('shapeIcon').innerHTML = SHAPE_LIST.find(x => x[0] === k)[2];
  document.querySelectorAll('#fly button').forEach(b => b.classList.toggle('on', b.dataset.shape === k));
  $('fly').classList.remove('on');
  setTool('shape');
}
pickShape('sphere'); setTool('select');
$('fly').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickShape(b.dataset.shape); });
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  if (b.dataset.tool === 'shape') {
    const f = $('fly'), r = b.getBoundingClientRect();
    if (innerWidth > 760) { f.style.left = Math.max(12, r.left - 90) + 'px'; f.style.bottom = (innerHeight - r.top + 14) + 'px'; }
    $('brushFly').classList.remove('on'); $('matFly').classList.remove('on'); f.classList.toggle('on');
    if (state.tool !== 'shape') setTool('shape');
    return;
  }
  $('fly').classList.remove('on');
  setTool(b.dataset.tool);
});
canvas.addEventListener('pointerdown', () => { $('fly').classList.remove('on'); $('brushFly').classList.remove('on'); $('matFly').classList.remove('on'); $('bgFly').classList.remove('on'); $('selMatFly').classList.remove('on'); }, true);

function removeObj(g, record = true) {
  if (selected === g) select(null);
  art.remove(g);
  if (record) history.push({ type: 'remove', obj: g });
}
function setSeaLife(on) { ambient.visible = on; floaters.visible = on; }
const redoStack = [];
let redoing = false;
{ const push = history.push.bind(history); history.push = h => { if (!redoing) redoStack.length = 0; return push(h); }; }
function undo() {
  const h = history.pop(); if (!h) return;
  if (h.type === 'add') { if (selected === h.obj) select(null); art.remove(h.obj); }
  else if (h.type === 'remove') art.add(h.obj);
  else if (h.type === 'clear') { h.objs.forEach(o => art.add(o)); setSeaLife(h.amb); }
  redoStack.push(h);
}
function redo() {
  const h = redoStack.pop(); if (!h) return;
  if (h.type === 'add') art.add(h.obj);
  else if (h.type === 'remove') { if (selected === h.obj) select(null); art.remove(h.obj); }
  else if (h.type === 'clear') { select(null); h.objs.forEach(o => art.remove(o)); setSeaLife(false); }
  redoing = true; history.push(h); redoing = false;
}
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('clear').addEventListener('click', () => {
  const objs = [...art.children], amb = ambient.visible; if (!objs.length && !amb) return;
  select(null); objs.forEach(o => art.remove(o)); setSeaLife(false); history.push({ type: 'clear', objs, amb });
});
$('closeM').addEventListener('click', () => $('modal').classList.remove('on'));
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') $('modal').classList.remove('on'); });

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  const k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); undo(); return; }
  if (e.code === 'Space') { if (!spaceHeld) { spaceHeld = true; updateOrbitButtons(); } e.preventDefault(); return; }
  if (k === 'b') setTool('draw'); else if (k === 'v') setTool('select');
  else if (k === 't') setTool('text');
  else if (k === 'p') setPhysics(!state.physics);
  else if (k === 'c' && !e.metaKey && !e.ctrlKey) $('clear').click();
  else if ('123456789'.includes(k) && k) pickShape(SHAPE_LIST[+k - 1][0]);
  else if (selected && k === 'w') tc.setMode('translate');
  else if (selected && k === 'e') tc.setMode('rotate');
  else if (selected && k === 'r') tc.setMode('scale');
  else if (selected && (k === 'delete' || k === 'backspace')) removeObj(selected);
  else if (k === 'escape') select(null);
});
addEventListener('keyup', e => { if (e.code === 'Space') { spaceHeld = false; updateOrbitButtons(); } });

// ---------- physics ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -12, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.defaultContactMaterial.friction = 0.3;
world.defaultContactMaterial.restitution = 0.55;
const WALL = 12;
[[0, 0, 0, -Math.PI / 2, 0, 0], [-WALL, 0, 0, 0, Math.PI / 2, 0], [WALL, 0, 0, 0, -Math.PI / 2, 0], [0, 0, -WALL, 0, 0, 0], [0, 0, WALL, 0, Math.PI, 0], [0, 16, 0, Math.PI / 2, 0, 0]]
  .forEach(([x, y, z, rx, ry, rz]) => {
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
    b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, rz); world.addBody(b);
  });
const mouseBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC });
world.addBody(mouseBody);
const bodies = new Map();
let grab = null;
const scaleKey = g => g.scale.x.toFixed(3) + ',' + g.scale.y.toFixed(3) + ',' + g.scale.z.toFixed(3);
function buildBody(g) {
  const old = bodies.get(g); if (old) world.removeBody(old);
  const m = g.children[0], u = g.userData, s = g.scale, sm = Math.max(s.x, s.y, s.z);
  g.quaternion.multiply(m.quaternion); m.quaternion.identity(); m.position.set(0, 0, 0);
  const b = new CANNON.Body({ mass: 1, linearDamping: 0.04, angularDamping: 0.08 });
  const sph = (r, x = 0, y = 0, z = 0) => b.addShape(new CANNON.Sphere(r * sm), new CANNON.Vec3(x * s.x, y * s.y, z * s.z));
  const box = (hx, hy, hz) => b.addShape(new CANNON.Box(new CANNON.Vec3(hx * s.x, hy * s.y, hz * s.z)));
  let mass = sm ** 3;
  if (u.path && u.kind !== 'stroke') { u.path.forEach(q => sph(u.R, q.x, q.y, q.z)); mass = Math.min(4, u.path.length * u.R ** 3 * 8) * sm ** 3; }
  else switch (u.kind) {
    case 'sphere': sph(0.9); break;
    case 'blob': sph(0.95); break;
    case 'cube': box(0.65, 0.65, 0.65); break;
    case 'capsule': [-0.55, 0, 0.55].forEach(y => sph(0.48, 0, y, 0)); break;
    case 'ring': for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; sph(0.32, Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0); } break;
    case 'knot': for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, cs = Math.cos(1.5 * a); sph(0.24, 0.35 * (2 + cs) * Math.cos(a), 0.35 * (2 + cs) * Math.sin(a), 0.35 * Math.sin(1.5 * a)); } break;
    case 'text': box(u.bbox.x / 2, u.bbox.y / 2, u.bbox.z / 2); mass *= u.bbox.x * 0.5; break;
    case 'stroke': case 'spring': case 'flower': u.path.forEach(q => sph(u.R, q.x, q.y, q.z)); mass = u.path.length * u.R ** 3 * 8 * sm ** 3; break;
    case 'heart': sph(0.52, -0.46, 0.3, 0); sph(0.52, 0.46, 0.3, 0); sph(0.45, 0, -0.25, 0); sph(0.25, 0, -0.68, 0); break;
    case 'star': sph(0.48); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * 2 / 5; sph(0.26, Math.cos(a) * 0.7, Math.sin(a) * 0.7 - 0.03, 0); } break;
    case 'gem': sph(0.72, 0, 0.05, 0); sph(0.3, 0, -0.55, 0); break;
    case 'drop': sph(0.62, 0, -0.3, 0); sph(0.4, 0, 0.3, 0); sph(0.2, 0, 0.75, 0); break;
    case 'twist': [-0.7, -0.35, 0, 0.35, 0.7].forEach(y => sph(0.42, 0, y * 1.1, 0)); break;
    default: { const gm = m.geometry; if (!gm.boundingSphere) gm.computeBoundingSphere(); sph(gm.boundingSphere.radius * 0.72); }
  }
  b.mass = THREE.MathUtils.clamp(mass, 0.15, 8); b.updateMassProperties();
  b.position.copy(g.position); b.quaternion.copy(g.quaternion);
  world.addBody(b); bodies.set(g, b);
  u.bodyScale = scaleKey(g); u.bodyDirty = false;
}
function setPhysics(on) {
  state.physics = on;
  $('physics').checked = on; $('physBtn')?.classList.toggle('on', on);
  if (!on) { endGrab(); for (const b of bodies.values()) world.removeBody(b); bodies.clear(); }
  setHint();
}
function shake() {
  if (!state.physics) setPhysics(true);
  for (const g of art.children) if (g.userData.art && !bodies.has(g)) buildBody(g);
  for (const b of bodies.values()) {
    const r = () => Math.random() - 0.5;
    b.applyImpulse(new CANNON.Vec3(r() * 6, 7 + Math.random() * 5, r() * 6).scale(b.mass));
    b.angularVelocity.set(r() * 8, r() * 8, r() * 8);
  }
}
function endGrab() { if (grab) { controls.enabled = true; world.removeConstraint(grab); grab = null; canvas.style.cursor = state.tool === 'select' ? 'default' : 'crosshair'; } }
function physicsStep(dt) {
  for (const g of art.children) if (g.userData.art && (!bodies.has(g) || g.userData.bodyDirty || g.userData.bodyScale !== scaleKey(g))) buildBody(g);
  for (const [g, b] of bodies) if (g.parent !== art) { world.removeBody(b); bodies.delete(g); }
  const held = tc.dragging && selected ? bodies.get(selected) : null;
  if (held) { held.position.copy(selected.position); held.quaternion.copy(selected.quaternion); held.velocity.setZero(); held.angularVelocity.setZero(); }
  world.step(1 / 60, Math.min(dt, 0.05), 4);
  for (const [g, b] of bodies) {
    if (b === held) continue;
    if (b.position.y < -20) { b.position.set(0, 8, 0); b.velocity.setZero(); }
    g.position.copy(b.position); g.quaternion.copy(b.quaternion);
  }
}

// ---------- pointer: drawing / placing / selecting ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane();
let stroke = null, pointers = 0, downAt = null, drag = null;
function setRay(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function pickArt() {
  const hit = ray.intersectObjects(art.children, true)[0];
  return hit ? { obj: hit.object.userData.root, point: hit.point } : null;
}
function setPlane(through) {
  const n = camera.getWorldDirection(new THREE.Vector3());
  const p = through ? through.clone() : controls.target.clone().addScaledVector(n, -state.depth);
  plane.setFromNormalAndCoplanarPoint(n.negate(), p);
}
function hitPlane() { const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; }

canvas.addEventListener('pointerdown', e => {
  pointers++;
  if (pointers > 1 && stroke) { if (stroke.group) { art.remove(stroke.group); disposeObj(stroke.group); } stroke = null; return; }
  if (pointers > 1 && grab) { endGrab(); return; }
  if (e.button !== 0 || spaceHeld) return;
  setRay(e);
  downAt = { x: e.clientX, y: e.clientY };
  if (state.tool === 'select' && tc.axis !== null) return;
  if (state.physics) {
    const hit = pickArt();
    if (hit) {
      controls.enabled = false;
      if (!bodies.has(hit.obj)) buildBody(hit.obj);
      const b = bodies.get(hit.obj);
      setPlane(hit.point);
      mouseBody.position.set(hit.point.x, hit.point.y, hit.point.z);
      const local = b.pointToLocalFrame(new CANNON.Vec3(hit.point.x, hit.point.y, hit.point.z));
      grab = new CANNON.PointToPointConstraint(b, local, mouseBody, new CANNON.Vec3(0, 0, 0), 60 * b.mass + 20);
      world.addConstraint(grab); b.wakeUp();
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
  if (state.tool === 'select') return;
  if (state.tool === 'text') {
    setPlane(null);
    const p = hitPlane(); if (!p) return;
    const g = addText('hello', p, 0.4 + state.size * 1.1);
    history.push({ type: 'add', obj: g });
    downAt = null;
    setTool('select'); select(g);
    $('panel').classList.remove('closed'); $('textSec').classList.remove('shut');
    setTimeout(() => { const t = $('textIn'); t.scrollIntoView({ block: 'nearest' }); t.focus(); t.select(); }, 60);
    return;
  }
  if (state.tool === 'draw') {
    const hit = pickArt();
    setPlane(hit ? hit.point : null);
    const p = hit ? hit.point : hitPlane(); if (!p) return;
    stroke = { pts: [p.clone()], smooth: p.clone(), R: 0.04 + state.size * 0.32, group: null, dirty: true };
    canvas.setPointerCapture(e.pointerId);
  } else {
    setPlane(null);
    const p = hitPlane(); if (!p) return;
    const g = addShape(state.shape, p, 0.35 + state.size * 1.3, params, state.shape === 'jelly' ? new THREE.Euler(0.12, Math.random() * 6.28, 0.08) : undefined);
    history.push({ type: 'add', obj: g });
  }
});
canvas.addEventListener('pointermove', e => {
  if (grab) { setRay(e); const p = hitPlane(); if (p) mouseBody.position.set(p.x, p.y, p.z); return; }
  if (drag) {
    if (!drag.moved && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 4) return;
    setRay(e); const p = hitPlane();
    if (p) { drag.obj.position.copy(p).add(drag.off); drag.moved = true; canvas.style.cursor = 'grabbing'; }
    return;
  }
  if (!stroke) return;
  setRay(e);
  const p = hitPlane(); if (!p) return;
  stroke.smooth.lerp(p, 0.5);
  const last = stroke.pts[stroke.pts.length - 1];
  if (last.distanceTo(stroke.smooth) > stroke.R * 0.3) { stroke.pts.push(stroke.smooth.clone()); stroke.dirty = true; }
});
function endPointer(e) {
  pointers = Math.max(0, pointers - 1);
  if (state.tool === 'select' && downAt && e.button === 0 && !spaceHeld) {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && tc.axis === null) {
      setRay(e); const h = pickArt(); select(h ? h.obj : null);
    }
  }
  downAt = null;
  endGrab();
  if (drag) { if (drag.moved) select(drag.obj); drag = null; controls.enabled = true; canvas.style.cursor = state.tool === 'select' ? 'default' : 'crosshair'; }
  if (!stroke) return;
  if (stroke.group) { art.remove(stroke.group); disposeObj(stroke.group); }
  const pts = stroke.pts;
  let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  let g;
  if (pts.length < 3 || len < stroke.R * 1.5) {
    g = addShape('sphere', pts[0], stroke.R * 1.6, params);
  } else {
    const sm = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) if (pts[i].distanceTo(sm[sm.length - 1]) > stroke.R * 0.9) sm.push(pts[i]);
    sm.push(pts[pts.length - 1]);
    g = addStroke(sm.length >= 3 ? sm : pts, stroke.R);
  }
  g.userData.born = clock.elapsedTime - 1;
  history.push({ type: 'add', obj: g });
  stroke = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());

function rebuildLiveStroke() {
  if (!stroke || !stroke.dirty || stroke.pts.length < 3) return;
  stroke.dirty = false;
  const geo = tubeGeometry(stroke.pts, stroke.R);
  if (!stroke.group) {
    const mesh = new THREE.Mesh(geo, makeMaterial(params));
    stroke.group = new THREE.Group(); stroke.group.add(mesh); art.add(stroke.group);
  } else { const m = stroke.group.children[0]; m.geometry.dispose(); m.geometry = geo; }
}

// ---------- demo scene ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function seed() {
  rand = mulberry(11);
  // one continuous cursive "ahoy" (the a's stem doubles back through depth so the thick tube never folds on itself)
  const H = [[.3,1],[.75,1.9],[.72,2.35],[.45,2.5],[.22,2.3],[.2,1.6],[.22,.8],[.25,0],[.35,.6],[.65,1],[.9,.7],[.92,.15],[1.1,0]].map(([x, y]) => [x + 1.3, y]);
  const O = [[.3,.7],[.65,1],[.95,.7],[.85,.2],[.55,0],[.3,.3],[.4,.8],[.7,.95],[1.1,.9]].map(([x, y]) => [x + 2.35, y]);
  const W = [[.72,1,-.1],[.4,.98,-.1],[.15,.7,-.1],[.12,.32,-.15],[.42,.02,-.25],[.75,.22,-.35],[.88,.6,-.4],[.94,1,-.25],[.96,1.12,.05],[.96,.92,.35],[.95,.45,.35],[1.05,.1,.25],[1.3,.15,.1],
    ...H, ...O,
    [3.7,1],[3.75,.5],[3.9,.08],[4.2,.1],[4.45,.5],[4.55,1],[4.55,.3],[4.5,-.6],[4.2,-1.2],[3.8,-1.1],[3.72,-.7],[4.1,-.3],[4.7,.1],[5.05,.4]];
  const cv = new THREE.CatmullRomCurve3(W.map(([x, y, z], i) => new THREE.Vector3((x - 2.55) * 1.8, 2.5 + y * 1.8, z !== undefined ? z * 1.8 : 0.4 * Math.sin(i * 0.45))), false, 'centripetal', 0.5);
  let hp = cv.getSpacedPoints(280);
  for (let k = 0; k < 14; k++) hp = hp.map((q, i) => i === 0 || i === hp.length - 1 ? q : q.clone().lerp(hp[i - 1].clone().add(hp[i + 1]).multiplyScalar(0.5), 0.5));
  addStroke(hp, 0.3, PRESETS.Liquid);
  art.children.forEach(o => o.userData.born = -10);
  rand = Math.random;
}
seed();

// ---------- ambient jellyfish (scenery: not selectable, not cleared) ----------
const ambient = new THREE.Group(); scene.add(ambient);
const jellyGeo = jellyGeometry();
['Liquid', 'Aqua', 'Liquid', 'Grape', 'Bubble'].forEach((name, i) => {
  const m = new THREE.Mesh(jellyGeo, makeMaterial({ ...PRESETS[name] }));
  m.userData = { r: 4.5 + i * 0.85, h: 2.6 + (i * 1.7) % 4.2, sp: (0.045 + 0.012 * i) * (i % 2 ? 1 : -1), ph: i * 1.3, s: 0.55 + 0.22 * (i % 3) };
  ambient.add(m);
});
function updateJellies(t) {
  for (const m of ambient.children) {
    const u = m.userData, a = t * u.sp + u.ph, p = Math.sin(t * 1.6 + u.ph);
    m.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 0.4 + u.ph) * 0.7 + p * 0.08, Math.sin(a) * u.r - 5);
    m.scale.set(u.s * (1 + 0.06 * p), u.s * (1 - 0.1 * p), u.s * (1 + 0.06 * p));
    m.rotation.set(0.18 * Math.sin(t * 0.3 + u.ph), -a, 0.15 * Math.cos(t * 0.25 + u.ph));
  }
}

// ---------- more sea life: fish school, bubbles, starfish, shells, an anchor ----------
const floaters = new THREE.Group(); scene.add(floaters);
function fishGeometry() {
  const body = new THREE.SphereGeometry(0.5, 36, 22); body.scale(1, 0.55, 0.32);
  const tail = new THREE.ConeGeometry(0.34, 0.5, 24); tail.scale(1, 1, 0.16); tail.rotateZ(-Math.PI / 2); tail.translate(-0.66, 0, 0);
  const fin = new THREE.ConeGeometry(0.16, 0.3, 20); fin.scale(1, 1, 0.14); fin.rotateZ(0.5); fin.translate(0, 0.33, 0);
  return mergeGeometries([body, tail, fin]);
}
function anchorGeometry() {
  const shaft = new THREE.CapsuleGeometry(0.07, 1.4, 8, 20);
  const ring = new THREE.TorusGeometry(0.18, 0.05, 16, 40); ring.translate(0, 0.92, 0);
  const bar = new THREE.CapsuleGeometry(0.05, 0.7, 8, 16); bar.rotateZ(Math.PI / 2); bar.translate(0, 0.55, 0);
  const arc = new THREE.TorusGeometry(0.55, 0.07, 16, 48, Math.PI); arc.rotateZ(Math.PI); arc.translate(0, -0.25, 0);
  const f1 = new THREE.ConeGeometry(0.15, 0.32, 20); f1.translate(0.55, -0.1, 0);
  const f2 = f1.clone(); f2.translate(-1.1, 0, 0);
  return mergeGeometries([shaft, ring, bar, arc, f1, f2]);
}
{
  const add = (geo, preset, data) => { const m = new THREE.Mesh(geo, makeMaterial({ ...PRESETS[preset] })); m.userData = data; floaters.add(m); return m; };
  const fishGeo = fishGeometry();
  ['Aqua', 'Liquid', 'Peach', 'Aqua', 'Liquid', 'Grape', 'Peach'].forEach((name, i) =>
    add(fishGeo, name, { kind: 'fish', r: 7.2 + (i % 3) * 0.5, h: 4.6 + (i % 4) * 0.45, lag: i * 0.11, ph: i * 2.1, s: 0.5 + 0.12 * (i % 3) }));
  const bubGeo = new THREE.SphereGeometry(1, 24, 16);
  for (let i = 0; i < 10; i++) add(bubGeo, 'Bubble', { kind: 'bubble', x: Math.sin(i * 2.4) * 8, z: -4 + Math.cos(i * 1.7) * 5, sp: 0.25 + 0.05 * (i % 4), ph: i * 1.3, s: 0.1 + 0.05 * (i % 3) });
  const starGeo = starGeometry(), shGeo = shellGeometry();
  add(starGeo, 'Candy', { kind: 'drift', p: [-7.5, 1.6, -2.5], s: 0.55, ph: 0.4 });
  add(starGeo, 'Peach', { kind: 'drift', p: [7.2, 6.4, -6.5], s: 0.45, ph: 2.2 });
  add(shGeo, 'Peach', { kind: 'drift', p: [6.8, 1.3, -1.5], s: 0.5, ph: 4.1 });
  add(shGeo, 'Liquid', { kind: 'drift', p: [-6.2, 6.6, -7.5], s: 0.6, ph: 5.3 });
  add(anchorGeometry(), 'Holo', { kind: 'drift', p: [9, 3.2, -10], s: 1.7, ph: 1.1, slow: true });
}
function updateFloaters(t) {
  for (const m of floaters.children) {
    const u = m.userData;
    if (u.kind === 'fish') {
      const a = t * 0.07 - u.lag + 2.4;
      m.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.ph) * 0.25, Math.sin(a) * u.r - 5);
      m.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)) + 0.22 * Math.sin(t * 5 + u.ph), 0);
      m.scale.setScalar(u.s);
    } else if (u.kind === 'bubble') {
      const y = ((t * u.sp + u.ph * 3) % 9.5) - 0.5;
      m.position.set(u.x + Math.sin(t * 0.9 + u.ph) * 0.2, y, u.z);
      m.scale.setScalar(u.s * (0.6 + 0.05 * y));
    } else {
      const k = u.slow ? 0.25 : 1;
      m.position.set(u.p[0] + Math.sin(t * 0.2 + u.ph) * 0.4, u.p[1] + Math.sin(t * 0.35 + u.ph) * 0.45, u.p[2]);
      m.rotation.set(0.3 * Math.sin(t * 0.22 * k + u.ph), t * 0.12 * k + u.ph, 0.25 * Math.cos(t * 0.18 * k + u.ph));
      m.scale.setScalar(u.s);
    }
  }
}

// ---------- loop ----------
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  floor.getRenderTarget().setSize(innerWidth * DPR * 0.5, innerHeight * DPR * 0.5);
}
addEventListener('resize', resize);

const glowLights = [];
for (let i = 0; i < 6; i++) { const L = new THREE.PointLight(0xffffff, 0, 7, 2); L.userData.obj = null; scene.add(L); glowLights.push(L); }
const _wp = new THREE.Vector3();
function updateGlowLights() {
  const list = [];
  for (const g of art.children) { const gl = g.userData.params?.glow || 0; if (g.userData.art && gl > 0.01) list.push([gl * g.scale.x, g]); }
  list.sort((a, b) => (b[0] - a[0]) || (a[1].id - b[1].id));
  const want = list.slice(0, glowLights.length).map(e => e[1]);
  // keep lights on objects they already follow, so nothing jumps between objects
  const free = [];
  glowLights.forEach(L => { if (!want.includes(L.userData.obj)) { L.userData.obj = null; free.push(L); } });
  want.forEach(g => { if (!glowLights.some(L => L.userData.obj === g)) { const L = free.shift(); if (L) { L.userData.obj = g; L.intensity = 0; } } });
  for (const L of glowLights) {
    const g = L.userData.obj;
    const target = g ? g.userData.params.glow * 14 * Math.min(1.6, Math.max(0.5, g.scale.x)) : 0;
    L.intensity += (target - L.intensity) * 0.08;
    if (g) { g.children[0].getWorldPosition(_wp); L.position.copy(_wp); L.color.set(g.userData.params.color); }
  }
}
let first = true;
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  skyMat.uniforms.uTime.value = t;
  if (curTheme && curTheme.animEnv && !panoTex && t - envT > 1.2) { envT = t; regenEnv(); }
  sky.position.copy(camera.position);
  rebuildLiveStroke();
  const dt = t - (renderer._lastT ?? t); renderer._lastT = t;
  if (state.physics) physicsStep(dt);
  for (const g of art.children) {
    const m = g.children[0], u = g.userData; if (!m || !u.art) continue;
    const age = t - u.born;
    const pop = age < 0.6 ? 1 + Math.sin(age / 0.6 * Math.PI) * 0.18 * (1 - age / 0.6) : 1;
    m.scale.setScalar(age < 0 ? 1 : Math.min(1, age / 0.25) * pop || 0.001);
    if (state.float && g !== selected && !bodies.has(g)) {
      m.position.y = Math.sin(t * 0.8 + u.phase) * 0.12;
      m.rotation.y += u.spin * 0.01;
    }
  }
  if (ambient.visible) updateJellies(t);
  if (floaters.visible) updateFloaters(t);
  updateGlowLights();
  controls.update();
  composer.render();
  if (first) { first = false; $('load').style.opacity = 0; }
});
