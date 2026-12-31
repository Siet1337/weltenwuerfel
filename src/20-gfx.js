// ───────────────────────── Grafik-Grundgerüst ─────────────────────────
// Gerechnet wird durchgehend im linearen Farbraum, erst ganz am Ende folgen ACES und sRGB.
const canvas = $('gl');
const noStart = () => { $('bStart').textContent = 'Start nicht möglich'; $('dinfo').textContent = 'Dieser Browser kann die 3D-Grafik nicht starten. Schalte die Hardwarebeschleunigung ein oder nimm eine aktuelle Version von Chrome.'; };
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { noStart(); throw e; }
renderer.autoClear = false;
const GL = renderer.getContext(), GL2 = renderer.capabilities.isWebGL2;
const HDR = GL2 && (GL.getExtension('EXT_color_buffer_float') || GL.getExtension('EXT_color_buffer_half_float'));
// Vier Grafikstufen. Die Automatik schaltet herunter, wenn die Bildrate einbricht.
//           Auflösung              Kanten  Schatten       Proben Spiegel  Nebelschritte Leuchten Feinrauschen
const LEVELS = [
  { n: 'Niedrig', px: .65, msaa: false, sh: 0, tap: 0, re: 0, mist: 0, bloom: false, mix: 0 },
  { n: 'Mittel', px: .9, msaa: false, sh: 1024, tap: 4, re: 0, mist: 0, bloom: true, mix: 0 },
  { n: 'Hoch', px: PHONE ? 1.15 : 1.25, msaa: false, sh: 1024, tap: 5, re: 3, mist: 6, bloom: true, mix: PHONE ? 0 : 1 },
  { n: 'Ultra', px: PHONE ? 1.5 : 1.75, msaa: GL2, sh: 2048, tap: 9, re: 2, mist: 12, bloom: true, mix: 1 }
];
const Q = { ...LEVELS[PHONE ? 2 : 3], level: PHONE ? 2 : 3, lock: false, parts: PHONE ? 1300 : 2600, mobs: PHONE ? 190 : 280 };

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 1, 140);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LCAST = 1, LMIRROR = 2; // Ebenen: wirft Schatten, spiegelt sich
const SUN = v3(-.47, .79, .39).normalize();

// Von allen Shadern geteilte Lichtwerte. Sie blenden beim Weltenwechsel über.
const U = {
  uTime: { value: 0 }, uSky: { value: v3(.2, .2, .2) }, uGnd: { value: v3(.1, .1, .1) }, uSun: { value: v3(1, 1, 1) }, uL: { value: SUN },
  uFog: { value: v3() }, uHero: { value: v3() }, uHeroCol: { value: v3(1, .8, .5) }, uFogR: { value: new THREE.Vector2(15, 32) },
  uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShN: { value: 0 }, uShR: { value: .002 }, uNoise: { value: null }, uShaft: { value: .5 }
};
const LIGHT = `uniform vec3 uSky,uGnd,uSun,uFog,uHero,uHeroCol,uL; uniform vec2 uFogR; uniform float uTime,uShN,uShR,uShaft; uniform sampler2D uSh,uNoise; uniform mat4 uShM;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  float tap(vec2 u,float z){vec2 s=texture2D(uSh,u).rg;return step(z,s.x+s.y/255.+.0001);}
  // Weiche Schatten: gedrehte Spiralproben statt eines harten Vergleichs
  float shadowAt(vec3 w,float bias){ if(uShN<.5)return 1.; vec3 p=(uShM*vec4(w,1.)).xyz*.5+.5; if(p.x<.01||p.x>.99||p.y<.01||p.y>.99||p.z>1.)return 1.;
    float a=ign(gl_FragCoord.xy)*6.2832,s=0.; for(int i=0;i<9;i++){ if(float(i)>=uShN)break; float r=sqrt((float(i)+.5)/uShN)*uShR,t=a+float(i)*2.39996; s+=tap(p.xy+vec2(cos(t),sin(t))*r,p.z-bias); } return s/uShN; }
  // Lücken im Blätterdach oder Gewölbe: Muster entlang der Lichtrichtung projiziert
  float cookie(vec3 w){ vec2 q=w.xz-uL.xz/uL.y*w.y; float n=texture2D(uNoise,q*.021+vec2(uTime*.0022,uTime*.0014)).r*.7+texture2D(uNoise,q*.058-vec2(uTime*.003,0.)).g*.3; return smoothstep(.40,.60,n); }
  float D_GGX(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.14159*d*d);}
  float V_S(float nv,float nl,float r){float k=(r+1.)*(r+1.)/8.;return 1./(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k));}
  float fogK(vec3 w){return smoothstep(uFogR.x,uFogR.y,distance(w.xz,uHero.xz));}`;

