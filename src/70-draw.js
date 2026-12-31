// ───────────────────────── Szene zeichnen ─────────────────────────
let camDist = 21, camGoal = 21; const camAt = v3(), camLook = v3();
const CAMDIR = v3(0, .845, .535);
function goalDist() { const t = Math.tan(camera.fov * Math.PI / 360), a = VW / VH; return Math.max(21, 6.6 / (t * a)) * (boss ? (a < 1 ? 1.12 : 1.22) : 1); }
function resizeView() {
  camGoal = goalDist(); const t = Math.tan(camera.fov * Math.PI / 360), a = VW / VH; viewW = camGoal * t * a * 1.12; viewH = camGoal * t * 1.32;
  const far = Math.max(viewW, viewH); U.uFogR.value.set(far * .80, far * 1.65);
}
const hh = (x, z, s) => { const q = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); };
const lit = { sky: [...WORLDS[0].sky], gnd: [...WORLDS[0].gnd], sun: [...WORLDS[0].sun], fog: [...WORLDS[0].fog], hero: [...WORLDS[0].hero] };
function lights(dt) { const W = WORLDS[G.world], k = 1 - Math.exp(-dt * 2.6); for (const n in lit) for (let i = 0; i < 3; i++) lit[n][i] = lerp(lit[n][i], W[n][i], k); U.uSky.value.set(...lit.sky); U.uGnd.value.set(...lit.gnd); U.uSun.value.set(...lit.sun); U.uFog.value.set(...lit.fog); U.uHeroCol.value.set(...lit.hero); const M = matMist.uniforms; M.uMist.value = lerp(M.uMist.value, W.mist, k); U.uShaft.value = lerp(U.uShaft.value, W.shaft, k); for (let i = 0; i < 3; i++) mcol[i] = lerp(mcol[i], W.mcol[i] * .5, k); M.uMistCol.value.set(...mcol); }
const mcol = [.2, .2, .2];
const PC = 6.4;
function drawProps(cx, cz, rx, rz, clear, real) {
  const x0 = Math.floor((cx - rx) / PC), x1 = Math.floor((cx + rx) / PC), z0 = Math.floor((cz - rz) / PC), z1 = Math.floor((cz + rz) / PC), wave = waveR < 90;
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
    const jx = hh(i, j, 1), jz = hh(i, j, 2), x = (i + .15 + jx * .7) * PC, z = (j + .15 + jz * .7) * PC; let w = G.world, rise = 1; if (wave) { const d = Math.hypot(x - G.wx, z - G.wz); if (d > waveR) w = G.prev; else rise = clamp((waveR - d) / 5); }
    if (hh(i, j, 3 + w) > .58 || (clear && Math.hypot(x, z) < clear)) continue; const t = hh(i, j, 11 + w), k = t < .42 ? 0 : t < .72 ? 1 : 2, P = PROPS[w][k], s = (.8 + hh(i, j, 20) * .45) * (rise < 1 ? 1 + Math.sin(rise * Math.PI) * .15 : 1), y = (rise - 1) * 3.2 + (w === 5 && k !== 1 ? Math.sin(U.uTime.value * .8 + i * 2 + j) * .18 : 0);
    B.prop[w][k].add(x, y, z, hh(i, j, 7) * TAU, s, s, s); dec.add(DEC.shadow, x + .35, z - .25, 1.5 * s, 1.2 * s, WHITE, .5 * rise);
    if (P[1]) { const c = rgb(P[1]), f = w === 0 || w === 3 ? .8 + .2 * Math.sin(U.uTime.value * 11 + i * 5 + j * 3) : 1; dec.add(DEC.glow, x, z, P[2] * 1.5, P[2] * 1.5, c, .55 * f * rise); if (P[3] && real && Math.random() < real * 9) sparks.add(x + rnd(-.1, .1), P[3] * s, z + rnd(-.1, .1), rnd(-.3, .3), rnd(1.2, 2.4), rnd(-.3, .3), c, .8, .3, -.6); }
  }
}
function ambient(dt, cx, cz) {
  if (Q.level < 2) return; const n = dt * (PHONE ? 9 : 18), w = G.world, p = () => [cx + rnd(-viewW, viewW), cz + rnd(-viewH, viewH)]; for (let i = 0; i < n || Math.random() < n - i; i++) {
    if (i > 6) break; const [x, z] = p(); if (w === 0) sparks.add(x, rnd(.3, 3), z, rnd(-.3, .3), .2, 0, [.7, .5, .3], 2.5, .12, 0, 0); if (w === 1) sparks.add(x, rnd(.4, 2), z, rnd(-.7, .7), rnd(-.2, .4), rnd(-.7, .7), Math.random() < .3 ? [1, .5, .8] : [.5, 1, .7], 2.5, .2, 0, .1); if (w === 2) sparks.add(x, 9, z, -.6, -17, .3, [.3, .7, 1], .5, .13, 0, 0);
    if (w === 3) sparks.add(x, .2, z, rnd(-.6, .6), rnd(1, 2.6), rnd(-.4, .4), [1, .45, .15], 2.2, .17, -.4, .1); if (w === 4) sparks.add(x, rnd(4, 8), z, rnd(-1.4, -.4), rnd(-2, -1), .5, [.8, .92, 1], 3, .17, 0, 0); if (w === 5) sparks.add(x, rnd(.1, 3), z, 0, rnd(.2, .7), 0, [.65, .45, 1], 2.6, .15, 0, 0);
  }
}
function drawGame(real) {
  const T = U.uTime.value;
  drawProps(H.x, H.z - viewH * .12, viewW + 3, viewH + 5, 0, G.mode === 'play' ? real : 0);
  // Held
  if (G.mode !== 'dead' || G.endT < .1) {
    const mv = Math.min(1, Math.hypot(H.vx, H.vz) / 5), bob = Math.abs(Math.sin(H.walk * 1.9)) * .13 * mv, blink = H.inv > 0 && H.dashT <= 0 && Math.sin(T * 45) > .2 ? .55 : 0, st = H.dashT > 0 ? 1.25 : 1; dec.add(DEC.shadow, H.x + .15, H.z - .1, .85, .75, WHITE, .75); dec.add(DEC.rune, H.x, H.z, 1.15, 1.15, [.27, .89, .78], .20, 0, T * .4);
    B.hero.add(H.x, bob, H.z, H.yaw, 1.25 / Math.sqrt(st), 1.25 * (1 + Math.sin(T * 2.4) * .015), 1.25 * st, 1.7, 1.5, 1.5, blink, .16 * mv + H.cast * .06, Math.sin(H.walk * 1.9) * .06 * mv);
    U.uHero.value.set(H.x, 0, H.z);
  }
  for (const m of mobs) {
    const g = smooth(0, .4, m.born), hop = m.ai === 'brute' ? Math.abs(Math.sin(m.t * 3)) * .09 : m.y > .3 ? Math.sin(m.t * 3) * .14 : Math.abs(Math.sin(m.t * 6.5)) * .17, s = m.s * (.4 + .6 * g), sq = 1 + (m.y > .3 ? 0 : (hop - .08) * .7); let r = 1, gg = 1, b = 1; if (m.slow > 0) { r = .6; gg = .9; b = 1.5; } else if (m.pois > 0) { r = .75; gg = 1.4; b = .6; } else if (m.burn > 0) { r = 1.4; gg = .9; b = .7; }
    if (m.elite) { r *= 1.25; gg *= 1.1; dec.add(DEC.rune, m.x, m.z, m.r * 2, m.r * 2, GOLD, .75, 0, -T * .8); dec.add(DEC.ring, m.x, m.z, m.r * 2.15, m.r * 2.15, [1, .25, .15], .8 * m.hp / m.hpM, .12); } if (m.fuse > 0 && m.ai === 'brute') { r = 1.6; gg = .8; b = .7; }
    B.mob[m.w][m.k].add(m.x, m.y * m.s + hop * m.s - (1 - g) * 1.2, m.z, m.yaw, s, s * sq, s, r, gg, b, m.flash * .85, .12, m.y > .3 ? 0 : Math.sin(m.t * 6.5) * .07); dec.add(DEC.shadow, m.x + .1, m.z - .08, m.r * 1.35, m.r * 1.15, WHITE, .6 * g);
  }
  for (const g of gems) { const c = g.v >= 20 ? [1, .8, .25] : g.v >= 6 ? [1, .35, .5] : g.v >= 2 ? [.45, .6, 1] : [.3, .95, .8], s = g.v >= 6 ? 1.25 : 1; B.gem.add(g.x, g.y + Math.sin(g.t) * .06, g.z, g.t * .5, s, s, s, c[0], c[1], c[2], 0, .6, .5); if (Q.level > 1) dec.add(DEC.glow, g.x, g.z, .7, .7, c, .4); }
  for (const p of drops) { const y = .15 + Math.sin(p.t * 3) * .12; if (p.k === 'potion' || p.k === 'bloom') { const c = p.k === 'bloom' ? [1, .7, 1.2] : [1, 1, 1]; B.potion.add(p.x, y, p.z, p.t, 1.1, 1.1, 1.1, ...c); dec.add(DEC.glow, p.x, p.z, 1.6, 1.6, p.k === 'bloom' ? [1, .5, .9] : [1, .25, .35], .7); } if (p.k === 'magnet') { B.magnet.add(p.x, y + .2, p.z, p.t * 2, 1.2, 1.2, 1.2); dec.add(DEC.glow, p.x, p.z, 1.6, 1.6, [.3, .95, .85], .7); } if (p.k === 'die') { B.gem.add(p.x, y + .6, p.z, p.t * 1.6, 2.2, 2.2, 2.2, 1.1, .95, .65, 0, .7, .6); dec.add(DEC.glow, p.x, p.z, 2.6, 2.6, GOLD, .9); beams.add(p.x, 0, p.z, p.x, 8, p.z, .35, GOLD, .5, 1, 0); } }
  // Fähigkeiten
  for (const w of G.weapons) if (w.id === 'klinge' && w.num) for (let i = 0; i < w.num; i++) { const a = w.a + i * TAU / w.num, x = H.x + Math.cos(a) * w.r, z = H.z + Math.sin(a) * w.r; B.blade.add(x, .85, z, -a + 0, 1, 1, 1, 1.2, 1.2, 1.3); dec.add(DEC.glow, x, z, .9, .9, [.8, .85, 1], .3); }
  for (const p of shots) { if (p.d > 0) continue; if (p.k === 'feuer') { B.orb.add(p.x, 1, p.z, 0, 1.05, 1.05, 1.05, 1, .62, .2); dec.add(DEC.glow, p.x, p.z, 2.4, 2.4, COL.feuer, .8); } else { B.shard.add(p.x, .9, p.z, Math.atan2(p.vx, p.vz), 1, 1, 1, .65, 1, 1.3); dec.add(DEC.glow, p.x, p.z, .8, .8, COL.kaelte, .45); } }
  for (const c of clouds) dec.add(DEC.cloud, c.x, c.z, c.r * 1.12, c.r * 1.12, COL.chaos, .85 * smooth(0, .3, c.t) * smooth(c.life, c.life - .5, c.t));
  for (const s of strikes) { const k = clamp(s.t / s.delay); if (s.t < s.delay) dec.add(DEC.rune, s.x, s.z, s.r, s.r, COL.strahl, .7 * k, 0, T * 2); else { const f = 1 - (s.t - s.delay) / .3; beams.add(s.x, 0, s.z, s.x, 16, s.z, s.r * .75 * f, COL.strahl, 1.2 * f, 1, .3); dec.add(DEC.glow, s.x, s.z, s.r * 2, s.r * 2, COL.strahl, 1.3 * f); } }
  for (const a of arcs) { const n = 5, f = a.t / .22; let px = a.x0, py = a.y0, pz = a.z0; for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : .42; const x = lerp(a.x0, a.x1, k) + rnd(-j, j), y = lerp(a.y0, a.y1, k) + rnd(-j, j), z = lerp(a.z0, a.z1, k) + rnd(-j, j); beams.add(px, py, pz, x, y, z, .20, COL.blitz, f * 1.3); px = x; py = y; pz = z; } }
  // Gefahren
  for (const h of hazards) { if (h.t < 0) continue; const k = clamp(h.t / h.delay); if (h.t < h.delay) dec.add(DEC.warn, h.x, h.z, h.r, h.r, h.c || RED, 1, k); else if (h.kind === 'spike') { const u = h.t - h.delay, q = u < .06 ? u / .06 : 1 - smooth(.22, .45, u); B.spike.add(h.x, (q - 1) * 1.3, h.z, h.x * 9, h.r, 1.1, h.r); } if (h.kind === 'meteor' && k < 1) { const y = (1 - k) * 17; B.rock.add(h.x + (1 - k) * 5, y + .5, h.z - (1 - k) * 3, T * 3 + h.x, 1.2, 1.2, 1.2, 1, 1, 1, 0, T * 4); if (Math.random() < .7) sparks.add(h.x + (1 - k) * 5, y + .7, h.z - (1 - k) * 3, rnd(-1, 1), 2, rnd(-1, 1), COL.feuer, .5, .6, -1); } }
  for (const p of patches) dec.add(DEC.fire, p.x, p.z, p.r * 1.15, p.r * 1.15, [1, .38, .08], smooth(0, .2, p.t) * smooth(p.life, p.life - .6, p.t));
  for (const o of holes) if (o.t > 0) { dec.add(DEC.hole, o.x, o.z, o.r, o.r, WC[5], o.k || 0, 0); if (o.k > .4) B.orb.add(o.x, 1.1, o.z, 0, 2.4 * o.k, 2.4 * o.k, 2.4 * o.k, .04, 0, .09); }
  for (const b of bullets) { B.orb.add(b.x, b.y, b.z, 0, b.r * 3.1, b.r * 3.1, b.r * 3.1, b.c[0], b.c[1], b.c[2]); dec.add(DEC.shadow, b.x, b.z, b.r * 2.1, b.r * 2.1, WHITE, .5); dec.add(DEC.glow, b.x, b.z, 1.1, 1.1, b.c, .6); }
  for (const r of rings) { const k = r.t / r.life; const s = lerp(r.r0, r.r1, 1 - (1 - k) ** 2.2); dec.add(DEC.ring, r.x, r.z, s, s, r.c, r.a * (1 - k) * 1.4, r.w * (1 - k * .5)); }
  if (EV) { const y = dieMesh.position.y; dec.add(DEC.shadow, EV.x, EV.z, 2.4, 2.4, WHITE, clamp(1.2 - y / 22) * .85); if (EV.t < .7) dec.add(DEC.warn, EV.x, EV.z, 3, 3, [1, .8, .5], .9, EV.t / .7); if (EV.t > 1.6 && EV.t < 3.6) { const f = 1 - (EV.t - 1.6) / 2; dec.add(DEC.glow, EV.x, EV.z, 7, 7, WC[EV.w], f * 1.2); beams.add(EV.x, 0, EV.z, EV.x, 22, EV.z, 1.5 * f, WC[EV.w], .8 * f, 1, 0); } }
  if (boss && !boss.gone) {
    const b = boss, q = clamp(1 - b.hop / 26); dec.add(DEC.shadow, b.x, b.z, b.R * 1.3 * q, b.R * 1.25 * q, WHITE, .85 * q); dec.add(DEC.rune, b.x, b.z, b.R * 1.75, b.R * 1.75, b.rage ? [1, .2, .1] : [1, .75, .45], .5 * q, 0, -T * .5); if (b.shield > 0) dec.add(DEC.ring, b.x, b.z, b.R * 1.9, b.R * 1.9, WC[4], .9, .16);
    if (b.laser) { const s = b.laser, on = s.t > s.warn, L = 22; for (let i = 0; i < s.n; i++) { const a = s.a + i * TAU / s.n, c = Math.cos(a), n = Math.sin(a); if (on) { const f = Math.min(1, (s.t - s.warn) * 6) * smooth(s.warn + s.dur, s.warn + s.dur - .2, s.t); beams.add(b.x + c * b.R * .8, .9, b.z + n * b.R * .8, b.x + c * L, .9, b.z + n * L, .75 * f + .08 * Math.sin(T * 50), WC[2], 1.4 * f, 1, .7); dec.add(DEC.bar, b.x + c * L / 2, b.z + n * L / 2, .8, L / 2, WC[2], .7 * f, 1, Math.PI / 2 - a); } else dec.add(DEC.bar, b.x + c * L / 2, b.z + n * L / 2, .55, L / 2, [1, .3, .4], .85, s.t / s.warn, Math.PI / 2 - a); } }
  }
}
function flushAll() { B.hero.flush(); for (const w of B.mob) for (const b of w) b.flush(); for (const w of B.prop) for (const b of w) b.flush(); for (const k of ['gem', 'orb', 'shard', 'blade', 'spike', 'rock', 'potion', 'magnet']) B[k].flush(); dec.flush(); beams.flush(); }

