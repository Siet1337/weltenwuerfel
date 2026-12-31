// ───────────────────────── Klang: alles live erzeugt, keine Dateien ─────────────────────────
let AC = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null; const last = {};
const sound = { on: store.get('sound', true) };
function audioStart() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  AC = new K(); master = AC.createGain(); master.gain.value = sound.on ? .8 : 0; const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  sfxBus = AC.createGain(); sfxBus.gain.value = .55; sfxBus.connect(master); musicBus = AC.createGain(); musicBus.gain.value = .26; musicBus.connect(master);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AC.resume().catch(() => {});
}
function setSound(on) { sound.on = on; store.set('sound', on); if (master) master.gain.setTargetAtTime(on ? .8 : 0, AC.currentTime, .05); }
const gate = (k, ms) => { const n = performance.now(); if (!AC || AC.state !== 'running' || n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
function tone(type, f0, f1, dur, vol, at = 0, bus = sfxBus) { const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .02); }
function noise(dur, vol, f0, f1, q = 1, type = 'lowpass', at = 0, bus = sfxBus) { const t = AC.currentTime + at, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, rnd(.8)); s.stop(t + dur + .02); }
const SFX = {
  fire() { if (gate('fire', 70)) { noise(.22, .16, 1800, 300); tone('sawtooth', 280, 90, .16, .05); } },
  pop() { if (gate('pop', 55)) { noise(.28, .26, 900, 90); tone('sine', 130, 45, .2, .22); } },
  zap() { if (gate('zap', 80)) { noise(.13, .16, 5200, 1500, 3, 'bandpass'); tone('square', 1500, 180, .11, .05); } },
  ice() { if (gate('ice', 90)) { [2100, 2800, 3500].forEach((f, i) => tone('sine', f, f * .8, .2, .035, i * .018)); } },
  holy() { if (gate('holy', 80)) { tone('sine', 880, 440, .35, .07); noise(.3, .12, 3000, 400); } },
  kill() { if (gate('kill', 45)) noise(.09, .10, 1500, 260, 2, 'bandpass'); },
  gem() { if (gate('gem', 38)) { SFX.gi = ((SFX.gi || 0) + 1) % 8; const f = 720 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][SFX.gi] / 12); tone('sine', f, f, .09, .05); } },
  hurt() { if (gate('hurt', 120)) { tone('sawtooth', 210, 70, .22, .18); noise(.16, .2, 700, 120); } },
  dash() { if (gate('dash', 100)) noise(.24, .2, 600, 3600, 1.4, 'bandpass'); },
  spike() { if (gate('spike', 70)) { noise(.12, .2, 3000, 800, 2, 'bandpass'); tone('triangle', 420, 160, .1, .1); } },
  thud() { if (gate('thud', 80)) { tone('sine', 110, 38, .28, .4); noise(.2, .22, 400, 80); } },
  boom(v = 1) { if (gate('boom', 70)) { tone('sine', 120, 32, .5, .5 * v); noise(.5, .4 * v, 900, 60); } },
  slam() { if (gate('slam', 120)) { tone('sine', 95, 26, .9, .8); tone('triangle', 60, 24, .7, .4); noise(.7, .55, 1300, 50); } },
  whoosh() { if (gate('whoosh', 200)) noise(.8, .3, 300, 3800, 1.2, 'bandpass'); },
  roar() { if (gate('roar', 300)) { tone('sawtooth', 90, 42, 1.1, .3); tone('sawtooth', 94, 40, 1.1, .3); noise(1, .25, 700, 100); } },
  world() { if (gate('world', 200)) [0, 4, 7, 12].forEach((n, i) => tone('triangle', 196 * Math.pow(2, n / 12), 196 * Math.pow(2, n / 12), 1.1, .09, i * .05)); },
  cast(w) { if (gate('cast', 150)) { const f = [220, 330, 520, 160, 660, 120][w]; tone(w === 2 ? 'square' : 'sawtooth', f, f * .5, .5, .12); tone('sine', f * 2, f, .5, .1, .05); } },
  seed() { if (gate('seed', 150)) tone('triangle', 520, 260, .08, .05); },
  heal() { if (gate('heal', 100)) [523, 659, 784].forEach((f, i) => tone('sine', f, f, .25, .08, i * .06)); },
  level() { if (gate('level', 150)) [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, .3, .12, i * .06)); },
  click() { if (gate('click', 40)) tone('triangle', 640, 480, .06, .10); },
  dice() { if (gate('dice', 60)) { noise(.05, .3, 2600, 900, 3, 'bandpass'); tone('square', rnd(180, 320), 110, .04, .08); } },
  good() { if (AC) [523, 784].forEach((f, i) => tone('triangle', f, f, .35, .14, i * .09)); },
  bad() { if (AC) [330, 262].forEach((f, i) => tone('triangle', f, f * .97, .35, .14, i * .12)); },
  fanfare() { if (AC) { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone('sawtooth', f, f, .7, .07, i * .08); tone('triangle', f, f, .9, .14, i * .08); }); noise(.9, .14, 6000, 2000, 1, 'highpass', .3); } },
  fail() { if (AC) [311, 294, 277, 208].forEach((f, i) => tone('sawtooth', f, f * .95, i === 3 ? .9 : .3, .11, i * .22)); },
  lose() { if (AC) { SFX.fail(); tone('sine', 80, 25, 1.6, .5); } }
};
const Music = {
  w: 0, step: 0, at: 0, on: false, fight: false,
  world(w) { this.w = w; this.on = true; }, boss() { this.fight = true; this.on = true; }, stop() { this.on = false; this.fight = false; },
  tick() {
    if (!AC || AC.state !== 'running' || !this.on || !sound.on || document.hidden) return; const s = WORLDS[this.w].song, spb = 60 / (s.bpm * (this.fight ? 1.28 : 1)) / 4; if (this.at < AC.currentTime) this.at = AC.currentTime + .05;
    while (this.at < AC.currentTime + .18) {
      const i = this.step++, t = this.at - AC.currentTime, bar = Math.floor(i / 16), k = i % 16, ch = [0, 0, 5, 3, 0, 4, 5, 6][bar % 8]; const note = (d, o) => { const n = s.sc.length, q = ((d % n) + n) % n; return 440 * Math.pow(2, (s.root + s.sc[q] + 12 * (o + Math.floor(d / n)) - 69) / 12); };
      if (k % (this.fight ? 2 : 4) === 0) tone(s.bass, note(ch, 0), note(ch, 0), spb * (this.fight ? 1.8 : 3.4), s.bass === 'sine' ? .5 : s.bass === 'triangle' ? .42 : .20, t, musicBus);
      if (i % 2 === 0) { const f = note(ch + s.arp[(i / 2) % 8], 2); tone(s.lead, f, f, spb * 2.6, s.lead === 'square' || s.lead === 'sawtooth' ? .055 : .13, t, musicBus); }
      if (k === 0 && bar % 2 === 0) for (const d of [0, 2, 4]) tone('sine', note(ch + d, 1), note(ch + d, 1), spb * 30, .10, t, musicBus);
      if (bar % 4 === 3 && k % 4 === 2) { const f = note(ch + pick([4, 7, 9]), 3); tone('sine', f, f, spb * 5, .07, t, musicBus); }
      if (s.drums || this.fight) { if (k % 8 === 0 || (this.fight && k === 10)) tone('sine', 130, 38, .16, .8, t, musicBus); if (k % 8 === 4) noise(.12, .30, 2400, 900, .8, 'bandpass', t, musicBus); if (k % 2 === 0) noise(.035, .12, 9000, 7000, 1, 'highpass', t, musicBus); }
      this.at += spb;
    }
  }
};
setInterval(() => Music.tick(), 60);
