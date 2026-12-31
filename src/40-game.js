// ───────────────────────── Spielzustand ─────────────────────────
const G = { mode: 'boot', di: 0, N: 4, world: 0, sides: [], cnt: [0, 0, 0, 0, 0, 0], ts: 1, shake: 0, time: 0, real: 0, auto: null };
const H = { x: 0, z: 0 };
const IN = { x: 0, z: 0, dash: false };
let S = {}, mobs = [], shots = [], bullets = [], hazards = [], patches = [], clouds = [], strikes = [], arcs = [], rings = [], gems = [], drops = [], holes = [];
let EV = null, die = null, boss = null, sparks, dec, beams, digits;
const COL = {}; for (const k in ELCOL) COL[k] = rgb(ELCOL[k]);
const WC = WORLDS.map(w => rgb(w.col)), RED = [1, .16, .12], WHITE = [1, 1, 1], GOLD = [1, .82, .35], HEAL = [.4, 1, .6];

function resetLists() { mobs = []; shots = []; bullets = []; hazards = []; patches = []; clouds = []; strikes = []; arcs = []; rings = []; gems = []; drops = []; holes = []; EV = null; boss = null; }

function calcStats() {
  const m = G.mods, p = k => 1 + (m[k] || 0) / 100, old = S.hpMax || 100;
  S = {
    el: {}, all: p('all'), aspd: p('aspd'), crit: .05 + (m.crit || 0) / 100, critD: 1.6 + (m.critD || 0) / 100, hpMax: 100 + (m.hp || 0), regen: .3 + (m.regen || 0),
    move: 5.9 * p('move'), area: Math.sqrt(p('area')), armor: m.armor || 0, leech: (m.leech || 0) / 100, xp: p('xp'), mag: 2.7 * p('mag')
  };
  for (const e of ELS) S.el[e] = p(e);
  if (H.hp !== undefined && S.hpMax > old) H.hp += S.hpMax - old;
}
const needXP = l => Math.round(5 + l * 4.2 + l * l * .55);

function newRun(di) {
  const D = DICE[di]; resetLists();
  Object.assign(G, { mode: 'play', di, D, N: D.n, sides: [], cnt: [0, 0, 0, 0, 0, 0], time: 0, segT: .6, seg: D.seg, kills: 0, lvl: 1, xp: 0, need: needXP(1), pending: 0, forge: 0, pouch: 0, tier: 0, weapons: [], mods: {}, spawnT: 0, modT: 2, eliteT: 0, shake: 0, ts: 1, won: false, endT: 0, leechCap: 0, stats: { rolls: 0, sum: 0, n20: 0, n1: 0, kept: 0, dmg: {} } });
  Object.assign(H, { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, hp: 100, dashT: 0, dashCd: 0, inv: 0, slow: 0, hurt: 0, walk: 0, dx: 0, dz: 1, cast: 0 });
  S = {}; calcStats(); addWeapon('feuer'); setDie(D.n); resizeView();
}
function addWeapon(id) { const w = { id, lvl: 1, x: 0, t: .4, a: 0 }; G.weapons.push(w); return w; }
const STEP = { feuer: 1, blitz: 1, klinge: 1, eis: 2, gift: 1, licht: 1 };
function wStat(w) {
  const b = WEAPONS[w.id];
  return { dmg: b.dmg * (1 + .24 * (w.lvl - 1)) * S.el[b.el] * S.all, num: b.num + w.x + Math.floor((w.lvl - 1) / 3) * STEP[w.id], area: b.area * S.area * (1 + .03 * (w.lvl - 1)), cd: b.cd / (S.aspd * (G.world === 2 ? 1.18 : 1)) };
}

// ───────────────────────── Nachbarschaft (Raster) ─────────────────────────
const GS = 64, head = new Int32Array(GS * GS); let next = new Int32Array(1024);
const cellOf = (x, z) => ((Math.floor(x / 2) & 63) << 6) | (Math.floor(z / 2) & 63);
function buildGrid() { head.fill(-1); for (let i = 0; i < mobs.length; i++) { const c = cellOf(mobs[i].x, mobs[i].z); next[i] = head[c]; head[c] = i; } }
function near(x, z, r, fn) {
  const a = Math.floor((x - r - 1.2) / 2), b = Math.floor((x + r + 1.2) / 2), c = Math.floor((z - r - 1.2) / 2), d = Math.floor((z + r + 1.2) / 2);
  for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (let k = head[((i & 63) << 6) | (j & 63)]; k >= 0; k = next[k]) {
    const m = mobs[k]; if (!m || m.dead) continue; const dx = m.x - x, dz = m.z - z, R = r + m.r; if (dx * dx + dz * dz < R * R) if (fn(m, dx, dz) === false) return;
  }
  if (boss && !boss.dead && boss.hop < 1.2) { const dx = boss.x - x, dz = boss.z - z, R = r + boss.r; if (dx * dx + dz * dz < R * R) fn(boss, dx, dz); }
}
function nearest(x, z, r, skip) {
  let best = null, bd = r * r; for (const m of mobs) { if (m.dead || m.born < .25 || (skip && skip.has(m))) continue; const d = (m.x - x) ** 2 + (m.z - z) ** 2; if (d < bd) { bd = d; best = m; } }
  if (boss && !boss.dead && !(skip && skip.has(boss))) { const d = Math.max(0, Math.hypot(boss.x - x, boss.z - z) - boss.r) ** 2; if (d < bd) best = boss; }
  return best;
}

