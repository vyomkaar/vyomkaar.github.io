/* Chhaap · audio-music: generative score, scene ambiences, reward cues.
 * Load AFTER js/audio.js; extends window.Sfx through Sfx._core. All original, all synthesized, ~84 bpm (the wedding 92).
 * Score: tanpura-like drone (plucked jawari bloom) + dholak-like membranes (keherwa-style theka, varied) +
 * harmonium-like reed chords (two detuned reed banks, bellows swell) + a sparse bansuri-like breathy lead. */
(function () {
  'use strict';
  var Sfx = window.Sfx; if (!Sfx || !Sfx._core) return;
  var C = Sfx._core, W = null, cur = null, lastBase = null, players = [], amb = null, chimeIdx = 0;
  var rnd = C.rnd, mtof = C.mtof;
  function pick(a) { return a[Math.random() * a.length | 0]; }
  function G(v) { return C.G(v); }

  // ---------- moods (keys keep the strike body in 82–123 Hz; scales are pentatonic families)
  var MOODS = {
    title:   { key: 55, scale: [0, 2, 5, 7, 9],  ch: 'warm',   bars: 4, drum: 0,    kit: 'soft',  lead: 0.3,  pad: 0.9, drone: 1,   lp: 1500 },
    day1:    { key: 55, scale: [0, 2, 4, 7, 9],  ch: 'warm',   bars: 2, drum: 0.6,  kit: 'theka', lead: 0.45, pad: 1,   drone: 1,   lp: 1900 },
    day2:    { key: 53, scale: [0, 2, 5, 7, 10], ch: 'warm',   bars: 2, drum: 0.55, kit: 'theka', lead: 0.4,  pad: 1,   drone: 1,   lp: 1300 },
    day3:    { key: 57, scale: [0, 2, 5, 7, 9],  ch: 'open',   bars: 2, drum: 0.4,  kit: 'soft',  lead: 0.4,  pad: 0.85, drone: 1,  lp: 2400 },
    compare: { hold: true, bars: 4, drum: 0, lead: 0, pad: 0.85, drone: 0.6 },
    // full game: Day 4 at work (the wedding tune only at the edges), the night, the carver's bench, the wedding, the coda
    day4:    { key: 55, scale: [0, 2, 4, 7, 9],  ch: 'bright', bars: 2, drum: 0.45, thump: 1, kit: 'theka', lead: 0.3, voice: 'band', tunes: ['a', 'b'], pad: 0.9, drone: 1, lp: 1700 },
    wedding: { key: 55, scale: [0, 2, 4, 7, 9],  ch: 'bright', bars: 2, drum: 0.8,  kit: 'theka', lead: 1, voice: 'band', tunes: ['a', 'b', 'c', 'd'], cycle: 1, choir: 1, intro: 1, pad: 1, drone: 0.9, lp: 2300, bpm: 92 },
    night:   { key: 53, scale: [0, 2, 5, 7, 10], ch: 'warm',   bars: 4, drum: 0, lead: 0.35, voice: 'night', pad: 0.4, drone: 0.8, lp: 900, tan: [-7, 0, 0, -12], gain: 0.85 },
    carve:   { key: 52, scale: [0, 2, 4, 7, 9],  ch: 'open',   bars: 4, drum: 0, lead: 0, pad: 0.3, drone: 0.55, dEvery: 8, lp: 800, gain: 0.7 },
    coda:    { key: 57, scale: [0, 2, 4, 7, 9],  ch: 'open',   bars: 4, drum: 0, lead: 0.2, pad: 0.6, drone: 1, lp: 1400, birds: 0.35, gain: 0.9 }
  };
  var TUNES = {                                                      // the wedding tune (original): [16th, length, semitones over key+12]
    a: [[0, 2, 7], [2, 2, 9], [4, 6, 12], [10, 2, 10], [12, 2, 9], [14, 2, 10], [16, 4, 12], [20, 2, 14], [22, 2, 12], [24, 8, 9]],
    b: [[0, 2, 9], [2, 2, 7], [4, 4, 5], [8, 2, 4], [10, 2, 5], [12, 4, 7], [16, 2, 4], [18, 2, 2], [20, 12, 0]],
    c: [[0, 4, 12], [4, 2, 14], [6, 2, 16], [8, 6, 17], [14, 2, 16], [16, 2, 14], [18, 2, 12], [20, 4, 14], [24, 8, 12]],
    d: [[0, 2, 10], [2, 2, 9], [4, 4, 7], [8, 2, 9], [10, 2, 7], [12, 2, 5], [14, 2, 4], [16, 4, 5], [20, 2, 4], [22, 2, 2], [24, 8, 0]]
  };
  var CH = {                                                         // voicings (semitones from key) + allowed moves
    bright: { v: [[-12, 0, 4, 7], [-10, 2, 7, 9], [-15, 4, 7, 9], [-17, 2, 4, 9]], next: [[1, 2, 3], [0, 3], [0, 3], [0, 2]] },
    warm:   { v: [[-12, 0, 5, 7], [-14, 2, 5, 10], [-19, 0, 5, 10], [-17, 2, 7, 10]], next: [[1, 2, 3], [0, 2], [0, 3], [0, 1]] },
    open:   { v: [[-12, 0, 7, 14], [-19, 5, 9, 14], [-10, 2, 9, 12], [-17, 7, 12, 14]], next: [[1, 2, 3], [0, 2], [0, 3], [0, 1]] }
  };
  var KIT = {                                                        // [16th, stroke, velocity]
    theka: [[[0, 'dha', 1], [2, 'ge', 0.55], [4, 'na', 0.8], [6, 'ti', 0.5], [8, 'na', 0.75], [10, 'ka', 0.5], [12, 'dhi', 0.85], [14, 'na', 0.7]],
            [[0, 'dha', 1], [3, 'ge', 0.5], [4, 'na', 0.75], [6, 'gh', 0.7], [8, 'na', 0.7], [10, 'ti', 0.45], [11, 'ti', 0.35], [12, 'dhi', 0.85], [14, 'na', 0.7]],
            [[0, 'dha', 1], [2, 'ti', 0.4], [4, 'na', 0.8], [6, 'ge', 0.6], [7, 'ge', 0.4], [8, 'na', 0.7], [10, 'ka', 0.5], [12, 'dhi', 0.8], [14, 'na', 0.6], [15, 'ti', 0.35]]],
    soft:  [[[0, 'ge', 0.9], [4, 'na', 0.6], [8, 'ge', 0.5], [12, 'na', 0.55], [14, 'ti', 0.3]],
            [[0, 'gh', 0.8], [6, 'na', 0.5], [8, 'ge', 0.45], [12, 'na', 0.6]]],
    fill:  [[0, 'dha', 1], [2, 'ge', 0.5], [4, 'na', 0.8], [6, 'ti', 0.5], [8, 'dha', 0.9], [9, 'ti', 0.45], [10, 'ti', 0.5], [11, 'ti', 0.55], [12, 'dha', 0.9], [13, 'ge', 0.6], [14, 'gh', 0.85]]
  };

  function waves() {
    if (W) return;
    var ctx = C.ctx, n = 28, re = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n), k;
    for (k = 1; k < n; k++) a[k] = Math.abs(Math.sin(Math.PI * k * 0.28)) / k * (k >= 3 && k <= 7 ? 1.4 : 1);   // reed: narrow pulse, nasal mids
    for (k = 1; k < n; k++) b[k] = Math.pow(k, -0.85);                                                    // string: rich, bright
    W = { reed: ctx.createPeriodicWave(re, a), tan: ctx.createPeriodicWave(re, b) };
  }
  function custom(v, w, f) { var o = C.vo(v, 'sine', f); o.setPeriodicWave(w); return o; }

  // ---------- instruments
  function tanpura(P, t, m, amp) {
    var v = C.Voice(P.g, 'tan', 0.3), f = mtof(m), o = custom(v, W.tan, f), lp = C.N(v, C.F('lowpass', f * 8, 0.5)), bp = C.N(v, C.F('bandpass', f * 3, 5)), gb = C.N(v, G(1.6)), eg = C.N(v, G(0));
    C.wire(o, lp, eg); C.wire(o, bp, gb, eg); eg.connect(v.g);
    bp.frequency.setValueAtTime(f * 2.5, t); bp.frequency.exponentialRampToValueAtTime(Math.min(f * 16, 9000), t + 2.6);    // the jawari bloom
    lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 3, t + 2);
    C.env(eg.gain, t, 0.008, amp, 1.1); C.play(v, o, t, t + 4.2); C.commit(v, 6);
  }
  function reed(P, t, notes, dur) {
    var v = C.Voice(P.pad, 'reed', 0.25), lf = C.N(v, C.F('lowpass', P.base.lp, 0.6)), pk = C.N(v, C.F('peaking', 1000, 1.1)), eg = C.N(v, G(0)), end = t + dur + 2;
    pk.gain.value = 4; C.wire(lf, pk, eg, v.g);
    eg.gain.setValueAtTime(0, t); eg.gain.linearRampToValueAtTime(1, t + 0.55); eg.gain.setTargetAtTime(0, t + dur, 0.32);
    for (var i = 0; i < notes.length; i++) {
      var f = mtof(notes[i]), a = custom(v, W.reed, f), b = custom(v, W.reed, f), ng = C.N(v, G(0.075 / (1 + i * 0.15) * (i ? 1 : 0.8)));
      b.detune.value = 7 + rnd(-1, 1); C.wire(a, ng); b.connect(ng); ng.connect(lf); C.play(v, a, t, end); C.play(v, b, t, end);
    }
    C.commit(v, 3);
  }
  function bass(v, t, f, a, slide) {                                 // dholak bass head (left), with the palm-pressed upward bend
    var o = C.vo(v, 'sine', f * 1.4), g = C.N(v, G(0));
    o.frequency.setValueAtTime(f * 1.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * 1.3, t + 0.24);
    C.wire(o, g, v.g); C.env(g.gain, t, 0.003, 0.5 * a, slide ? 0.2 : 0.13); C.play(v, o, t, t + 1.3);
    C.modes(v, t, f * 1.59, [[1, 1, 0.04]], 0.1 * a);
    C.burst(v, t, 'pink', 'lowpass', 500, 0.7, 0.14 * a, 0.002, 0.012);
  }
  function treble(v, t, f, a, mute) {                                // treble head (right): circular-membrane modes
    C.modes(v, t, f, mute ? [[1, 1, 0.025], [1.59, 0.5, 0.015], [2.14, 0.3, 0.01]] : [[1, 1, 0.15], [1.59, 0.45, 0.08], [2.14, 0.3, 0.05], [2.65, 0.15, 0.03]], (mute ? 0.11 : 0.13) * a);
    C.burst(v, t, 'white', 'bandpass', mute ? 1800 : 2600, 1, (mute ? 0.08 : 0.05) * a, 0.0008, mute ? 0.006 : 0.004);
  }
  function drum(P, t, s, a) {
    var k = P.base.key, fb = mtof(C.low(k)), ft = mtof(k + 12), v = C.Voice(P.drum, 'dhol', 0.1);
    if (s === 'ge' || s === 'gh' || s === 'dha' || s === 'dhi') bass(v, t, fb, a, s === 'gh');
    if (s === 'na' || s === 'dha') treble(v, t, ft, a, false);
    if (s === 'ti' || s === 'dhi') treble(v, t, ft, a * (s === 'dhi' ? 0.8 : 1), true);
    if (s === 'ka') { C.burst(v, t, 'pink', 'lowpass', 900, 0.7, 0.2 * a, 0.001, 0.02); C.modes(v, t, 140, [[1, 1, 0.02]], 0.12 * a); }
    C.commit(v, 6);
  }
  function flute(P, t0, notes) {                                     // one breathy voice per phrase: slurs, delayed vibrato
    var b = P.base, v = C.Voice(P.g, 'lead', 0.45, rnd(-0.2, 0.2)), f0 = mtof(notes[0][2]), air = b.air ? 1.5 : 1;
    var o = C.vo(v, 'sine', f0), o2 = C.vo(v, 'triangle', f0), g2 = C.N(v, G(0.16)), eg = C.N(v, G(0)), vib = C.vo(v, 'sine', rnd(4.8, 5.6)), vg = C.N(v, G(0));
    var br = C.vs(v, 'white', 1, true), bb = C.N(v, C.F('bandpass', f0, 2.5)), bg = C.N(v, G(0)), end = 0, i;
    C.wire(o, eg); C.wire(o2, g2, eg); eg.connect(v.g); C.wire(vib, vg); vg.connect(o.detune); vg.connect(o2.detune); C.wire(br, bb, bg, v.g);
    o.frequency.setValueAtTime(f0, t0); o2.frequency.setValueAtTime(f0, t0); bb.frequency.setValueAtTime(f0 * 1.5, t0);
    for (i = 0; i < notes.length; i++) {
      var n = notes[i], on = n[0], off = on + n[1] * 0.92, f = mtof(n[2]), legato = i < notes.length - 1 && notes[i + 1][0] - (on + n[1]) < 0.01 && Math.random() < 0.6;
      if (i) { var tc = Math.random() < 0.25 ? 0.07 : 0.018; o.frequency.setTargetAtTime(f, on, tc); o2.frequency.setTargetAtTime(f, on, tc); bb.frequency.setTargetAtTime(f * 1.5, on, 0.02); }
      eg.gain.setTargetAtTime(0.11, on, 0.035); eg.gain.setTargetAtTime(0.08, on + 0.12, 0.3);
      bg.gain.setTargetAtTime(0.5 * air, on, 0.01); bg.gain.setTargetAtTime(0.16 * air, on + 0.05, 0.08);
      vg.gain.setTargetAtTime(0, on, 0.03); vg.gain.setTargetAtTime(14, on + 0.28, 0.15);
      if (!legato) { eg.gain.setTargetAtTime(0, off, 0.05); bg.gain.setTargetAtTime(0, off, 0.05); }
      end = off;
    }
    var s = [o, o2, vib, br]; for (i = 0; i < s.length; i++) C.play(v, s[i], t0, end + 0.6, i === 3 ? rnd(0, 1) : 0);
    C.commit(v, 2);
  }
  function pthump(P, t, a) {                                         // the courtyard's print thump, on the beat, to strike along to
    var f = mtof(C.low(P.base.key)), v = C.Voice(P.g, 'pthump', 0.15), lf = C.N(v, C.F('lowpass', 700, 0.7)), o = C.vo(v, 'sine', f * 1.6), g = C.N(v, G(0));
    a *= P.m.thump; lf.connect(v.g); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    C.wire(o, g, lf); C.env(g.gain, t, 0.003, 0.4 * a, 0.07); C.play(v, o, t, t + 0.5);
    C.modes(v, t, f * 8, [[1, 1, 0.02]], 0.08 * a, lf); C.burst(v, t, 'pink', 'lowpass', 350, 0.7, 0.22 * a, 0.003, 0.03, lf); C.commit(v, 4);
  }
  function phrase(P, t) {                                            // 3–7 notes walking the scale, ending long
    var b = P.base, sc = b.scale, SX = P.sx, n = 3 + (Math.random() * 5 | 0), idx = 2 + (Math.random() * 5 | 0), tt = t + pick([0, 2, 4]) * SX, notes = [];
    for (var i = 0; i < n; i++) {
      var last = i === n - 1, d = (last ? pick([6, 8, 10]) : pick([2, 2, 3, 4, 4, 6])) * SX;
      notes.push([tt, d, b.key + 12 + sc[idx % sc.length] + 12 * Math.floor(idx / sc.length)]);
      tt += d + (Math.random() < 0.15 ? 2 * SX : 0);
      idx = Math.max(0, Math.min(9, idx + pick([-1, -1, 1, 1, 2, -2, 0])));
    }
    flute(P, t, notes);
    return Math.ceil((tt - t) / (16 * SX));
  }
  function band(P, t0, notes, o) {                                   // wedding-band reed: nasal double-reed formants, meend, kan, late vibrato
    var v = C.Voice(P.g, 'band', o.wet, rnd(-0.15, 0.15)), n = o.choir ? 3 : 1, os = [], mul = [1, 1, 0.5], lvl = [1, 0.7, 0.3], i, j, end = 0;
    var hp = C.N(v, C.F('highpass', 280, 0.7)), f1 = C.N(v, C.F('bandpass', 1150, 1.6)), f2 = C.N(v, C.F('bandpass', 2700, 2.2)), g2 = C.N(v, G(0.5)), dg = C.N(v, G(0.25));
    var lp = C.N(v, C.F('lowpass', o.lp, 0.6)), eg = C.N(v, G(0)), vib = C.vo(v, 'sine', rnd(5.2, 5.9)), vg = C.N(v, G(0));
    C.wire(hp, f1, lp); C.wire(hp, f2, g2, lp); C.wire(hp, dg, lp); C.wire(lp, eg, v.g); vib.connect(vg);
    for (j = 0; j < n; j++) { var x = C.vo(v, 'sawtooth', mtof(notes[0][2]) * mul[j]), xg = C.N(v, G(lvl[j])); x.detune.value = j === 1 ? 9 : j === 2 ? -4 : 0; vg.connect(x.detune); C.wire(x, xg, hp); os.push(x); }
    for (i = 0; i < notes.length; i++) {
      var nt = notes[i], on = nt[0], off = on + nt[1], f = mtof(nt[2]), gap = i === notes.length - 1 || notes[i + 1][0] - off > 0.01, kan = i && nt[1] > 3 * P.sx && Math.random() < 0.4;
      for (j = 0; j < n; j++) {
        var p = os[j].frequency, m = mul[j];
        if (!i) p.setValueAtTime(f * m, on);
        else if (kan) { p.setTargetAtTime(f * m * 1.122, on - 0.03, 0.008); p.setTargetAtTime(f * m, on + 0.045, 0.02); }
        else p.setTargetAtTime(f * m, on - 0.015, Math.random() < 0.3 ? 0.04 : 0.012);
      }
      if (i && notes[i - 1][0] + notes[i - 1][1] > on - 0.01) eg.gain.setTargetAtTime(o.amp * 0.5, on - 0.02, 0.008);   // tongued, not slurred
      eg.gain.setTargetAtTime(o.amp, on, 0.02); if (nt[1] > 3 * P.sx) eg.gain.setTargetAtTime(o.amp * 1.15, on + 0.15, 0.4);
      vg.gain.setTargetAtTime(0, on, 0.02); vg.gain.setTargetAtTime(o.vib, on + 0.25, 0.15);
      if (gap) eg.gain.setTargetAtTime(0, off - 0.03, 0.04);
      end = off;
    }
    os.push(vib); for (j = 0; j < os.length; j++) C.play(v, os[j], t0 - 0.05, end + 0.5);
    C.commit(v, 2);
  }
  function tune(P, t) {                                              // the wedding tune: fragments on Day 4, whole and doubled at the wedding
    var m = P.m, name = m.cycle ? m.tunes[P.ti++ % m.tunes.length] : pick(m.tunes), T0 = TUNES[name], sx = P.sx, k = P.base.key + 12, last = T0[T0.length - 1];
    band(P, t, T0.map(function (n) { return [t + n[0] * sx + rnd(-0.006, 0.006), n[1] * sx * 0.96, k + n[2]]; }), { amp: m.choir ? 0.09 : 0.07, lp: m.lp + 600, wet: 0.35, vib: 16, choir: m.choir });
    var bars = Math.ceil((last[0] + last[1]) / 16);
    return m.cycle ? bars + (name === 'b' || name === 'd' ? 2 : 0) : bars + 2 + (Math.random() * 5 | 0);
  }
  function nightReed(P, t) {                                         // a few slow reed notes falling through the scale, in a lot of air
    var sc = P.base.scale, idx = 4 + (Math.random() * 3 | 0), n = 2 + (Math.random() * 2 | 0), tt = t + pick([0, 4]) * P.sx, notes = [];
    for (var i = 0; i < n; i++) { var d = pick([8, 10, 12]) * P.sx; notes.push([tt, d, P.base.key + 12 + sc[idx % sc.length] + 12 * Math.floor(idx / sc.length)]); tt += d; idx -= pick([1, 1, 2]); }
    band(P, t, notes, { amp: 0.05, lp: 1300, wet: 0.8, vib: 9 });
    return Math.ceil((tt - t) / (16 * P.sx)) + 3 + (Math.random() * 4 | 0);
  }

  // ---------- generative player: a look-ahead sequencer on ctx.currentTime
  function barStart(P, t) {
    var m = P.m, b = P.base, set = CH[b.ch];
    if (P.left <= 0) {
      P.ci = m.hold || P.ci < 0 ? 0 : pick(set.next[P.ci]);
      var bars = m.bars * (!m.hold && Math.random() < 0.25 ? 2 : 1);
      reed(P, t, set.v[P.ci].map(function (x) { return b.key + x; }), bars * 16 * P.sx + 0.08);
      P.left = bars;
    }
    P.left--; P.bar++;
    P.pat = m.drum ? (m.kit === 'theka' && (m.intro && !P.bar || P.bar % 4 === 0 && Math.random() < 0.5) ? KIT.fill : pick(KIT[m.kit])) : null;
    if (m.lead && --P.rest <= 0 && Math.random() < m.lead) P.rest = m.voice === 'band' ? tune(P, t) : m.voice === 'night' ? nightReed(P, t) : phrase(P, t) + 1 + (Math.random() * 3 | 0);
    if (m.birds && Math.random() < m.birds) bird({ birds: P.g }, t + rnd(0, 16 * P.sx));
  }
  function step(P, t, s) {
    if (s === 0) barStart(P, t);
    if (P.m.drone && s % (P.m.dEvery || 4) === 0) tanpura(P, t + rnd(0, 0.02), P.base.key + (P.base.tan || [-5, 0, 0, -12])[s / 4], 0.16 * P.m.drone);
    if (P.m.thump && s % 4 === 0) pthump(P, t, s === 0 ? 1 : s === 8 ? 0.8 : 0.62);
    if (!P.pat) return;
    for (var i = 0; i < P.pat.length; i++) if (P.pat[i][0] === s) drum(P, t + (s % 2 ? 0.12 * P.sx : 0) + rnd(-0.005, 0.005), P.pat[i][1], P.pat[i][2] * C.vary(1, 0.1));
    if (P.m.kit === 'theka' && s % 2 && Math.random() < 0.08) drum(P, t + 0.12 * P.sx, 'ti', 0.25);   // ghost notes
  }
  function seq(t, h) {
    for (var i = players.length - 1; i >= 0; i--) {
      var P = players[i];
      if (P.next < t - 0.05) while (P.next < t) { P.next += P.sx; P.s = (P.s + 1) % 16; }   // after a stall: skip, never burst (the grid holds)
      while (P.next < h && P.next < P.end) { if (C.vol.music > 0.001) step(P, P.next, P.s); P.next += P.sx; P.s = (P.s + 1) % 16; }
      if (P.next >= P.end) players.splice(i, 1);
    }
    if (!players.length) C.removeTask(seq);
  }
  function fade(P, t) {
    C.hold(P.g.gain, t); P.g.gain.linearRampToValueAtTime(0, t + 1.5); P.end = Math.min(P.end, t + 1.5);
    C.after(t + 1.7, function () { try { P.lfo.stop(); } catch (e) {} try { P.g.disconnect(); P.pad.disconnect(); P.drum.disconnect(); } catch (e) {} });
  }
  C.music = function (mood) {
    if (!MOODS[mood]) mood = null;
    if ((cur && cur.name) === mood || !C.ctx) return;
    var t = C.now(), m = MOODS[mood];
    if (cur) fade(cur, t);
    cur = null;
    if (!m) return;
    waves();
    var base = m.hold ? (lastBase || MOODS.day1) : m, P = { name: mood, m: m, base: base, g: G(0), pad: G(m.pad), drum: G(0.9 * (m.drum || 0)), next: t + 0.1, s: 0, bar: -1, ci: -1, left: 0, rest: 2, ti: 0, end: Infinity };
    P.t0 = P.next; P.sx = 60 / (m.bpm || base.bpm || 84) / 4;          // step 0 (at t0) is a beat, and every 4th step after it
    if (!m.hold) lastBase = m;
    P.g.connect(C.musBus); C.wire(P.pad, P.g); P.drum.connect(P.g);
    P.g.gain.setValueAtTime(0, t); P.g.gain.linearRampToValueAtTime(m.gain || base.gain || 1, t + 1.5);
    P.lfo = C.O('sine', 0.21); var lg = G(0.12); C.wire(P.lfo, lg); lg.connect(P.pad.gain); P.lfo.start(t);   // bellows
    C.setKey(base.key, base.scale);
    players.push(P); cur = P; C.addTask(seq); seq(t, t + 0.25);
  };

  C.beat = function () {                                             // { period, phase } of the quarter-note beat as heard now; null if no pulse
    var P = cur, ctx = C.ctx; if (!P || !P.m.drum || !ctx || ctx.state !== 'running' || C.vol.music <= 0.001) return null;   // no pulse, no beat
    var tc = ctx.currentTime, h = tc - (ctx.outputLatency || 0) - (ctx.baseLatency || 0);
    if (ctx.getOutputTimestamp && window.performance) {               // the frame at the speaker now, interpolated from the last render
      var ts = ctx.getOutputTimestamp(), e = ts && ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0 && e === e && isFinite(e)) h = e;
    }
    h = Math.max(tc - 0.6, Math.min(tc, h));
    var per = 4 * P.sx, x = (h - P.t0) / per;
    return { period: per, phase: x - Math.floor(x) };
  };

  // ---------- ambiences: looped beds + generative events, all on the ambience bus
  function bed(A, name, rate, chain, gain) {
    var v = A.bv, s = C.vs(v, name, rate, true), g = C.N(v, G(gain)), x = s;
    for (var i = 0; i < chain.length; i++) { C.N(v, chain[i]); x.connect(chain[i]); x = chain[i]; }
    C.wire(x, g, v.g); C.play(v, s, A.t0, null, rnd(0, 1.5));
    return g;
  }
  function air(A, g, f) { var w = bed(A, 'pink', 1, [C.F('lowpass', f || 600, 0.5), C.F('highpass', 90, 0.7)], g), l = C.vo(A.bv, 'sine', 0.07), lg = C.N(A.bv, G(g * 0.4)); C.wire(l, lg); lg.connect(w.gain); C.play(A.bv, l, A.t0); }
  function ev(A, a, b, fn, first) { A.ev.push({ next: A.t0 + (first == null ? rnd(a, b) : first), a: a, b: b, fn: fn }); }
  function bird(A, t) {
    var sp = Math.random(), pan = rnd(-0.8, 0.8), v = C.Voice(A.birds, 'bird', 0.5, pan), i, n, f, tt, o, e;
    if (sp < 0.5) {                                                  // sparrow-ish chirps
      n = 2 + (Math.random() * 4 | 0); f = rnd(3000, 4200);
      for (i = 0; i < n; i++) { tt = t + i * rnd(0.07, 0.12); o = C.vo(v, 'sine', f); e = C.N(v, G(0)); o.frequency.setValueAtTime(f * rnd(1, 1.15), tt); o.frequency.exponentialRampToValueAtTime(f * rnd(0.7, 0.85), tt + 0.05); C.wire(o, e, v.g); C.env(e.gain, tt, 0.006, 0.05, 0.018); C.play(v, o, tt, tt + 0.15); }
    } else if (sp < 0.8) {                                           // a whistled motif (bulbul-ish)
      n = 3 + (Math.random() * 2 | 0); f = rnd(1800, 2600); o = C.vo(v, 'sine', f); e = C.N(v, G(0)); C.wire(o, e, v.g); tt = t;
      o.frequency.setValueAtTime(f, t);
      for (i = 0; i < n; i++) { o.frequency.setTargetAtTime(f * pick([1, 1.12, 1.26, 1.33, 0.9]), tt, 0.015); e.gain.setTargetAtTime(0.04, tt, 0.01); e.gain.setTargetAtTime(0, tt + rnd(0.08, 0.15), 0.02); tt += rnd(0.14, 0.22); }
      C.play(v, o, t, tt + 0.2);
    } else {                                                         // a dove's soft coo
      n = 3 + (Math.random() * 2 | 0); f = rnd(470, 560); o = C.vo(v, 'triangle', f); var lf = C.N(v, C.F('lowpass', 900, 0.7)); e = C.N(v, G(0)); C.wire(o, lf, e, v.g); tt = t;
      o.frequency.setValueAtTime(f, t);
      for (i = 0; i < n; i++) { var d = i === n - 2 ? 0.38 : 0.16; o.frequency.setTargetAtTime(f * (i === n - 2 ? 1.06 : 1), tt, 0.02); e.gain.setTargetAtTime(0.07, tt, 0.035); e.gain.setTargetAtTime(0, tt + d, 0.04); tt += d + 0.1; }
      C.play(v, o, t, tt + 0.3);
    }
    C.commit(v, 5);
  }
  function far(A, t) {                                               // another workshop's print: two strikes, then a pause
    if (A.th-- <= 0) { A.th = 3 + (Math.random() * 8 | 0); A.thPan = rnd(-0.9, 0.9); A.thF = rnd(70, 95); return rnd(6, 16); }
    for (var i = 0; i < 2; i++) {
      var tt = t + i * rnd(0.3, 0.4), v = C.Voice(A.g, 'far', 0.9, A.thPan), lf = C.N(v, C.F('lowpass', 700, 0.7)), o = C.vo(v, 'sine', A.thF * 1.6), g = C.N(v, G(0));
      lf.connect(v.g); o.frequency.setValueAtTime(A.thF * 1.6, tt); o.frequency.exponentialRampToValueAtTime(A.thF, tt + 0.03);
      C.wire(o, g, lf); C.env(g.gain, tt, 0.003, 0.2 * A.thV, 0.07); C.play(v, o, tt, tt + 0.5);
      C.modes(v, tt, A.thF * 8, [[1, 1, 0.02]], 0.06 * A.thV, lf); C.commit(v, 4);
    }
    return rnd(2, 2.8);
  }
  function bike(A, t) {                                              // a far motorbike passing on the lane
    var d = rnd(5, 7), pn = C.P(0), v = C.Voice(pn, 'bike', 0.3), f = rnd(30, 36), dir = Math.random() < 0.5 ? 1 : -1, i;
    C.N(v, pn); pn.connect(A.g); if (pn.pan) { pn.pan.setValueAtTime(-0.8 * dir, t); pn.pan.linearRampToValueAtTime(0.8 * dir, t + d); }
    var lf = C.N(v, C.F('lowpass', 420, 0.8)), g = C.N(v, G(0)); C.wire(lf, g, v.g);
    for (i = 0; i < 2; i++) {
      var o = C.vo(v, 'sawtooth', f * (i + 1)), p = o.frequency;
      p.setValueAtTime(f * (i + 1), t); p.linearRampToValueAtTime(f * 1.35 * (i + 1), t + d * 0.35); p.linearRampToValueAtTime(f * 1.2 * (i + 1), t + d * 0.42);
      p.linearRampToValueAtTime(f * 1.5 * (i + 1), t + d * 0.55); p.linearRampToValueAtTime(f * 1.25 * (i + 1), t + d);
      o.connect(lf); C.play(v, o, t, t + d);
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + d * 0.5); g.gain.linearRampToValueAtTime(0, t + d);
    C.commit(v, 1);
    return null;
  }
  function plop(A, t) { var v = C.Voice(A.g, 'plop', 0.5, rnd(-0.6, 0.6)); C.pop(v, t, rnd(300, 500), rnd(700, 1100), rnd(0.03, 0.05), 0.06); C.commit(v, 3); }
  var AMB = {
    courtyard: function (A) { air(A, 0.22, 650); ev(A, 2.5, 7, bird, 0.6); ev(A, 0, 0, far, 1.5); ev(A, 25, 50, bike, rnd(8, 20)); },
    workshop: function (A) { air(A, 0.14, 450); bed(A, 'brown', 0.8, [C.F('lowpass', 200, 0.7)], 0.22); A.birds.disconnect(); C.wire(A.birds, C.N(A.bv, C.F('lowpass', 1800, 0.7)), A.g); ev(A, 4, 10, bird); A.thV = 1.3; ev(A, 0, 0, far, 1); },
    bhatti: function (A) {
      bed(A, 'fire', 1, [C.F('lowpass', 4000, 0.5)], 0.32); bed(A, 'brown', 0.6, [C.F('lowpass', 150, 0.7)], 0.28); air(A, 0.1, 500);
      var cr = bed(A, 'crickets', 1, [C.F('highpass', 3000, 0.7)], 0.14); cr.gain.setTargetAtTime(0, A.t0 + 6, 14);          // night fades...
      ev(A, 3, 9, function (A, t) { if (Math.random() < Math.min(1, (t - A.t0) / 40)) bird(A, t); }, 8);                     // ...first birds arrive
    },
    vat: function (A) {
      air(A, 0.2, 700); var w = bed(A, 'water', 0.4, [C.F('lowpass', 520, 0.7)], 0.22), l = C.vo(A.bv, 'sine', 0.23), lg = C.N(A.bv, G(0.12));
      C.wire(l, lg); lg.connect(w.gain); C.play(A.bv, l, A.t0); ev(A, 3, 8, plop); ev(A, 5, 13, bird); A.thV = 0.6; ev(A, 0, 0, far, 6);
    },
    wash: function (A) { air(A, 0.18, 700); bed(A, 'water', 1, [C.F('bandpass', 1400, 0.4)], 0.13); bed(A, 'water', 0.6, [C.F('lowpass', 700, 0.6)], 0.12); ev(A, 4, 10, bird); }
  };
  function ambTask(t, h) {
    var A = amb; if (!A) return;
    for (var i = 0; i < A.ev.length; i++) {
      var e = A.ev[i];
      if (e.next < t - 1) e.next = t + rnd(0.2, 1);
      while (e.next < h) { var r = C.vol.sfx > 0.001 ? e.fn(A, e.next) : null; e.next += r != null ? r : rnd(e.a, e.b); }
    }
  }
  C.ambience = function (name) {
    if (!AMB[name]) name = null;
    if ((amb && amb.name) === name || !C.ctx) return;
    var t = C.now(), old = amb;
    if (old) { C.hold(old.g.gain, t); old.g.gain.linearRampToValueAtTime(0, t + 1.5); C.kill(old.bv, t + 1.5, 0.05); C.after(t + 2.5, function () { try { old.g.disconnect(); } catch (e) {} }); }
    amb = null;
    if (!name) return C.removeTask(ambTask);
    var A = amb = { name: name, g: G(0), birds: G(1), ev: [], t0: t, th: 0, thV: 1 };
    A.bv = C.Voice(A.g, 'ambbed', 0); C.commit(A.bv, 3); A.g.connect(C.ambBus); A.birds.connect(A.g);
    A.g.gain.setValueAtTime(0, t); A.g.gain.linearRampToValueAtTime(1, t + 1.5);
    AMB[name](A);
    C.addTask(ambTask);
  };

  // ---------- reward cues (musical, in the current key)
  var fx = C.fx, key = C.key, deg = C.deg, bell = C.bell, swell = C.swell;
  fx.reveal = function (kind) {
    if (!C.ok()) return;
    var t = C.T(), k = key(), v, i;
    if (kind === 'print') return;                                  // the strike itself is the reward: no chime
    v = C.Voice(C.sfxOut(), 'reveal', 0.4);
    if (kind === 'red') {                                            // warm swell
      swell(v, t, [k - 12, k - 5, k, k + deg(2), k + deg(4)], 0.26, 0.9, 0.8, 0.6, 250, 2400);
      C.burst(v, t, 'brown', 'lowpass', 400, 0.7, 0.4, 0.5, 0.3);
      C.duck(0.35, 2, 0.5);
    } else if (kind === 'blue') {                                    // cool, settling
      swell(v, t, [k - 12, k + 7, k + 14, k + 12 + deg(4)], 0.24, 0.6, 0.7, 0.7, 600, 4000);
      C.duck(0.45, 1.8, 0.5);
    } else {                                                         // 'white': the dabu washes away; a held, open chord
      swell(v, t + 0.1, [k - 12, k, k + 7, k + 12 + deg(2)], 0.14, 0.7, 0.7, 0.8, 900, 3200);
      C.duck(0.45, 1.6, 0.5);
    }
    C.commit(v, 2);
  };
  fx.seal = function (i, earned) {
    if (!C.ok()) return;
    i = C.clamp(Math.round(+i || 0), 0, 2);
    var t = C.T(), k = key(), on = earned !== false, v = C.Voice(C.sfxOut(), 'seal', on ? 0.3 : 0.1), o = C.vo(v, 'sine', 120), g = C.N(v, G(0)), lf = C.N(v, C.F('lowpass', on ? 6000 : 450, 0.7));
    lf.connect(v.g);
    o.frequency.setValueAtTime(on ? 130 + 12 * i : 100, t); o.frequency.exponentialRampToValueAtTime(on ? 62 : 55, t + 0.06);
    C.wire(o, g, lf); C.env(g.gain, t, 0.002, on ? 0.55 : 0.4, 0.06); C.play(v, o, t, t + 0.5);
    C.burst(v, t, 'pink', 'bandpass', on ? 1400 : 700, 0.8, on ? 0.3 : 0.14, 0.001, 0.015, lf);           // stamp on paper
    C.burst(v, t + 0.004, 'pink', 'bandpass', 600, 1.2, 0.1, 0.003, 0.025, lf);                            // ink squish
    C.duck(0.5, 0.5, 0.3); C.commit(v, 3);
  };
  fx.cadence = function (n) {
    if (!C.ok()) return;
    n = C.clamp(Math.round(+n || 0), 0, 3);
    var t = C.T(), k = key(), v = C.Voice(C.sfxOut(), 'cadence', 0.4), lpf = 900 + 900 * n, i;
    swell(v, t, [k - 7, k - 3, k, k + 5], 0.2, 0.08, 0.32, 0.12, lpf * 0.6, lpf);                          // the turn (IV)
    swell(v, t + 0.45, [k - 12, k - 5, k, k + deg(2), k + 12], 0.24 + 0.03 * n, 0.12, 1 + 0.3 * n, 0.6, lpf * 0.6, lpf * 1.3);   // home
    C.duck(0.3, 2 + 0.3 * n, 0.6); C.commit(v, 2);
  };

  C.amb = { AMB: AMB, bed: bed, air: air, ev: ev, bird: bird, far: far };   // for js/audio-story.js
  if (C.ctx) { C.music(C.want.mood); C.ambience(C.want.amb); }      // in case unlock() ran before this file loaded
})();
