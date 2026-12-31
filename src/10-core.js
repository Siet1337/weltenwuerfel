// ───────────────────────── Grundlagen ─────────────────────────
const TAU = Math.PI * 2;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.random() * a.length | 0];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = id => document.getElementById(id);
const lin = v => Math.pow(v, 2.2); // sRGB nach linear
const rgb = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
const css = h => '#' + h.toString(16).padStart(6, '0');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const PHONE = TOUCH && Math.min(screen.width, screen.height) < 820;
const store = {
  get(k, d) { try { const v = localStorage.getItem('weltenwuerfel-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('weltenwuerfel-' + k, JSON.stringify(v)); } catch (e) { /* Speicher gesperrt */ } }
};
const nf = (v, dec = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || String(n);

// ───────────────────────── Symbole (24er Raster, Linien) ─────────────────────────
const ICON = {
  verlies: 'M4 21V11a8 8 0 0 1 16 0v10M3 21h18M8 21V7M12 21V4M16 21V7M4 13h16',
  feen: 'M3 12c0-5 4-9 9-9s9 4 9 9zM9 12c0 3-1 6-2 9h10c-1-3-2-6-2-9M8 8h.01M13 6h.01M16 9h.01',
  neon: 'M3 21V11h5v10M8 21V4h7v17M15 21V9h6v12M2 21h20M11 8h1M11 12h1M18 13h.01M5.500 15h.01',
  inferno: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 1.500-4.500 2-7 1.500 1 2.500 2 3 4 1.500-3 1.500-6 1-10z',
  frost: 'M12 2v20M3.300 7l17.400 10M3.300 17l17.400-10M9 3.500l3 3 3-3M9 20.500l3-3 3 3M3.500 11l4-1-1-4M20.500 13l-4 1 1 4M3.500 13l4 1-1 4M20.500 11l-4-1 1-4',
  leere: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  feuer: 'M21 3c-6 0-9 1-11 4M21 3c0 6-1 9-4 11M20.500 3.500l-7 7M9 9a5.500 5.500 0 1 0 6 6c1-4-2-7-6-6z',
  blitz: 'M13 2L4 14h7l-1 8 10-13h-7z',
  klinge: 'M20 3l-1 5-10 10-3-3L16 5zM4 14l6 6M7 17l-4 4',
  eis: 'M12 2l5 8-5 12-5-12zM7 10h10M12 2v20',
  gift: 'M12 2c4 5 7 9 7 13a7 7 0 0 1-14 0c0-4 3-8 7-13zM9 15h.01M14 17h.01M13 12h.01',
  licht: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M20 4l-3 3M7 17l-3 3',
  talisman: 'M6 3c0 4 3 6 6 6s6-2 6-6M12 9v2M12 11a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 14v4M10 16h4',
  w20: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l5 9H7zM12 2v5M3 7h9M21 7h-9M3 17l4-1M21 17l-4-1M12 22l-5-6M12 22l5-6',
  pause: 'M8 5v14M16 5v14', dash: 'M4 12h12M12 7l5 5-5 5M3 7h5M3 17h5',
  w4: 'M12 3l10 17H2zM12 3v0', w6: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12L3 7M12 12v10',
  w8: 'M12 2l8 10-8 10L4 12zM4 12l8 3 8-3', w10: 'M12 2l9 9-9 11L3 11zM12 2l4 11-4 3-4-3zM3 11l5 2M21 11l-5 2M12 16v6',
  w12: 'M12 2l7 2.500 3 7-3 7-7 3.500-7-3.500-3-7 3-7zM12 7l5 4-2 5.500H9L7 11zM12 2v5M22 11.500L17 11M2 11.500L7 11M9 16.500l-4 2M15 16.500l4 2'
};
const svg = (n, c = '') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const iconPath = {}; for (const k in ICON) iconPath[k] = new Path2D(ICON[k]);

// ───────────────────────── Welten ─────────────────────────
// ai: chase | split | sway | shoot | boom | blink | brute
const WORLDS = [
  { id: 'verlies', name: 'Verlies', col: 0xe6b256,
    sky: [.36, .32, .33], gnd: [.17, .13, .11], sun: [.86, .73, .58], fog: [.055, .040, .042], hero: [1.0, .72, .42],
    mod: 'Stachelfallen schießen aus dem Boden. Sie treffen auch Gegner.',
    boss: 'Stachelgitter', stat: 'Rüstung', per: 7,
    mobs: [
      { n: 'Skelett', ai: 'chase', hp: 16, spd: 2.5, dmg: 8, r: .5, xp: 1, y: 0 },
      { n: 'Schleim', ai: 'split', hp: 30, spd: 1.9, dmg: 9, r: .6, xp: 2, y: 0 },
      { n: 'Kerkerritter', ai: 'brute', hp: 120, spd: 1.5, dmg: 18, r: 1, xp: 7, y: 0 }],
    song: { bpm: 92, root: 41, sc: [0, 2, 3, 5, 7, 8, 10], bass: 'triangle', lead: 'triangle', arp: [0, 4, 2, 4, 7, 4, 2, 4] } },
  { id: 'feen', name: 'Feenwald', col: 0x58d98b,
    sky: [.34, .48, .44], gnd: [.15, .22, .15], sun: [.72, .80, .58], fog: [.020, .075, .062], hero: [.75, 1.0, .75],
    mod: 'Heilblüten wachsen, aber alle Gegner haben 20 % mehr Leben.',
    boss: 'Dornenspirale', stat: 'Leben', per: 14,
    mobs: [
      { n: 'Pilzling', ai: 'chase', hp: 18, spd: 2.4, dmg: 8, r: .5, xp: 1, y: 0 },
      { n: 'Irrlicht', ai: 'sway', hp: 13, spd: 3.6, dmg: 7, r: .4, xp: 2, y: .8 },
      { n: 'Baumhirte', ai: 'brute', hp: 150, spd: 1.3, dmg: 18, r: 1.1, xp: 7, y: 0 }],
    song: { bpm: 104, root: 45, sc: [0, 2, 4, 6, 7, 9, 11], bass: 'sine', lead: 'sine', arp: [0, 2, 4, 6, 7, 6, 4, 2] } },
  { id: 'neon', name: 'Neonstadt', col: 0xff3ea5,
    sky: [.34, .30, .52], gnd: [.24, .09, .24], sun: [.42, .66, .85], fog: [.045, .020, .085], hero: [.55, .85, 1.0],
    mod: 'Überladung: Gegner und deine Angriffe sind 18 % schneller.',
    boss: 'Laserkreuz', stat: 'Angriffstempo', per: 9,
    mobs: [
      { n: 'Hetzbot', ai: 'chase', hp: 15, spd: 3.1, dmg: 8, r: .5, xp: 1, y: 0 },
      { n: 'Schussdrohne', ai: 'shoot', hp: 20, spd: 2.4, dmg: 9, r: .5, xp: 2, y: 1.1 },
      { n: 'Straßenmech', ai: 'brute', hp: 140, spd: 1.6, dmg: 19, r: 1.1, xp: 7, y: 0 }],
    song: { bpm: 118, root: 40, sc: [0, 2, 3, 5, 7, 8, 10], bass: 'sawtooth', lead: 'square', arp: [0, 7, 3, 7, 0, 7, 5, 3], drums: 1 } },
  { id: 'inferno', name: 'Inferno', col: 0xff4a1c,
    sky: [.40, .25, .23], gnd: [.44, .14, .05], sun: [.90, .55, .38], fog: [.105, .022, .012], hero: [1.0, .62, .35],
    mod: 'Lavaschlote brechen auf und hinterlassen brennenden Boden.',
    boss: 'Meteorregen', stat: 'Schaden', per: 11,
    mobs: [
      { n: 'Imp', ai: 'chase', hp: 17, spd: 2.8, dmg: 9, r: .5, xp: 1, y: 0 },
      { n: 'Glutkugel', ai: 'boom', hp: 18, spd: 3.4, dmg: 20, r: .5, xp: 2, y: .1 },
      { n: 'Höllenfürst', ai: 'brute', hp: 150, spd: 1.6, dmg: 22, r: 1.1, xp: 7, y: 0 }],
    song: { bpm: 110, root: 38, sc: [0, 1, 4, 5, 7, 8, 10], bass: 'sawtooth', lead: 'sawtooth', arp: [0, 1, 0, 4, 0, 1, 5, 4], drums: 1 } },
  { id: 'frost', name: 'Frostgrab', col: 0x9fe0ff,
    sky: [.46, .56, .70], gnd: [.20, .28, .40], sun: [.70, .78, .90], fog: [.085, .150, .240], hero: [.75, .9, 1.0],
    mod: 'Glatteis: Du rutschst, dafür halten Verlangsamungen doppelt so lange.',
    boss: 'Frostringe', stat: 'Schild', per: 10,
    mobs: [
      { n: 'Eiskrabbler', ai: 'chase', hp: 20, spd: 2.5, dmg: 8, r: .5, xp: 1, y: 0 },
      { n: 'Frostgeist', ai: 'shoot', hp: 20, spd: 2.0, dmg: 8, r: .5, xp: 2, y: .4 },
      { n: 'Yeti', ai: 'brute', hp: 165, spd: 1.6, dmg: 20, r: 1.1, xp: 7, y: 0 }],
    song: { bpm: 84, root: 43, sc: [0, 2, 3, 7, 8, 12, 14], bass: 'sine', lead: 'triangle', arp: [0, 3, 4, 3, 5, 3, 4, 1] } },
  { id: 'leere', name: 'Leere', col: 0x9a6bff,
    sky: [.38, .32, .56], gnd: [.16, .09, .30], sun: [.64, .54, .90], fog: [.026, .012, .062], hero: [.8, .65, 1.0],
    mod: 'Schwerkraft: Doppelter Sammelradius, aber Risse ziehen dich an.',
    boss: 'Schwarzes Loch', stat: 'Größe und Tempo', per: 6,
    mobs: [
      { n: 'Schwebeauge', ai: 'chase', hp: 18, spd: 2.6, dmg: 8, r: .5, xp: 1, y: .6 },
      { n: 'Phasenspringer', ai: 'blink', hp: 22, spd: 2.2, dmg: 11, r: .5, xp: 2, y: .2 },
      { n: 'Verschlinger', ai: 'brute', hp: 160, spd: 1.5, dmg: 21, r: 1.1, xp: 7, y: .5 }],
    song: { bpm: 96, root: 37, sc: [0, 2, 3, 6, 7, 8, 11], bass: 'triangle', lead: 'sine', arp: [0, 3, 6, 4, 0, 5, 3, 1] } }
];

// Lichtwerte linear machen; dazu Nebel [Dichte, Lichtstrahlen, Farbe] je Welt
WORLDS.forEach((W, i) => {
  for (const [k, f] of [['sky', 2.3], ['gnd', 1.9], ['sun', 3.6], ['fog', 1], ['hero', 1.25]]) W[k] = W[k].map(v => lin(v) * f);
  [W.mist, W.shaft, W.mcol] = [[.50, .80, [.55, .36, .20]], [.45, .85, [.22, .50, .34]], [.50, .30, [.55, .12, .50]], [.50, .40, [.60, .16, .05]], [.60, .50, [.42, .58, .78]], [.65, .50, [.32, .16, .72]]][i];
});

// ───────────────────────── Würfel-Level ─────────────────────────
const DICE = [
  { n: 4, seg: 38, hp: 16000, dmg: 15, info: 'Einstieg' },
  { n: 6, seg: 34, hp: 38000, dmg: 18, info: 'Mehr Tempo' },
  { n: 8, seg: 31, hp: 64000, dmg: 21, info: 'Erste Doppelwelten' },
  { n: 10, seg: 29, hp: 160000, dmg: 24, info: 'Für fertige Builds' },
  { n: 12, seg: 28, hp: 235000, dmg: 27, info: 'Brutal' },
  { n: 20, seg: 25, hp: 900000, dmg: 32, info: 'Endgame' }
];

// ───────────────────────── Dein W20: Schmiedestufen ─────────────────────────
const TIERS = [
  { n: 'Knochenwürfel', cost: 3, bonus: 0, dice: 1, crit: 20, luck: 0, t: 'Ein ehrlicher W20, ohne Bonus.', base: '#e9dcc0', ink: '#3a1a1e', edge: 0xfff1d6 },
  { n: 'Eisenwürfel', cost: 4, bonus: 2, dice: 1, crit: 20, luck: .06, t: '+2 auf jeden Wurf.', base: '#66727e', ink: '#f3f6f8', edge: 0xbfd4e6 },
  { n: 'Silberwürfel', cost: 5, bonus: 2, dice: 2, crit: 20, luck: .12, t: 'Vorteil: zwei Würfel, der höhere zählt. Dazu +2.', base: '#ccd5df', ink: '#1c2a3a', edge: 0xffffff },
  { n: 'Goldwürfel', cost: 6, bonus: 3, dice: 2, crit: 19, luck: .18, t: 'Vorteil, +3 und kritisch schon ab 19.', base: '#e8b23c', ink: '#4a1410', edge: 0xffe9a0 },
  { n: 'Schicksalswürfel', cost: 0, bonus: 4, dice: 2, crit: 18, luck: .28, safe: true, t: 'Vorteil, +4, kritisch ab 18 und eine 1 gibt es nicht mehr.', base: '#24123c', ink: '#7dffe6', edge: 0x5effdf }
];

// ───────────────────────── Fähigkeiten ─────────────────────────
const WEAPONS = {
  feuer: { n: 'Feuerball', el: 'feuer', cd: 1.15, dmg: 17, num: 1, area: 2.0, t: 'Fliegt zum nächsten Gegner, explodiert und setzt ihn in Brand.', x: '+1 Feuerball', xn: 1 },
  blitz: { n: 'Kettenblitz', el: 'blitz', cd: 1.45, dmg: 14, num: 4, area: 5, t: 'Springt von Gegner zu Gegner. Geschockte nehmen mehr Schaden.', x: '+2 Sprünge', xn: 2 },
  klinge: { n: 'Klingenwirbel', el: 'phys', cd: 0, dmg: 11, num: 2, area: 2.4, t: 'Klingen kreisen dauerhaft um dich.', x: '+1 Klinge', xn: 1 },
  eis: { n: 'Eissplitter', el: 'kaelte', cd: 1.7, dmg: 11, num: 8, area: 1, t: 'Splitter in alle Richtungen, die durchbohren und verlangsamen.', x: '+3 Splitter', xn: 3 },
  gift: { n: 'Giftwolke', el: 'chaos', cd: 2.5, dmg: 9, num: 1, area: 2.3, t: 'Wolken unter Gegnern, die jede halbe Sekunde ätzen.', x: '+1 Giftwolke', xn: 1 },
  licht: { n: 'Himmelslicht', el: 'strahl', cd: 2.0, dmg: 28, num: 2, area: 1.7, t: 'Lichtsäulen schlagen in die stärksten Gegner ein.', x: '+1 Lichtsäule', xn: 1 }
};
const ELCOL = { feuer: 0xff7a2a, blitz: 0x7ec8ff, phys: 0xf2ead8, kaelte: 0x8fe4ff, chaos: 0x9be23c, strahl: 0xffe48a };
const MAXW = 4, MAXL = 8;

// ───────────────────────── Eigenschaften mit Roll-Bereich ─────────────────────────
const MODS = {
  feuer: { n: 'Feuerschaden', u: ' %', a: 15, b: 50 }, blitz: { n: 'Blitzschaden', u: ' %', a: 15, b: 50 },
  phys: { n: 'physischer Schaden', u: ' %', a: 15, b: 50 }, kaelte: { n: 'Kälteschaden', u: ' %', a: 15, b: 50 },
  chaos: { n: 'Chaosschaden', u: ' %', a: 15, b: 50 }, strahl: { n: 'gleißender Schaden', u: ' %', a: 15, b: 50 },
  all: { n: 'Schaden aller Art', u: ' %', a: 8, b: 25 }, aspd: { n: 'Angriffstempo', u: ' %', a: 8, b: 24 },
  crit: { n: 'kritische Trefferchance', u: ' %', a: 4, b: 12 }, critD: { n: 'kritischer Schaden', u: ' %', a: 15, b: 45 },
  hp: { n: 'Leben', u: '', a: 12, b: 36 }, regen: { n: 'Leben pro Sekunde', u: '', a: .4, b: 1.6, d: 1 },
  move: { n: 'Bewegungstempo', u: ' %', a: 4, b: 12 }, area: { n: 'Wirkungsbereich', u: ' %', a: 8, b: 26 },
  armor: { n: 'Rüstung', u: '', a: 4, b: 14 }, leech: { n: 'Lebensraub', u: ' %', a: .3, b: 1, d: 1 },
  xp: { n: 'Erfahrung', u: ' %', a: 8, b: 24 }, mag: { n: 'Sammelradius', u: ' %', a: 15, b: 45 }
};
const ELS = ['feuer', 'blitz', 'phys', 'kaelte', 'chaos', 'strahl'];
const rv = (k, v) => { const p = MODS[k].d ? 10 : 1; return Math.round(v * p) / p; };
const modText = (k, v) => `+${nf(v, MODS[k].d || 0)}${MODS[k].u} ${MODS[k].n}`;

// Der Kern der Idee: was der Wurf (1-20) aus einem Wert macht.
//  1      Pech: unter das normale Minimum
//  2-9    schlechter, 2 am stärksten, 9 kaum noch
//  10     Wert bleibt
//  11-19  besser, 19 erreicht das Maximum
//  20     kritisch: über das Maximum hinaus, plus Extra
function applyRoll(k, v, r) {
  const { a, b } = MODS[k];
  if (r <= 1) return rv(k, a * 2 / 3);
  if (r < 10) return rv(k, lerp(a, v, (r - 1) / 9));
  if (r === 10) return v;
  if (r < 20) return rv(k, lerp(v, b, (r - 10) / 9));
  return rv(k, b * 1.3);
}
const RARITY = [{ n: 'Normal', c: 'r0', m: 1 }, { n: 'Magisch', c: 'r1', m: 2 }, { n: 'Selten', c: 'r2', m: 3 }];
const ELITE = [
  { n: 'Flinker', spd: 1.45 }, { n: 'Gepanzerter', dr: .4 }, { n: 'Riesiger', sc: 1.35, hp: 1.5 },
  { n: 'Explosiver', boom: 1 }, { n: 'Vampirischer', vamp: 1 }, { n: 'Beschwörender', summon: 1 }
];