// ───────────────────────── Schaden ─────────────────────────
function hit(m, base, el, o = {}) {
  if (m.dead) return; let d = base * rnd(.88, 1.12); const crit = Math.random() < S.crit; if (crit) d *= S.critD; if (m.shock > 0) d *= 1.2; if (m.dr) d *= 1 - m.dr;
  if (m.boss) { const lim = m.hpM * .030; if (m.load > lim) d *= .3; m.load += d; } // sehr starke Builds verkürzen den Kampf, beenden ihn aber nicht sofort
  if (m.boss && m.shield > 0) { const s = Math.min(m.shield, d); m.shield -= s; m.hp -= d - s; } else m.hp -= d;
  m.flash = Math.max(m.flash, m.boss ? .28 : .9); G.stats.dmg[el] = (G.stats.dmg[el] || 0) + d;
  if (!o.quiet || crit) digits.pop(m.x, (m.boss ? m.r * 1.6 : 1.5) + m.y, m.z, d, crit ? GOLD : COL[el], (crit ? 1.35 : .85) * (m.boss ? 1.15 : 1), crit);
  if (S.leech > 0 && G.leechCap > 0) { const h = Math.min(d * S.leech, G.leechCap); G.leechCap -= h; heal(h, true); }
  const fr = G.world === 4 ? 2 : 1;
  if (el === 'feuer' && !o.dot) { m.burn = 2.5; m.burnD = Math.max(m.burnD * .6, d * .16); }
  if (el === 'kaelte') m.slow = Math.max(m.slow, (m.boss ? .4 : 1.6) * fr); if (el === 'blitz') m.shock = 3;
  if (o.push && !m.boss) { const k = o.push / (m.k === 2 ? 4 : 1); m.kx += o.px * k; m.kz += o.pz * k; }
  if (m.hp <= 0) m.boss ? bossDown() : kill(m);
}
function kill(m, silent) {
  if (m.dead) return; m.dead = true; G.kills++; const T = WORLDS[m.w].mobs[m.k], c = WC[m.w];
  gem(m.x, m.z, T.xp * (m.elite ? 4 : 1)); sparks.burst(m.x, .7 + m.y, m.z, m.k === 2 ? 26 : silent ? 5 : 9, c, m.k === 2 ? 7 : 5, .6, m.k === 2 ? .34 : .22); if (!silent) SFX.kill();
  if (T.ai === 'split' && !m.mini) for (let i = 0; i < 2; i++) spawnMob(m.w, 1, m.x + rnd(-.5, .5), m.z + rnd(-.5, .5), { mini: 1 });
  if (m.mods && m.mods.some(q => q.boom)) hazards.push({ x: m.x, z: m.z, r: 3, t: 0, delay: .9, dmg: 24, kind: 'blast', c: RED });
  if (m.elite) { drops.push({ k: 'die', x: m.x, z: m.z, t: 0 }); drops.push({ k: 'potion', x: m.x + 1, z: m.z, t: 0 }); ring(m.x, m.z, .5, 6, .6, GOLD); G.shake = Math.max(G.shake, .35); SFX.boom(); }
  else if (!m.mini) { const q = Math.random(); if (q < .011) drops.push({ k: 'potion', x: m.x, z: m.z, t: 0 }); else if (q < .0135) drops.push({ k: 'magnet', x: m.x, z: m.z, t: 0 }); }
}
function gem(x, z, v) {
  if (gems.length > 330) { const g = gems[Math.random() * gems.length | 0]; g.v += v; return; }
  gems.push({ x: x + rnd(-.3, .3), z: z + rnd(-.3, .3), v, t: rnd(TAU), s: 0, y: .9, vy: 3 });
}
function heal(v, quiet) { const a = Math.min(v, S.hpMax - H.hp); H.hp += a; if (!quiet && a > 1) digits.pop(H.x, 2, H.z, a, HEAL, 1); }
function hurt(d, o = {}) {
  if (H.inv > 0 || G.mode !== 'play' || EV && EV.t < 2.2) return false; d *= 100 / (100 + S.armor * 2.2); H.hp -= d; H.inv = o.dot ? .28 : .42; H.hurt = 1; G.shake = Math.max(G.shake, o.dot ? .1 : .3); if (o.slow) H.slow = 1.6;
  digits.pop(H.x, 2, H.z, d, RED, 1.1); SFX.hurt(); if (H.hp <= 0) { H.hp = 0; lose(); } return true;
}
const ring = (x, z, r0, r1, life, c, a = 1, w = .3) => rings.push({ x, z, r0, r1, t: 0, life, c, a, w });