function moveCamera(real) {
  const g = resizeCamGoal(); camDist = lerp(camDist, g, 1 - Math.exp(-real * 2.5)); let tx = H.x, tz = H.z; if (EV && EV.t < 3) { tx = lerp(tx, EV.x, .3); tz = lerp(tz, EV.z, .3); } if (boss) { const dx = boss.x - H.x, dz = boss.z - H.z, d = Math.hypot(dx, dz) || 1, m = Math.min(d * .3, 3.4); tx += dx / d * m; tz += dz / d * m; }
  const k = 1 - Math.exp(-real * 7); camAt.x = lerp(camAt.x, tx, k); camAt.z = lerp(camAt.z, tz, k); G.shake = Math.max(0, G.shake - real * 2.4); const s = REDUCED ? 0 : G.shake * G.shake * .55, T = U.uTime.value; const ox = Math.sin(T * 71) * s, oy = Math.sin(T * 93 + 1) * s;
  camera.position.copy(CAMDIR).multiplyScalar(camDist); camera.position.x += camAt.x + ox; camera.position.z += camAt.z; camera.position.y += oy; camLook.set(camAt.x + ox, 0, camAt.z - camDist * .035); camera.lookAt(camLook); ground.position.set(Math.round(camAt.x), 0, Math.round(camAt.z)); post.ab.value = REDUCED ? 0 : Math.min(.012, G.shake * .010);
}
const resizeCamGoal = () => camGoal;

