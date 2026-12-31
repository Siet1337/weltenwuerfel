// ───────────────────────── Bodenzeichen: Schatten, Kreise, Warnflächen, Wolken ─────────────────────────
const DEC = { glow: 0, shadow: 1, ring: 2, warn: 3, bar: 4, rune: 5, hole: 6, cloud: 7, fire: 8 };
class Decals {
  constructor(cap) {
    this.cap = cap; this.n = 0; const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.A = mk('iA', 4); this.B = mk('iB', 4); this.C = mk('iC', 3);
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA,iB; attribute vec3 iC; varying vec2 vP; varying vec4 vB; varying vec3 vC; varying vec2 vS;
      void main(){ vP=position.xz; vB=iB; vC=iC; vS=iA.zw; float c=cos(iB.x),s=sin(iB.x); vec2 q=position.xz*iA.zw; q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y); gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+q.x,.05+iB.y*.002,iA.y+q.y,1.); }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying vec4 vB; varying vec3 vC; varying vec2 vS;
      float n2(vec2 p){return .5+.25*sin(p.x*3.1+uTime*1.3+sin(p.y*2.7-uTime))+.25*sin(p.y*4.3-uTime*1.7+sin(p.x*3.7));}
      void main(){ float r=length(vP),a=vB.w,k=0.,p=vB.z; vec3 c=vC; int t=int(vB.y+.5); if(t!=4&&r>1.)discard;
        if(t==0){a*=pow(1.-r,2.);}
        else if(t==1){a*=smoothstep(1.,.25,r);k=1.;c=vec3(0.);}
        else if(t==2){a*=smoothstep(1.-p,1.-p*.5,r)*smoothstep(1.,1.-p*.35,r);}
        else if(t==3){float w=.07/max(vS.x*.4,.4);float e=smoothstep(1.-w*1.6,1.-w,r)*smoothstep(1.,1.-w*.5,r);float f=step(r,p)*(.30+.25*smoothstep(p-.25,p,r));a*=e+f+.10;k=.55;c=mix(c,vec3(1.,.95,.85),e*.35);}
        else if(t==4){float e=smoothstep(.8,.96,abs(vP.x));a*=.22+.35*e+.35*step(abs(vP.x),p);k=.45;}
        else if(t==5){float an=atan(vP.y,vP.x);float g=smoothstep(.04,.0,abs(r-.94))+smoothstep(.03,.0,abs(r-.76));float z=step(.80,r)*step(r,.90)*step(.45,fract(an*3.8197))*step(.3,fract(an*11.459));float s=smoothstep(.03,0.,abs(r*cos(mod(an,1.0472)-.5236)-.62));a*=g+z*.6+s*.5+.05;}
        else if(t==6){float an=atan(vP.y,vP.x);float s=.5+.5*sin(an*3.+9.*r-uTime*7.);float core=smoothstep(.34,.26,r);c=mix(c*(.35+s),vec3(1.),smoothstep(.06,0.,abs(r-.34)))*(1.-core);a*=smoothstep(1.,.35,r);k=mix(.6,1.,core);if(core>.5){gl_FragColor=vec4(0.,0.,0.,vB.w);return;}}
        else if(t==7){float q=n2(vP*vS.x*1.4);a*=smoothstep(1.,.55,r+q*.28)*(.35+.65*q);k=.35;c*=.55+q;}
        else{float q=n2(vP*vS.x*1.7+3.);a*=smoothstep(1.,.5,r+q*.35)*(.3+q);k=.25;c=mix(c,vec3(1.,.85,.35),smoothstep(.55,.95,q));}
        gl_FragColor=vec4(c*a,min(a,1.)*k); }`
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; scene.add(this.mesh); this.g = g;
  }
  add(t, x, z, sx, sz, col, a = 1, prog = 0, rot = 0) {
    if (this.n >= this.cap) return; if (t === 1 && Q.sh) a *= .62; const i = this.n++ * 4, j = (this.n - 1) * 3, A = this.A.array, B = this.B.array, C = this.C.array;
    A[i] = x; A[i + 1] = z; A[i + 2] = sx; A[i + 3] = sz; B[i] = rot; B[i + 1] = t; B[i + 2] = prog; B[i + 3] = a; C[j] = col[0]; C[j + 1] = col[1]; C[j + 2] = col[2];
  }
  flush() { this.g.instanceCount = this.n; for (const [a, s] of [[this.A, 4], [this.B, 4], [this.C, 3]]) { a.updateRange.count = Math.max(1, this.n) * s; a.needsUpdate = true; } this.n = 0; }
}

// ───────────────────────── Funken ─────────────────────────
class Sparks {
  constructor(cap, sc = scene) {
    this.cap = cap; this.n = 0; this.P = new Float32Array(cap * 3); this.C = new Float32Array(cap * 4); this.S = new Float32Array(cap);
    this.V = new Float32Array(cap * 3); this.L = new Float32Array(cap * 2); this.K = new Float32Array(cap * 3); this.D = new Float32Array(cap * 3);
    const g = this.g = new THREE.BufferGeometry(), at = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.a = [at('position', this.P, 3), at('aC', this.C, 4), at('aS', this.S, 1)];
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 600 } },
      vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){vC=aC;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(aS*uH/-m.z,1.,90.);}',
      fragmentShader: 'varying vec4 vC; void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float a=(1.-r)*(1.-r);gl_FragColor=vec4(vC.rgb*vC.a*(a+.8*smoothstep(.25,0.,r)),1.);}'
    });
    this.mesh = new THREE.Points(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.layers.enable(LMIRROR); sc.add(this.mesh);
  }
  // col als [r,g,b], life in s, size in Welteinheiten, g = Schwerkraft, drag 0-1 pro s
  add(x, y, z, vx, vy, vz, col, life, size, g = 0, drag = 1.5) {
    let i = this.n; if (i >= this.cap) i = Math.random() * this.cap | 0; else this.n++;
    const a = i * 3; this.P[a] = x; this.P[a + 1] = y; this.P[a + 2] = z; this.V[a] = vx; this.V[a + 1] = vy; this.V[a + 2] = vz;
    this.K[a] = col[0]; this.K[a + 1] = col[1]; this.K[a + 2] = col[2]; this.L[i * 2] = life; this.L[i * 2 + 1] = life; this.D[a] = size; this.D[a + 1] = g; this.D[a + 2] = drag;
  }
  burst(x, y, z, n, col, sp, life, size, g = 6, up = .6) {
    if (Q.level < 2) n = Math.ceil(n * .5);
    for (let i = 0; i < n; i++) { const a = rnd(TAU), s = sp * rnd(.25, 1), e = rnd(-.2, 1) * up; this.add(x, y, z, Math.cos(a) * s, e * sp, Math.sin(a) * s, col, life * rnd(.5, 1), size * rnd(.6, 1.2), g); }
  }
  step(dt) {
    const { P, V, L, K, D, C, S } = this; let n = this.n;
    for (let i = 0; i < n; i++) {
      if ((L[i * 2] -= dt) <= 0) {
        n--; if (i !== n) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = P[n * 3 + k]; V[i * 3 + k] = V[n * 3 + k]; K[i * 3 + k] = K[n * 3 + k]; D[i * 3 + k] = D[n * 3 + k]; } L[i * 2] = L[n * 2]; L[i * 2 + 1] = L[n * 2 + 1]; }
        i--; continue;
      }
      const a = i * 3, dr = Math.max(0, 1 - D[a + 2] * dt); V[a] *= dr; V[a + 2] *= dr; V[a + 1] = V[a + 1] * dr - D[a + 1] * dt;
      P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt; if (P[a + 1] < .05 && !this.free) { P[a + 1] = .05; V[a + 1] *= -.35; }
      const t = L[i * 2] / L[i * 2 + 1]; C[i * 4] = K[a]; C[i * 4 + 1] = K[a + 1]; C[i * 4 + 2] = K[a + 2]; C[i * 4 + 3] = Math.min(1, t * 2.2); S[i] = D[a] * (.35 + .65 * t);
    }
    this.n = n; this.g.setDrawRange(0, n); for (const b of this.a) { b.updateRange.count = Math.max(1, n) * b.itemSize; b.needsUpdate = true; }
  }
}

// ───────────────────────── Strahlen: Blitze, Laser, Lichtsäulen ─────────────────────────
class Beams {
  constructor(cap) {
    this.cap = cap; this.n = 0; this.P = new Float32Array(cap * 12); this.U = new Float32Array(cap * 8); this.C = new Float32Array(cap * 16);
    const g = this.g = new THREE.BufferGeometry(), at = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.a = [at('position', this.P, 3), at('aU', this.U, 2), at('aC', this.C, 4)];
    const ix = []; for (let i = 0; i < cap; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 aU; attribute vec4 aC; varying vec2 vU; varying vec4 vC; void main(){vU=aU;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){float d=abs(vU.x);float a=pow(1.-d,2.2),k=smoothstep(.32,.05,d);gl_FragColor=vec4((vC.rgb*a*1.7+vec3(k)*1.6)*vC.a*vU.y,1.);}'
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.layers.enable(LMIRROR); scene.add(this.mesh);
  }
  add(x0, y0, z0, x1, y1, z1, w, c, a = 1, f0 = 1, f1 = 1) {
    if (this.n >= this.cap) return; const cx = camera.position.x - x0, cy = camera.position.y - y0, cz = camera.position.z - z0, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    let sx = dy * cz - dz * cy, sy = dz * cx - dx * cz, sz = dx * cy - dy * cx; const l = w / (Math.hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l;
    const i = this.n++, p = i * 12, u = i * 8, k = i * 16;
    this.P.set([x0 - sx, y0 - sy, z0 - sz, x0 + sx, y0 + sy, z0 + sz, x1 - sx, y1 - sy, z1 - sz, x1 + sx, y1 + sy, z1 + sz], p);
    this.U.set([-1, f0, 1, f0, -1, f1, 1, f1], u); for (let j = 0; j < 4; j++) { this.C[k + j * 4] = c[0]; this.C[k + j * 4 + 1] = c[1]; this.C[k + j * 4 + 2] = c[2]; this.C[k + j * 4 + 3] = a; }
  }
  flush() { this.g.setDrawRange(0, this.n * 6); for (const b of this.a) { b.updateRange.count = Math.max(1, this.n) * 4 * b.itemSize; b.needsUpdate = true; } this.n = 0; }
}

// ───────────────────────── Schadenszahlen ─────────────────────────
class Digits {
  constructor(cap) {
    this.cap = cap; this.n = 0; this.list = []; this.cv = document.createElement('canvas'); this.cv.width = 768; this.cv.height = 64; this.tex = new THREE.CanvasTexture(this.cv); this.paint();
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const mk = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.A = mk('iP', 4); this.B = mk('iO', 2); this.C = mk('iC', 4);
    this.m = new THREE.ShaderMaterial({
      uniforms: { t: { value: this.tex }, uAsp: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'attribute vec4 iP,iC; attribute vec2 iO; uniform float uAsp; varying vec2 vU; varying vec4 vC; void main(){vC=iC;vU=vec2((iO.x+position.x)/12.,position.y);vec4 c=projectionMatrix*viewMatrix*vec4(iP.xyz,1.);c.xy+=vec2((iO.y*.46+position.x-.27)*uAsp,position.y)*iP.w*c.w;gl_Position=c;}',
      fragmentShader: 'uniform sampler2D t; varying vec2 vU; varying vec4 vC; void main(){vec4 s=texture2D(t,vU);float a=max(s.r,s.a)*vC.a;if(a<.02)discard;gl_FragColor=vec4(vC.rgb*s.r,a);}'
    });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  paint() { const c = this.cv.getContext('2d'); c.clearRect(0, 0, 768, 64); c.font = '700 58px "Grenze Gotisch", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; [...'0123456789+!'].forEach((s, i) => { c.lineWidth = 10; c.strokeStyle = '#000'; c.strokeText(s, i * 64 + 32, 34); c.fillStyle = '#fff'; c.fillText(s, i * 64 + 32, 34); }); this.tex.needsUpdate = true; }
  pop(x, y, z, v, col, size = 1, crit = false) {
    if (this.list.length > 70) this.list.shift();
    this.list.push({ x: x + rnd(-.3, .3), y, z, s: String(Math.max(1, Math.round(v))) + (crit ? '!' : ''), c: col, t: 0, k: size, vx: rnd(-.6, .6) });
  }
  step(dt) {
    let n = 0; const A = this.A.array, B = this.B.array, C = this.C.array;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i]; d.t += dt; if (d.t > .75) { this.list.splice(i, 1); continue; }
      const p = d.t / .75, sc = .047 * d.k * (p < .15 ? .6 + p * 4.5 : 1.2 - (p - .15) * .35), L = d.s.length;
      for (let j = 0; j < L && n < this.cap; j++, n++) {
        const ch = d.s[j], id = ch === '!' ? 11 : ch === '+' ? 10 : +ch;
        A[n * 4] = d.x + d.vx * d.t; A[n * 4 + 1] = d.y + d.t * 2.4 - d.t * d.t * 1.6; A[n * 4 + 2] = d.z; A[n * 4 + 3] = sc * 1.5; B[n * 2] = id; B[n * 2 + 1] = j - L / 2;
        C[n * 4] = d.c[0]; C[n * 4 + 1] = d.c[1]; C[n * 4 + 2] = d.c[2]; C[n * 4 + 3] = p > .6 ? (1 - p) / .4 : 1;
      }
    }
    this.g.instanceCount = n; for (const [a, s] of [[this.A, 4], [this.B, 2], [this.C, 4]]) { a.updateRange.count = Math.max(1, n) * s; a.needsUpdate = true; }
  }
}