// ── Modelle aus einfachen Körpern: b Quader, c Zylinder, k Kegel, s Kugel, o Oktaeder, d Dodekaeder, t Ring ──
function prim(t, a) {
  switch (t) {
    case 'b': return new THREE.BoxGeometry(a[0], a[1], a[2]);
    case 'c': return new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] || 7);
    case 'k': return new THREE.ConeGeometry(a[0], a[1], a[2] || 6);
    case 's': return new THREE.IcosahedronGeometry(a[0], a[1] === undefined ? 1 : a[1]);
    case 'o': return new THREE.OctahedronGeometry(a[0]);
    case 'd': return new THREE.DodecahedronGeometry(a[0]);
    case 't': return new THREE.TorusGeometry(a[0], a[1], a[2] || 5, a[3] || 12);
  }
}
// p = [Typ, Maße, Position, Farbe, {r:Drehung, s:Skalierung, g:Leuchten}], mat = {q:Rauheit, m:Metall, t:Lichtdurchlass}
function model(parts, mat = {}) {
  const pos = [], nor = [], col = [], mt = [];
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), A = v3(), B = v3(), C = v3(), n = v3();
  for (const [t, a, p, c, o = {}] of parts) {
    let g = prim(t, a); if (g.index) g = g.toNonIndexed();
    e.set(...(o.r || [0, 0, 0])); q.setFromEuler(e); m.compose(v3(...p), q, v3(...(o.s || [1, 1, 1]))); g.applyMatrix4(m);
    const P = g.attributes.position.array, base = rgb(c), gl = o.g || 0;
    for (let i = 0; i < P.length; i += 9) {
      A.fromArray(P, i); B.fromArray(P, i + 3); C.fromArray(P, i + 6); n.copy(B).sub(A).cross(C.clone().sub(A)).normalize();
      const jit = gl ? 1 : .88 + Math.abs(Math.sin(i * 12.9898 + P[i] * 78.2)) * .24;
      for (const V of [A, B, C]) { pos.push(V.x, V.y, V.z); nor.push(n.x, n.y, n.z); const ao = gl ? 1 : lerp(.40, 1.08, clamp(V.y / 1.3)); col.push(base[0] * jit * ao, base[1] * jit * ao, base[2] * jit * ao); mt.push(gl, mat.q || .72, mat.m || 0, mat.t || 0); }
    }
  }
  const g = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  at('position', pos, 3); at('normal', nor, 3); at('aCol', col, 3); at('aMat', mt, 4); return g;
}

const matModel = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `attribute vec3 aCol; attribute vec4 aMat; attribute vec4 iTint; varying vec3 vN,vC,vW; varying vec4 vM,vT;
  void main(){ mat3 m=mat3(instanceMatrix); vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    vN=m*(normal/s); vC=aCol; vM=aMat; vT=iTint; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `${LIGHT} varying vec3 vN,vC,vW; varying vec4 vM,vT;
  void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),H=normalize(uL+V); vec3 base=vC*vT.rgb; float ro=vM.y,me=vM.z,tr=vM.w,nv=max(dot(N,V),.02),nl=dot(N,uL),lit=max(nl,0.);
    float sh=nl>0.?shadowAt(vW+N*.05,.0022):0.;
    vec3 F0=mix(vec3(.04),base,me),F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.); float ao=mix(.55,1.,smoothstep(0.,1.1,vW.y));
    vec3 hemi=mix(uGnd,uSky,N.y*.5+.5)*ao; vec3 c=base*(1.-me)*(hemi+uSun*lit*sh);
    c+=uSun*sh*lit*F*D_GGX(max(dot(N,H),0.),max(ro,.12))*V_S(nv,max(lit,.02),ro);
    vec3 R=reflect(-V,N); vec3 env=mix(uGnd,uSky*1.5,smoothstep(-.3,.6,R.y)); c+=env*(F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.))*(1.-ro*.6)*ao;
    // Lichtdurchlass (Subsurface): weiches Umgreifen plus Gegenlicht durch den Körper
    if(tr>0.){ float wrap=max((nl+.6)/1.6,0.)-lit; float back=pow(max(dot(V,-normalize(uL+N*.45)),0.),2.5); c+=base*sqrt(base)*(uSun*(wrap*.55+back*1.4)+uSky*.7)*tr; }
    vec3 d=uHero+vec3(0.,1.7,0.)-vW; float q=dot(d,d); c+=base*uHeroCol*(max(dot(N,d/sqrt(q)),0.)+tr*.35)/(1.+q*.16);
    c+=(uSky+uSun*.25)*pow(1.-nv,4.)*.35;
    c=mix(c,base*2.0,vM.x); c=mix(c,vec3(2.2,1.7,1.3),vT.a*.62); c=mix(c,uFog,fogK(vW)); gl_FragColor=vec4(c,1.); }`
});
const matDepth = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, vertexShader: `void main(){
  #ifdef USE_INSTANCING
  vec4 w=instanceMatrix*vec4(position,1.);
  #else
  vec4 w=modelMatrix*vec4(position,1.);
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: 'void main(){float z=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);}'
});