// ───────────────────────── Menü: der Würfel würfelt Welten vor ─────────────────────────
const MN = { t: 0, st: 0, q: new THREE.Quaternion(), ax: v3(1, .3, 0).normalize(), f: 0 };
function menuReset(n) { G.N = n; G.sides = []; G.cnt = [0, 0, 0, 0, 0, 0]; setDie(n); dieMesh.visible = true; dieMesh.scale.setScalar(2.5); MN.t = 2.2; MN.st = 0; }
function menuStep(real) {
  const wide = VW / VH > 1.2; camera.position.set(Math.sin(U.uTime.value * .11) * 1.6, 6.6, wide ? 13.5 : 17.5); camera.lookAt(0, wide ? 2.9 : 3.0, 0); if (wide) camera.setViewOffset(VW, VH, -VW * .21, 0, VW, VH); else camera.setViewOffset(VW, VH, 0, VH * .035, VW, VH); camera.updateMatrixWorld();
  U.uHero.value.set(0, 0, 3); U.uFogR.value.set(13, 34); ground.position.set(0, 0, 0); post.ab.value = 0; MN.t += real; const T = U.uTime.value; let y = 3.5 + Math.sin(T * 1.2) * .15;
  if (MN.st === 0) { if (MN.t > 3.6) { MN.st = 1; MN.t = 0; MN.q.copy(dieMesh.quaternion); if (G.sides.length >= die.n) { G.sides = []; G.cnt.fill(0); paintDie(); } MN.f = G.sides.length; let w = irnd(0, 5); if (w === G.world) w = (w + irnd(1, 5)) % 6; MN.w = w; const a = rnd(TAU); MN.ax.set(Math.cos(a), .4, Math.sin(a)).normalize(); } else { QB.setFromAxisAngle(AX.set(0, 1, 0), real * .35); dieMesh.quaternion.premultiply(QB); } }
  else { const k = clamp(MN.t / 1.15); y = 3.5 + Math.sin(k * Math.PI) * 1.9; dieMesh.position.set(0, y, 0); tumble(MN.q, MN.f, k, 1.5, MN.ax, dieMesh.quaternion); if (k >= 1) { MN.st = 0; MN.t = 0; G.sides.push(MN.w); G.cnt[MN.w]++; paintDie(); startWave(MN.w, 0, 0); Music.on = false; dieMesh.material.uniforms.uFlash.value = .6; ring(0, 0, 2, 13, 1, WC[MN.w]); sparks.burst(0, 3.4, 0, 60, WC[MN.w], 9, 1.4, .3, 3); } }
  dieMesh.position.set(0, y, 0); dieMesh.material.uniforms.uFlash.value = Math.max(0, dieMesh.material.uniforms.uFlash.value - real * 1.6); updWave(real); for (const r of rings) r.t += real; rings = rings.filter(r => r.t < r.life);
  viewW = 14; viewH = 12; drawProps(0, -4, 22, 18, 5.4, real); dec.add(DEC.shadow, 0, 0, 3.2, 3, WHITE, .8); dec.add(DEC.rune, 0, 0, 4.4, 4.4, WC[G.world], .8, 0, T * .25); dec.add(DEC.glow, 0, 0, 9, 9, WC[G.world], .35); for (const r of rings) { const k = r.t / r.life, s = lerp(r.r0, r.r1, k); dec.add(DEC.ring, r.x, r.z, s, s, r.c, 1 - k, .2); } ambient(real, 0, 0); sparks.step(real); digits.step(real);
}

