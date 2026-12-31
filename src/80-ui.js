// ───────────────────────── Anzeige im Spiel ─────────────────────────
const txt = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
const scl = (el, v) => { v = Math.round(clamp(v) * 500) / 500; if (el._s !== v) { el._s = v; el.style.transform = `scaleX(${v})`; } };
let toastT = 0, banT = 0;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }
const hud = {
  e: {}, force: null,
  init() { for (const k of ['hpI', 'hpT', 'lvT', 'next', 'bhI', 'bsI', 'bhT']) this.e[k] = $(k); this.e.xp = $('xp').firstChild; },
  tick() {
    const e = this.e; scl(e.hpI, H.hp / S.hpMax); txt(e.hpT, `${Math.ceil(H.hp)} / ${Math.round(S.hpMax)}`); scl(e.xp, G.xp / G.need); const t = Math.floor(G.time); txt(e.lvT, `Stufe ${G.lvl} · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    if (boss) { scl(e.bhI, boss.hp / boss.hpM); scl(e.bsI, boss.shieldM ? boss.shield / boss.shieldM : 0); txt(e.bhT, nf(Math.max(0, Math.ceil(boss.hp + boss.shield)))); }
    else if (!EV) txt(e.next, G.sides.length < G.N ? `Nächster Wurf in ${Math.max(0, Math.ceil(G.segT))} s` : `Der Würfel erwacht in ${Math.max(0, Math.ceil(Math.min(G.segT, 99)))} s`);
    $('dash').classList.toggle('cd', H.dashCd > 0);
  },
  next(s) { txt(this.e.next, s); }, bossHp() { scl(this.e.bhI, 0); },
  sides() { const n = G.N, el = $('sides'); el.className = n > 10 ? 'many' : ''; el.innerHTML = Array.from({ length: n }, (_, i) => { const w = G.sides[i]; return w === undefined ? '<i></i>' : `<i style="background:${css(WORLDS[w].col)}" title="${WORLDS[w].name}">${svg(WORLDS[w].id)}</i>`; }).join(''); },
  pouch() { const T = TIERS[G.tier], el = $('pouch'); el.innerHTML = `${svg('w20')}<span>${G.pouch}${T.cost ? ' / ' + T.cost : ''}</span>`; el.style.color = G.tier === 4 ? '#7dffe6' : css(T.edge); el.title = `${T.n}: ${T.t}`; },
  weapons() { $('wp').innerHTML = G.weapons.map(w => `<span style="color:${css(ELCOL[WEAPONS[w.id].el])}" title="${WEAPONS[w.id].n}">${svg(w.id)}<b class="num">${w.lvl}</b></span>`).join(''); },
  banner(w, n, pasch) { const W = WORLDS[w], b = $('ban'); b.firstElementChild.textContent = pasch ? `Pasch! ${W.name} ${roman(n)}` : n > 1 ? `${W.name} ${roman(n)}` : W.name; b.firstElementChild.style.color = css(W.col); b.lastElementChild.textContent = W.mod; b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 3600); },
  boss() { $('run').style.display = 'none'; $('boss').classList.add('on'); $('bossN').textContent = `Der Weltenwürfel W${G.N}`; $('bossC').textContent = ''; },
  cast(w, t) { const c = $('bossC'); c.textContent = `Würfelt: ${WORLDS[w].name} · ${WORLDS[w].boss} ${roman(t)}`; c.style.fontWeight = 700; },
  all() { $('run').style.display = ''; $('boss').classList.remove('on'); $('ban').classList.remove('on'); this.sides(); this.pouch(); this.weapons(); }
};

// ───────────────────────── Fenster ─────────────────────────
const SCR = ['menu', 'level', 'forge', 'intro', 'pause', 'end', 'board', 'help'];
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', !['menu', 'end', 'board', 'help'].includes(id) && G.mode !== 'menu'); $('hud').classList.toggle('quiet', !!id); if (id) $(id).scrollTop = 0; }
const focusOn = el => { if (!TOUCH && el) el.focus({ preventScroll: true }); };
function resume() { G.mode = 'play'; DS.on = false; show(null); IN.x = IN.z = 0; joyEnd(); hud.pouch(); hud.weapons(); }

// ── Stufenaufstieg ──
const LV = { cards: [], card: null, res: null, mods: null, extra: null, busy: false };
function affix(k, v, old, res) {
  const M = MODS[k], lo = M.a * 2 / 3, hi = M.b * 1.3, p = x => (clamp((x - lo) / (hi - lo)) * 100).toFixed(1) + '%', cls = old === undefined || v === old ? '' : v > old ? 'up' : 'dn', d = M.d || 0;
  return `<li><p>${old !== undefined && v !== old ? `<s>${nf(old, d)}</s>` : ''}<span class="${cls}">+${nf(v, d)}${M.u}</span> ${M.n}</p><div class="rg"><u style="--a:${p(M.a)};--b:${(100 - parseFloat(p(M.b))).toFixed(1)}%"><i style="left:${p(v)}"></i></u><span class="num">${nf(M.a, d)}–${nf(M.b, d)}</span></div></li>`;
}
function cardHTML(c, mods, extra) {
  const sub = c.kind === 't' ? 'Talisman' : c.isNew ? 'Neue Fähigkeit' : `Stufe ${c.to - 1} auf ${c.to}`;
  return `<div class="hd">${svg(c.icon)}<div><h3>${c.name}</h3><p>${sub} · ${RARITY[c.rar].n}</p></div></div><p class="ds">${c.text}</p><ul class="af">${c.mods.map((m, i) => affix(m.k, mods ? mods[i].v : m.v, mods ? m.v : undefined)).join('')}</ul>${extra ? `<p class="ex">${extra.text} (${WEAPONS[extra.id].n})</p>` : ''}`;
}
function openLevel() {
  G.mode = 'level'; SFX.level(); LV.cards = genCards(); LV.card = null; LV.busy = false; DS.on = false; joyEnd(); $('level').classList.remove('cast');
  $('lvH').innerHTML = `Stufe ${G.lvl - G.pending + 1}<small>Wähle eine Karte. Danach entscheidet dein Würfel.</small>`;
  $('cards').innerHTML = LV.cards.map((c, i) => `<button class="card ${RARITY[c.rar].c}" data-i="${i}">${cardHTML(c)}</button>`).join(''); show('level'); focusOn($('cards').firstChild);
}
function zones(hit) { const c = TIERS[G.tier].crit, z = [['1', 'Pech'], ['2–9', 'schlechter'], ['10', 'bleibt'], [`11–${c - 1}`, 'besser'], [c < 20 ? `${c}–20` : '20', 'kritisch']]; const h = hit === undefined ? -1 : hit === 1 ? 0 : hit < 10 ? 1 : hit === 10 ? 2 : hit < 20 ? 3 : 4; $('zones').innerHTML = z.map((q, i) => `<li class="${i === h ? 'hit' : ''}"><b class="num">${q[0]}</b>${q[1]}</li>`).join(''); }
function pickCard(i) {
  if (LV.busy || LV.card || !LV.cards[i]) return; SFX.click(); LV.card = LV.cards[i]; LV.res = null; LV.mods = null; LV.extra = null; const T = TIERS[G.tier]; diceTier(G.tier); diceIdle(T.dice); $('level').classList.add('cast');
  $('cc').innerHTML = `<div class="card ${RARITY[LV.card.rar].c}">${cardHTML(LV.card)}</div>`; zones(); $('verd').innerHTML = `<p><b>${T.n}</b>: ${T.t}</p>`;
  const next = T.cost ? `Wert bleibt · Beutel ${G.pouch + 1}/${T.cost}` : `Wert bleibt · Beutel ${G.pouch + 1}`;
  $('acts').innerHTML = `<button class="main" id="aRoll">Würfeln<small>${T.dice > 1 ? 'Zwei W20, der höhere zählt' : 'Ein W20'}${T.bonus ? `, +${T.bonus}` : ''}</small></button><button id="aKeep">Würfel behalten<small>${next}</small></button><button class="wide" id="aBack">Andere Karte wählen</button>`; $('level').scrollTop = 0; focusOn($('aRoll'));
}
function doRoll(re) {
  if (LV.busy || !LV.card) return; if (re) { if (G.pouch < 1) return; G.pouch--; hud.pouch(); } LV.busy = true; $('acts').innerHTML = ''; $('verd').innerHTML = '<p>Der Würfel rollt …</p>'; zones(); $('cc').innerHTML = `<div class="card ${RARITY[LV.card.rar].c}">${cardHTML(LV.card)}</div>`; const r = LV.res = rollD20();
  diceRoll(r, () => {
    LV.busy = false; LV.mods = rolledMods(LV.card, r.res); LV.extra = r.res === 20 ? extraFor(LV.card) : null; $('cc').innerHTML = `<div class="card ${RARITY[LV.card.rar].c}">${cardHTML(LV.card, LV.mods, LV.extra)}</div>`; zones(r.res);
    const h = r.res === 20 ? 'Kritischer Erfolg!' : r.res === 1 ? 'Pech!' : r.res > 10 ? 'Erfolg' : r.res === 10 ? 'Unverändert' : 'Misserfolg', c = r.res === 20 ? 'var(--r2)' : r.res > 10 ? 'var(--mint)' : r.res === 10 ? 'var(--bone)' : 'var(--bad)';
    const calc = r.res === 20 || r.res === 1 || !r.bonus ? `Gewürfelt: ${r.nat}` : `Gewürfelt: ${r.nat} + ${r.bonus} = ${r.res}`; $('verd').innerHTML = `<h3 style="color:${c}">${h}</h3><p class="num">${calc}</p>`;
    if (r.res === 20) { SFX.fanfare(); post.flash.value.set(.35, .28, .1); } else if (r.res === 1) { SFX.fail(); } else r.res > 10 ? SFX.good() : r.res < 10 ? SFX.bad() : SFX.click();
    $('acts').innerHTML = `<button class="main" id="aTake">Übernehmen</button><button id="aRe" ${G.pouch < 1 ? 'disabled' : ''}>Neu würfeln<small>Kostet 1 Würfel, du hast ${G.pouch}</small></button>`; focusOn($('aTake'));
  });
}
function doTake() { if (LV.busy || !LV.card) return; SFX.click(); takeCard(LV.card, LV.mods, LV.extra); LV.card = null; nextModal(); }
function doKeep() { if (LV.busy || !LV.card || LV.mods) return; SFX.click(); takeCard(LV.card, LV.card.mods); G.stats.kept++; keepDie(1); LV.card = null; hud.pouch(); nextModal(); }
function nextModal() { hud.pouch(); hud.weapons(); if (G.forge > 0) openForge(); else if (G.pending > 0) openLevel(); else resume(); }
function openForge() { G.mode = 'forge'; G.forge = 0; joyEnd(); const T = TIERS[G.tier]; diceTier(G.tier); diceIdle(T.dice); DS.dice.forEach(d => { d.material.uniforms.uFlash.value = 1; }); for (let i = 0; i < 160; i++) { const a = rnd(TAU), s = rnd(1, 4.5); DS.sparks.add(0, 0, .5, Math.cos(a) * s, Math.sin(a) * s, 0, rgb(T.edge), rnd(.6, 1.6), .16, 1, 1.2); } SFX.fanfare(); $('foH').textContent = `${T.n} geschmiedet`; $('foT').textContent = T.t; show('forge'); hud.pouch(); focusOn($('bForge')); }

// ── Vor dem Endkampf ──
function openIntro() {
  G.mode = 'intro'; joyEnd(); $('inH').textContent = `Der W${G.N} erwacht`; $('inH').style.color = 'var(--r2)';
  $('pw').innerHTML = WORLDS.map((W, i) => ({ W, n: G.cnt[i] })).filter(q => q.n).sort((a, b) => b.n - a.n).map(({ W, n }) => `<li><span style="display:contents">${svg(W.id).replace('<svg', `<svg style="background:${css(W.col)}"`)}</span><div><b>${W.name}${n > 1 ? ' ×' + n : ''}</b><p>${W.boss} ${roman(n)}</p></div><strong class="num">${n > 1 ? `${W.stat}<br>+${(n - 1) * W.per} %` : ''}</strong></li>`).join(''); show('intro'); focusOn($('bFight'));
}
// ── Pause und Ende ──
function buildList() { const o = []; for (const k in G.mods) o.push(`<li><b class="num">${modText(k, rv(k, G.mods[k])).replace(MODS[k].n, '')}</b> ${MODS[k].n}</li>`); return o.join('') || '<li>Noch keine Eigenschaften gesammelt</li>'; }
function openPause() { if (G.mode !== 'play' || EV && EV.t < .1) return; G.mode = 'pause'; joyEnd(); const T = TIERS[G.tier]; $('paT').innerHTML = `<b>${T.n}</b>: ${T.t}`; $('paS').innerHTML = buildList(); labels(); show('pause'); focusOn($('bResume')); }
function openEnd(won) {
  G.mode = 'end'; joyEnd(); const s = G.stats, sc = G.final = score(), un = store.get('unlocked', 0); if (won && G.di >= un && G.di < 5) store.set('unlocked', G.di + 1);
  $('enH').textContent = won ? `W${G.N} besiegt` : boss ? 'Vom Würfel zerquetscht' : `Gefallen im ${WORLDS[G.world].name}`.replace('im Neonstadt', 'in der Neonstadt').replace('im Leere', 'in der Leere'); $('enH').style.color = won ? 'var(--r2)' : 'var(--bad)'; $('score').textContent = nf(sc);
  const t = Math.floor(G.time), avg = s.rolls ? nf(s.sum / s.rolls, 1) : '–'; $('stat').innerHTML = [[`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 'Zeit'], [G.lvl, 'Stufe'], [nf(G.kills), 'Gegner'], [`${G.sides.length} / ${G.N}`, 'Welten'], [avg, 'Ø Wurf'], [s.n20, 'Kritische 20er'], [s.n1, 'Pech (1)'], [s.kept, 'Behalten']].map(q => `<li><b class="num">${q[0]}</b>${q[1]}</li>`).join('');
  $('name').value = store.get('name', ''); $('bSend').disabled = false; $('sendM').textContent = Online.on && Online.run ? 'Der Name ist für alle sichtbar.' : 'Wird auf diesem Gerät gespeichert.'; $('send').style.display = ''; const nxt = won && G.di < 5; $('bAgain').textContent = nxt ? `Weiter mit dem W${DICE[G.di + 1].n}` : 'Nochmal versuchen'; $('bAgain').onclick = () => start(nxt ? G.di + 1 : G.di); show('end');
}

