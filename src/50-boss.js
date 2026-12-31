// ───────────────────────── Der Weltenwürfel ─────────────────────────
// Ein Körper für alles: Menü, Weltenwurf während des Laufs und Endboss.
const dies = {}; let dieMesh = null; const bossAtlas = atlas();
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QT = new THREE.Quaternion(), AX = v3(), MX = new THREE.Matrix4();
function setDie(n) {
  die = dies[n] || (dies[n] = makeDie(n)); if (!dieMesh) { dieMesh = new THREE.Mesh(die.geo, dieMat(bossAtlas.tex, 0xffe9c4)); dieMesh.frustumCulled = false; dieMesh.renderOrder = 3; dieMesh.layers.enable(LCAST); dieMesh.layers.enable(LMIRROR); scene.add(dieMesh); }
  dieMesh.geometry = die.geo; dieMesh.visible = false; paintDie();
}
function paintDie() { // unbelegte Seiten tragen Zahlen, gewürfelte das Zeichen ihrer Welt
  const c = bossAtlas.c, seen = {}; c.fillStyle = '#1a0a10'; c.fillRect(0, 0, ATW, ATH);
  for (let i = 0; i < die.n; i++) { const w = G.sides[i]; if (w === undefined) cellNumber(c, i, i + 1, die.n, '#2c1019', '#f1e2c8'); else { seen[w] = (seen[w] || 0) + 1; cellWorld(c, i, w, seen[w], die.n); } } bossAtlas.tex.needsUpdate = true;
}
function camFrame() { const n = v3().copy(camera.position).sub(dieMesh.position).normalize(), r = v3(0, 1, 0).cross(n).normalize(), u = n.clone().cross(r); return QT.setFromRotationMatrix(MX.makeBasis(r, u, n)); }
const faceQuat = (i, out) => out.copy(camFrame()).multiply(die.q[i]);
function tumble(from, face, t, turns, axis, out) { // dreht sich aus und zeigt am Ende die Seite `face`
  const e = 1 - Math.pow(1 - clamp(t), 2.4); faceQuat(face, out); QB.setFromAxisAngle(axis, (1 - e) * turns * TAU); out.premultiply(QB); if (t < .3) { QA.copy(from).slerp(out, smooth(0, .3, t)); out.copy(QA); } return out;
}

// ── Weltenwelle: Vom Aufschlag aus verwandelt sich der Boden ──
const matG = matGround.uniforms; let waveR = 999;
function setGround(a, b) { for (const i of [a, b]) if (!groundTex[i]) bakeGround(i); matG.tA.value = groundTex[a].a; matG.nA.value = groundTex[a].n; matG.tB.value = groundTex[b].a; matG.nB.value = groundTex[b].n; }
function startWave(w, x, z) { setGround(G.world, w); matG.uC.value.set(x, z); waveR = 0; G.prev = G.world; G.world = w; matG.uEdge.value.set(...WC[w]); G.wx = x; G.wz = z; Music.world(w); }
function updWave(dt) { if (waveR < 90) { waveR += dt * (12 + waveR * 1.1); if (waveR >= 90) { waveR = 999; } } matG.uR.value = waveR; if (waveR < 90) for (const m of mobs) if (!m.elite && m.w !== G.world && !m.dead && Math.hypot(m.x - G.wx, m.z - G.wz) < waveR) kill(m, true); }