// ───────────────────────── Gegner ─────────────────────────
let viewW = 12, viewH = 10;
function spawnMob(w, k, x, z, o = {}) {
  const T = WORLDS[w].mobs[k], min = G.time / 60, tier = G.di; if (mobs.length > Q.mobs + 40) return null;
  const hpm = (1 + .7 * min + .42 * min * min) * (1 + .16 * tier) * (w === 1 ? 1.2 : 1) * (1 + .12 * Math.max(0, G.cnt[w] - 1));
  const m = { w, k, x, z, y: T.y, hp: T.hp * hpm, r: T.r, spd: T.spd * rnd(.88, 1.12) * (1 + .03 * tier + .035 * Math.min(min, 8)), dmg: T.dmg * (1 + .14 * min + .06 * tier), s: 1, flash: 0, slow: 0, shock: 0, burn: 0, burnD: 0, pois: 0, kx: 0, kz: 0, t: rnd(10), at: rnd(1, 2.5), bl: 0, born: 0, yaw: 0, dr: 0, ai: T.ai, fuse: 0, alpha: 1 };
  if (o.mini) { m.mini = 1; m.s = .62; m.hp *= .35; m.r *= .65; m.spd *= 1.35; m.dmg *= .6; }
  if (o.elite) {
    m.elite = 1; m.mods = [pick(ELITE)]; if (G.time > 70 || tier > 1) { const b = pick(ELITE); if (b !== m.mods[0]) m.mods.push(b); }
    m.hp *= k === 2 ? 4.5 : 15; m.s = k === 2 ? 1.35 : 1.9; m.r *= m.s; m.dmg *= 1.35; for (const q of m.mods) { m.spd *= q.spd || 1; m.dr += q.dr || 0; if (q.sc) { m.s *= q.sc; m.r *= q.sc; m.hp *= q.hp; } }
    toast(`Elite: ${m.mods.map(q => q.n).join(' ')} ${T.n}`);
  }
  m.hpM = m.hp; mobs.push(m); return m;
}
function rim() { const a = rnd(TAU), k = 1 / Math.max(Math.abs(Math.cos(a)) / (viewW + 1.8), Math.abs(Math.sin(a)) / (viewH + 1.8)); return [H.x + Math.cos(a) * k, H.z + Math.sin(a) * k]; }
function spawner(dt) {
  const min = G.time / 60, fight = !!boss; const cap = fight ? 10 + G.di * 3 : Math.min(Q.mobs, 32 + min * 50 + G.di * 10);
  G.spawnT -= dt * (fight ? .35 : 1); if (G.spawnT <= 0 && mobs.length < cap && !(EV && EV.t < 1.6)) {
    G.spawnT = 1.15 / (1 + min * .5 + G.di * .10); const n = irnd(2, 3 + Math.min(7, min * 1.6 | 0)); const p = rim();
    for (let i = 0; i < n; i++) { const q = Math.random(), k = q < .06 && G.time > 25 ? 2 : q < .30 && G.time > 12 ? 1 : 0; const c = Math.random() < .55 ? p : rim(); spawnMob(G.world, k, c[0] + rnd(-1.5, 1.5), c[1] + rnd(-1.5, 1.5)); }
  }
  if (!fight && !EV) { G.eliteT -= dt; if (G.eliteT <= 0) { G.eliteT = 1e9; const p = rim(); spawnMob(G.world, irnd(0, 2), p[0], p[1], { elite: 1 }); } }
}
const shoot = (x, z, a, sp, dmg, c, o = {}) => { if (bullets.length < 420) bullets.push({ x, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, dmg, c, r: o.r || .28, life: o.life || 6, slow: o.slow, y: o.y || .9 }); };