// ───────────────────────── Rangliste: online, wenn der Server da ist, sonst lokal ─────────────────────────
const Online = {
  on: false, run: null, base: 'api/',
  async req(p, body) { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(this.base + p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Fehler'); return j; } finally { clearTimeout(t); } },
  async ping() { try { this.on = (await this.req('ping')).ok === true; } catch (e) { this.on = false; } },
  async start(n) { this.run = null; if (!this.on) return; try { this.run = (await this.req('start', { die: n })).run; } catch (e) { /* Lauf zählt dann nur lokal */ } }
};
const local = () => store.get('scores', []);
let boardDie = 4, mine = null, boardBack = 'menu';
async function send(ev) {
  ev.preventDefault(); const name = $('name').value.trim().replace(/\s+/g, ' ').slice(0, 16); if (name.length < 2) { $('sendM').textContent = 'Der Name braucht mindestens zwei Zeichen.'; return; } store.set('name', name); $('bSend').disabled = true;
  const e = { name, die: G.N, score: G.final, won: G.won ? 1 : 0, lvl: G.lvl, worlds: G.sides.length, secs: Math.round(G.time), kills: G.kills, n20: G.stats.n20 }; const L = local(); L.push({ ...e, created: Date.now() }); L.sort((a, b) => b.score - a.score); store.set('scores', L.slice(0, 120)); mine = e;
  if (Online.on && Online.run) { $('sendM').textContent = 'Wird eingetragen …'; try { const r = await Online.req('score', { run: Online.run, ...e }); Online.run = null; $('sendM').textContent = `Eingetragen: Platz ${r.rank} beim W${G.N}.`; } catch (x) { $('sendM').textContent = `Online nicht eingetragen (${x.message}). Auf diesem Gerät ist der Lauf gespeichert.`; $('bSend').disabled = false; } } else $('sendM').textContent = 'Auf diesem Gerät gespeichert.';
}
async function openBoard(n, back) {
  boardDie = n; boardBack = back || boardBack; $('tabs').innerHTML = DICE.map(d => `<button data-n="${d.n}" aria-pressed="${d.n === n}">W${d.n}</button>`).join(''); show('board'); const el = $('list'); el.replaceChildren(); let rows = null; $('boM').textContent = Online.on ? 'Lädt …' : 'Nur Läufe auf diesem Gerät';
  if (Online.on) { try { rows = (await Online.req('top?die=' + n)).rows; $('boM').textContent = 'Alle Spieler, online'; } catch (e) { $('boM').textContent = 'Die Online-Rangliste antwortet gerade nicht. Hier sind deine Läufe.'; } } if (boardDie !== n) return; rows = rows || local().filter(r => r.die === n).slice(0, 50);
  if (!rows.length) { const p = document.createElement('p'); p.textContent = `Noch kein Eintrag für den W${n}.`; el.append(p); return; }
  rows.forEach((r, i) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), s = document.createElement('small'), c = document.createElement('strong'), d = document.createElement('div'); a.textContent = i + 1; b.textContent = r.name; b.style.display = 'block'; s.textContent = `${r.won ? 'Besiegt' : `Welt ${r.worlds} von ${r.die}`} · Stufe ${r.lvl} · ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')}`; c.textContent = nf(r.score); c.className = a.className = 'num'; d.append(b, s); li.append(a, d, c); if (mine && r.name === mine.name && r.score === mine.score) li.className = 'me'; el.append(li); });
}