// ───────────────────────── Dein W20 in Nahaufnahme ─────────────────────────
const D20 = makeDie(20), DS = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(30, 1, .1, 40), dice: [], tier: -1, at: atlas(), on: false, roll: null };
function diceTier(t) { if (DS.tier === t) return; DS.tier = t; const T = TIERS[t], c = DS.at.c; for (let i = 0; i < 20; i++) cellNumber(c, i, i + 1, 20, T.base, T.ink); DS.at.tex.needsUpdate = true; for (const m of DS.dice) { m.material.uniforms.uEdge.value.set(...rgb(T.edge)); m.material.uniforms.uIri.value = t === 4 ? .55 : t === 3 ? .10 : t === 2 ? .08 : 0; m.material.uniforms.uGlow.value = [.05, .03, .05, .10, .45][t]; m.material.uniforms.uMe.value = [0, .75, .8, .85, .3][t]; m.material.uniforms.uRo.value = [.34, .30, .20, .22, .16][t]; } }
function diceInit() { for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(D20.geo, dieMat(DS.at.tex, 0xffffff)); m.frustumCulled = false; DS.scene.add(m); DS.dice.push(m); } DS.sparks = new Sparks(500, DS.scene); DS.sparks.free = true; DS.cam.position.z = 6; diceTier(0); }
const FQ = new THREE.Quaternion(), TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(.16, -.2, .03));
function diceIdle(n) { DS.roll = null; DS.n = n; DS.on = true; }
function diceRoll(res, done) { DS.n = res.all.length; DS.on = true; DS.roll = { t: 0, res, done, hits: 0, ax: res.all.map(() => { const a = rnd(TAU); return v3(Math.cos(a), Math.sin(a), rnd(-.5, .5)).normalize(); }), q0: DS.dice.map(d => d.quaternion.clone()), dur: REDUCED ? .25 : 1.35 }; }
function diceStep(real) {
  const T = U.uTime.value, R = DS.roll, n = DS.n || 1, asp = DS.cam.aspect; DS.cam.position.z = Math.max(5.2, (n > 1 ? 9.2 : 5.4) / Math.max(.6, asp)); DS.cam.position.z = Math.min(DS.cam.position.z, 11);
  DS.dice.forEach((m, i) => {
    m.visible = i < n; if (!m.visible) return; const bx = n > 1 ? (i ? 1.2 : -1.2) : 0; const u = m.material.uniforms; u.uFlash.value = Math.max(0, u.uFlash.value - real * 3);
    if (!R) { QB.setFromAxisAngle(AX.set(.35, 1, .1).normalize(), real * .8); m.quaternion.premultiply(QB); m.position.set(bx, Math.sin(T * 1.8 + i) * .06, 0); m.scale.setScalar(1); u.uDim.value = 1; return; }
    const k = clamp(R.t / R.dur - i * .06), e = 1 - Math.pow(1 - k, 2.6); FQ.copy(TILT).multiply(D20.q[R.res.all[i] - 1]); QB.setFromAxisAngle(R.ax[i], (1 - e) * 4.2 * TAU); FQ.premultiply(QB); if (k < .15) m.quaternion.copy(R.q0[i]).slerp(FQ, k / .15); else m.quaternion.copy(FQ);
    const bounce = k < .55 ? Math.sin(k / .55 * Math.PI) * 1.15 : k < .8 ? Math.sin((k - .55) / .25 * Math.PI) * .35 : 0; m.position.set(bx + (1 - e) * (i ? 1 : -1) * .7, bounce - .05, bounce * .5); const lose = n > 1 && R.t > R.dur && i !== R.res.at; u.uDim.value = lerp(u.uDim.value, lose ? .32 : 1, real * 7); m.scale.setScalar(lerp(m.scale.x, R.t > R.dur ? (lose ? .82 : 1.12) : 1, real * 8));
  });
  if (R) { R.t += real; const k = R.t / R.dur; for (const [i, h] of [.55, .8, 1].entries()) if (R.hits === i && k >= h) { R.hits++; SFX.dice(); if (i === 2) { const r = R.res.res, c = r === 20 ? GOLD : r === 1 ? RED : r > 10 ? [.27, .9, .78] : r === 10 ? WHITE : [1, .5, .35], x = n > 1 ? (R.res.at ? 1.2 : -1.2) : 0; DS.dice[R.res.at].material.uniforms.uFlash.value = r === 20 || r === 1 ? 1 : .5; for (let j = 0; j < (r === 20 ? 220 : r === 1 ? 90 : 45); j++) { const a = rnd(TAU), s = rnd(.5, r === 20 ? 5.5 : 3); DS.sparks.add(x, 0, .6, Math.cos(a) * s, Math.sin(a) * s, rnd(-.5, 1), c, rnd(.5, 1.4), r === 20 ? .20 : .13, 1.2, 1.4); } const d = R.done; R.done = null; d && d(R.res); } } }
  DS.sparks.step(real);
}