function updMobs(dt) {
  const sp = G.world === 2 ? 1.18 : 1, far = Math.max(viewW, viewH) * 1.9;
  for (let i = 0; i < mobs.length; i++) {
    const m = mobs[i]; if (m.dead) continue; m.born += dt; m.t += dt; m.flash = Math.max(0, m.flash - dt * 7); m.bl -= dt; if (m.shock > 0) m.shock -= dt;
    if (m.burn > 0) { m.burn -= dt; m.hp -= m.burnD * dt; if (Math.random() < dt * 5) sparks.add(m.x + rnd(-.3, .3), .8 + m.y, m.z, 0, 1.6, 0, COL.feuer, .5, .22, -1); if (m.hp <= 0) { kill(m, true); continue; } }
    if (m.pois > 0) m.pois -= dt;
    const dx = H.x - m.x, dz = H.z - m.z, d = Math.hypot(dx, dz) || .01, ux = dx / d, uz = dz / d; let vx = ux, vz = uz, v = m.spd * sp; if (m.slow > 0) { m.slow -= dt; v *= .5; } if (m.born < .4) v = 0;
    if (d > far) { const p = rim(); m.x = p[0]; m.z = p[1]; m.born = 0; continue; }
    switch (m.ai) {
      case 'sway': { const s = Math.sin(m.t * 3.2) * .95; vx = ux - uz * s; vz = uz + ux * s; break; }
      case 'shoot': m.at -= dt; if (d < 7) { vx = -uz * .5 - (d < 4.5 ? ux * .8 : 0); vz = ux * .5 - (d < 4.5 ? uz * .8 : 0); } if (m.at <= 0 && d < 11) { m.at = rnd(2.2, 3.4); shoot(m.x, m.z, Math.atan2(uz, ux), 5.2, m.dmg, WC[m.w], { slow: m.w === 4 }); m.flash = .5; } break;
      case 'boom': if (m.fuse > 0) { v = 0; m.fuse -= dt; m.flash = .5 + .5 * Math.sin(m.fuse * 40); if (m.fuse <= 0) { blast(m.x, m.z, 2.3, m.dmg, COL.feuer); kill(m, true); continue; } } else if (d < 1.7) { m.fuse = .65; hazards.push({ x: m.x, z: m.z, r: 2.3, t: 0, delay: .65, kind: 'none', c: RED, dmg: 0 }); } break;
      case 'blink': m.at -= dt; if (m.at <= 0 && d > 3 && d < 14) { m.at = rnd(2.5, 4); sparks.burst(m.x, .8, m.z, 10, WC[5], 4, .5, .25, 0); const a = Math.atan2(-uz, -ux) + rnd(-.9, .9), q = rnd(2.6, 3.8); m.x = H.x + Math.cos(a) * q; m.z = H.z + Math.sin(a) * q; m.born = .05; sparks.burst(m.x, .8, m.z, 10, WC[5], 4, .5, .25, 0); } break;
      case 'brute': m.at -= dt; if (m.fuse > 0) { v = 0; m.fuse -= dt; if (m.fuse <= 0) m.at = 2.6; } else if (d < 2.6 && m.at <= 0) { m.fuse = .85; hazards.push({ x: m.x + ux * 1.2, z: m.z + uz * 1.2, r: 2.1, t: 0, delay: .8, dmg: m.dmg, kind: 'slam', c: RED }); } break;
    }
    if (m.mods) { if (m.mods.some(q => q.summon) && (m.sm = (m.sm || 3) - dt) <= 0) { m.sm = 5; for (let q = 0; q < 3; q++) spawnMob(m.w, 0, m.x + rnd(-1, 1), m.z + rnd(-1, 1)); ring(m.x, m.z, .5, 3, .5, WC[m.w]); } }
    // Abstand halten
    let px = 0, pz = 0, c = 0; for (let k = head[cellOf(m.x, m.z)]; k >= 0 && c < 9; k = next[k]) { if (k === i) continue; const o = mobs[k]; if (!o || o.dead) continue; const ax = m.x - o.x, az = m.z - o.z, rr = m.r + o.r, q = ax * ax + az * az; if (q < rr * rr && q > .0001) { const e = Math.sqrt(q); px += ax / e * (rr - e); pz += az / e * (rr - e); c++; } }
    const l = Math.hypot(vx, vz) || 1; m.x += (vx / l * v + m.kx) * dt + px * Math.min(1, dt * 7); m.z += (vz / l * v + m.kz) * dt + pz * Math.min(1, dt * 7); m.kx *= Math.max(0, 1 - dt * 7); m.kz *= Math.max(0, 1 - dt * 7);
    let ty = Math.atan2(ux, uz) - m.yaw; ty = Math.atan2(Math.sin(ty), Math.cos(ty)); m.yaw += ty * Math.min(1, dt * 9);
    if (d < m.r + .42 && m.born > .4 && !(m.ai === 'brute' && m.fuse > 0)) if (hurt(m.dmg) && m.mods && m.mods.some(q => q.vamp)) m.hp = Math.min(m.hpM, m.hp + m.hpM * .12);
  }
  let j = 0; for (let i = 0; i < mobs.length; i++) if (!mobs[i].dead) mobs[j++] = mobs[i]; mobs.length = j;
}
function blast(x, z, r, dmg, c, mob = 0) {
  if (Math.hypot(H.x - x, H.z - z) < r + .3 && dmg) hurt(dmg); ring(x, z, r * .3, r * 1.25, .4, c); sparks.burst(x, .4, z, 18, c, r * 3.4, .55, .32, 3); if (mob) near(x, z, r, m => hit(m, mob, 'feuer', { quiet: 1 }));
}

