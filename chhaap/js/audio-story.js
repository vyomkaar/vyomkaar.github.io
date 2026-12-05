/* Chhaap · audio-story: the full game's story cues and ambiences, and the beat clock.
 * Load AFTER js/audio.js and js/audio-music.js; extends window.Sfx through Sfx._core. Synthesized, no samples.
 * Cues: carve(n), chips(), damp(o), rhythm(k), unroll(), overdye(). Ambiences: night, wedding, sun, dawn.
 * Sfx.beat() returns { period, phase } (phase 0 = on the beat as heard) or null. Nothing here can throw. */
(function () {
  'use strict';
  var Sfx = window.Sfx; if (!Sfx) return;
  var names = ['carve', 'chips', 'damp', 'rhythm', 'unroll', 'overdye'];
  if (!Sfx._core) { names.forEach(function (k) { Sfx[k] = function () {}; }); Sfx.beat = function () { return null; }; return; }
  var C = Sfx._core, rnd = C.rnd, mtof = C.mtof, warned = false, bufs = {}, TW = null;
  function G(v) { return C.G(v); }
  function F(t, f, q) { return C.F(t, f, q); }
  function N(v, n) { return C.N(v, n); }
  function pick(a) { return a[Math.random() * a.length | 0]; }
  function warn(e) { if (!warned) { warned = true; if (window.console) console.warn('[Sfx story]', e); } }

  // ---------- the crowd buffer (made once, one talker per timer tick so it never stalls a frame; loopable)
  var VOW = [[800, 1200], [500, 1800], [320, 2200], [520, 900], [360, 800], [650, 1700]], CROWD = 12, mur = null, seed = 22695477;
  function noise() { seed = (seed * 1664525 + 1013904223) | 0; return seed / 2147483648; }
  function talker(d, sr) {                         // one voice: a glottal saw through two vowel formants, syllables, pauses
    var n = d.length, f0 = rnd(100, 235), amp = rnd(0.25, 1), pos = Math.floor(rnd(0, 0.6) * sr), ph = 0, a0 = 0, a1 = 0, b0 = 0, b1 = 0, sh = f0 > 170 ? 1.15 : 1;
    while (pos < n) {
      for (var s = 0, syl = 3 + (Math.random() * 8 | 0); s < syl && pos < n; s++) {
        var len = Math.floor(rnd(0.1, 0.25) * sr), vw = pick(VOW), ra = Math.exp(-Math.PI * 70 / sr), rb = Math.exp(-Math.PI * 120 / sr);
        var ca = 2 * ra * Math.cos(2 * Math.PI * vw[0] * sh * rnd(0.92, 1.08) / sr), cb = 2 * rb * Math.cos(2 * Math.PI * vw[1] * sh * rnd(0.92, 1.08) / sr);
        var fa = f0 * rnd(0.9, 1.12) / sr, df = fa * (rnd(0.85, 1.05) - 1) / len, dw = Math.PI / len, k2 = 2 * Math.cos(dw), e0 = 0, e1 = -Math.sin(dw), f = fa;
        for (var j = 0; j < len && pos + j < n; j++) {
          var e = k2 * e0 - e1; e1 = e0; e0 = e;                 // sin(pi * j / len) by recurrence
          ph += f; f += df; if (ph >= 1) ph -= 1;
          var src = ph * 2 - 1 + noise() * 0.2;
          var y1 = (1 - ra) * src + ca * a0 - ra * ra * a1; a1 = a0; a0 = y1;
          var y2 = (1 - rb) * src + cb * b0 - rb * rb * b1; b1 = b0; b0 = y2;
          d[pos + j] += (y1 + 0.6 * y2) * e * amp;
        }
        pos += len + Math.floor(rnd(0, 0.05) * sr);
      }
      pos += Math.floor(rnd(0.3, 1.5) * sr);
    }
  }
  function crowd(sync) {                           // the crowd buffer: null until built (sync = finish now)
    if (mur && mur.b) return mur.b;
    var ctx = C.ctx, sr = ctx.sampleRate, n = sr * 4 | 0, L = sr * 0.05 | 0, i;
    if (!mur) mur = { d: new Float32Array(n + L), k: 0 };
    do { if (mur.k < CROWD) { talker(mur.d, sr); mur.k++; } } while (sync && mur.k < CROWD);
    if (mur.k < CROWD) return null;
    var d = mur.d, pk = 0, b = ctx.createBuffer(1, n, sr), c = b.getChannelData(0);
    for (i = 0; i < L; i++) { var a = i / L; d[i] = d[i] * a + d[n + i] * (1 - a); }
    for (i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    for (i = 0; i < n; i++) c[i] = d[i] * (pk > 0 ? 0.9 / pk : 1);
    mur.b = b; mur.d = null;
    return b;
  }
  function prewarm() {
    if (!C.ctx) return; C.removeTask(prewarm);
    (function tick() { setTimeout(function () { try { if (!crowd(false)) tick(); } catch (e) { warn(e); } }, mur ? 40 : 2500); })();
  }
  C.addTask(prewarm);
  function tanWave() {
    if (TW) return TW;
    var n = 24, re = new Float32Array(n), im = new Float32Array(n); for (var k = 1; k < n; k++) im[k] = Math.pow(k, -0.85);
    return (TW = C.ctx.createPeriodicWave(re, im));
  }

  // ---------- ambiences
  var M = C.amb; if (M) (function () {
    var AMB = M.AMB, bed = M.bed, air = M.air, ev = M.ev, bird = M.bird, far = M.far;
    function sbed(A, b, rate, chain, gain, off) {   // like bed(), for our own buffers
      var v = A.bv, s = C.S(b, true), g = N(v, G(gain)), x = s, i; s.playbackRate.value = rate; v.srcs.push(s);
      for (i = 0; i < chain.length; i++) { N(v, chain[i]); x.connect(chain[i]); x = chain[i]; }
      C.wire(x, g, v.g); C.play(v, s, A.t0, null, off || 0);
      return g;
    }
    function gusts(A, g, depth) { [0.05, 0.13].forEach(function (f, i) { var l = C.vo(A.bv, 'sine', f * rnd(0.85, 1.15)), lg = N(A.bv, G(depth / (i + 1))); C.wire(l, lg); lg.connect(g.gain); C.play(A.bv, l, A.t0); }); }
    function thud(A, t, amp, pan) {                  // a far block strike, in the music's key
      var f = mtof(C.low(C.key())), v = C.Voice(A.g, 'far', 0.9, pan), lf = N(v, F('lowpass', 600, 0.7)), o = C.vo(v, 'sine', f * 1.6), g = N(v, G(0));
      lf.connect(v.g); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      C.wire(o, g, lf); C.env(g.gain, t, 0.003, 0.22 * amp, 0.07); C.play(v, o, t, t + 0.5);
      C.modes(v, t, f * 8, [[1, 1, 0.02]], 0.06 * amp, lf); C.burst(v, t, 'pink', 'lowpass', 300, 0.7, 0.14 * amp, 0.003, 0.03, lf); C.commit(v, 4);
    }
    function lone(A, t) { thud(A, t, 0.9, A.lp); if (Math.random() < 0.85) thud(A, t + rnd(2.4, 3.6), 0.85, A.lp); }   // thump ... pause ... thump
    function bark(v, t, f, a, dst) {
      var o = C.vo(v, 'sawtooth', f), b = N(v, F('bandpass', f * 2.2, 1.4)), g = N(v, G(0));
      o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * 0.75, t + 0.12);
      C.wire(o, b, g, dst); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.012); g.gain.setTargetAtTime(0, t + 0.045, 0.035); C.play(v, o, t, t + 0.35);
      C.burst(v, t, 'pink', 'bandpass', 900, 1, a * 0.6, 0.004, 0.03, dst);
    }
    function dog(A, t, answer) {                     // a distant dog, sometimes answered by a farther one
      var v = C.Voice(A.g, 'dog', 0.9, rnd(-0.9, 0.9)), lf = N(v, F('lowpass', answer ? 650 : 900, 0.7)), n = 1 + (Math.random() * 3 | 0), f = rnd(280, 420), a = answer ? 0.06 : 0.11;
      lf.connect(v.g);
      for (var i = 0, tt = t; i < n; i++, tt += rnd(0.28, 0.45)) bark(v, tt, f * rnd(0.96, 1.04), a * rnd(0.8, 1), lf);
      C.commit(v, 2);
      if (!answer && Math.random() < 0.4) dog(A, t + rnd(1.6, 3), true);
      return null;
    }
    function laugh(A, t, second) {                   // distant laughter: a few falling voiced 'ha's
      var v = C.Voice(A.g, 'laugh', 0.7, rnd(-0.8, 0.8)), n = 4 + (Math.random() * 4 | 0), f0 = rnd(190, 300), lf = N(v, F('lowpass', 1300, 0.7));
      var o = C.vo(v, 'sawtooth', f0), b = N(v, F('bandpass', rnd(700, 900), 2)), g = N(v, G(0)), tt = t, a = rnd(0.07, 0.12), i;
      C.wire(o, b, g, lf, v.g);
      for (i = 0; i < n; i++) {
        var f = f0 * (1 - i * 0.04);
        o.frequency.setValueAtTime(f * 1.08, tt); o.frequency.exponentialRampToValueAtTime(f, tt + 0.08);
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(a * (1 - i * 0.1), tt + 0.015); g.gain.setTargetAtTime(0, tt + 0.05, 0.03);
        C.burst(v, tt, 'white', 'bandpass', 1600, 1, a * 0.25, 0.005, 0.03, lf);
        tt += rnd(0.15, 0.2);
      }
      C.play(v, o, t, tt + 0.2); C.commit(v, 3);
      if (!second && Math.random() < 0.4) laugh(A, t + rnd(0.2, 0.6), true);
      return null;
    }
    function farBand(A, t) {                         // a band passing a few lanes away: dhol and a reed drone, swelling in and out
      var d = rnd(9, 14), k = C.key(), bt = 60 / 104 / 2, pat = [1, 0, 0.6, 1, 0, 0.6, 1, 0.5], v = C.Voice(A.g, 'farband', 0.6, rnd(-0.7, 0.7)), g = N(v, G(0)), lf = N(v, F('lowpass', 450, 0.7)), i;
      C.wire(g, lf, v.g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + d * 0.4); g.gain.linearRampToValueAtTime(0, t + d);
      for (i = 0; i * bt < d; i++) {
        var a = pat[i % 8], tt = t + i * bt; if (!a) continue;
        var o = C.vo(v, 'sine', 120), og = N(v, G(0)); o.frequency.setValueAtTime(120, tt); o.frequency.exponentialRampToValueAtTime(68, tt + 0.04);
        C.wire(o, og, g); C.env(og.gain, tt, 0.003, 0.3 * a, 0.08); C.play(v, o, tt, tt + 0.5);
      }
      [k - 12, k - 5].forEach(function (m) { var r = C.vo(v, 'sawtooth', mtof(m)), rg = N(v, G(0.025)); C.wire(r, rg, g); C.play(v, r, t, t + d); });
      C.commit(v, 1);
      return d + rnd(30, 60);
    }
    function flap(A, t) {                            // cloth on a line, lifting in the wind
      var v = C.Voice(A.g, 'flap', 0.15, rnd(-0.6, 0.6)), n = 2 + (Math.random() * 4 | 0);
      for (var i = 0, tt = t; i < n; i++, tt += rnd(0.09, 0.16)) { C.burst(v, tt, 'pink', 'bandpass', rnd(700, 1300), 0.8, rnd(0.06, 0.12), 0.006, 0.025); C.modes(v, tt, rnd(90, 140), [[1, 1, 0.03]], 0.04); }
      C.commit(v, 3);
      return null;
    }
    function kite(A, t) {                            // a black kite high over the drying ground: a falling whistle, then a quaver
      var v = C.Voice(A.birds, 'kite', 0.6, rnd(-0.7, 0.7)), o = C.vo(v, 'sine', 2700), g = N(v, G(0)), l = C.vo(v, 'sine', rnd(10, 12)), lg = N(v, G(0));
      C.wire(o, g, v.g); C.wire(l, lg); lg.connect(o.frequency);
      o.frequency.setValueAtTime(2700, t); o.frequency.exponentialRampToValueAtTime(2100, t + 0.5); o.frequency.linearRampToValueAtTime(1800, t + 1.3);
      lg.gain.setValueAtTime(0, t + 0.45); lg.gain.linearRampToValueAtTime(110, t + 0.6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.06); g.gain.setTargetAtTime(0, t + 1.2, 0.08);
      C.play(v, o, t, t + 1.8); C.play(v, l, t, t + 1.8); C.commit(v, 1);
      return null;
    }
    function farBirds(A) { A.birds.disconnect(); A.birds.gain.value = 0.6; C.wire(A.birds, N(A.bv, F('lowpass', 2600, 0.7)), A.g); }
    AMB.night = function (A) {
      air(A, 0.09, 380);
      bed(A, 'crickets', 1, [F('highpass', 3000, 0.7)], 0.2);
      bed(A, 'crickets', 0.83, [F('highpass', 2800, 0.7), F('lowpass', 4600, 0.7)], 0.08);
      A.lp = rnd(-0.5, 0.5); ev(A, 14, 32, lone, rnd(4, 9)); ev(A, 18, 45, dog, rnd(6, 14));
    };
    AMB.wedding = function (A) {
      var b = crowd(true); air(A, 0.07, 500);
      sbed(A, b, 1, [F('highpass', 160, 0.7), F('lowpass', 2000, 0.6)], 0.22, rnd(0, 3));
      sbed(A, b, 0.91, [F('highpass', 140, 0.7), F('lowpass', 1300, 0.6)], 0.16, rnd(0, 3));
      ev(A, 6, 16, laugh, 3); ev(A, 0, 0, farBand, rnd(12, 25));
    };
    AMB.sun = function (A) {
      var w = bed(A, 'pink', 1, [F('bandpass', 450, 0.6), F('lowpass', 1400, 0.5)], 0.16); gusts(A, w, 0.1);
      air(A, 0.08, 900); farBirds(A);
      ev(A, 2.5, 7, flap, 1.5); ev(A, 5, 14, bird); ev(A, 30, 70, kite, rnd(8, 20)); A.thV = 0.5; ev(A, 0, 0, far, 8);
    };
    if (!AMB.dawn) AMB.dawn = function (A) {        // 4:30 a.m.: fire, the night's crickets going, first birds, other workshops waking
      bed(A, 'fire', 1, [F('lowpass', 3500, 0.5)], 0.24); bed(A, 'brown', 0.6, [F('lowpass', 150, 0.7)], 0.22); air(A, 0.1, 450);
      var cr = bed(A, 'crickets', 1, [F('highpass', 3000, 0.7)], 0.18); cr.gain.setTargetAtTime(0, A.t0 + 8, 18);
      ev(A, 3, 9, function (A, t) { if (Math.random() < Math.min(1, (t - A.t0) / 60)) bird(A, t); }, 10);
      A.thV = 0.5; ev(A, 0, 0, function (A, t) { return t - A.t0 < 40 ? rnd(5, 10) : far(A, t); }, 10);
    };
  })();

  // ---------- story cues
  var T = C.T;
  function carve(n) {                                // one chisel stroke (n = cells cut so far, 1..~40): mallet tap, steel bite, a chip
    if (!C.ok()) return;
    n = +n > 1 ? C.clamp(n / 40, 0, 1) : C.clamp(n == null ? 0.5 : n, 0, 1);   // also takes 0..1 progress
    var t = T(), v = C.Voice(C.sfxOut(), 'carve', 0.07, rnd(-0.15, 0.15)), tb = t + rnd(0.006, 0.012), bf = (3200 - 1000 * n) * C.vary(1, 0.06);
    C.modes(v, t, C.vary(520, 0.04), [[1, 1, 0.025], [2.63, 0.35, 0.012], [4.1, 0.15, 0.006]], 0.2);       // mallet on the handle
    C.burst(v, t, 'pink', 'lowpass', 700, 0.7, 0.18, 0.001, 0.012);
    var b = C.burst(v, tb, 'white', 'bandpass', bf, 1.4, 0.16, 0.002, 0.018);                              // the edge biting (deeper cut, darker)
    b.frequency.setValueAtTime(bf * 1.15, tb); b.frequency.exponentialRampToValueAtTime(bf * 0.8, tb + 0.05);
    C.modes(v, tb, C.vary(1900 + 300 * (1 - n), 0.06), [[1, 1, 0.008], [1.47, 0.4, 0.005]], 0.045);
    if (Math.random() < 0.8) { var tc = tb + rnd(0.03, 0.07); C.modes(v, tc, rnd(2600, 4200), [[1, 1, 0.004]], rnd(0.03, 0.06)); C.burst(v, tc, 'white', 'highpass', 4000, 0.7, 0.03, 0.0005, 0.003); }
    C.commit(v, 4);
  }
  function chips() {                                 // chips scattering off the block onto the bench
    if (!C.ok()) return;
    var t = T(), v = C.Voice(C.sfxOut(), 'chips', 0.05), n = 6 + (Math.random() * 7 | 0);
    for (var i = 0; i < n; i++) {
      var tt = t + Math.pow(Math.random(), 1.6) * 0.4;
      C.modes(v, tt, rnd(2200, 5200), [[1, 1, rnd(0.002, 0.005)]], rnd(0.025, 0.08));
      if (i % 3 === 0) C.burst(v, tt, 'white', 'highpass', 3500, 0.7, 0.02, 0.0005, 0.002);
    }
    C.burst(v, t, 'pink', 'bandpass', 2500, 0.6, 0.06, 0.05, 0.08);
    C.commit(v, 2);
  }
  function damp(o) {                                 // a print struck onto still-wet cloth: softer, wetter, and it spreads
    if (!C.ok()) return;
    o = o || {};
    var c = o.centre == null ? 1 : C.clamp(o.centre, 0, 1), nn = C.clamp(Math.round(+o.n || 1), 1, 4), root = C.low(C.key()), bm = root + C.deg([0, 3, 4, 5][nn - 1]);
    if (bm > 52) bm -= 12;
    var t = T(), f = mtof(bm) * C.vary(1, 0.002), v = C.Voice(C.sfxOut(), 'strike', 0.1), body = (0.4 + 0.6 * c) * C.vary(1, 0.06);
    var b = C.vo(v, 'sine', f * 1.5), bg = N(v, G(0)), lp = N(v, F('lowpass', 1500, 0.6)); lp.connect(v.g);
    b.frequency.setValueAtTime(f * 1.5, t); b.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    C.wire(b, bg, v.g); C.env(bg.gain, t, 0.004, 0.4 * body, 0.09); C.play(v, b, t, t + 0.7);
    C.modes(v, t, mtof(root + 36), [[1, 1, 0.02], [1.5, 0.3, 0.012]], 0.1 * body, lp);                     // knock, half swallowed
    C.burst(v, t, 'pink', 'lowpass', 300, 0.7, 0.5 * body, 0.004, 0.04);                                 // wet cloth takes the air
    C.burst(v, t + 0.002, 'pink', 'bandpass', 650, 1, 0.3 * body, 0.003, 0.04);                          // slap
    var sp = C.burst(v, t + 0.02, 'pink', 'lowpass', 400, 0.8, 0.12, 0.05, 0.12);                        // the bleed spreading
    sp.frequency.setValueAtTime(400, t + 0.02); sp.frequency.exponentialRampToValueAtTime(1400, t + 0.3);
    for (var i = 0; i < 3; i++) C.pop(v, t + rnd(0.02, 0.12), rnd(280, 420), rnd(650, 900), rnd(0.02, 0.035), rnd(0.03, 0.05));
    C.duck(0.45, 0.1, 0.08); C.commit(v, 4);
  }
  function rhythm(k) {                               // a strike on the beat: the drone strings answer in sympathy, a soft membrane under it
    if (!C.ok()) return;
    k = C.clamp(Math.round(+k || 1), 1, 8);
    var w = (k - 1) / 7, t = T() + 0.004, r = C.key(), notes = [r - 12, r], v = C.Voice(C.sfxOut(), 'rhythm', 0.35 + 0.2 * w), lp = N(v, F('lowpass', 700 + 700 * w, 0.6)), i;
    if (k >= 3) notes.push(r - 5); if (k >= 6) notes.push(r + 12);
    lp.connect(v.g);
    for (i = 0; i < notes.length; i++) {
      var f = mtof(notes[i]), o = C.vo(v, 'sine', f), g = N(v, G(0)), bp = N(v, F('bandpass', f * 2.5, 5)), gb = N(v, G(1.2)), dec = 0.35 + 0.25 * w;
      o.setPeriodicWave(tanWave()); C.wire(o, g, lp); C.wire(o, bp, gb, g);
      bp.frequency.setValueAtTime(f * 2.5, t); bp.frequency.exponentialRampToValueAtTime(Math.min(f * 9, 8000), t + 1.1);   // jawari bloom
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((0.03 + 0.022 * w) / (1 + i * 0.4), t + 0.025); g.gain.setTargetAtTime(0, t + 0.025, dec);
      C.play(v, o, t, t + dec * 7 + 0.1);
    }
    C.modes(v, t, mtof(r + 12), [[1, 1, 0.08], [1.59, 0.4, 0.05], [2.14, 0.25, 0.03]], 0.02 + 0.03 * w, lp);  // second membrane
    C.commit(v, 3);
  }
  function unroll() {                                // a long cloth rolled out along the table: the roll turning, the swish, the end falling flat
    if (!C.ok()) return;
    var t = T(), v = C.Voice(C.sfxOut(), 'unroll', 0.08), tt = t, gap = 0.22, i, n = 7;
    var sw = C.vs(v, 'pink', 1, true), bp = N(v, F('bandpass', 1100, 0.7)), sg = N(v, G(0));
    C.wire(sw, bp, sg, v.g); bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(2200, t + 1.2);
    sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(0.12, t + 0.15); sg.gain.setTargetAtTime(0, t + 1.05, 0.08); C.play(v, sw, t, t + 1.8, rnd(0, 1.5));
    for (i = 0; i < n; i++) {
      var a = 1 - i / (n + 2);
      C.modes(v, tt, C.vary(110 - 20 * a, 0.05), [[1, 1, 0.04]], 0.16 * a);
      C.burst(v, tt, 'pink', 'lowpass', 900, 0.7, 0.14 * a, 0.006, 0.03);
      tt += gap; gap *= i < 3 ? 0.85 : 0.92;
    }
    C.burst(v, tt + 0.05, 'pink', 'lowpass', 1100, 0.7, 0.22, 0.01, 0.05);                              // the end falls flat
    C.modes(v, tt + 0.06, 90, [[1, 1, 0.05]], 0.1);
    C.commit(v, 1);
  }
  function overdye() {                               // a whole cloth slid into the indigo vat: heavier, longer, deeper than a dip
    if (!C.ok()) return;
    var t = T(), v = C.Voice(C.sfxOut(), 'overdye', 0.35), o = C.vo(v, 'sine', 180), g = N(v, G(0)), i;
    C.burst(v, t, 'white', 'bandpass', 1400, 0.6, 0.22, 0.006, 0.09);                                   // the first fold breaks the surface
    C.burst(v, t + 0.26, 'white', 'bandpass', 1100, 0.6, 0.14, 0.01, 0.08);                             // and the next
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.45);
    C.wire(o, g, v.g); C.env(g.gain, t, 0.015, 0.5, 0.22); C.play(v, o, t, t + 1.6);                   // deep gloop
    C.burst(v, t + 0.02, 'brown', 'lowpass', 250, 0.7, 0.6, 0.1, 0.4);                                   // displaced water
    C.burst(v, t + 0.1, 'pink', 'lowpass', 600, 0.7, 0.25, 0.2, 0.35);                                   // cloth dragged under
    C.burst(v, t + 0.3, 'water', 'lowpass', 900, 0.7, 0.25, 0.2, 0.4);                                   // slosh
    for (i = 0; i < 12; i++) C.pop(v, t + rnd(0.2, 1.8), rnd(180, 520), rnd(450, 1200), rnd(0.04, 0.09), rnd(0.025, 0.06));
    C.duck(0.5, 0.6, 0.4); C.commit(v, 1);
  }

  var api = { carve: carve, chips: chips, damp: damp, rhythm: rhythm, unroll: unroll, overdye: overdye };
  names.forEach(function (k) { Sfx[k] = function (a, b) { try { api[k](a, b); } catch (e) { warn(e); } }; });
  Sfx.beat = function () { try { return C.beat ? C.beat() : null; } catch (e) { warn(e); return null; } };

  if (C.ctx && C.music && C.ambience) { C.music(C.want.mood); C.ambience(C.want.amb); }   // in case a story mood or ambience was asked for before this file loaded
})();