// Eine Gruppe gleicher Modelle, in einem einzigen Zeichenaufruf
class Batch {
  constructor(geo, cap, cast = true) {
    this.cap = cap; this.n = 0; this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tint.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iTint', this.tint);
    this.mesh = new THREE.InstancedMesh(geo, matModel, cap); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.visible = false; this.mesh.layers.enable(LMIRROR); if (cast) this.mesh.layers.enable(LCAST); scene.add(this.mesh);
  }
  add(x, y, z, yaw, sx, sy, sz, r = 1, g = 1, b = 1, f = 0, pit = 0, rol = 0) {
    if (this.n >= this.cap) return;
    const M = this.mesh.instanceMatrix.array, T = this.tint.array, i = this.n * 16, j = this.n * 4; this.n++;
    const c1 = Math.cos(yaw), s1 = Math.sin(yaw), c2 = Math.cos(pit), s2 = Math.sin(pit), c3 = Math.cos(rol), s3 = Math.sin(rol);
    M[i] = (c1 * c3 + s1 * s2 * s3) * sx; M[i + 1] = c2 * s3 * sx; M[i + 2] = (-s1 * c3 + c1 * s2 * s3) * sx; M[i + 3] = 0;
    M[i + 4] = (-c1 * s3 + s1 * s2 * c3) * sy; M[i + 5] = c2 * c3 * sy; M[i + 6] = (s1 * s3 + c1 * s2 * c3) * sy; M[i + 7] = 0;
    M[i + 8] = s1 * c2 * sz; M[i + 9] = -s2 * sz; M[i + 10] = c1 * c2 * sz; M[i + 11] = 0;
    M[i + 12] = x; M[i + 13] = y; M[i + 14] = z; M[i + 15] = 1; T[j] = r; T[j + 1] = g; T[j + 2] = b; T[j + 3] = f;
  }
  flush() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) { m.instanceMatrix.updateRange.count = this.n * 16; m.instanceMatrix.needsUpdate = true; this.tint.updateRange.count = this.n * 4; this.tint.needsUpdate = true; }
    this.n = 0;
  }
}

// ───────────────────────── Bodenmuster: einmal gebacken, nahtlos kachelbar ─────────────────────────
// Karte A: Farbe + Leuchten. Karte B: Normale (xz), Rauheit (0 = Wasser), Umgebungsverdeckung.
// Liegen Poly-Haven-Texturen vor, liefern sie Farbe, Normale, Rauheit und AO; Lava, Neon, Eis und Wasser kommen darüber.
const NOISE = `
float h1(vec2 i,float P){i=mod(i,P);return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
vec2 h2(vec2 i,float P){i=mod(i,P);return fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5453);}
float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i,P),h1(i+vec2(1,0),P),f.x),mix(h1(i+vec2(0,1),P),h1(i+vec2(1,1),P),f.x),f.y);}
float fbm(vec2 p,float P){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p,P);p*=2.;P*=2.;a*=.5;}return s;}
vec4 vor(vec2 p,float P){vec2 n=floor(p),f=fract(p),mg=vec2(0.),mr=vec2(0.);float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),r=g+h2(n+g,P)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
  float ed=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(float(i),float(j)),r=g+h2(n+g,P)-f;if(dot(mr-r,mr-r)>.0001)ed=min(ed,dot(.5*(mr+r),normalize(r-mr)));}
  return vec4(sqrt(md),ed,mod(n+mg,P));}`;