// ───────────────────────── Deine Fähigkeiten ─────────────────────────
function updWeapons(dt) {
  H.cast = Math.max(0, H.cast - dt * 4);
  for (const w of G.weapons) {
    const s = wStat(w), W = WEAPONS[w.id];
    if (w.id === 'klinge') {
      w.a += dt * 2.9 * S.aspd * (G.world === 2 ? 1.18 : 1); w.r = s.area; w.num = s.num;
      for (let i = 0; i < s.num; i++) { const a = w.a + i * TAU / s.num, x = H.x + Math.cos(a) * s.area, z = H.z + Math.sin(a) * s.area; near(x, z, .62, (m, dx, dz) => { if (m.bl > 0) return; m.bl = m.boss ? .22 : .32; const q = Math.hypot(m.x - H.x, m.z - H.z) || 1; hit(m, s.dmg, 'phys', { push: 5, px: (m.x - H.x) / q, pz: (m.z - H.z) / q }); sparks.burst(x, .8, z, 3, WHITE, 5, .25, .16); }); }
      continue;
    }
    w.t -= dt; if (w.t > 0) continue; let ok = false;
    if (w.id === 'feuer') { const seen = new Set(); for (let i = 0; i < s.num; i++) { let m = nearest(H.x, H.z, 14, seen); if (!m && seen.size) m = [...seen][i % seen.size]; if (!m) break; seen.add(m); ok = true; const a = Math.atan2(m.z - H.z, m.x - H.x) + (i && seen.size <= i ? rnd(-.35, .35) : 0); shots.push({ k: 'feuer', x: H.x, z: H.z, vx: Math.cos(a) * 13, vz: Math.sin(a) * 13, life: 1.5, dmg: s.dmg, r: s.area, d: i * .06 }); } if (ok) SFX.fire(); }
    if (w.id === 'blitz') {
      const seen = new Set(); let x = H.x, z = H.z, y = 1.7, m = nearest(x, z, 11, seen), n = s.num, d = s.dmg; ok = !!m;
      while (m && n-- > 0) { arcs.push({ x0: x, y0: y, z0: z, x1: m.x, y1: .9 + m.y + (m.boss ? 1.2 : 0), z1: m.z, t: .22, s: rnd(100) }); x = m.x; z = m.z; y = .9 + m.y; seen.add(m); hit(m, d, 'blitz'); sparks.burst(x, y, z, 4, COL.blitz, 5, .3, .2); d *= .94; const pm = m; m = nearest(x, z, s.area, seen); if (!m && pm.boss && n > 0) { n = Math.min(n, 3); while (n-- > 0) hit(pm, d * .6, 'blitz', { quiet: 1 }); break; } }
      if (ok) SFX.zap();
    }
    if (w.id === 'eis') { if (nearest(H.x, H.z, 10)) { ok = true; w.a += .37; for (let i = 0; i < s.num; i++) { const a = w.a + i * TAU / s.num; shots.push({ k: 'eis', x: H.x, z: H.z, vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, life: .95 * S.area, dmg: s.dmg, r: .38, pierce: 3 + Math.floor(w.lvl / 3), hits: new Set(), d: 0 }); } SFX.ice(); } }
    if (w.id === 'gift') for (let i = 0; i < s.num; i++) { const c = mobs.filter(m => !m.dead && Math.hypot(m.x - H.x, m.z - H.z) < 9); const m = boss && !boss.dead && Math.random() < .6 ? boss : c.length ? pick(c) : null; if (m) { ok = true; clouds.push({ x: m.x + rnd(-.5, .5), z: m.z + rnd(-.5, .5), r: s.area, life: 3.6, t: 0, tick: 0, dmg: s.dmg }); } }
    if (w.id === 'licht') { const c = mobs.filter(m => !m.dead && Math.hypot(m.x - H.x, m.z - H.z) < 10).sort((a, b) => b.hp - a.hp); if (boss && !boss.dead) c.unshift(boss); for (let i = 0; i < s.num && c.length; i++) { const m = c[i % c.length]; ok = true; strikes.push({ x: m.x + rnd(-.3, .3), z: m.z + rnd(-.3, .3), r: s.area, t: 0, delay: .38 + i * .08, dmg: s.dmg }); } }
    w.t = ok ? s.cd : .12; if (ok) H.cast = 1;
  }
}
function updShots(dt) {
  for (const p of shots) {
    if (p.d > 0) { p.d -= dt; p.x = H.x; p.z = H.z; continue; } p.x += p.vx * dt; p.z += p.vz * dt; p.life -= dt; let boom = false;
    if (p.k === 'feuer') { if (Math.random() < .8) sparks.add(p.x + rnd(-.1, .1), 1 + rnd(-.1, .1), p.z + rnd(-.1, .1), rnd(-.6, .6), rnd(0, 1), rnd(-.6, .6), Math.random() < .3 ? GOLD : COL.feuer, .4, .42, -1); near(p.x, p.z, .35, () => { boom = true; return false; }); if (boom || p.life <= 0) { p.dead = true; near(p.x, p.z, p.r, (m, dx, dz) => { const q = Math.hypot(dx, dz) || 1; hit(m, p.dmg, 'feuer', { push: 3, px: dx / q, pz: dz / q }); }); ring(p.x, p.z, .3, p.r * 1.25, .35, COL.feuer); sparks.burst(p.x, .9, p.z, 14, COL.feuer, 7, .5, .34, 2); sparks.burst(p.x, .9, p.z, 5, GOLD, 4, .4, .4, 2); SFX.pop(); } }
    else { near(p.x, p.z, p.r, m => { if (p.hits.has(m) || p.pierce <= 0) return; p.hits.add(m); p.pierce--; hit(m, p.dmg, 'kaelte'); sparks.burst(p.x, .9, p.z, 3, COL.kaelte, 4, .3, .18); }); if (p.life <= 0 || p.pierce <= 0) p.dead = true; }
  }
  shots = shots.filter(p => !p.dead);
  for (const c of clouds) { c.t += dt; c.tick -= dt; if (c.tick <= 0) { c.tick = .5; near(c.x, c.z, c.r, m => { m.pois = .8; hit(m, c.dmg, 'chaos', { quiet: Math.random() < .5 }); }); } if (Math.random() < dt * 9) sparks.add(c.x + rnd(-c.r, c.r) * .7, .2, c.z + rnd(-c.r, c.r) * .7, 0, rnd(.6, 1.6), 0, COL.chaos, .8, .24, -.4); }
  clouds = clouds.filter(c => c.t < c.life);
  for (const s of strikes) { s.t += dt; if (s.t >= s.delay && !s.done) { s.done = true; near(s.x, s.z, s.r, m => hit(m, s.dmg, 'strahl')); ring(s.x, s.z, .3, s.r * 1.4, .4, COL.strahl); sparks.burst(s.x, .3, s.z, 14, COL.strahl, 5, .6, .28, -2); SFX.holy(); } }
  strikes = strikes.filter(s => s.t < s.delay + .3);
}