// ───────────────────────── Menü ─────────────────────────
let sel = clamp(store.get('sel', 0), 0, 5);
const open = i => store.get('all', false) || i <= store.get('unlocked', 0);
function menuDice() {
  if (!open(sel)) sel = 0; $('dice').innerHTML = DICE.map((d, i) => `<button data-i="${i}" class="${open(i) ? '' : 'lock'}" aria-pressed="${i === sel}">${svg('w' + d.n)}W${d.n}</button>`).join(''); const D = DICE[sel];
  $('dinfo').innerHTML = `<b>${D.n} Welten, dann der Boss. Etwa ${Math.round(D.n * (D.seg + 6) / 60) + 1} Minuten.</b><span class="dim">${D.info}</span>`; $('bUnlock').textContent = store.get('all', false) ? 'Testmodus aus: Würfel wieder sperren' : 'Testmodus: alle Würfel freischalten';
}
function labels() { $('bSound').textContent = $('bSound2').textContent = sound.on ? 'Ton an' : 'Ton aus'; $('bGfx').textContent = `Grafik: ${Q.lock ? '' : 'Auto, '}${LEVELS[Q.level].n}`; }
function toMenu() { Music.stop(); resetLists(); G.mode = 'menu'; G.sheet = false; joyEnd(); menuReset(DICE[sel].n); menuDice(); labels(); show('menu'); }
function start(i) { sel = i; store.set('sel', i); audioStart(); SFX.click(); camera.clearViewOffset(); newRun(i); H.x = 0; H.z = 0; camAt.set(0, 0, 0); camDist = camGoal * 1.5; Online.start(DICE[i].n); mine = null; hud.all(); DS.on = false; show(null); resume(); }

