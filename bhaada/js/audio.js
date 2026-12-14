// Every sound is made in code. A single-cylinder diesel, the road under the tyres, the
// load knocking about, the horn, an Indian road that is never quite silent, and a small
// folk band (bansuri, dholak, tanpura, manjira) playing in Raag Bhoopali, which is bright.
const SA = 293.66; // D4
const DEG = { S: 0, R: 2, G: 4, P: 7, D: 9 };
function hz(n) {
  // ".D" one octave down, "S'" one octave up
  let oct = 0; if (n.startsWith('.')) { oct = -1; n = n.slice(1); } if (n.endsWith("'")) { oct = 1; n = n.slice(0, -1); }
  return SA * Math.pow(2, (DEG[n] + oct * 12) / 12);
}
const P = (s) => s.split(' ').map((t) => { const [n, d] = t.split(':'); return { n, d: +d }; });
// eight-beat phrases, one cycle of keherwa each
const PHRASES = {
  a: P('S:1 R:1 G:2 P:1 G:1 R:2'),
  b: P('G:1 P:1 D:2 S\':1 D:1 P:2'),
  c: P('D:.5 S\':.5 R\':1 S\':1 D:1 P:2 G:2'),
  z: P('G:1 R:1 S:1 .D:1 S:4'),
  e: P('P:.5 D:.5 P:1 G:1 R:1 G:2 -:2'),
  f: P('S\':1 D:1 P:1 G:1 R:1 S:1 R:2'),
  g: P('G:1.5 G:.5 P:1 G:1 R:1 S:1 -:2'),
  h: P('.D:.5 S:.5 R:1 G:1 P:1 D:1.5 P:.5 G:2'),
};
const SONG = ['a', 'b', 'a', 'z', 'e', 'c', 'f', 'z', 'h', 'b', 'g', 'z'];
// keherwa: dha ge na ti | na ka dhi na, in eighth notes
const TAAL = ['dha', '', 'ge', 'na', 'ti', 'na', 'ka', '', 'na', '', 'ka', 'na', 'dhi', 'na', 'ge', 'na'];

export class Sound {
  constructor() { this.ready = false; this.muted = false; this.vol = 0.85; this.musicOn = true; this.scene = 'title'; this.sky = 'morning'; }

  init() {
    if (this.ready) return;
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = C.createGain(); this.master.gain.value = this.muted ? 0 : this.vol;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(C.destination);
    this.noise = this.makeNoise(2, false); this.pink = this.makeNoise(3, true);
    // a little room for the music and the birds
    this.verb = C.createConvolver(); this.verb.buffer = this.makeVerb(1.6);
    const vg = C.createGain(); vg.gain.value = 0.35; this.verb.connect(vg).connect(this.master);
    this.music = C.createGain(); this.music.gain.value = 0.0;
    this.mbus = C.createGain(); this.mbus.gain.value = this.musicOn ? 1 : 0; this.mbus.connect(this.master); this.mbus.connect(this.verb);
    this.music.connect(this.mbus);
    this.amb = C.createGain(); this.amb.gain.value = 1; this.amb.connect(this.master); this.amb.connect(this.verb);

    // engine: a thumping single cylinder. Firing pulses gate a low saw and some clatter.
    this.eng = C.createGain(); this.eng.gain.value = 0;
    this.engLP = C.createBiquadFilter(); this.engLP.type = 'lowpass'; this.engLP.frequency.value = 500; this.engLP.Q.value = 1.2;
    const sh = C.createWaveShaper(); sh.curve = this.curve(2.5);
    this.o1 = C.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = C.createOscillator(); this.o2.type = 'square';
    const g2 = C.createGain(); g2.gain.value = 0.35;
    const pre = C.createGain(); pre.gain.value = 0.6;
    this.o1.connect(pre); this.o2.connect(g2).connect(pre);
    const clat = this.loop(this.noise); const cbp = C.createBiquadFilter(); cbp.type = 'bandpass'; cbp.frequency.value = 2200; cbp.Q.value = 1.5;
    this.clat = C.createGain(); this.clat.gain.value = 0.08; clat.connect(cbp).connect(this.clat).connect(pre);
    this.am = C.createGain(); this.am.gain.value = 0.45;
    this.fire = C.createOscillator(); this.fire.type = 'square';
    const fd = C.createGain(); fd.gain.value = 0.55; this.fire.connect(fd).connect(this.am.gain);
    pre.connect(sh).connect(this.am).connect(this.engLP).connect(this.eng).connect(this.master);
    for (const o of [this.o1, this.o2, this.fire]) o.start();

    // tyres on the road
    const rn = this.loop(this.pink);
    this.roadLP = C.createBiquadFilter(); this.roadLP.type = 'lowpass'; this.roadLP.frequency.value = 400;
    this.road = C.createGain(); this.road.gain.value = 0;
    rn.connect(this.roadLP).connect(this.road).connect(this.master);

    // weather and air
    const wn = this.loop(this.noise);
    this.airHP = C.createBiquadFilter(); this.airHP.type = 'highpass'; this.airHP.frequency.value = 1400;
    this.air = C.createGain(); this.air.gain.value = 0;
    wn.connect(this.airHP).connect(this.air).connect(this.master);
    this.rainG = C.createGain(); this.rainG.gain.value = 0;
    const rnn = this.loop(this.pink); const rbp = C.createBiquadFilter(); rbp.type = 'highpass'; rbp.frequency.value = 2500;
    rnn.connect(rbp).connect(this.rainG).connect(this.master);

    this.nextAmb = C.currentTime + 2;
    // music clock
    this.beat = 60 / 92 / 2;           // an eighth note at 92 bpm
    this.step = 0; this.nextT = C.currentTime + 0.2; this.cycle = 0; this.mel = null;
    this.timer = setInterval(() => this.schedule(), 60);
    this.ready = true;
    this.setScene(this.scene);
  }