// ───────────────────────── Gefahren ─────────────────────────
function updHazards(dt) {
  for (const h of hazards) {
    h.t += dt; if (h.t < h.delay || h.done) continue; h.done = true; if (h.kind === 'none') continue; const c = h.c || RED, on = Math.hypot(H.x - h.x, H.z - h.z) < h.r + .15;
    if (on && h.dmg) hurt(h.dmg); if (h.mob) near(h.x, h.z, h.r, m => { if (!m.boss) hit(m, h.mob, 'phys', { quiet: 1 }); });
    if (h.kind === 'spike') { sparks.burst(h.x, .2, h.z, 7, [.8, .7, .6], 4, .4, .2); SFX.spike(); }
    if (h.kind === 'slam') { ring(h.x, h.z, .4, h.r * 1.2, .35, RED); sparks.burst(h.x, .2, h.z, 12, [1, .7, .5], 6, .45, .25); G.shake = Math.max(G.shake, .22); SFX.thud(); }
    if (h.kind === 'vent' || h.kind === 'meteor') { blast(h.x, h.z, h.r, 0, COL.feuer); patches.push({ x: h.x, z: h.z, r: h.r * .85, t: 0, life: h.patch || 3, dmg: h.dmg * .5 }); if (h.kind === 'meteor') G.shake = Math.max(G.shake, .25); SFX.boom(.5); }
    if (h.kind === 'blast') { blast(h.x, h.z, h.r, 0, COL.feuer); SFX.boom(.6); }
  }
  hazards = hazards.filter(h => h.t < h.delay + (h.kind === 'spike' ? .45 : 0));
  for (const p of patches) { p.t += dt; if (Math.random() < dt * 8) sparks.add(p.x + rnd(-p.r, p.r) * .6, .1, p.z + rnd(-p.r, p.r) * .6, 0, rnd(1, 2.4), 0, COL.feuer, .6, .28, -1); if (p.t > .2 && Math.hypot(H.x - p.x, H.z - p.z) < p.r) hurt(p.dmg, { dot: 1 }); } patches = patches.filter(p => p.t < p.life);
  for (const b of bullets) { b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt; if (Math.hypot(H.x - b.x, H.z - b.z) < b.r + .34) { if (H.dashT > 0) continue; if (hurt(b.dmg, { slow: b.slow })) b.life = 0; } } bullets = bullets.filter(b => b.life > 0);
  for (const o of holes) {
    o.t += dt; const k = smooth(0, .6, o.t) * (1 - smooth(o.life - .4, o.life, o.t)); o.k = k; const dx = o.x - H.x, dz = o.z - H.z, d = Math.hypot(dx, dz) || .01;
    if (d < o.r && H.dashT <= 0) { const f = o.pull * k * (.45 + .55 * (1 - d / o.r)) * dt; H.x += dx / d * Math.min(f, d); H.z += dz / d * Math.min(f, d); } if (d < o.r * .30 && k > .6) hurt(o.dmg);
    near(o.x, o.z, o.r, (m, ax, az) => { if (m.boss) return; const q = Math.hypot(ax, az) || 1; m.x -= ax / q * o.pull * k * .8 * dt; m.z -= az / q * o.pull * k * .8 * dt; if (q < o.r * .3) m.hp -= 40 * dt, m.hp <= 0 && kill(m, true); });
    if (Math.random() < dt * 40) { const a = rnd(TAU), r = o.r * rnd(.6, 1); sparks.add(o.x + Math.cos(a) * r, rnd(.1, 1), o.z + Math.sin(a) * r, -Math.cos(a) * r * 1.5 - Math.sin(a) * 3, 0, -Math.sin(a) * r * 1.5 + Math.cos(a) * 3, WC[5], .6, .24, 0, 0); }
    if (o.t >= o.life && o.burst) { for (let i = 0; i < o.burst; i++) shoot(o.x, o.z, i * TAU / o.burst + o.t, 4.4, o.dmg * .7, WC[5]); ring(o.x, o.z, .3, 4, .5, WC[5]); }
  }
  holes = holes.filter(o => o.t < o.life);
  for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < r.life); for (const a of arcs) a.t -= dt; arcs = arcs.filter(a => a.t > 0);
}
function worldMod(dt) {
  if (EV || boss) return; G.modT -= dt; if (G.modT > 0) return; const min = G.time / 60, sc = 1 + min * .08;
  const spot = (a, b) => { const q = rnd(TAU), r = rnd(a, b); return [H.x + Math.cos(q) * r, H.z + Math.sin(q) * r]; };
  if (G.world === 0) { G.modT = 2.3; for (let i = 0; i < 3 + G.cnt[0]; i++) { const p = i ? spot(1.5, 7) : [H.x + H.vx * .4, H.z + H.vz * .4]; hazards.push({ x: p[0], z: p[1], r: 1.15, t: 0, delay: 1.05 + i * .08, dmg: 13 * sc, mob: 34 * (1 + min * .5), kind: 'spike', c: [1, .55, .2] }); } }
  else if (G.world === 1) { G.modT = 6.5; const p = spot(3, 7); drops.push({ k: 'bloom', x: p[0], z: p[1], t: 0 }); }
  else if (G.world === 3) { G.modT = 3; for (let i = 0; i < 1 + G.cnt[3]; i++) { const p = i ? spot(2, 7) : spot(0, 2.5); hazards.push({ x: p[0], z: p[1], r: 1.6, t: 0, delay: 1.15, dmg: 14 * sc, mob: 30 * (1 + min * .5), kind: 'vent', patch: 3.2, c: [1, .35, .1] }); } }
  else if (G.world === 5) { G.modT = 8; const p = spot(5, 7); holes.push({ x: p[0], z: p[1], r: 5, t: 0, life: 4.2, pull: 2.7, dmg: 14 * sc }); }
  else G.modT = 1;
}