// ───────────────────────── Steuerung ─────────────────────────
const keys = new Set(); const joy = { id: null, x: 0, y: 0 };
function keyVec() { const k = c => keys.has(c) ? 1 : 0; IN.x = Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('ArrowLeft')); IN.z = Math.max(k('KeyS'), k('ArrowDown')) - Math.max(k('KeyW'), k('ArrowUp')); }
function joyEnd() { joy.id = null; $('joy').style.display = 'none'; keyVec(); if (G.mode !== 'play') { keys.clear(); IN.x = IN.z = 0; } }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const m = G.mode; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && m === 'play') e.preventDefault(); if (e.repeat) return;
  if (m === 'play') { if (e.code === 'Space') IN.dash = true; else if (e.code === 'Escape' || e.code === 'KeyP') openPause(); else { keys.add(e.code); keyVec(); } }
  else if (m === 'level') { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (n >= 0) pickCard(n); if (e.code === 'KeyB') doKeep(); if (e.code === 'KeyR' && LV.mods) doRoll(true); if (e.code === 'Escape' && LV.card && !LV.busy && !LV.mods) $('aBack').click(); }
  else if (m === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
});
addEventListener('keyup', e => { keys.delete(e.code); if (joy.id === null) keyVec(); }); addEventListener('blur', () => { keys.clear(); if (joy.id === null) keyVec(); });
canvas.addEventListener('pointerdown', e => { if (G.mode !== 'play' || joy.id !== null) return; e.preventDefault(); joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } const j = $('joy'); j.style.left = joy.x + 'px'; j.style.top = joy.y + 'px'; j.style.display = 'block'; j.firstChild.style.transform = ''; });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== joy.id) return; let x = (e.clientX - joy.x) / 46, y = (e.clientY - joy.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l > 1.9) { joy.x = e.clientX - x * 46 * 1.9; joy.y = e.clientY - y * 46 * 1.9; $('joy').style.left = joy.x + 'px'; $('joy').style.top = joy.y + 'px'; } const q = l < .14 ? 0 : 1; IN.x = x * q; IN.z = y * q; $('joy').firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId === joy.id) joyEnd(); });
$('dash').addEventListener('pointerdown', e => { e.preventDefault(); IN.dash = true; }); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { openPause(); if (AC) AC.suspend().catch(() => {}); } else if (AC && G.mode !== 'menu') AC.resume().catch(() => {}); });
addEventListener('pointerdown', () => { if (AC) audioStart(); }, true);
$('cards').onclick = e => { const b = e.target.closest('[data-i]'); if (b) pickCard(+b.dataset.i); };
$('acts').onclick = e => { const b = e.target.closest('button'); if (!b) return; ({ aRoll: () => doRoll(false), aRe: () => doRoll(true), aKeep: doKeep, aTake: doTake, aBack: () => { SFX.click(); LV.card = null; DS.on = false; $('level').classList.remove('cast'); focusOn($('cards').firstChild); } })[b.id](); };
$('cast').querySelector('.slot').onclick = () => { if (LV.busy && DS.roll && DS.roll.t < DS.roll.dur * .8) DS.roll.t = DS.roll.dur * .8; };
$('bForge').onclick = () => { SFX.click(); DS.on = false; nextModal(); }; $('bFight').onclick = () => { SFX.click(); resume(); H.hp = Math.max(H.hp, S.hpMax * .75); startBoss(); };
$('bPause').innerHTML = svg('pause'); $('bPause').onclick = openPause; $('dash').innerHTML = svg('dash'); $('bResume').onclick = () => { SFX.click(); resume(); }; $('bQuit').onclick = () => { boss = null; EV = null; openEnd(false); $('enH').textContent = 'Lauf beendet'; };
for (const b of ['bSound', 'bSound2']) $(b).onclick = () => { audioStart(); setSound(!sound.on); labels(); };
$('bGfx').onclick = () => { const n = Q.lock ? (Q.level + 3) % 4 : 3; if (Q.lock && Q.level === 0) { Q.lock = false; setLevel(PHONE ? 2 : 3); } else { Q.lock = true; setLevel(n); } store.set('gfx', Q.lock ? Q.level : -1); labels(); };
$('bFull').onclick = () => { const d = document, r = d.documentElement; if (d.fullscreenElement) d.exitFullscreen().catch(() => {}); else if (r.requestFullscreen) r.requestFullscreen().catch(() => toast('Vollbild ist hier nicht möglich')); }; if (!document.fullscreenEnabled) $('bFull').style.display = 'none';
$('dice').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; audioStart(); SFX.click(); if (!open(i)) { $('dinfo').innerHTML = `<b>Besiege zuerst den W${DICE[i - 1].n}.</b><span class="dim">Zum Testen kannst du unter „Anleitung“ alles freischalten.</span>`; return; } sel = i; store.set('sel', i); menuReset(DICE[i].n); menuDice(); };
$('bStart').onclick = () => start(sel); $('bHelp').onclick = () => { G.sheet = true; show('help'); }; $('bHelpX').onclick = () => { G.sheet = false; menuDice(); show('menu'); }; $('bUnlock').onclick = () => { store.set('all', !store.get('all', false)); menuDice(); };
$('bBoard').onclick = () => { G.sheet = true; openBoard(DICE[sel].n, 'menu'); }; $('bEndBoard').onclick = () => openBoard(G.N, 'end'); $('bBoardX').onclick = () => { G.sheet = false; show(boardBack); }; $('tabs').onclick = e => { const b = e.target.closest('[data-n]'); if (b) openBoard(+b.dataset.n); }; $('bMenu').onclick = toMenu; $('send').onsubmit = send;