// ── Wurf während des Laufs ──
function rollWorld() {
  const N = G.N, f = G.sides.length, wt = WORLDS.map((_, i) => (N <= 6 ? 1 / (1 + G.cnt[i] * 1.6) : 1 / (1 + G.cnt[i] * .25)) * (i === G.sides[f - 1] ? .3 : 1)); let s = wt.reduce((a, b) => a + b) * Math.random(), w = 0; while ((s -= wt[w]) > 0 && w < 5) w++;
  const a = rnd(TAU); EV = { t: 0, w, f, x: H.x + H.vx * .5 + (camera.aspect > 1 ? rnd(-3, 3) : 0), z: H.z + H.vz * .5 - 4.6, ax: v3(Math.cos(a), .3, Math.sin(a)).normalize(), q: new THREE.Quaternion().setFromAxisAngle(v3(1, 1, 0).normalize(), rnd(6)), s: 0 };
  dieMesh.quaternion.copy(EV.q); dieMesh.scale.setScalar(1.9); SFX.whoosh(); hud.next('Der Würfel fällt');
}
function updEvent(dt) {
  if (!EV) return; const e = EV, R = 1.9; e.t += dt; dieMesh.visible = true; G.ts = e.t < 2.1 ? .32 : 1;
  const T1 = .7, T2 = 1.6; let y;
  if (e.t < T1) { const k = e.t / T1; y = lerp(26, R * .8, k * k); QB.setFromAxisAngle(e.ax, dt * 9); dieMesh.quaternion.premultiply(QB); e.q.copy(dieMesh.quaternion); }
  else if (e.t < T2) { const k = (e.t - T1) / (T2 - T1); y = R * .8 + Math.sin(k * Math.PI) * 3.6; dieMesh.position.set(e.x, y, e.z); tumble(e.q, e.f, k, 1.4, e.ax, dieMesh.quaternion); }
  else if (e.t < 3.2) { y = R * .8 + Math.sin((e.t - T2) * 2) * .12; dieMesh.position.set(e.x, y, e.z); faceQuat(e.f, dieMesh.quaternion); }
  else { const k = (e.t - 3.2) / .7; y = R * .8 + k * k * 30; QB.setFromAxisAngle(e.ax, dt * 7 * k); dieMesh.quaternion.premultiply(QB); }
  dieMesh.position.set(e.x, y, e.z); dieMesh.material.uniforms.uFlash.value = Math.max(0, dieMesh.material.uniforms.uFlash.value - dt * 2.5);
  if (e.s === 0 && e.t >= T1) { e.s = 1; G.shake = .9; SFX.slam(); ring(e.x, e.z, 1, 7, .5, [1, .9, .75]); sparks.burst(e.x, .3, e.z, 50, [1, .8, .6], 12, .9, .4); near(e.x, e.z, 3.2, m => kill(m, true)); const d = Math.hypot(H.x - e.x, H.z - e.z); if (d < 3) { H.vx += (H.x - e.x) * 6; H.vz += (H.z - e.z + .1) * 6; } }
  if (e.s === 1 && e.t >= T2) {
    e.s = 2; const pasch = G.sides[G.sides.length - 1] === e.w; G.sides.push(e.w); G.cnt[e.w]++; paintDie(); dieMesh.material.uniforms.uFlash.value = 1; G.shake = .8; SFX.slam(); SFX.world(); startWave(e.w, e.x, e.z);
    ring(e.x, e.z, 1, 12, .9, WC[e.w]); sparks.burst(e.x, 1, e.z, 70, WC[e.w], 15, 1.2, .45, 4); hud.banner(e.w, G.cnt[e.w], pasch); hud.sides(); G.segT = G.seg; G.modT = 2.6; G.eliteT = G.seg * .45;
  }
  if (e.t >= 3.9) { EV = null; dieMesh.visible = false; G.ts = 1; }
}