// ───────────────────────── Held, Beute, Erfahrung ─────────────────────────
function updHero(dt) {
  H.inv -= dt; H.hurt = Math.max(0, H.hurt - dt * 2.5); H.dashCd -= dt; H.slow -= dt; let ix = IN.x, iz = IN.z; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; } if (l > .1) { H.dx = ix / (Math.hypot(ix, iz) || 1); H.dz = iz / (Math.hypot(ix, iz) || 1); }
  if (IN.dash && H.dashCd <= 0) { H.dashT = .19; H.dashCd = 1.9; H.inv = Math.max(H.inv, .32); SFX.dash(); } IN.dash = false;
  const sp = S.move * (H.slow > 0 ? .62 : 1), tx = ix * sp, tz = iz * sp, k = 1 - Math.exp(-dt * (G.world === 4 && !boss ? 2.6 : 16));
  H.vx = lerp(H.vx, tx, k); H.vz = lerp(H.vz, tz, k); let vx = H.vx, vz = H.vz; if (H.dashT > 0) { H.dashT -= dt; vx = H.dx * 25; vz = H.dz * 25; for (let i = 0; i < 3; i++) sparks.add(H.x + rnd(-.3, .3), rnd(.2, 1.4), H.z + rnd(-.3, .3), -vx * .1, 0, -vz * .1, [.4, 1, .95], .35, .35, 0); }
  H.x += vx * dt; H.z += vz * dt; H.walk += Math.hypot(H.vx, H.vz) * dt; let a = Math.atan2(H.dx, H.dz) - H.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); H.yaw += a * Math.min(1, dt * 12);
  heal(S.regen * dt, true); G.leechCap = Math.min(S.hpMax * .04, G.leechCap + S.hpMax * .08 * dt);
}
function updLoot(dt) {
  const mag = S.mag * (G.world === 5 ? 2 : 1);
  for (const g of gems) {
    g.t += dt * 3; if (g.y > .35 || g.vy > 0) { g.y += g.vy * dt; g.vy -= 14 * dt; if (g.y < .35) { g.y = .35; g.vy = 0; } } const dx = H.x - g.x, dz = H.z - g.z, d = Math.hypot(dx, dz) || .01;
    if (g.pull || d < mag) { g.pull = true; g.s = Math.min(26, g.s + dt * 42); const s = Math.min(d, g.s * dt); g.x += dx / d * s; g.z += dz / d * s; if (d < .6) { g.dead = true; gainXP(g.v); SFX.gem(); } }
  }
  gems = gems.filter(g => !g.dead);
  for (const p of drops) {
    p.t += dt; const d = Math.hypot(H.x - p.x, H.z - p.z); if (d < 2.2 && p.t > .4) { p.x = lerp(p.x, H.x, dt * 9); p.z = lerp(p.z, H.z, dt * 9); } if (d < .8 && p.t > .3) {
      p.dead = true; if (p.k === 'potion') { heal(S.hpMax * .3); SFX.heal(); ring(H.x, H.z, .3, 2, .5, HEAL); } if (p.k === 'bloom') { heal(S.hpMax * .12); SFX.heal(); ring(H.x, H.z, .3, 1.6, .5, HEAL); }
      if (p.k === 'magnet') { gems.forEach(g => g.pull = true); SFX.level(); ring(H.x, H.z, .5, 14, .7, [.36, .94, .88]); } if (p.k === 'die') { keepDie(1); toast('Würfel erbeutet und in den Beutel gelegt'); SFX.level(); ring(H.x, H.z, .3, 3, .6, GOLD); }
    }
  }
  drops = drops.filter(p => !p.dead && p.t < 60);
}
function gainXP(v) { G.xp += v * S.xp; while (G.xp >= G.need) { G.xp -= G.need; G.lvl++; G.need = needXP(G.lvl); G.pending++; } }
// Würfel behalten: ab der Kosten-Schwelle wird dein W20 eine Stufe besser geschmiedet
function keepDie(n) { G.pouch += n; const T = TIERS[G.tier]; if (G.tier < 4 && G.pouch >= T.cost) { G.pouch -= T.cost; G.tier++; G.forge++; return true; } return false; }