  makeNoise(sec, pink) {
    const C = this.ctx, b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2) * 2.2; } else d[i] = w;
    }
    return b;
  }
  makeVerb(sec) {
    const C = this.ctx, n = C.sampleRate * sec, b = C.createBuffer(2, n, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * 0.5; }
    return b;
  }
  loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
  curve(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = Math.tanh(k * x); } return c; }

  // a copy of everything we play, for recording a clip
  streamOut() {
    if (!this.ready) return null;
    if (!this.tap) { this.tap = this.ctx.createMediaStreamDestination(); this.master.connect(this.tap); }
    return this.tap.stream;
  }

  setMuted(m) { this.muted = m; if (this.ready) this.master.gain.setTargetAtTime(m ? 0 : this.vol, this.ctx.currentTime, 0.05); }
  setVolume(v) { this.vol = v; this.setMuted(this.muted); }
  setMusic(on) { this.musicOn = on; if (this.ready) this.mbus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.1); }

  // title, load, drive, results: how much of the band is playing
  setScene(scene, sky) {
    this.scene = scene; if (sky) this.sky = sky;
    if (!this.ready) return;
    const lvl = { title: 0.55, load: 0.42, drive: 0.3, results: 0.5, replay: 0.22 }[scene] ?? 0.4;
    this.music.gain.setTargetAtTime(lvl, this.ctx.currentTime, 0.6);
  }

  // ------------------------------------------------------------------------------ music
  schedule() {
    if (!this.ready || this.muted) { if (this.ready) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.1); return; }
    const C = this.ctx;
    if (this.nextT < C.currentTime - 0.5) this.nextT = C.currentTime + 0.05; // after a stall, don't play catch-up
    while (this.nextT < C.currentTime + 0.35) { this.playStep(this.step, this.nextT); this.nextT += this.beat; this.step = (this.step + 1) % 16; if (this.step === 0) this.cycle++; }
  }

  playStep(st, t) {
    const sc = this.scene, drums = sc === 'drive' || sc === 'load' || sc === 'results';
    // tanpura: Pa Sa Sa Sa, plucked across two cycles
    if (st % 4 === 0) { const k = (st / 4 + this.cycle * 4) % 4; this.tanpura(k === 0 ? SA * 0.75 : k === 3 ? SA * 0.5 : SA, t); }
    if (drums) {
      const bol = TAAL[st];
      if (bol) this.dholak(bol, t, sc === 'load' ? 0.6 : 1);
      if (st === 0 || st === 8) this.manjira(t, st === 0 ? 1 : 0.7);
      // a fill into the next cycle, now and then
      if (sc === 'drive' && st === 14 && this.cycle % 4 === 3) { this.dholak('ti', t + this.beat * 0.5, 0.7); this.dholak('ge', t + this.beat * 1.5, 0.8); }
    }
    // a baraat ahead: its band plays over everything, brass in unison and a fast dhol
    if ((this.band ?? 0) > 0.03) this.bandStep(st, t, this.band);
    // melody: phrases follow the song order; in the title it breathes, with rests between
    if (st === 0) {
      const rest = sc === 'title' ? this.cycle % 2 === 1 : sc === 'drive' ? this.cycle % 4 === 3 : sc === 'replay';
      this.mel = rest ? null : { ph: PHRASES[SONG[this.cycle % SONG.length]], t0: t };
      if (this.mel) {
        let at = t;
        for (const n of this.mel.ph) { if (n.n !== '-') this.bansuri(hz(n.n), at, n.d * this.beat * 2); at += n.d * this.beat * 2; }
      }
    }
  }

  bandStep(st, t, v) {
    const C = this.ctx, g = C.createGain(); g.gain.value = v * 0.9; g.connect(this.master); g.connect(this.verb);
    // dhol: a heavy dagga on the beat and quick tilli strokes between
    const off = Math.max(0, t - C.currentTime);
    if (st % 4 === 0) this.tone('sine', 120, 55, 0.22, 0.28 * v, g, off);
    if (st % 2 === 1) this.burst(0.05, 'bandpass', 900 + (st % 4) * 200, 3, 0.12 * v, g, off);
    if (st % 8 === 6) this.burst(0.05, 'bandpass', 1100, 3, 0.1 * v, g, off + this.beat * 0.5);
    // brass: a bright, slightly out-of-tune pair of trumpets on a wedding tune
    const tune = ['S', 'R', 'G', 'G', 'P', 'G', 'R', 'S', 'R', 'G', 'P', 'D', 'P', 'G', 'R', 'S'];
    if (st % 2 === 0) {
      const f = hz(tune[(st / 2 + this.cycle * 8) % 16]) * 2;
      for (const det of [1, 1.012]) {
        const o = C.createOscillator(), og = C.createGain(), lp = C.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f * det * 0.97, t); o.frequency.linearRampToValueAtTime(f * det, t + 0.04);
        lp.type = 'lowpass'; lp.frequency.value = 2400;
        this.env(og, t, 0.02, 0.045 * v, this.beat * 1.7);
        o.connect(lp).connect(og).connect(g); o.start(t); o.stop(t + this.beat * 2.2);
      }
    }
  }

  tanpura(f, t) {
    const C = this.ctx, o = C.createOscillator(), o2 = C.createOscillator(), lp = C.createBiquadFilter(), g = C.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = f / 2; o2.frequency.value = f / 2 * 1.003;
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(1900, t + 0.6); lp.frequency.exponentialRampToValueAtTime(500, t + 2.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    o.connect(lp); o2.connect(lp); lp.connect(g).connect(this.music);
    o.start(t); o2.start(t); o.stop(t + 2.9); o2.stop(t + 2.9);
  }

  bansuri(f, t, dur) {
    const C = this.ctx, o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), lp = C.createBiquadFilter();
    o.type = 'sine'; o2.type = 'triangle';
    // a small scoop up into the note, the way a flute player leans into it
    o.frequency.setValueAtTime(f * 0.975, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    o2.frequency.setValueAtTime(f * 0.975, t); o2.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    const vib = C.createOscillator(), vd = C.createGain(); vib.frequency.value = 5.2;
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.5, dur * 0.6));
    vib.connect(vd); vd.connect(o.frequency); vd.connect(o2.frequency);
    const g2 = C.createGain(); g2.gain.value = 0.25; o2.connect(g2).connect(lp); o.connect(lp);
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    const end = t + Math.max(0.12, dur * 0.95);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.075, t + 0.05); g.gain.setValueAtTime(0.07, end - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
    lp.connect(g).connect(this.music);
    // breath
    const b = C.createBufferSource(); b.buffer = this.noise; const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
    const bg = C.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.012, t + 0.03); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    b.connect(bp).connect(bg).connect(this.music);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(end + 0.15); }
    b.start(t, Math.random()); b.stop(t + 0.3);
  }

  dholak(bol, t, v = 1) {
    const C = this.ctx;
    const bass = bol === 'dha' || bol === 'ge' || bol === 'dhi';
    const treble = bol !== 'ge';
    if (bass) {
      // the big head: a thump whose pitch slides, pressed by the palm
      const o = C.createOscillator(), g = C.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(bol === 'ge' ? 95 : 120, t); o.frequency.exponentialRampToValueAtTime(bol === 'ge' ? 128 : 72, t + 0.22);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.35);
    }
    if (treble) {
      // the small head: a ringing slap
      const f = bol === 'na' ? 560 : bol === 'ti' ? 690 : bol === 'ka' ? 420 : 610;
      const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f;
      const ring = bol === 'ka' ? 0.05 : 0.13;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
      o.connect(g).connect(this.music); o.start(t); o.stop(t + ring + 0.02);
      const s = C.createBufferSource(); s.buffer = this.noise; const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 1.2;
      const sg = C.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.07 * v, t + 0.002); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      s.connect(bp).connect(sg).connect(this.music); s.start(t, Math.random()); s.stop(t + 0.05);
    }
  }

  manjira(t, v) {
    const C = this.ctx;
    for (const f of [3150, 4720, 6900]) {
      const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.016 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.95);
    }
  }

  shehnai(notes, t0, step) {
    // a reed: bright saw through a nasal band, with a quick vibrato
    const C = this.ctx; let t = t0;
    for (const n of notes) {
      const d = n.d * step;
      if (n.n !== '-') {
        const f = hz(n.n) * 2, o = C.createOscillator(), bp = C.createBiquadFilter(), g = C.createGain(), sh = C.createWaveShaper();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
        const vib = C.createOscillator(), vd = C.createGain(); vib.frequency.value = 6.5; vd.gain.value = f * 0.01; vib.connect(vd).connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.4; sh.curve = this.curve(1.8);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.setValueAtTime(0.08, t + d * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.1);
        o.connect(sh).connect(bp).connect(g).connect(this.music);
        for (const x of [o, vib]) { x.start(t); x.stop(t + d + 0.15); }
      }
      t += d;
    }
    return t;
  }

  // ------------------------------------------------------------------------------ per frame
  update(s) {
    if (!this.ready) return;
    const C = this.ctx, t = C.currentTime, rpm = s.rpm ?? 900, thr = s.thr ?? 0;
    const f = rpm / 120; // firing rate of a four-stroke single
    this.fire.frequency.setTargetAtTime(f, t, 0.03);
    this.o1.frequency.setTargetAtTime(f * 2, t, 0.03);
    this.o2.frequency.setTargetAtTime(f * 4.02, t, 0.03);
    this.engLP.frequency.setTargetAtTime(260 + rpm * 0.22 + thr * 500, t, 0.05);
    this.eng.gain.setTargetAtTime(s.on ? 0.14 + thr * 0.14 : 0, t, 0.08);
    this.clat.gain.setTargetAtTime(0.04 + thr * 0.1, t, 0.05);
    const v = Math.min(1, Math.abs(s.kmh ?? 0) / 50);
    this.road.gain.setTargetAtTime(s.on ? v * (s.kachha ? 0.5 : 0.28) : 0, t, 0.08);
    this.roadLP.frequency.setTargetAtTime(s.kachha ? 650 : 380, t, 0.2);
    this.air.gain.setTargetAtTime(s.on ? v * v * 0.06 + (s.airborne ? 0.05 : 0) : 0, t, 0.1);
    this.rainG.gain.setTargetAtTime(s.rain ? 0.09 : 0, t, 0.5);
    this.band = s.band ?? 0;
    // the road is never silent
    if (t > this.nextAmb && !this.muted) {
      this.nextAmb = t + 3.5 + Math.random() * 6;
      this.ambient(s);
    }
  }

  ambient(s) {
    const r = Math.random(), sky = this.sky;
    if (sky === 'monsoon' || sky === 'surge' || sky === 'storm') {
      if (r < 0.35) this.frogs(); else if (r < 0.5) this.thunder(); else if (r < 0.8) this.farHorn(); else this.crow();
    } else if (sky === 'evening' || sky === 'dusk') {
      if (r < 0.3) this.crow(); else if (r < 0.5) this.templeBell(); else if (r < 0.65) this.myna(); else if (r < 0.75) this.bicycleBell(0.4); else this.farHorn();
    } else if (sky === 'morning') {
      if (r < 0.3) this.koel(); else if (r < 0.45) this.templeBell(); else if (r < 0.6) this.myna(); else if (r < 0.75) this.crow(); else this.farHorn();
    } else {
      if (r < 0.25) this.myna(); else if (r < 0.45) this.crow(); else if (r < 0.6) this.koel(); else if (r < 0.7) this.bicycleBell(0.4); else this.farHorn();
    }
  }

  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  burst(dur, type, freq, q, peak, dest = this.master, at = 0) {
    const C = this.ctx, t = C.currentTime + at, s = C.createBufferSource(); s.buffer = this.noise;
    const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = C.createGain(); this.env(g, t, 0.003, peak, dur);
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, t };
  }
  tone(type, f0, f1, dur, peak, dest = this.master, at = 0) {
    const C = this.ctx, t = C.currentTime + at, o = C.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = C.createGain(); this.env(g, t, 0.005, peak, dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  bell(f, peak, dur = 2.4, at = 0, dest = this.amb) {
    for (const [k, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.1]]) this.tone('sine', f * k, f * k * 0.999, dur / k ** 0.4, peak * a, dest, at);
  }

  play(e) {
    if (!this.ready || this.muted) return;
    switch (e.type) {
      case 'horn': {
        // a tempo's horn: a bright, nasal double note, friendly rather than angry
        const C = this.ctx, t = C.currentTime, g = C.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.015); g.gain.setValueAtTime(0.2, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.1;
        const sh = C.createWaveShaper(); sh.curve = this.curve(1.5);
        for (const f of [466, 587]) { const o = C.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(f * 0.96, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); o.connect(sh); o.start(t); o.stop(t + 0.42); }
        sh.connect(bp).connect(g).connect(this.master);
        break;
      }
      case 'truckHorn': {
        // trucks here play a tune on their air horns when they make way
        const C = this.ctx, t0 = C.currentTime + 0.05;
        const tune = [[0, 0.16], [4, 0.16], [7, 0.16], [12, 0.45]];
        let t = t0;
        for (const [st, d] of tune) {
          const f = 330 * Math.pow(2, st / 12), g = C.createGain(), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.setValueAtTime(0.09, t + d - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.02);
          for (const k of [1, 1.005, 2.01]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(lp); o.start(t); o.stop(t + d + 0.05); }
          lp.connect(g).connect(this.master); t += d + 0.03;
        }
        break;
      }
      case 'knock': {
        const v = e.v;
        if (e.kind === 'can' || e.kind === 'cyl') { this.burst(0.12, 'bandpass', e.kind === 'can' ? 2600 : 1500, 9, 0.12 * v); this.tone('sine', e.kind === 'can' ? 1180 : 690, e.kind === 'can' ? 1150 : 670, 0.25, 0.05 * v); }
        else if (e.kind === 'matka') { this.burst(0.07, 'bandpass', 620, 4, 0.16 * v); this.tone('triangle', 380, 300, 0.1, 0.05 * v); }
        else this.burst(0.09, 'lowpass', 300, 1, 0.12 * v);
        break;
      }
      case 'crack': this.burst(0.18, 'highpass', 1800, 0.7, 0.3); this.burst(0.3, 'bandpass', 700, 2, 0.15); this.duck(); break;
      case 'thud': this.tone('sine', 90, 45, 0.18, 0.25 * e.v); this.burst(0.06, 'lowpass', 500, 1, 0.08 * e.v); break;
      case 'bang': this.tone('sine', 70, 35, 0.4, 0.4); this.burst(0.35, 'lowpass', 900, 0.8, 0.3); this.burst(0.25, 'bandpass', 3000, 3, 0.08); this.duck(); break;
      case 'splash': { const b = this.burst(0.5, 'lowpass', 2200, 0.7, 0.18); b.f.frequency.exponentialRampToValueAtTime(300, b.t + 0.5); break; }
      case 'spill': { const b = this.burst(0.6, 'lowpass', 1500, 0.8, 0.12); b.f.frequency.exponentialRampToValueAtTime(250, b.t + 0.6); break; }
      case 'snap': this.burst(0.03, 'highpass', 3000, 0.7, 0.35); this.tone('triangle', 240, 110, 0.25, 0.1); break;
      case 'lost': this.tone('sine', 110, 60, 0.3, 0.25); this.burst(0.25, 'lowpass', 600, 1, 0.2); this.duck(); break;
      case 'moo': {
        const C = this.ctx, t = C.currentTime, o = C.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(e.soft ? 150 : 160, t); o.frequency.linearRampToValueAtTime(e.soft ? 120 : 115, t + 1.0);
        const f1 = C.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.setValueAtTime(500, t); f1.frequency.linearRampToValueAtTime(700, t + 0.4); f1.frequency.linearRampToValueAtTime(420, t + 1.1); f1.Q.value = 3;
        const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(e.soft ? 0.12 : 0.2, t + 0.15); g.gain.setValueAtTime(e.soft ? 0.12 : 0.2, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
        o.connect(f1).connect(g).connect(this.master); o.start(t); o.stop(t + 1.25);
        this.cowbell(0.3);
        break;
      }
      case 'cowbell': this.cowbell(0); break;
      case 'check': this.bicycleBell(1); break;
      case 'bell': {
        // the crossing's electric bell: a hammer on a small gong, about eleven strikes a second for two seconds
        for (let i = 0; i < 22; i++) this.tone('triangle', 1480, 1470, 0.07, 0.035, this.master, i * 0.09);
        break;
      }
      case 'train': {
        // a local coming through: two notes of the horn, then the wheels over the rail joints, fading as it passes
        for (const [f, at, d] of [[392, 0, 0.55], [330, 0.62, 0.9]]) for (const k of [1, 1.26, 1.5]) this.tone('sawtooth', f * k, f * k * 0.995, d, 0.022, this.master, at);
        for (let c = 0; c < 18; c++) { const at = 1.2 + c * 0.24, v = 0.12 * Math.min(1, (c + 2) / 5) * Math.min(1, (18 - c) / 6); this.burst(0.05, 'bandpass', 1100, 1.4, v, this.master, at); this.burst(0.05, 'bandpass', 900, 1.4, v * 0.8, this.master, at + 0.09); }
        break;
      }
      case 'tip': this.bell(1175, 0.05, 1.2, 0, this.master); this.bell(1760, 0.04, 1.4, 0.11, this.master); break;
      case 'done': {
        // delivered: a shehnai flourish over a dholak roll
        const C = this.ctx, t = C.currentTime + 0.05, st = 0.16;
        for (let i = 0; i < 8; i++) this.dholak(i % 2 ? 'na' : 'ge', t + i * st * 0.5, 0.8);
        this.dholak('dha', t + 4 * st, 1);
        this.shehnai(P('S:1 R:1 G:1 P:1 D:1 S\':3'), t, st);
        this.music.gain.setTargetAtTime(0.6, t, 0.1);
        break;
      }
      case 'eggs': for (let i = 0; i < 3 + Math.round(e.v * 4); i++) this.burst(0.025, 'highpass', 2500 + Math.random() * 2500, 1.5, 0.08 + e.v * 0.08, this.master, i * 0.018 + Math.random() * 0.01); break;
      case 'bleat': {
        // a goat: a nasal, wobbling 'meh'
        const C = this.ctx, t = C.currentTime, v = e.v ?? 0.6, o = C.createOscillator(), lfo = C.createOscillator(), lg = C.createGain(), bp = C.createBiquadFilter(), g = C.createGain();
        const f0 = 330 + Math.random() * 120;
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.86, t + 0.5);
        lfo.frequency.value = 17; lg.gain.value = f0 * 0.05; lfo.connect(lg).connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 3;
        this.env(g, t, 0.03, 0.1 * v, 0.5);
        o.connect(bp).connect(g).connect(this.master); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6);
        break;
      }
      case 'whistle': this.tone('sine', 2900, 2950, 0.35, 0.06, this.master, 0); this.tone('sine', 2900, 3000, 0.6, 0.06, this.master, 0.45); break;
      case 'star': this.bell([1175, 1397, 1760][e.n ?? 0], 0.07, 1.8, 0, this.master); break;
      case 'ui': this.tone('sine', 520, 380, 0.06, 0.05); this.burst(0.02, 'bandpass', 1800, 2, 0.03); break;
    }
  }

  duck() { const t = this.ctx.currentTime, g = this.music.gain, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(v * 0.3, t + 0.05); g.setTargetAtTime(v, t + 0.8, 0.6); }

  // ------------------------------------------------------------------------------ the road
  cowbell(at) { this.bell(880, 0.05, 0.6, at); this.bell(1020, 0.035, 0.5, at + 0.18); }
  bicycleBell(v) { for (const dt of [0, 0.12]) { this.tone('sine', 2350, 2300, 0.5, 0.05 * v, this.amb, dt); this.tone('sine', 3530, 3500, 0.35, 0.025 * v, this.amb, dt); } }
  koel() {
    // ku-oo, rising each time, the sound of an Indian summer morning
    const n = 3 + Math.floor(Math.random() * 3), base = 640 + Math.random() * 60;
    for (let i = 0; i < n; i++) {
      const at = i * 0.75, f = base * (1 + i * 0.06);
      this.tone('sine', f * 0.9, f, 0.12, 0.022, this.amb, at);
      this.tone('sine', f * 1.15, f * 1.42, 0.3, 0.026, this.amb, at + 0.16);
    }
  }
  crow() {
    const C = this.ctx, n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = C.currentTime + i * 0.42, o = C.createOscillator(), bp = C.createBiquadFilter(), g = C.createGain(), sh = C.createWaveShaper();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(560, t); o.frequency.linearRampToValueAtTime(470, t + 0.25);
      bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3; sh.curve = this.curve(4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(sh).connect(bp).connect(g).connect(this.amb); o.start(t); o.stop(t + 0.3);
    }
  }
  myna() { const n = 4 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) { const f = 1800 + Math.random() * 1800; this.tone(Math.random() < 0.5 ? 'sine' : 'triangle', f, f * (0.7 + Math.random() * 0.6), 0.06 + Math.random() * 0.06, 0.016, this.amb, i * 0.11 + Math.random() * 0.05); } }
  templeBell() { const at = 0; for (let i = 0; i < 3; i++) this.bell(780, 0.03 - i * 0.006, 2.8, at + i * 0.9); }
  frogs() { const n = 6 + Math.floor(Math.random() * 6), f = 300 + Math.random() * 200; for (let i = 0; i < n; i++) { const o = this.tone('square', f, f * 0.85, 0.07, 0.01, this.amb, i * 0.16); } }
  thunder() { const b = this.burst(2.8, 'lowpass', 220, 0.6, 0.16, this.amb); b.f.frequency.exponentialRampToValueAtTime(60, b.t + 2.8); }
  farHorn() {
    const C = this.ctx, t = C.currentTime, lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = C.createGain(); lp.connect(g).connect(this.amb);
    const base = 300 + Math.random() * 150;
    if (Math.random() < 0.4) {
      // a truck far off playing its tune
      let at = t; g.gain.setValueAtTime(0.0001, t);
      for (const st of [0, 3, 7, 3, 0]) { const f = base * Math.pow(2, st / 12); for (const k of [1, 2.01]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(lp); o.start(at); o.stop(at + 0.2); } g.gain.setValueAtTime(0.02, at); g.gain.setValueAtTime(0.0001, at + 0.18); at += 0.21; }
    } else {
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022, t + 0.05); g.gain.setValueAtTime(0.022, t + 0.25 + Math.random() * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      for (const k of [1, 1.26]) { const o = C.createOscillator(); o.type = 'square'; o.frequency.value = base * k; o.connect(lp); o.start(t); o.stop(t + 0.9); }
    }
  }
}