// ───────────────────────── Endkampf ─────────────────────────
// Die erste Seite einer Welt gibt die Fähigkeit, jede weitere macht sie stärker und boostet einen Wert.
function bossPower() {
  const D = G.D, c = G.cnt, x = i => Math.max(0, c[i] - 1), p = i => x(i) * WORLDS[i].per / 100, grow = 1;
  const hp = D.hp * grow * (1 + p(1)); return { hp, shield: hp * p(4), dr: Math.min(.5, p(0)), dmg: D.dmg * (1 + p(3)), cd: 2.7 / (1 + p(2)), size: 1 + Math.min(.45, p(5)), spd: 2.5 * (1 + p(5)) };
}
function startBoss() {
  const p = bossPower(), R = 2.1 * p.size; G.mode = 'play'; mobs.forEach(m => kill(m, true)); mobs.length = 0; hazards = []; holes = []; patches = [];
  boss = { boss: true, x: H.x, z: H.z - 9, y: 0, r: R * .86, R, hp: p.hp, hpM: p.hp, shield: p.shield, shieldM: p.shield, dr: p.dr, dmg: p.dmg, cd: p.cd, spd: p.spd, flash: 0, slow: 0, shock: 0, burn: 0, burnD: 0, pois: 0, bl: 0, kx: 0, kz: 0, st: 'drop', t: 0, hop: 20, face: 0, q: new THREE.Quaternion().copy(dieMesh.quaternion), ax: v3(1, 0, .2).normalize(), spiral: null, laser: null, frost: null, queue: [], load: 0, born: 9, rage: false };
  dieMesh.visible = true; dieMesh.scale.setScalar(R); SFX.whoosh(); Music.boss(); resizeView(); hud.boss();
}
const dieRest = () => boss.R * .8;
function updBoss(dt) {
  const b = boss; if (!b) return; const U1 = dieMesh.material.uniforms; b.flash = Math.max(0, b.flash - dt * 4); U1.uFlash.value = Math.min(.55, b.flash); b.bl -= dt; b.shock -= dt; b.slow -= dt;
  if (b.dead) { b.t += dt; G.ts = b.t < 1.3 ? .25 : 1; U1.uFlash.value = .35 + .35 * Math.sin(b.t * 40); dieMesh.scale.setScalar(b.R * (1 + b.t * .12)); dieMesh.position.x = b.x + rnd(-.12, .12); if (b.t > 1.3 && !b.gone) { b.gone = true; dieMesh.visible = false; shatter(b); } if (b.t > 3.6 && !b.end) { b.end = true; win(); } return; }
  if (b.burn > 0) { b.burn -= dt; b.hp -= Math.min(b.burnD, b.hpM * .004) * dt; if (b.hp <= 0) return bossDown(); }
  b.load = Math.max(0, b.load - b.hpM * .030 * dt); b.t += dt; const dx = H.x - b.x, dz = H.z - b.z, d = Math.hypot(dx, dz) || .01, slow = b.slow > 0 ? .8 : 1;
  if (!b.rage && b.hp < b.hpM * .5) { b.rage = true; toast('Der Würfel rast: doppelte Würfe'); SFX.roar(); G.shake = .8; ring(b.x, b.z, 1, 14, .8, RED); }
  const cd = b.cd * (b.rage ? .72 : 1);
  if (b.st === 'drop') { b.hop = Math.max(0, 24 * (1 - (b.t / .7) ** 2)); QB.setFromAxisAngle(b.ax, dt * 8); dieMesh.quaternion.premultiply(QB); if (b.t >= .7) { b.hop = 0; land(b, false); } }
  else if (b.st === 'roll') {
    const v = b.spd * slow * (b.laser ? .25 : 1); b.x += dx / d * v * dt; b.z += dz / d * v * dt; AX.set(dz / d, 0, -dx / d); QB.setFromAxisAngle(AX, v * dt / (b.R * .8)); dieMesh.quaternion.premultiply(QB); if (Math.random() < dt * 14) sparks.add(b.x + rnd(-1, 1), .1, b.z + rnd(-1, 1), rnd(-1, 1), rnd(1, 2), rnd(-1, 1), [.8, .7, .6], .6, .35);
    if (b.t > cd) { b.st = 'hop'; b.t = 0; b.q.copy(dieMesh.quaternion); b.face = Math.random() * die.n | 0; const l = Math.min(d, 7.5) / d; b.x0 = b.x; b.z0 = b.z; b.x1 = b.x + (dx + H.vx * .35) * l; b.z1 = b.z + (dz + H.vz * .35) * l; const a = rnd(TAU); b.ax.set(Math.cos(a), .4, Math.sin(a)).normalize(); hazards.push({ x: b.x1, z: b.z1, r: b.R + 1.1, t: 0, delay: 1.05, kind: 'none', c: RED, dmg: 0 }); SFX.dice(); }
  }
  else if (b.st === 'hop') { const k = clamp((b.t - .15) / .9); b.x = lerp(b.x0, b.x1, smooth(0, 1, k)); b.z = lerp(b.z0, b.z1, smooth(0, 1, k)); b.hop = Math.sin(k * Math.PI) * 5.2; tumble(b.q, b.face, k, 1.6, b.ax, dieMesh.quaternion); if (k >= 1) { b.hop = 0; land(b, true); } }
  else if (b.st === 'cast') { faceQuat(b.face, dieMesh.quaternion); b.pulse = Math.max(0, (b.pulse || 0) - dt); if (b.t > b.hold) { b.st = 'roll'; b.t = 0; } }
  dieMesh.position.set(b.x, dieRest() + b.hop, b.z); const R = b.R * (1 + (b.st === 'cast' ? .06 * Math.sin(b.t * 9) * Math.exp(-b.t * 2) : 0)); dieMesh.scale.setScalar(R); U1.uGlow.value = .35 + (b.st === 'cast' ? .5 * Math.exp(-b.t) : 0);
  if (b.hop < 1 && d < b.r + .4) hurt(b.dmg);
  for (const q of b.queue) { q.t -= dt; if (q.t <= 0 && !q.done) { q.done = true; cast(b, q.w, q.tier); } } b.queue = b.queue.filter(q => !q.done);
  // laufende Fähigkeiten
  if (b.spiral) { const s = b.spiral; s.t -= dt; s.n -= dt; s.a += dt * s.w; if (s.n <= 0) { s.n = s.rate; for (let i = 0; i < s.arms; i++) shoot(b.x, b.z, s.a + i * TAU / s.arms, 4.6, b.dmg * .62, WC[1]); SFX.seed(); } if (s.t <= 0) b.spiral = null; }
  if (b.frost) { const s = b.frost; s.n -= dt; if (s.n <= 0) { s.n = .85; s.k--; const N = 30, g = irnd(0, N - 1); for (let i = 0; i < N; i++) if ((i - g + N) % N > 4) shoot(b.x, b.z, i * TAU / N, 4.7, b.dmg * .6, WC[4], { slow: 1 }); ring(b.x, b.z, 1, 5, .5, WC[4]); SFX.ice(); if (s.k <= 0) b.frost = null; } }
  if (b.laser) { const s = b.laser; s.t += dt; if (s.t > s.warn) { s.a += s.w * dt; const nx = H.x - b.x, nz = H.z - b.z, q = Math.hypot(nx, nz); for (let i = 0; i < s.n; i++) { const a = s.a + i * TAU / s.n, p = nx * Math.cos(a) + nz * Math.sin(a), o = Math.abs(-nx * Math.sin(a) + nz * Math.cos(a)); if (p > 0 && o < .55) hurt(b.dmg * .7, { dot: 1 }); if (Math.random() < dt * 20) sparks.add(b.x + Math.cos(a) * rnd(2, 16), .6, b.z + Math.sin(a) * rnd(2, 16), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), WC[2], .4, .25); } } if (s.t > s.warn + s.dur) b.laser = null; }
}
function land(b, act) {
  b.st = 'cast'; b.t = 0; b.hold = .75; G.shake = 1; SFX.slam(); ring(b.x, b.z, 1, b.R + 5, .55, [1, .85, .7]); sparks.burst(b.x, .3, b.z, 45, [1, .8, .6], 11, .8, .4); if (Math.hypot(H.x - b.x, H.z - b.z) < b.R + 1.1) hurt(b.dmg * 1.25);
  const w = G.sides[b.face]; if (!act) { b.face = 0; startWave(G.sides[0], b.x, b.z); return; } const tier = G.cnt[w]; startWave(w, b.x, b.z); sparks.burst(b.x, 2, b.z, 40, WC[w], 12, 1, .4, 3); hud.cast(w, tier); cast(b, w, tier); if (b.rage) { const f = Math.random() * die.n | 0, w2 = G.sides[f]; b.queue.push({ t: 1.5, w: w2, tier: Math.max(1, G.cnt[w2] - 1) }); }
}
function cast(b, w, tier) {
  const t = Math.min(tier, 6); SFX.cast(w); const aim = Math.atan2(H.z - b.z, H.x - b.x);
  if (w === 0) { const n = Math.min(9, 3 + t); for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = aim + i * TAU / n + j * .05, r = b.R + .8 + j * 1.75; hazards.push({ x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r, r: 1.0, t: 0, delay: .65 + j * .12, dmg: b.dmg, kind: 'spike', c: [1, .55, .2] }); } b.hold = 1.1; }
  if (w === 1) { b.spiral = { t: 2.2 + t * .15, n: 0, a: aim, w: pick([-1, 1]) * (1.5 + t * .1), arms: Math.min(7, 2 + t), rate: .17 }; b.hold = 1.6; }
  if (w === 2) { b.laser = { t: 0, warn: 1.0, dur: 3, n: Math.min(7, 2 + t), a: aim + TAU / Math.min(7, 2 + t) / 2, w: pick([-1, 1]) * (.42 + .05 * t) }; b.hold = 3.6; }
  if (w === 3) { const n = Math.min(26, 6 + t * 4); for (let i = 0; i < n; i++) { const q = i % 3 === 0, a = rnd(TAU), r = q ? rnd(0, 1.2) : rnd(2, 8); hazards.push({ x: H.x + Math.cos(a) * r + H.vx * (q ? i * .05 : 0), z: H.z + Math.sin(a) * r + H.vz * (q ? i * .05 : 0), r: 1.5, t: -i * .13, delay: 1.0, dmg: b.dmg * .95, kind: 'meteor', patch: 2.4, c: [1, .35, .1] }); } }
  if (w === 4) { b.frost = { n: .15, k: Math.min(4, 1 + Math.ceil(t / 2)) }; b.hold = 1.2; }
  if (w === 5) { const n = Math.min(3, 1 + Math.floor(t / 2)); for (let i = 0; i < n; i++) { const a = rnd(TAU), r = i ? rnd(4, 7) : rnd(2.5, 4); holes.push({ x: H.x + Math.cos(a) * r, z: H.z + Math.sin(a) * r, r: 5.6, t: -i * .3, life: 4, pull: 3.1 + t * .18, dmg: b.dmg, burst: 8 + t * 2 }); } }
}
function bossDown() { const b = boss; if (b.dead) return; b.dead = true; b.hp = 0; b.t = 0; b.hop = 0; b.laser = b.spiral = b.frost = null; b.queue = []; bullets = []; hazards = []; holes = []; patches = []; mobs.forEach(m => kill(m, true)); G.won = true; SFX.roar(); G.shake = 1.2; hud.bossHp(); }
function shatter(b) { G.shake = 1.6; SFX.slam(); SFX.fanfare(); post.flash.value.set(.7, .6, .5); for (let i = 0; i < 6; i++) { sparks.burst(b.x, 2, b.z, 60, WC[i], 18, 1.8, .5, 7); ring(b.x, b.z, 1, 8 + i * 4, .6 + i * .15, WC[i]); } for (let i = 0; i < 26; i++) gem(b.x + rnd(-3, 3), b.z + rnd(-3, 3), 3); gems.forEach(g => g.pull = true); }