// ───────────────────────── Karten und Wurf ─────────────────────────
function genCards() {
  const out = [], used = new Set(), T = TIERS[G.tier], own = id => G.weapons.find(w => w.id === id);
  for (let i = 0; i < 3; i++) {
    const opts = []; for (const id in WEAPONS) { if (used.has(id)) continue; const w = own(id); if (w ? w.lvl < MAXL : G.weapons.length < MAXW) opts.push(id); }
    const tal = !opts.length || (i > 0 && Math.random() < .30) && !used.has('t'); const q = Math.random(), r = q < .10 + T.luck * .5 + G.lvl * .004 ? 2 : q < .42 + T.luck + G.lvl * .008 ? 1 : 0; let c;
    if (tal) { used.add('t'); c = { kind: 't', name: pick(['Runentalisman', 'Knochenamulett', 'Weltensplitter', 'Glücksbringer']), icon: 'talisman', text: 'Keine Fähigkeit, dafür eine Eigenschaft mehr.' }; }
    else { let id = pick(opts); if (G.weapons.length < 3 && Math.random() < .5) id = pick(opts.filter(o => !own(o)).concat(id)); used.add(id); const w = own(id), W = WEAPONS[id]; c = { kind: 'w', id, name: W.n, icon: id, text: W.t, isNew: !w, to: w ? w.lvl + 1 : 1 }; }
    c.rar = r; const n = RARITY[r].m + (tal ? 1 : 0), ks = []; const mine = G.weapons.map(w => WEAPONS[w.id].el);
    if (c.kind === 'w') { if (Math.random() < .6) ks.push(WEAPONS[c.id].el); }
    while (ks.length < n) { let k; const z = Math.random(); if (z < .34) k = Math.random() < .75 ? pick(mine) : pick(ELS); else k = pick(['all', 'aspd', 'aspd', 'crit', 'critD', 'hp', 'hp', 'regen', 'move', 'area', 'armor', 'leech', 'xp', 'mag']); if (!ks.includes(k)) ks.push(k); }
    c.mods = ks.map(k => { const { a, b } = MODS[k]; return { k, v: rv(k, lerp(a, b, Math.pow(Math.random(), 1.15))) }; }); out.push(c);
  }
  return out;
}
function rollD20() {
  const T = TIERS[G.tier], all = []; for (let i = 0; i < T.dice; i++) { let r = irnd(1, 20); if (T.safe && r === 1) r = irnd(2, 20); all.push(r); }
  const nat = Math.max(...all), at = all.indexOf(nat); let res = nat; if (nat >= T.crit) res = 20; else if (nat > 1) res = Math.min(19, nat + T.bonus);
  G.stats.rolls++; G.stats.sum += nat; if (res === 20) G.stats.n20++; if (res === 1) G.stats.n1++; return { all, nat, at, res, bonus: T.bonus };
}
const rolledMods = (card, res) => card.mods.map(m => ({ k: m.k, v: applyRoll(m.k, m.v, res) }));
function extraFor(card) { const id = card.kind === 'w' ? card.id : pick(G.weapons).id; return { id, text: WEAPONS[id].x }; }
function takeCard(card, mods, extra) {
  let w; if (card.kind === 'w') { w = G.weapons.find(q => q.id === card.id); if (w) w.lvl++; else w = addWeapon(card.id); }
  for (const m of mods) G.mods[m.k] = (G.mods[m.k] || 0) + m.v; if (extra) { const e = G.weapons.find(q => q.id === extra.id); if (e) e.x += WEAPONS[extra.id].xn; }
  calcStats(); heal(S.hpMax * .06, true); G.pending--;
}
