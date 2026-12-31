// ───────────────────────── Schattenkarte und Spiegelbild ─────────────────────────
const shCam = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 80); shCam.layers.set(LCAST); let shRT = null, reRT = null; const reCam = new THREE.PerspectiveCamera(); reCam.layers.set(LMIRROR);
const SX = v3(), SY = v3(), BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), WHITEC = new THREE.Color(1, 1, 1);
function drawShadows(cx, cz, r) {
  if (!shRT) { U.uShN.value = 0; return; } const s = r * 2 / Q.sh; shCam.left = shCam.bottom = -r; shCam.right = shCam.top = r; shCam.updateProjectionMatrix(); shCam.position.set(cx, 0, cz).addScaledVector(SUN, 38); shCam.up.set(0, 0, -1); shCam.lookAt(cx, 0, cz); shCam.updateMatrixWorld();
  SX.setFromMatrixColumn(shCam.matrixWorld, 0); SY.setFromMatrixColumn(shCam.matrixWorld, 1); const a = shCam.position.dot(SX), b = shCam.position.dot(SY); shCam.position.addScaledVector(SX, Math.round(a / s) * s - a).addScaledVector(SY, Math.round(b / s) * s - b); shCam.updateMatrixWorld(); shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert(); // rastet ein, damit Schatten nicht flimmern
  U.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); U.uShR.value = .16 / (r * 2); U.uSh.value = null; scene.overrideMaterial = matDepth; renderer.setClearColor(WHITEC, 1); renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(scene, shCam); scene.overrideMaterial = null; U.uSh.value = shRT.texture; U.uShN.value = Q.tap;
}
const RT1 = v3(), RT2 = v3();
function drawMirror(sky) {
  const u = matGround.uniforms; if (!reRT) { u.uReOn.value = 0; return; } camera.updateMatrixWorld(); RT1.setFromMatrixPosition(camera.matrixWorld); RT2.set(0, 0, -1).applyQuaternion(camera.quaternion).add(RT1); RT1.y *= -1; RT2.y *= -1; reCam.position.copy(RT1); reCam.up.set(0, 1, 0); reCam.lookAt(RT2); reCam.projectionMatrix.copy(camera.projectionMatrix); reCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); reCam.updateMatrixWorld(); reCam.matrixWorldInverse.copy(reCam.matrixWorld).invert();
  u.uReM.value.copy(BIAS).multiply(reCam.projectionMatrix).multiply(reCam.matrixWorldInverse); u.uRe.value = null; renderer.setClearColor(sky, 1); renderer.setRenderTarget(reRT); renderer.clear(); renderer.render(scene, reCam); u.uRe.value = reRT.texture; u.uReOn.value = 1;
}

// ───────────────────────── Leuchten und Endbild ─────────────────────────
let rtMain = null, mips = [];
const mDown = pass('uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv; void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c/=8.;if(th>0.){c=min(c,vec3(6.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.7,th*1.8,l);}gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
const mUp = pass('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){vec3 c=texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb+2.*(texture2D(t,vUv+px*.5).rgb+texture2D(t,vUv-px*.5).rgb+texture2D(t,vUv+px*vec2(.5,-.5)).rgb+texture2D(t,vUv+px*vec2(-.5,.5)).rgb);gl_FragColor=vec4(c/12.*.8,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
const post = { t: { value: null }, b: { value: null }, bl: { value: .1 }, hurt: { value: 0 }, ab: { value: 0 }, flash: { value: v3() }, ex: { value: 1.0 } };
const mPost = pass(`uniform sampler2D t,b; uniform float bl,hurt,ab,ex; uniform vec3 flash; varying vec2 vUv;
  // ACES Filmic (Näherung nach Stephen Hill)
  vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){ vec2 p=vUv-.5,o=p*ab; vec3 c=ab>.0005?vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b):texture2D(t,vUv).rgb; c+=texture2D(b,vUv).rgb*bl; c+=flash;
    float v=dot(p*vec2(.9,1.),p*vec2(.9,1.)); c*=1.-v*.75; c=mix(c,vec3(.55,.004,.012),hurt*smoothstep(.12,.55,v)); c=aces(c*ex); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(ign(gl_FragCoord.xy)-.5)/255.,1.); }`, post);
const mDim = pass('uniform float a; uniform vec3 c; void main(){gl_FragColor=vec4(c,a);}', { a: { value: 0 }, c: { value: v3(.010, .0022, .0045) } }, { transparent: true });

let VW = 1, VH = 1, PW = 1, PH = 1; const HF = HDR ? THREE.HalfFloatType : THREE.UnsignedByteType;
function mkMain(w, h) { const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: HF, format: THREE.RGBAFormat, stencilBuffer: false }; if (Q.msaa) { const r = new THREE.WebGLMultisampleRenderTarget(w, h, o); r.samples = 4; return r; } return new THREE.WebGLRenderTarget(w, h, o); }
function targetOk(rt) { renderer.setRenderTarget(rt); const ok = GL.checkFramebufferStatus(GL.FRAMEBUFFER) === GL.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(null); return ok; }
function setLevel(l) { Q.level = l; Object.assign(Q, LEVELS[l]); resize(); }
function resize() {
  VW = Math.max(1, innerWidth); VH = Math.max(1, innerHeight); const pr = Math.min(devicePixelRatio || 1, Q.px); renderer.setPixelRatio(pr); renderer.setSize(VW, VH, false); PW = Math.max(8, Math.round(VW * pr)); PH = Math.max(8, Math.round(VH * pr));
  if (rtMain) rtMain.dispose(); mips.forEach(m => m.dispose()); mips = []; rtMain = mkMain(PW, PH); if (!targetOk(rtMain) && Q.msaa) { Q.msaa = LEVELS[3].msaa = false; rtMain.dispose(); rtMain = mkMain(PW, PH); }
  let w = PW, h = PH; for (let i = 0; i < 5; i++) { w = Math.max(4, w >> 1); h = Math.max(4, h >> 1); mips.push(new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: HF, depthBuffer: false })); }
  if (shRT) shRT.dispose(); shRT = Q.sh ? new THREE.WebGLRenderTarget(PHONE ? 1024 : Q.sh, PHONE ? 1024 : Q.sh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null; if (reRT) reRT.dispose(); reRT = Q.re ? new THREE.WebGLRenderTarget(Math.round(PW / Q.re), Math.round(PH / Q.re), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: HF }) : null;
  mist.visible = Q.mist > 0; matMist.uniforms.uSteps.value = Q.mist; matGround.uniforms.uMix.value = Q.mix; camera.aspect = VW / VH; camera.updateProjectionMatrix(); if (window.onResized) window.onResized();
}
function finish() {
  if (Q.bloom) { let src = rtMain; mDown.uniforms.th.value = 1.1; for (const m of mips) { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); draw(mDown, m); mDown.uniforms.th.value = 0; src = m; } for (let i = mips.length - 1; i > 0; i--) { mUp.uniforms.t.value = mips[i].texture; mUp.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); draw(mUp, mips[i - 1]); } post.b.value = mips[0].texture; post.bl.value = .16; } else post.bl.value = 0;
  post.t.value = rtMain.texture; draw(mPost, null);
}