// ───────────────────────── Hauptschritt ─────────────────────────
function update(real) {
  G.real = real; const dt = real * G.ts; if (G.mode === 'play') {
    G.time += dt; buildGrid(); updHero(dt); updWeapons(dt); updShots(dt); updMobs(dt); updHazards(dt); worldMod(dt); updLoot(dt); if (!(boss && boss.dead)) spawner(dt); updEvent(real); updBoss(boss && boss.dead ? real : dt); updWave(real);
    if (!EV && !boss) { G.segT -= dt; if (G.segT <= 0) { if (G.sides.length < G.N) rollWorld(); else { G.segT = 1e9; G.auto ? startBoss() : openIntro(); } } }
    if (G.pending > 0 && G.mode === 'play' && !(EV && EV.t < 2.4) && !(boss && boss.dead)) { if (G.auto) while (G.pending > 0) G.auto(); else openLevel(); }
    else if (G.forge > 0 && G.mode === 'play' && !(EV && EV.t < 2.4)) { if (G.auto) G.forge = 0; else openForge(); }
  }
  sparks.step(dt); digits.step(dt);
}
function lose() { if (G.mode !== 'play') return; G.mode = 'dead'; G.endT = 0; SFX.lose(); sparks.burst(H.x, 1, H.z, 60, RED, 9, 1.2, .4); Music.stop(); if (!G.auto) setTimeout(() => openEnd(false), 1300); }
function win() { G.mode = 'won'; Music.stop(); if (!G.auto) openEnd(true); }
function score() { const w = G.sides.length; return Math.round((G.kills * 10 + G.lvl * 150 + w * 400 + G.stats.n20 * 100 + (G.won ? G.N * 1500 + Math.max(0, 3000 - (Math.round(G.time) - G.N * G.seg) * 20) : 0)) * (1 + G.di * .15)); }