// ───────────────────────── Bildaufbau ─────────────────────────
const SKY = new THREE.Color(), SKYR = new THREE.Color(); let dim = 0; const FULL = new THREE.Vector4();
function render(real) {
  const mode = G.mode, modal = mode === 'level' || mode === 'forge' || mode === 'intro' || mode === 'pause' || mode === 'end' || (mode === 'menu' && G.sheet); dim = lerp(dim, modal ? (mode === 'level' || mode === 'forge' ? .90 : .74) : 0, 1 - Math.exp(-real * 9));
  flushAll(); if (mode === 'menu') { mist.quaternion.copy(camera.quaternion); mist.position.set(0, 0, -1.3).applyQuaternion(camera.quaternion).add(camera.position); mist.scale.setScalar(.06); } else { mist.rotation.set(-Math.PI / 2, 0, 0); mist.scale.setScalar(1); mist.position.set(ground.position.x, MISTH, ground.position.z); } SKY.setRGB(lit.fog[0] * 1.2, lit.fog[1] * 1.2, lit.fog[2] * 1.2); if (mode === 'menu') drawShadows(0, -2, 15); else drawShadows(camAt.x, camAt.z - viewH * .1, Math.min(30, Math.max(viewW, viewH) + 1.5)); drawMirror(SKYR.setRGB(lit.sky[0] * .5, lit.sky[1] * .5, lit.sky[2] * .5)); const uH = PH / (2 * Math.tan(camera.fov * Math.PI / 360)); sparks.m.uniforms.uH.value = uH; digits.m.uniforms.uAsp.value = VH / VW; renderer.setClearColor(SKY, 1); renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  if (dim > .01) { mDim.uniforms.a.value = dim; quad.material = mDim; renderer.render(quadScene, quadCam); }
  if (DS.on && (mode === 'level' || mode === 'forge')) { const el = mode === 'forge' ? $('forge').querySelector('.slot') : $('cast').querySelector('.slot'), r = el.getBoundingClientRect(); if (r.width > 10 && r.height > 10) { const k = PH / VH; FULL.copy(rtMain.viewport); rtMain.viewport.set(r.left * k, (VH - r.bottom) * k, r.width * k, r.height * k); renderer.setRenderTarget(rtMain); renderer.clearDepth(); DS.cam.aspect = r.width / r.height; DS.cam.updateProjectionMatrix(); DS.sparks.m.uniforms.uH.value = r.height * k / (2 * Math.tan(Math.PI / 12)); renderer.render(DS.scene, DS.cam); rtMain.viewport.copy(FULL); renderer.setRenderTarget(rtMain); } }
  post.hurt.value = lerp(post.hurt.value, mode === 'play' ? Math.max(H.hurt * .7, H.hp / S.hpMax < .3 ? .32 + .12 * Math.sin(U.uTime.value * 5) : 0) : mode === 'dead' ? .8 : 0, .2); post.flash.value.multiplyScalar(Math.max(0, 1 - real * 4)); finish();
}
let slow = 0, fast = 0, seen = 0;
function autoQuality(real) { if (G.mode !== 'play' || document.hidden) return; seen++; if (seen < 40) return; slow = lerp(slow, real * 1000, .03); if (slow > 24 && Q.level > 0 && !Q.lock) { seen = -60; slow = 0; setLevel(Q.level - 1); } }
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (now - lastT) / 1000); lastT = now; const real = Math.min(.05, raw); U.uTime.value += real; const m = G.mode; if (m === 'boot') return; lights(real);
  if (m === 'menu') menuStep(real); else { if (m === 'play' || m === 'dead' || m === 'won') { update(real); if (G.mode === 'play' || G.mode === 'won') ambient(real, H.x, H.z); } if (m === 'dead') G.endT += real; if (G.mode !== 'menu') { drawGame(real); moveCamera(real); hud.tick(); } }
  if (DS.on && (m === 'level' || m === 'forge')) diceStep(real); render(real); autoQuality(raw);
}