// ───────────────────────── Start ─────────────────────────
if (TOUCH) document.body.classList.add('touch');
window.onResized = resizeView; addEventListener('resize', resize);
async function boot() {
  const wait = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 60px "Grenze Gotisch"', '0123456789'), document.fonts.load('700 17px "Alegreya Sans"')]).catch(() => {}) : null; await Promise.race([wait, new Promise(r => setTimeout(r, 2500))]);
  dec = new Decals(1100); sparks = new Sparks(Q.parts); beams = new Beams(420); digits = new Digits(260); buildBatches(); diceInit(); bakeNoise(); for (let i = 0; i < 6; i++) bakeGround(i); G.world = irnd(0, 5); setGround(G.world, G.world); matG.uR.value = 999; const gq = store.get('gfx', -1); if (gq >= 0) { Q.lock = true; Object.assign(Q, LEVELS[gq]); Q.level = gq; }
  hud.init(); resize(); sel = open(sel) ? sel : 0; toMenu(); $('bStart').disabled = false; $('bStart').textContent = 'Spiel starten'; requestAnimationFrame(t => { lastT = t; frame(t); }); Online.ping().then(() => { if (Online.on) loadPoly('tex/'); });
}
boot().catch(e => { console.error(e); $('bStart').textContent = 'Start fehlgeschlagen'; $('dinfo').textContent = 'Dein Browser konnte die 3D-Grafik nicht starten. Aktualisiere ihn oder probiere Chrome.'; });
window.WW = { G, setGround, setLevel, LEVELS, bakeGround, loadPoly, H, IN, S: () => S, Q, mobs: () => mobs, boss: () => boss, ev: () => EV, update, genCards, rollD20, rolledMods, takeCard, keepDie, extraFor, newRun, startBoss, start, applyRoll, wStat, score, hazards: () => hazards, bullets: () => bullets, holes: () => holes, drops: () => drops, gems: () => gems, rollWorld, openLevel, openIntro, openEnd, gainXP, addWeapon, Music, groundTex };