const BAKE = `precision highp float; varying vec2 vUv; uniform int W,uOut; uniform float uPH,uRep; uniform vec3 uGain; uniform sampler2D pD,pN,pM;${NOISE}
vec4 slab(vec2 p){float r=floor(p.y/2.),o=h1(vec2(r,3.),16.)*4.;float x=p.x+o,c=floor(x/4.),w=4.,fx=mod(x,4.);
  if(h1(vec2(c,r),8.+8.*step(8.,r))>.45){w=2.;if(fx>2.){fx-=2.;c+=.5;}}float fy=mod(p.y,2.);return vec4(min(min(fx,w-fx),min(fy,2.-fy)),mod(c,8.),r,w);}
float M(vec2 p){return fbm(p*.25+3.,8.);}
// Wasser: Tümpel im Feenwald, Pfützen im Verlies und in der Neonstadt
float water(vec2 p){float m=M(p)+.05*(vn(p*1.5,48.)-.5); if(W==1)return smoothstep(.565,.59,m); if(W==0)return smoothstep(.60,.622,m); if(W==2)return smoothstep(.545,.60,m); return 0.;}
float H(vec2 p){
  if(W==0){vec4 s=slab(p+.12*(vec2(vn(p*2.,64.),vn(p*2.+9.,64.))-.5));float t=h1(s.yz*2.,32.);return smoothstep(.02,.16,s.x)*(.5+.35*t)*(1.-uPH)+fbm(p*2.,64.)*.22;}
  if(W==1)return fbm(p,32.)*.75+fbm(p*4.,128.)*.35*(1.-uPH);
  if(W==2){vec2 c=abs(mod(p,4.)-2.);float b=2.-max(c.x,c.y);return smoothstep(.02,.07,b)*.4+vn(p*8.,256.)*.04*(1.-uPH);}
  if(W==3){vec4 v=vor(p*.5+.18*(fbm(p,32.)-.5),16.);return smoothstep(.02,.22,v.y)*.8+fbm(p*2.,64.)*.35*(1.-uPH);}
  if(W==4)return fbm(p*.5,16.)*.9+fbm(p*3.,96.)*.12*(1.-uPH);
  vec4 v=vor(p*.375,12.);return smoothstep(.05,.10,v.y)*(.5+.3*h1(v.zw,12.))+fbm(p*2.,64.)*.12*(1.-uPH);}
vec4 C(vec2 p,out float rough){float n=fbm(p,32.),m=M(p);vec3 c;float e=0.;rough=.85;vec3 ph=texture2D(pD,p/uRep).rgb*uGain;float pr=texture2D(pM,p/uRep).g;if(uPH>.5)rough=clamp(pr,.25,1.);
  if(W==0){vec2 q=p+.12*(vec2(vn(p*2.,64.),vn(p*2.+9.,64.))-.5);vec4 s=slab(q);float t=h1(s.yz*2.,32.);
    c=mix(vec3(.25,.215,.205),vec3(.46,.40,.345),t)*(.7+.6*n);c=mix(vec3(.07,.055,.05),c,smoothstep(.02,.12,s.x));float cr=1.-smoothstep(.0,.035,abs(fbm(p*1.5+7.,48.)-.48));c*=1.-.35*cr*step(.5,t);if(uPH>.5)c=ph;
    float moss=smoothstep(.50,.60,m)*smoothstep(.42,.6,n);c=mix(c,vec3(.19,.25,.10)*(.6+n*.8),moss*.65);}
  else if(W==1){c=mix(vec3(.09,.19,.13),vec3(.25,.42,.18),n*1.15);float path=smoothstep(.46,.39,m);c=mix(c,vec3(.30,.23,.15)*(.6+n),path*.85);if(uPH>.5)c=mix(ph,ph*vec3(.78,1.18,.72),smoothstep(.35,.6,n));
    vec4 k=vor(p*3.,96.);c=mix(c,vec3(.30,.54,.23),(1.-smoothstep(.10,.24,k.x))*(1.-path)*.45*step(.4,h1(k.zw,96.))*(1.-uPH*.6));
    vec4 f=vor(p*.75,24.);float g=h1(f.zw,24.);if(g>.62){float s=(1.-smoothstep(.05,.10,f.x))*(1.-water(p));vec3 fc=g>.82?vec3(1.,.48,.80):vec3(.55,1.,.85);c=mix(c,fc,s);e=max(e,s*.7);}}
  else if(W==2){c=mix(vec3(.085,.085,.13),vec3(.15,.145,.21),n);if(uPH>.5)c=ph*vec3(.62,.62,.80);vec2 a=abs(mod(p,4.)-2.);c*=.55+.45*smoothstep(.02,.06,2.-max(a.x,a.y));
    vec2 g=mod(p,2.)-1.,i=floor(p/2.);if(h1(i,16.)>.5)g.x=-g.x;float l=min(abs(length(g-vec2(1.))-1.),abs(length(g+vec2(1.))-1.));
    float on=step(.62,h1(floor(p/4.),8.));float t=(1.-smoothstep(.015,.045,l))*on;c=mix(c,vec3(.10,.75,.85),t*.8);e=max(e,t*.45);
    vec2 b=abs(mod(p+4.,8.)-4.);float lx=1.-smoothstep(.04,.09,b.x),ly=1.-smoothstep(.04,.09,b.y);c+=vec3(1.,.12,.55)*exp(-b.x*5.)*.16+vec3(.08,.75,1.)*exp(-b.y*5.)*.13;c=mix(c,vec3(1.,.20,.62),lx);c=mix(c,vec3(.15,.90,1.),ly);e=max(e,max(lx,ly)*.9);}
  else if(W==3){vec4 v=vor(p*.5+.18*(n-.5),16.);float w=.045+.12*smoothstep(.45,.7,m);float lava=1.-smoothstep(w*.4,w,v.y),pool=smoothstep(.655,.70,m);lava=max(lava,pool);
    c=mix(vec3(.13,.095,.095),vec3(.30,.205,.18),h1(v.zw,16.)*.6+n*.5);if(uPH>.5)c=mix(vec3(dot(ph,vec3(.33))),ph,.45)*vec3(.95,.80,.78);c=mix(c,vec3(.45,.10,.03),(1.-smoothstep(w,w+.22,v.y))*.6);
    vec3 hot=mix(vec3(.95,.20,.03),vec3(1.,.66,.18),smoothstep(.40,.75,fbm(p*1.5,48.)));c=mix(c,hot,lava);e=lava;rough=mix(rough,.6,lava);}
  else if(W==4){c=mix(vec3(.46,.55,.66),vec3(.70,.78,.86),n*1.1);if(uPH>.5)c=ph*(.75+.4*n);float ice=smoothstep(.49,.53,m);c=mix(c,vec3(.17,.36,.52)*(.7+.7*n),ice*.9);rough=mix(rough,.13,ice);
    vec4 v=vor(p*.5+.3*(n-.5),16.);float cr=(1.-smoothstep(.008,.03,v.y))*ice;c=mix(c,vec3(.80,.95,1.),cr*.8);rough=mix(rough,.6,cr);vec4 s=vor(p*2.,64.);float sp=(1.-smoothstep(.02,.05,s.x))*step(.85,h1(s.zw,64.))*(1.-ice);e=max(e,sp*.6);c=mix(c,vec3(1.),sp);}
  else{vec4 v=vor(p*.375,12.);float gap=1.-smoothstep(.05,.085,v.y),t=h1(v.zw,12.);c=mix(vec3(.15,.12,.24),vec3(.29,.23,.42),t*.6+n*.45);if(uPH>.5)c=ph*mix(vec3(.50,.42,.86),vec3(.72,.58,1.05),t);float en=1.-smoothstep(.01,.03,abs(fract(v.x*3.)-.5));c*=1.-.35*en*step(.5,t);
    vec3 sp=mix(vec3(.03,.015,.09),vec3(.42,.13,.60),smoothstep(.35,.75,fbm(p*.5+5.,16.)));vec4 st=vor(p*3.,96.);float star=(1.-smoothstep(.03,.09,st.x))*step(.55,h1(st.zw,96.));
    c=mix(c,sp+star,gap);e=gap*(.35+star*.65);float rimL=smoothstep(.13,.085,v.y)*(1.-gap);c=mix(c,vec3(.60,.42,1.),rimL*.8);e=max(e,rimL*.4);rough=mix(min(rough,.55),.9,gap);}
  float w=water(p),shore=smoothstep(.10,.0,abs(w-.5)); if(W!=2){c=mix(c,c*.55,smoothstep(0.,.5,w));} rough=mix(rough,W==2?.10:0.,w); rough=mix(rough,.3,shore*.3*step(.01,w)); return vec4(c,e*(W==2?1.:1.-w));}
void main(){vec2 p=vUv*32.; float ro; vec4 c=C(p,ro); if(uOut==0){gl_FragColor=vec4(clamp(c.rgb,0.,1.),c.a);return;}
  float d=.05,h=H(p),hx=H(p+vec2(d,0.))-h,hy=H(p+vec2(0.,d))-h; float w=water(p); vec2 g=vec2(-hx,-hy)/d*.30; float ao=1.; if(uPH>.5){vec3 t=texture2D(pN,p/uRep).xyz*2.-1.;g+=t.xy/max(t.z,.3)*1.1;ao=texture2D(pM,p/uRep).r;}
  float o=0.;for(int i=0;i<6;i++){float a=float(i)*1.0472;o+=max(H(p+vec2(cos(a),sin(a))*.22)-h,0.);} ao*=clamp(1.-o*.42,.35,1.); g*=1.-w; ao=mix(ao,1.,w); vec3 N=normalize(vec3(g.x,1.,g.y)); gl_FragColor=vec4(N.x*.5+.5,N.z*.5+.5,ro,ao);}`;

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.BufferGeometry(); quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadScene = new THREE.Scene(), quad = new THREE.Mesh(quadGeo); quad.frustumCulled = false; quadScene.add(quad);
const VQ = 'varying vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, un, o = {}) => new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, ...o });
function draw(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
const tileRT = s => { const rt = new THREE.WebGLRenderTarget(s, s, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.anisotropy = Math.min(PHONE ? 2 : 6, renderer.capabilities.getMaxAnisotropy()); return rt; };

// Poly Haven (CC0): je Welt eine Bodentextur, `rep` = Kantenlänge einer Kachel in Spielmetern, `g` = Helligkeit
const POLY = [
  { id: 'cobblestone_floor_08', rep: 8, g: [.80, .77, .75] }, { id: 'forrest_ground_01', rep: 8, g: [1.0, 1.05, .95] }, { id: 'asphalt_02', rep: 8, g: [1, 1, 1] },
  { id: 'burned_ground_01', rep: 32 / 6, g: [1, .92, .90] }, { id: 'snow_02', rep: 8, g: [1.12, 1.2, 1.3] }, { id: 'moon_01', rep: 8, g: [1, 1, 1] }
];
const groundTex = [], groundRT = []; let bakeMat = null, white = null;
function bakeGround(i, src) {
  if (!white) { white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; }
  if (!bakeMat) bakeMat = pass(BAKE, { W: { value: 0 }, uOut: { value: 0 }, uPH: { value: 0 }, uRep: { value: 8 }, uGain: { value: v3(1, 1, 1) }, pD: { value: white }, pN: { value: white }, pM: { value: white } });
  const s = window.wwBake || (PHONE ? 1024 : 2048), r = groundRT[i] || (groundRT[i] = [tileRT(s), tileRT(s)]), u = bakeMat.uniforms; u.W.value = i; u.uPH.value = src ? 1 : 0; u.uRep.value = POLY[i].rep; u.uGain.value.set(...POLY[i].g); u.pD.value = src ? src[0] : white; u.pN.value = src ? src[1] : white; u.pM.value = src ? src[2] : white;
  for (let k = 0; k < 2; k++) { u.uOut.value = k; draw(bakeMat, r[k]); } renderer.setRenderTarget(null); groundTex[i] = { a: r[0].texture, n: r[1].texture };
}
async function loadPoly(base) { // nur wenn der eigene Server da ist; sonst bleibt der berechnete Boden
  const L = new THREE.TextureLoader(), get = u => new Promise((ok, no) => L.load(u, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; ok(t); }, undefined, no));
  const order = [G.world, 0, 1, 2, 3, 4, 5].filter((v, k, a) => a.indexOf(v) === k); for (const i of order) { try { const src = await Promise.all(['diff', 'nor_gl', 'arm'].map(m => get(`${base}${POLY[i].id}_${m}.jpg`))); bakeGround(i, src); src.forEach(t => t.dispose()); G.poly = (G.poly || 0) + 1; } catch (e) { /* bleibt berechnet */ } await new Promise(r => setTimeout(r, 30)); }
}
// Rauschen für Lichtmuster, Nebel, Wellen und Caustics
function bakeNoise() { const rt = tileRT(512), m = pass(`precision highp float; varying vec2 vUv;${NOISE} void main(){vec2 p=vUv*8.; vec2 w=vec2(vn(p,8.),vn(p+4.,8.))*.6; vec4 v=vor(p+w,8.); gl_FragColor=vec4(fbm(p*.5,4.),fbm(p+2.7,8.),pow(1.-smoothstep(0.,.34,v.y),2.2),fbm(p*2.+1.3,16.));}`, {}); draw(m, rt); renderer.setRenderTarget(null); m.dispose(); U.uNoise.value = rt.texture; }

const matGround = new THREE.ShaderMaterial({
  uniforms: { ...U, tA: { value: null }, tB: { value: null }, nA: { value: null }, nB: { value: null }, uC: { value: new THREE.Vector2() }, uR: { value: 999 }, uEdge: { value: v3(1, 1, 1) }, uMix: { value: 1 }, uRe: { value: null }, uReOn: { value: 0 }, uReM: { value: new THREE.Matrix4() } },
  vertexShader: 'varying vec3 vW; varying vec4 vR; uniform mat4 uReM; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uReM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `${LIGHT} uniform sampler2D tA,tB,nA,nB,uRe; uniform vec2 uC; uniform float uR,uMix,uReOn; uniform vec3 uEdge; varying vec3 vW; varying vec4 vR;
  void main(){ vec2 u=vW.xz/32.,q=vW.xz-uC; float an=atan(q.y,q.x),d=length(q)+sin(an*9.+uTime*3.)*.35+sin(an*23.-uTime*5.)*.18,k=step(d,uR);
    vec4 no=texture2D(uNoise,vW.xz*.013); vec3 V=normalize(cameraPosition-vW);
    vec4 a=mix(texture2D(tA,u),texture2D(tB,u),k),n=mix(texture2D(nA,u),texture2D(nB,u),k);
    // Feines Rauschen gegen Wiederholungen: gedrehte zweite Lage plus große Helligkeitsflecken
    if(uMix>.5&&n.z>.2&&a.a<.05){ vec2 u2=mat2(.8,.6,-.6,.8)*u*1.37+.37; vec4 a2=mix(texture2D(tA,u2),texture2D(tB,u2),k); float z=smoothstep(.42,.58,no.r)*step(a2.a,.05)*step(.2,mix(texture2D(nA,u2),texture2D(nB,u2),k).z); a.rgb=mix(a.rgb,a2.rgb,z*.45); }
    vec3 al=pow(a.rgb,vec3(2.2))*(.74+.52*no.g); float ro=n.z,ao=n.w,wa=1.-smoothstep(.03,.09,ro); vec2 g=n.xy*2.-1.; vec3 N=normalize(vec3(g.x,sqrt(max(.05,1.-dot(g,g))),g.y));
    float ca=0.; if(wa>.01){ vec2 w1=vW.xz*.11+uTime*vec2(.012,.016),w2=vW.xz*.17-uTime*vec2(.015,.010); vec2 r=vec2(texture2D(uNoise,w1).a-texture2D(uNoise,w1+vec2(.02,0.)).a,texture2D(uNoise,w2).a-texture2D(uNoise,w2+vec2(0.,.02)).a); N=normalize(mix(N,vec3(r.x*.55,1.,r.y*.55),wa));
      // Caustics: zwei gegenläufige Netze, nur die Schnittmenge bleibt hell
      vec2 wp=(vec2(texture2D(uNoise,vW.xz*.031+uTime*.011).r,texture2D(uNoise,vW.xz*.031-uTime*.009+.5).r)-.5)*.22; ca=texture2D(uNoise,vW.xz*.062+wp).b*.75+texture2D(uNoise,vW.xz*.083-wp*1.3+.3).b*.45; ca*=ca; al=mix(al,al*vec3(.16,.42,.46)+vec3(.002,.016,.022),wa); ro=mix(ro,.07,wa); }
    float nl=max(dot(N,uL),0.),nv=max(dot(N,V),.02),sh=shadowAt(vW+vec3(0.,.02,0.),.0012); float ck=mix(1.,cookie(vW)*1.25+.25,uShaft*.8); vec3 sun=uSun*sh*ck,Hh=normalize(uL+V);
    vec3 c=al*(mix(uGnd,uSky,N.y*.5+.5)*ao+sun*nl*mix(ao,1.,.5)); c+=vec3(.07,.24,.25)*sun*ca*wa*1.1; c+=sun*nl*(.04+.96*pow(1.-max(dot(V,Hh),0.),5.))*D_GGX(max(dot(N,Hh),0.),max(ro,.09))*V_S(nv,max(nl,.02),ro);
    vec3 hd=uHero+vec3(0.,2.4,0.)-vW; float hq=dot(hd,hd); c+=al*uHeroCol*max(dot(N,hd/sqrt(hq)),0.)*2.2/(1.+hq*.10)*mix(ao,1.,.4);
    // Planare Spiegelung auf Wasser, Eis und nassem Asphalt
    float gl=smoothstep(.40,.06,ro); if(gl>.01){ float F=.05+.95*pow(1.-nv,4.); vec3 re=uSky*.8; if(uReOn>.5){ vec2 ru=vR.xy/vR.w+N.xz*vec2(.05,.04); re=texture2D(uRe,clamp(ru,.002,.998)).rgb; } c=mix(c,re,clamp(gl*(F*1.7+.16),0.,.85)*mix(1.,.8,wa)); }
    float pu=.80+.25*sin(vW.x*.55+vW.z*.42-uTime*1.7); c+=pow(a.rgb,vec3(2.2))*a.a*2.0*pu;
    float w=uR-d; c+=uEdge*(exp(-abs(w)*1.4)*2.6+exp(-max(w,0.)*.4)*step(0.,w)*.25);
    c=mix(c,uFog,fogK(vW)); gl_FragColor=vec4(c,1.); }`
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), matGround); ground.rotation.x = -Math.PI / 2; ground.frustumCulled = false; ground.renderOrder = -5; scene.add(ground);

// ───────────────────────── Volumetrischer Nebel mit Lichtstrahlen ─────────────────────────
// Eine Schicht über dem Boden, durch die jeder Sehstrahl schrittweise läuft. Licht fällt durch dasselbe Muster wie auf den Boden.
const MISTH = 7.5;
const matMist = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { ...U, uSteps: { value: 10 }, uMist: { value: .5 }, uMistCol: { value: v3(.3, .3, .3) } }, vertexShader: 'varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `${LIGHT} uniform float uSteps,uMist; uniform vec3 uMistCol; varying vec3 vW;
  void main(){ vec3 D=normalize(vW-cameraPosition); float L=min(vW.y/max(-D.y,.05),26.),st=L/uSteps,t=st*ign(gl_FragCoord.xy+5.588238*mod(floor(uTime*60.),64.)); vec3 acc=vec3(0.); float T=1.;
    for(int i=0;i<12;i++){ if(float(i)>=uSteps)break; vec3 p=vW+D*t; t+=st; float y=max(p.y,0.);
      float a=texture2D(uNoise,p.xz*.019+vec2(uTime*.004,y*.02)).g*.62+texture2D(uNoise,p.xz*.052-vec2(uTime*.007,y*.035-uTime*.003)).a*.38;
      float hd=distance(p.xz,uHero.xz),low=smoothstep(.40,.66,a)*exp(-y*1.15)*mix(.25,1.,smoothstep(1.5,7.,hd))*uMist,dust=.010+.006*a;
      float ck=cookie(p),sh=uShN>8.?shadowAt(p,.002):1.; vec3 li=uSky*.55+uMistCol*.6+uSun*(.10+.35*ck*sh)+uHeroCol*.5/(1.+hd*hd*.25);
      vec3 ray=uSun*ck*sh*uShaft*.070; float de=(low*.30+dust*uMist)*st,at=exp(-de); acc+=T*(li*(1.-at)*.75+ray*st*exp(-y*.10)); T*=at; }
    float f=1.-fogK(vW+D*L); gl_FragColor=vec4(acc*f,(1.-T)*f); }`
});
const mist = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), matMist); mist.rotation.x = -Math.PI / 2; mist.position.y = MISTH; mist.frustumCulled = false; mist.renderOrder = 2; scene.add(mist);
