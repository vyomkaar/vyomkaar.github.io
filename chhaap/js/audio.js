/* Chhaap · audio: audio core + every sound effect. Defines window.Sfx.
 * Everything is synthesized live with the Web Audio API: no samples, no files, no third-party music.
 * js/audio-music.js (load it AFTER this file) adds the generative score and the scene ambiences via Sfx._core.
 * Graph: sfx / music(duck) / ambience buses -> glue compressor -> limiter -> ceiling shaper (< -1 dBFS) -> mute -> out.
 * Every public method is a safe no-op before unlock(), while muted, at volume 0, or without Web Audio. Never throws. */
(function () {
  'use strict';
  var ctx = null, mix, out, sink, sfxBus, musBus, musDuck, ambBus, rvIn, silent;
  var vol = { sfx: 0.8, music: 0.6 }, muted = false, warned = false, offTimer = 0, pumpTimer = 0;
  var voices = [], loops = {}, tasks = [], bufs = {}, duckUntil = 0, duckDepth = 1;
  var core = { fx: {}, want: { mood: null, amb: null }, scale: [0, 2, 4, 7, 9], vol: vol, offline: false };

  function noop() {}
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function vary(x, p) { return x * (1 + (Math.random() * 2 - 1) * (p == null ? 0.05 : p)); }
  function clamp(x, a, b) { x = +x; if (x !== x) x = a; return x < a ? a : x > b ? b : x; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function now() { return ctx.currentTime; }
  function T() { return ctx.currentTime + 0.005; }        // a hair ahead, so attacks are never clipped
  function quiet(p) { if (p && p.then) p.then(noop, noop); }
  function ok() { return !!ctx && !muted && vol.sfx > 0.001 && (ctx.state === 'running' || core.offline); }

  // ---------- node helpers
  function G(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
  function F(type, f, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function O(type, f) { var o = ctx.createOscillator(); if (type) o.type = type; o.frequency.value = f; return o; }
  function S(b, loop) { var s = ctx.createBufferSource(); s.buffer = b; s.loop = !!loop; return s; }
  function P(pan) { if (!ctx.createStereoPanner) return G(1); var p = ctx.createStereoPanner(); p.pan.value = pan; return p; }
  function wire() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }
  function hold(p, t) { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { var v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); } }
  function glide(p, v, t, tc) { hold(p, t); p.setTargetAtTime(v, t, tc); }
  function env(p, t, a, peak, tc) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.setTargetAtTime(0, t + a, tc); }

  // ---------- generated buffers (made once, lazily; loopable ones are seamless)
  function fill(sec, fn, loop) {
    var sr = ctx.sampleRate, n = Math.max(1, Math.floor(sr * sec)), L = loop ? Math.floor(sr * 0.05) : 0, d = new Float32Array(n + L), i, pk = 0;
    fn(d, sr);
    for (i = 0; i < L; i++) { var a = i / L; d[i] = d[i] * a + d[n + i] * (1 - a); }
    for (i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    var b = ctx.createBuffer(1, n, sr), c = b.getChannelData(0), k = pk > 0.95 ? 0.95 / pk : 1;
    for (i = 0; i < n; i++) c[i] = d[i] * k;
    return b;
  }
  function chirps(d, sr, rate, f0a, f0b, ra, rb, da, db, ampLo) {  // many sine chirps: bubbles, babble
    var n = d.length, count = Math.floor(rate * n / sr);
    for (var c = 0; c < count; c++) {
      var p = Math.floor(Math.random() * n), f0 = rnd(f0a, f0b), f1 = f0 * rnd(ra, rb), len = Math.floor(rnd(da, db) * sr), a = rnd(ampLo, 1), ph = 0;
      for (var j = 0; j < len && p + j < n; j++) {
        var x = j / len; ph += 2 * Math.PI * (f0 + (f1 - f0) * x) / sr;
        d[p + j] += a * Math.sin(ph) * Math.min(1, j / (0.002 * sr)) * Math.exp(-4 * x);
      }
    }
  }
  function crackles(d, sr, rate, len, amp, ring) {       // sparse random-sign impulses with short decays (+ optional ring)
    var n = d.length, count = Math.floor(rate * n / sr);
    for (var c = 0; c < count; c++) {
      var p = Math.floor(Math.random() * n), a = amp * rnd(0.15, 1) * (Math.random() < 0.08 ? 2.2 : 1), L = len * rnd(0.5, 1.5), w = ring ? 2 * Math.PI * rnd(2200, 4200) / sr : 0;
      for (var j = 0; j < L * 5 && p + j < n; j++) d[p + j] += a * Math.exp(-j / L) * (Math.random() * 2 - 1) * (ring ? 0.5 + 0.5 * Math.cos(w * j) : 1);
    }
  }
  var GEN = {
    white: function () { return fill(2, function (d) { for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }, true); },
    pink: function () {
      return fill(2.5, function (d) {
        var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var i = 0; i < d.length; i++) {
          var w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.2; b6 = w * 0.115926;
        }
      }, true);
    },
    brown: function () { return fill(3, function (d) { var y = 0; for (var i = 0; i < d.length; i++) { y = (y + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = y * 3.5; } }, true); },
    peel: function () {               // sticky tearing: impulse density rising as the block lifts away
      return fill(0.5, function (d, sr) {
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.04;
        for (var t = 0; t < 0.48; t += 1 / (60 + 900 * t)) {
          var p = Math.floor((t + rnd(0, 0.003)) * sr), a = rnd(0.2, 1), L = rnd(3, 14);
          for (var j = 0; j < L * 5 && p + j < d.length; j++) d[p + j] += a * Math.exp(-j / L) * (Math.random() * 2 - 1);
        }
      });
    },
    fire: function () {               // wood fire: low roar, small ticks, bright pops, the odd big crack
      return fill(5, function (d, sr) {
        var y = 0, z = 0; for (var i = 0; i < d.length; i++) { y = (y + 0.03 * (Math.random() * 2 - 1)) / 1.03; z += (y - z) * 0.08; d[i] = z * 2.2; }
        crackles(d, sr, 26, 6, 0.35, false); crackles(d, sr, 7, 18, 0.6, true); crackles(d, sr, 0.8, 50, 0.9, true);
      }, true);
    },
    bubbles: function () { return fill(4, function (d, sr) { chirps(d, sr, 38, 140, 420, 1.5, 2.6, 0.03, 0.09, 0.2); }, true); },
    water: function () {
      return fill(3, function (d, sr) { for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.12; chirps(d, sr, 520, 600, 3400, 1.2, 1.9, 0.005, 0.025, 0.1); }, true);
    },
    patter: function () { return fill(2, function (d, sr) { for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.015; crackles(d, sr, 140, 4, 0.6, false); }, true); },
    crickets: function () {           // three crickets, each its own carrier and chirp rate
      return fill(4, function (d, sr) {
        for (var c = 0; c < 3; c++) {
          var fc = rnd(4200, 5300), per = rnd(0.45, 0.8), np = 3 + (c % 2), a = rnd(0.3, 0.7), w = 2 * Math.PI * fc / sr;
          for (var t = rnd(0, per); t < 4; t += per * rnd(0.95, 1.05)) for (var k = 0; k < np; k++) {
            var p = Math.floor((t + k * 0.026) * sr), L = Math.floor(0.015 * sr);
            for (var j = 0; j < L && p + j < d.length; j++) d[p + j] += a * Math.sin(w * (p + j)) * Math.sin(Math.PI * j / L);
          }
        }
      }, true);
    }
  };
  function buf(name) { return bufs[name] || (bufs[name] = GEN[name]()); }
  function impulse(sec) {             // warm room, darkening as it decays
    var sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr), pre = Math.floor(sr * 0.01);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), y = 0;
      for (var i = pre; i < n; i++) { var x = (i - pre) / sr; y += (0.85 - 0.7 * x / sec) * ((Math.random() * 2 - 1) - y); d[i] = 0.5 * y * Math.exp(-6.9 * x / sec) * Math.min(1, x / 0.004); }
    }
    return b;
  }
  function ceiling(c) {               // linear to 0.55c, then a tanh knee; |out| can never exceed c
    var k = 0.55 * c, a = new Float32Array(2049);
    for (var i = 0; i < 2049; i++) { var x = i / 1024 - 1, m = Math.abs(x); a[i] = (m < k ? m : k + (c - k) * Math.tanh((m - k) / (c - k))) * (x < 0 ? -1 : 1); }
    return a;
  }

  // ---------- voices: sources + private nodes behind one gain; a voice frees itself when its last source ends
  function Voice(dst, kind, wet, pan) {
    var g = G(1), v = { g: g, srcs: [], nodes: [g], kind: kind, live: 0, dead: false, dying: false }, o = g;
    if (pan) { o = P(pan); g.connect(o); v.nodes.push(o); }
    o.connect(dst);
    if (wet) { var s = G(wet); o.connect(s); s.connect(rvIn); v.nodes.push(s); }
    return v;
  }
  function N(v, n) { v.nodes.push(n); return n; }
  function vo(v, type, f) { var o = O(type, f); v.srcs.push(o); return o; }
  function vs(v, name, rate, loop) { var s = S(buf(name), loop); if (rate) s.playbackRate.value = rate; v.srcs.push(s); return s; }
  function play(v, s, t0, t1, off) {
    v.live++;
    s.onended = function () { try { s.disconnect(); } catch (e) {} if (--v.live <= 0) free(v); };
    if (off) s.start(t0, off); else s.start(t0);
    if (t1 != null) s.stop(t1);
  }
  function free(v, force) {
    if (v.dead) return; v.dead = true;
    if (force) for (var j = 0; j < v.srcs.length; j++) { try { v.srcs[j].stop(); } catch (e) {} }
    for (var i = 0; i < v.nodes.length; i++) { try { v.nodes[i].disconnect(); } catch (e) {} }
    var k = voices.indexOf(v); if (k >= 0) voices.splice(k, 1);
  }
  function kill(v, t, tc) {
    if (v.dead || v.dying) return; v.dying = true; tc = tc || 0.01; v.dieAt = t + tc * 8 + 0.01;
    glide(v.g.gain, 0, t, tc);
    for (var i = 0; i < v.srcs.length; i++) { try { v.srcs[i].stop(t + tc * 8 + 0.01); } catch (e) {} }
  }
  function commit(v, cap) {           // cap simultaneous voices per kind (oldest fades out fast) and overall
    voices.push(v);
    var n = 0, t = now(), i;
    for (i = voices.length - 1; i >= 0; i--) { var w = voices[i]; if (w.kind === v.kind && !w.dying && ++n > cap) kill(w, t, 0.006); }
    for (i = 0, n = voices.length - 44; n > 0 && i < voices.length; i++) if (voices[i].kind !== 'loop' && voices[i].kind !== 'ambbed' && !voices[i].dying) { kill(voices[i], t, 0.02); n--; }
    return v;
  }
  function after(t, fn) { var s = S(silent, true); s.connect(sink); s.onended = function () { try { s.disconnect(); } catch (e) {} fn(); }; s.start(now()); s.stop(t); }

  // ---------- sound atoms
  function modes(v, t, f, list, amp, dst, a) {           // decaying sine partials: wood, membrane, bell; list = [[ratio, gain, decay s]]
    for (var i = 0; i < list.length; i++) {
      var m = list[i], o = vo(v, 'sine', f * m[0]), g = N(v, G(0));
      wire(o, g, dst || v.g); env(g.gain, t, a || 0.0015, amp * m[1], m[2]); play(v, o, t, t + m[2] * 7 + 0.03);
    }
  }
  function burst(v, t, name, type, f, q, amp, a, tc, dst) {  // filtered noise hit
    var s = vs(v, name), b = N(v, F(type, f, q)), g = N(v, G(0)), len = a + tc * 7 + 0.02;
    wire(s, b, g, dst || v.g); env(g.gain, t, a, amp, tc);
    play(v, s, t, t + len, Math.random() * Math.max(0, s.buffer.duration - len - 0.05));
    return b;
  }
  function pop(v, t, f0, f1, d, amp, dst) {               // a bubble / suction pop: a fast sine chirp
    var o = vo(v, 'sine', f0), g = N(v, G(0));
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    wire(o, g, dst || v.g); env(g.gain, t, 0.002, amp, d * 0.45); play(v, o, t, t + d * 3 + 0.03);
  }
  function bell(v, t, f, amp, dur, ratio, index, dst) {   // 2-op FM bell with a decaying index
    var c = vo(v, 'sine', f), m = vo(v, 'sine', f * (ratio || 3.5)), mg = N(v, G(0)), g = N(v, G(0)), d = (index || 1.2) * f * (ratio || 3.5);
    wire(m, mg); mg.connect(c.frequency); wire(c, g, dst || v.g);
    mg.gain.setValueAtTime(d, t); mg.gain.setTargetAtTime(d * 0.05, t, dur * 0.12);
    env(g.gain, t, 0.003, amp, dur / 5); play(v, m, t, t + dur); play(v, c, t, t + dur);
  }
  function swell(v, t, notes, amp, att, hld, rel, lp0, lp1) {  // detuned triangle/sine chord through an opening lowpass
    var lp = N(v, F('lowpass', lp0, 0.7)), g = N(v, G(0)), end = t + att + hld + rel * 6;
    wire(lp, g, v.g); lp.frequency.setValueAtTime(lp0, t); lp.frequency.exponentialRampToValueAtTime(lp1, t + att);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + att); g.gain.setTargetAtTime(0, t + att + hld, rel);
    for (var i = 0; i < notes.length; i++) {
      var a = vo(v, 'triangle', mtof(notes[i])), b = vo(v, 'sine', mtof(notes[i])), ng = N(v, G(1.6 / notes.length / (1 + i * 0.12)));
      a.detune.value = -5; b.detune.value = 6; a.connect(ng); b.connect(ng); ng.connect(lp); play(v, a, t, end); play(v, b, t, end);
    }
    return g;
  }
  function duck(depth, hld, rel) {                         // music ducks; overlapping ducks merge (deepest, longest wins)
    if (!musDuck) return;
    var t = now(), p = musDuck.gain;
    if (t < duckUntil) depth = Math.min(depth, duckDepth);
    duckUntil = Math.max(duckUntil, t + hld); duckDepth = depth;
    hold(p, t); p.setTargetAtTime(depth, t, 0.008); p.setTargetAtTime(1, duckUntil, rel || 0.07);
  }
  function key() { var k = +Sfx.key; return k === k && k > 30 && k < 90 ? k : 55; }
  function deg(i) { var s = core.scale, n = s.length, o = Math.floor(i / n); return s[((i % n) + n) % n] + 12 * o; }
  function low(m) { while (m > 47) m -= 12; while (m < 40) m += 12; return m; }   // body register: 82–123 Hz

  // ---------- the strike: fist on a wooden block on a padded table
  function thump(t, c, amp, paste, fig, det, pan) {
    var thin = 1 - c, root = low(key()), bm = root + fig, v = Voice(sfxBus, 'strike', 0.06 + 0.08 * thin, pan);
    if (bm > 52) bm -= 12;
    var f = mtof(bm) * det * vary(1, 0.002), kf = mtof(root + 36 + fig) * det * vary(1, 0.002), wet = paste === 'dabu' ? 1 : paste === 'begar' ? 0.35 : 0.15;
    amp *= vary(1, 0.06);
    var o = vo(v, 'sine', f * 1.8), g = N(v, G(0)), body = (0.3 + 0.7 * c) * amp;        // body: drops into the note
    o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    wire(o, g, v.g); env(g.gain, t, 0.0025, 0.45 * body, 0.055 + 0.055 * c); play(v, o, t, t + 0.6);
    modes(v, t, f * 2, [[1, 1, 0.04], [3.01, 0.3, 0.02]], 0.22 * body);
    var lp = N(v, F('lowpass', 2300 + 2600 * thin, 0.6)); lp.connect(v.g);              // knock, muffled by the pad
    modes(v, t, kf, [[1, 1, 0.032], [1.5, 0.42, 0.018], [2.71, 0.22, 0.009]], (0.34 + 0.2 * thin) * amp, lp);
    burst(v, t, 'white', 'bandpass', 3000, 0.9, (0.1 + 0.12 * thin) * amp, 0.0006, 0.0035, lp);
    burst(v, t, 'pink', 'bandpass', 480, 0.9, 0.32 * amp * (0.5 + 0.5 * c), 0.002, 0.025);                 // the mid 'thock' small speakers keep
    burst(v, t, 'pink', 'lowpass', 360 + 260 * thin, 0.7, 0.5 * amp * (0.45 + 0.55 * c), 0.003, 0.03);   // the jajam swallowing air
    if (thin > 0.2) modes(v, t + rnd(0.012, 0.02), kf * 1.12, [[1, 1, 0.012], [2.3, 0.4, 0.006]], 0.1 * thin * amp, lp);  // block rocks
    burst(v, t + 0.003, 'pink', 'bandpass', 750, 1.3, 0.16 * wet * amp, 0.004, 0.03);                  // paste squish
    if (wet > 0.5) pop(v, t + rnd(0.02, 0.04), 380, 900, 0.02, 0.05 * amp);
    commit(v, 4);
  }
  function strike(o) {
    if (!ok()) return;
    o = o || {};
    var c = o.centre == null ? 1 : clamp(o.centre, 0, 1), n = clamp(Math.round(+o.n || 1), 1, 4), fig = deg([0, 3, 4, 5][n - 1]), t = T();
    duck(0.4, 0.09, 0.06);
    thump(t, c, 1, o.paste, fig, 1, 0);
    if (o.ghost) {                                       // a flam: the block slips and lands twice
      var t2 = t + rnd(0.034, 0.05), v = Voice(sfxBus, 'slip', 0);
      burst(v, t + 0.012, 'white', 'bandpass', 1900, 1.6, 0.05, 0.004, 0.008); commit(v, 2);
      thump(t2, c * 0.8, 0.62, o.paste, fig, 0.986, 0.12);
    }
  }

  // ---------- handling the block
  function lift(o) {
    if (!ok()) return;
    o = o || {};
    var w = clamp(o.load, 0, 1.15) / 1.15, printed = o.printed !== false, t = T(), te = t, v = Voice(sfxBus, 'lift', 0.08);
    if (printed) {                                       // sticky peel, wetter with more ink
      var d = 0.08 + 0.14 * w, s = vs(v, 'peel', vary(1, 0.08)), bp = N(v, F('bandpass', 800, 1.1)), g = N(v, G(0));
      bp.frequency.setValueAtTime(900 - 350 * w, t); bp.frequency.exponentialRampToValueAtTime(3000 - 1300 * w, t + d);
      wire(s, bp, g, v.g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55 + 0.45 * w, t + d * 0.85); g.gain.setTargetAtTime(0, t + d, 0.012);
      play(v, s, t, t + d + 0.12);
      te = t + d;
      burst(v, te, 'pink', 'lowpass', 900 - 300 * w, 0.8, 0.14 + 0.32 * w, 0.002, 0.02 + 0.02 * w);
      if (w > 0.3) pop(v, te + 0.002, 260, 700 + 300 * w, 0.03, 0.07 * w);
    } else burst(v, t, 'pink', 'bandpass', 2000, 0.6, 0.06, 0.02, 0.04);
    modes(v, te, vary(1250, 0.04), [[1, 1, 0.018], [2.37, 0.5, 0.008]], printed ? 0.15 : 0.1);       // light wood clack
    burst(v, te, 'white', 'bandpass', 4200, 1, printed ? 0.05 : 0.035, 0.0005, 0.002);
    commit(v, 3);
  }
  function dab(n, paste) {
    if (!ok()) return;
    n = clamp(Math.round(+n || 1), 1, 4);
    var t = T(), w = (n - 1) / 3, k = paste === 'dabu' ? 0.72 : 1, v = Voice(sfxBus, 'dab', 0.06), i;
    burst(v, t, 'pink', 'lowpass', (1500 - 450 * w) * k, 0.9 + w, 0.42 / k, 0.004, 0.028 + 0.02 * w);   // the pat
    modes(v, t, vary(k < 1 ? 120 : 160), [[1, 1, 0.035]], 0.08);                                          // dabber on felt
    for (i = 0; i < 1 + n * 2; i++) pop(v, t + rnd(0.004, 0.03 + 0.04 * w), rnd(450, 900) * k, rnd(1200, 2200) * k, rnd(0.008, 0.018), rnd(0.02, 0.045) * (0.4 + w));
    if (n >= 4) {                                        // overload: a gurgling squelch
      var s = vs(v, 'pink'), bp = N(v, F('bandpass', 1100, 3)), am = N(v, G(0.6)), g = N(v, G(0)), lfo = vo(v, 'triangle', 23), lg = N(v, G(0.4)), t1 = t + 0.02;
      bp.frequency.setValueAtTime(1300 * k, t1); bp.frequency.exponentialRampToValueAtTime(260 * k, t1 + 0.3);
      wire(lfo, lg); lg.connect(am.gain); wire(s, bp, am, g, v.g);
      g.gain.setValueAtTime(0, t1); g.gain.linearRampToValueAtTime(1.6, t1 + 0.05); g.gain.setTargetAtTime(0, t1 + 0.2, 0.06);
      play(v, s, t1, t1 + 0.6, rnd(0, 1.5)); play(v, lfo, t1, t1 + 0.6);
      for (i = 0; i < 6; i++) pop(v, t1 + rnd(0.03, 0.3), rnd(250, 500) * k, rnd(700, 1200) * k, rnd(0.015, 0.03), rnd(0.03, 0.06));
    }
    commit(v, 3);
  }
  function pickup() { if (!ok()) return; var t = T(), v = Voice(sfxBus, 'hand', 0.05); modes(v, t, vary(900, 0.05), [[1, 1, 0.02], [2.3, 0.45, 0.01]], 0.11); burst(v, t, 'pink', 'bandpass', 2500, 0.7, 0.05, 0.01, 0.025); commit(v, 3); }
  function place() { if (!ok()) return; var t = T(), v = Voice(sfxBus, 'hand', 0.05); burst(v, t, 'pink', 'bandpass', vary(2200), 0.6, 0.11, 0.03, 0.05); modes(v, t + 0.02, vary(140), [[1, 1, 0.03]], 0.1); commit(v, 3); }
  function snap() { if (!ok()) return; var t = T(), v = Voice(sfxBus, 'tick', 0.04); modes(v, t, vary(2600, 0.02), [[1, 1, 0.006], [1.5, 0.4, 0.004]], 0.07); burst(v, t, 'white', 'highpass', 5000, 0.7, 0.04, 0.0005, 0.002); commit(v, 2); }

  // ---------- per-frame process loops (one graph each; idle or abandoned loops fade out on their own)
  function loop(name, build) {
    var L = loops[name];
    if (L) return L;
    var v = Voice(sfxBus, 'loop', 0.1);
    L = loops[name] = { v: v, lv: {}, last: now(), idleAt: 0 };
    build(L, v, now()); commit(v, 8);
    return L;
  }
  function endLoop(name) { var L = loops[name]; if (!L) return; delete loops[name]; kill(L.v, now(), 0.12); }
  function setp(L, k, p, val, tc) {                  // automate only on real change: no zipper, no event pile-up at 60 calls/s
    var o = L.lv[k]; if (o != null && Math.abs(val - o) <= Math.abs(o) * 0.03 + 1e-4) return;
    L.lv[k] = val; glide(p, val, now(), tc || 0.06);
  }
  function lp(v, s, t, chain, g0) { var g = N(v, G(g0 || 0)); chain.unshift(s); chain.push(g, v.g); for (var i = 1; i < chain.length - 2; i++) N(v, chain[i]); wire.apply(null, chain); play(v, s, t, null, rnd(0, 1.5)); return g; }
  function boil(o) {
    if (!o) return endLoop('boil');
    if (!ok()) return;
    var L = loop('boil', function (L, v, t) {
      L.fire = lp(v, vs(v, 'fire', 1, true), t, [F('lowpass', 3800, 0.5)]); L.fire.gain.setTargetAtTime(0.14, t, 0.3);
      lp(v, vs(v, 'brown', 0.7, true), t, [F('lowpass', 140, 0.7)], 0.2);
      L.bub = lp(v, vs(v, 'bubbles', 0.95, true), t, [L.bf = F('lowpass', 800, 0.7)]);
      L.bub2 = lp(v, vs(v, 'bubbles', 1.7, true), t, [F('bandpass', 1000, 0.8)]);
      L.hiss = lp(v, vs(v, 'white', 1, true), t, [F('highpass', 2500, 0.7), L.hf = F('bandpass', 5000, 0.6)]);
      L.t = t;
    });
    var t = now(), dt = clamp(t - L.last, 0, 0.1), s = clamp(o.stir, 0, 1), st = clamp(o.steam, 0, 1);
    L.last = t;
    setp(L, 'b', L.bub.gain, 0.08 + 0.4 * Math.pow(s, 1.2), 0.15); setp(L, 'b2', L.bub2.gain, 0.3 * s * s, 0.15);
    setp(L, 'bf', L.bf.frequency, 600 + 1400 * s, 0.15);
    setp(L, 'h', L.hiss.gain, 0.08 * Math.pow(st, 1.5), 0.25); setp(L, 'hf', L.hf.frequency, 3500 + 3500 * st, 0.25);
    if (Math.random() < dt * (0.5 + 6 * s)) {           // the odd big blorp
      var v = Voice(sfxBus, 'blorp', 0.12, rnd(-0.3, 0.3)), tb = t + 0.01;
      pop(v, tb, rnd(110, 180), rnd(260, 420), rnd(0.04, 0.08), rnd(0.08, 0.16)); burst(v, tb + 0.02, 'pink', 'bandpass', 900, 1, 0.05, 0.003, 0.02); commit(v, 4);
    }
  }
  function dipHold(p) {
    if (p == null) return endLoop('dip');
    if (!ok()) return;
    var L = loop('dip', function (L, v, t) {
      var f = mtof(key()), a = vo(v, 'triangle', f), b = vo(v, 'sine', f * 2), lf = N(v, F('lowpass', 1100, 0.7));
      L.g = N(v, G(0)); L.a = a; L.b = b; wire(a, lf); wire(b, lf); wire(lf, L.g, v.g); play(v, a, t); play(v, b, t);
      lp(v, vs(v, 'brown', 0.8, true), t, [F('lowpass', 220, 0.7)], 0.1);
      lp(v, vs(v, 'bubbles', 0.6, true), t, [F('lowpass', 500, 0.7)], 0.07);
      L.tok = false;
    });
    L.last = now(); p = clamp(p, 0, 1);
    var m = key() + 12 + deg(Math.min(5, Math.floor(p * 6)));
    setp(L, 'f', L.a.frequency, mtof(m), 0.04); setp(L, 'f2', L.b.frequency, mtof(m) * 2, 0.04); setp(L, 'g', L.g.gain, 0.02 + 0.04 * p, 0.1);
    if (p >= 1 && !L.tok) { L.tok = true; var t = T(), v = Voice(sfxBus, 'tok', 0.2); modes(v, t, mtof(key() + 24), [[1, 1, 0.08], [2.76, 0.3, 0.015]], 0.16); burst(v, t, 'white', 'bandpass', 3500, 1, 0.04, 0.0005, 0.002); commit(v, 2); }
    else if (p < 0.9) L.tok = false;
  }
  function sawdust(i) {
    i = clamp(i, 0, 1);
    var L = loops.saw;
    if (i <= 0 || !ok()) { if (L) { setp(L, 'g', L.g.gain, 0, 0.08); L.last = now(); if (!L.idleAt) L.idleAt = now(); } return; }
    L = loop('saw', function (L, v, t) { L.s = vs(v, 'patter', 1, true); L.g = lp(v, L.s, t, [F('highpass', 1500, 0.7), F('bandpass', 4500, 0.5)]); });
    L.last = now(); L.idleAt = 0;
    setp(L, 'g', L.g.gain, 0.15 + 0.45 * i, 0.06); setp(L, 'r', L.s.playbackRate, 0.7 + 0.6 * i, 0.1);
  }
  function wash(i) {
    if (!ok()) return;
    i = clamp(i, 0, 1);
    var L = loop('wash', function (L, v, t) {
      L.w = lp(v, vs(v, 'water', 1, true), t, [L.wf = F('bandpass', 1500, 0.5)]);
      L.w2 = lp(v, vs(v, 'water', 0.55, true), t, [F('lowpass', 900, 0.6)]);
      var am = G(0.7), lfo = vo(v, 'sine', 2.3), lg = N(v, G(0.3)); wire(lfo, lg); lg.connect(am.gain); play(v, lfo, t);
      L.sw = lp(v, vs(v, 'pink', 1, true), t, [F('bandpass', 1100, 1.1), am]);
    });
    L.last = now();
    setp(L, 'w', L.w.gain, 0.05 + 0.18 * i, 0.12); setp(L, 'w2', L.w2.gain, 0.04 + 0.15 * i, 0.12);
    setp(L, 'wf', L.wf.frequency, 1200 + 1800 * i, 0.12); setp(L, 's', L.sw.gain, 0.35 * Math.pow(i, 1.2), 0.08);
  }


  // ---------- 1.1: the scraper, the pins, a shaken block, the rinse bowl, wood on the fire
  function scrape(i) {                                   // a wooden edge drawn through wet paste over the tray's mesh
    i = clamp(+i || 0, 0, 1);
    var L = loops.scrape;
    if (i <= 0 || !ok()) { if (L) { setp(L, 'g', L.g.gain, 0, 0.06); setp(L, 'w', L.w.gain, 0, 0.06); L.last = now(); if (!L.idleAt) L.idleAt = now(); } return; }
    L = loop('scrape', function (L, v, t) {
      var am = G(0.5), lfo = vo(v, 'triangle', 19), lg = N(v, G(0.45)); wire(lfo, lg); lg.connect(am.gain); play(v, lfo, t);
      L.g = lp(v, vs(v, 'pink', 1, true), t, [L.bp = F('bandpass', 850, 1.3), am]);
      L.w = lp(v, vs(v, 'water', 0.7, true), t, [F('lowpass', 600, 0.7)]);
    });
    L.last = now(); L.idleAt = 0;
    setp(L, 'g', L.g.gain, 0.12 + 0.3 * i, 0.04); setp(L, 'w', L.w.gain, 0.05 + 0.12 * i, 0.06); setp(L, 'bp', L.bp.frequency, 700 + 500 * i, 0.06);
  }
  function pin() {                                       // a brass pin pushed through cloth into the padding
    if (!ok()) return; var t = T(), v = Voice(sfxBus, 'tick', 0.05, rnd(-0.3, 0.3));
    modes(v, t, vary(3100, 0.04), [[1, 1, 0.03], [2.76, 0.35, 0.012], [5.4, 0.15, 0.006]], 0.06);
    burst(v, t, 'pink', 'bandpass', 1800, 0.8, 0.05, 0.002, 0.012); modes(v, t + 0.012, vary(170), [[1, 1, 0.03]], 0.07);
    commit(v, 3);
  }
  function shake(n) {                                    // a quick flick: air past the block, then drops landing
    if (!ok()) return; var t = T(), v = Voice(sfxBus, 'shake', 0.2), b = burst(v, t, 'pink', 'bandpass', 700, 1.2, 0.16, 0.03, 0.05), i;
    b.frequency.setValueAtTime(600, t); b.frequency.exponentialRampToValueAtTime(2200, t + 0.12);
    for (i = 0; i < (n || 3); i++) { var d = t + 0.2 + rnd(0, 0.15), f = rnd(500, 900); pop(v, d, f, f * 0.6, 0.02, rnd(0.04, 0.08)); burst(v, d, 'white', 'bandpass', 2500, 0.9, 0.03, 0.001, 0.006); }
    commit(v, 2);
  }
  function rinse() {                                     // the block into the bowl, a swirl, drips as it comes out
    if (!ok()) return; var t = T(), v = Voice(sfxBus, 'plunge', 0.25), i;
    burst(v, t, 'white', 'bandpass', 2400, 0.8, 0.14, 0.003, 0.05);
    var sw = burst(v, t + 0.05, 'water', 'bandpass', 900, 0.7, 0.32, 0.08, 0.2); sw.frequency.setValueAtTime(700, t + 0.05); sw.frequency.exponentialRampToValueAtTime(1600, t + 0.5);
    for (i = 0; i < 7; i++) pop(v, t + rnd(0.05, 0.6), rnd(400, 900), rnd(900, 1800), rnd(0.015, 0.035), rnd(0.03, 0.06));
    for (i = 0; i < 3; i++) { var d = t + 0.75 + i * rnd(0.12, 0.2), f = rnd(900, 1300); pop(v, d, f, f * 2, 0.025, 0.08); }
    commit(v, 2);
  }
  function wood() {                                      // a stick thrown into the bhatti: a knock on the brick, then it catches
    if (!ok()) return; var t = T(), v = Voice(sfxBus, 'wood', 0.35), i;
    modes(v, t, vary(240, 0.08), [[1, 1, 0.05], [2.6, 0.5, 0.025], [4.1, 0.25, 0.012]], 0.2);
    burst(v, t, 'pink', 'bandpass', 1200, 0.9, 0.12, 0.002, 0.03);
    var f = burst(v, t + 0.12, 'brown', 'lowpass', 300, 0.7, 0.55, 0.25, 0.45); f.frequency.setValueAtTime(220, t + 0.12); f.frequency.exponentialRampToValueAtTime(900, t + 0.6);
    for (i = 0; i < 9; i++) burst(v, t + 0.2 + rnd(0, 1.1), 'white', 'highpass', rnd(2500, 5000), 0.7, rnd(0.04, 0.12), 0.0005, rnd(0.002, 0.006));
    commit(v, 2);
  }

  // ---------- water and dye
  function plunge(depth) {
    if (!ok()) return;
    var d = depth == null ? 0.6 : clamp(depth, 0, 1), t = T(), v = Voice(sfxBus, 'plunge', 0.3), o = vo(v, 'sine', 200), g = N(v, G(0)), i;
    burst(v, t, 'white', 'bandpass', 1800, 0.7, 0.16 * (0.5 + d), 0.004, 0.06);                         // splash
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70 * (1 - 0.3 * d), t + 0.25);   // deep gloop
    wire(o, g, v.g); env(g.gain, t, 0.012, 0.42 * (0.4 + 0.6 * d), 0.12); play(v, o, t, t + 1);
    burst(v, t + 0.02, 'pink', 'lowpass', 700, 0.7, 0.2, 0.08, 0.15);                                    // cloth dragged under
    burst(v, t + 0.03, 'brown', 'lowpass', 300, 0.7, 0.5 * d, 0.05, 0.3);
    for (i = 0; i < 4 + 6 * d; i++) pop(v, t + rnd(0.08, 0.7), rnd(250, 700), rnd(600, 1500), rnd(0.03, 0.07), rnd(0.03, 0.07));
    commit(v, 2);
  }
  function drip() {
    if (!ok()) return;
    var t = T() + rnd(0, 0.02), v = Voice(sfxBus, 'drip', 0.35, rnd(-0.4, 0.4)), f = rnd(850, 1400);
    pop(v, t, f, f * rnd(1.6, 2.4), 0.025, vary(0.12, 0.2)); burst(v, t, 'white', 'highpass', 3000, 0.7, 0.025, 0.0005, 0.001);
    commit(v, 5);
  }
  function oxidise() {
    if (!ok()) return;
    var t = T(), k = key(), v = Voice(sfxBus, 'ox', 0.45), sh = N(v, G(1)), lfo = vo(v, 'sine', 7), lg = N(v, G(0)), i;
    var pad = Voice(sh, 'oxpad', 0); sh.connect(v.g);
    swell(pad, t, [k + 12, k + 19, k + 24], 0.09, 2.2, 0.3, 0.5, 400, 3000); commit(pad, 1);
    wire(lfo, lg); lg.connect(sh.gain); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0.35, t + 2.3); play(v, lfo, t, t + 5.6);
    var air = burst(v, t, 'pink', 'highpass', 2000, 0.7, 0.05, 2.2, 0.15); air.frequency.setValueAtTime(1800, t); air.frequency.exponentialRampToValueAtTime(6000, t + 2.4);
    duck(0.7, 2.4, 0.4); commit(v, 1);
  }

  function ui(kind) {
    if (!ok()) return;
    var t = T(), v = Voice(sfxBus, 'ui', 0.06), b;
    if (kind === 'paper') {
      b = burst(v, t, 'patter', 'bandpass', 2600, 0.6, 0.5, 0.04, 0.05); burst(v, t, 'pink', 'bandpass', 3200, 0.5, 0.12, 0.05, 0.05);
      burst(v, t + 0.13, 'patter', 'bandpass', 3200, 0.7, 0.3, 0.02, 0.03);
    } else if (kind === 'page') {
      b = burst(v, t, 'pink', 'bandpass', 600, 0.8, 0.22, 0.12, 0.06); b.frequency.setValueAtTime(600, t); b.frequency.exponentialRampToValueAtTime(3200, t + 0.22);
      burst(v, t + 0.24, 'pink', 'lowpass', 900, 0.7, 0.16, 0.003, 0.02); modes(v, t + 0.24, 1900, [[1, 1, 0.006]], 0.03);
    } else if (kind === 'back') {
      modes(v, t, vary(1400, 0.02), [[1, 1, 0.012], [2.4, 0.35, 0.006]], 0.08); modes(v, t + 0.07, vary(1050, 0.02), [[1, 1, 0.014], [2.4, 0.35, 0.006]], 0.07);
    } else if (kind === 'error') {
      modes(v, t, 220, [[1, 1, 0.06], [2.3, 0.3, 0.02]], 0.16); modes(v, t + 0.12, 207, [[1, 1, 0.07], [2.3, 0.3, 0.02]], 0.13);
      burst(v, t, 'pink', 'lowpass', 500, 0.7, 0.12, 0.003, 0.03);
    } else {
      modes(v, t, vary(1800, 0.03), [[1, 1, 0.012], [2.4, 0.4, 0.006]], 0.08); burst(v, t, 'white', 'bandpass', 4000, 1, 0.03, 0.0005, 0.002);
    }
    commit(v, 4);
  }

  // ---------- scheduler pump (music + ambience run look-ahead on ctx.currentTime; this only wakes them)
  function pump() {
    if (!ctx) return;
    var t = now(), h = t + (typeof document !== 'undefined' && document.hidden ? 1.5 : 0.25), list = tasks.slice(), i;
    for (i = 0; i < list.length; i++) { try { list[i](t, h); } catch (e) { warn(e); } }
    for (i = voices.length - 1; i >= 0; i--) if (voices[i] && voices[i].dying && t > voices[i].dieAt + 2) free(voices[i], true);   // reaper: never leak
    for (var k in loops) { var L = loops[k]; if (t - L.last > 0.5 || (L.idleAt && t - L.idleAt > 1)) endLoop(k); }
  }
  function warn(e) { if (!warned) { warned = true; if (window.console) console.warn('[Sfx]', e); } }

  // ---------- lifecycle
  function init() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return false; } }
    var comp = ctx.createDynamicsCompressor(), lim = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.005; comp.release.value = 0.2;
    lim.threshold.value = -6; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    clip.curve = ceiling(0.86);
    mix = G(1); out = G(muted ? 0 : 1); sink = G(0);
    wire(mix, comp, lim, G(0.72), clip, out, ctx.destination); sink.connect(mix);
    silent = ctx.createBuffer(1, 128, ctx.sampleRate);
    var cv = ctx.createConvolver(); cv.buffer = impulse(2.2); rvIn = G(1); wire(rvIn, cv, G(0.5), mix);
    sfxBus = G(0); musBus = G(0); musDuck = G(1); ambBus = G(0);
    sfxBus.connect(mix); wire(musBus, musDuck, mix); ambBus.connect(mix);
    core.ctx = ctx; core.musBus = musBus; core.ambBus = ambBus; core.rvIn = rvIn; core.mix = mix;
    setVolume(vol.sfx, vol.music);
    buf('white'); buf('pink');
    var warm = ['brown', 'peel', 'water', 'bubbles', 'fire', 'patter', 'crickets'];
    (function next() { if (warm.length) setTimeout(function () { try { buf(warm.shift()); } catch (e) {} next(); }, 60); })();
    if (!core.offline) pumpTimer = setInterval(pump, 40);      // offline renders (tests) drive pump() themselves
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', function () { if (!document.hidden && !muted && ctx.state !== 'running') quiet(ctx.resume()); pump(); });
    if (core.music) core.music(core.want.mood);
    if (core.ambience) core.ambience(core.want.amb);
    return true;
  }
  function unlock() {
    if (!ctx && !init()) return;
    if (muted || ctx.state === 'running' || core.offline) return;
    quiet(ctx.resume());
    var s = S(silent); s.connect(sink); s.start(0);     // iOS: a buffer must play inside the gesture
  }
  function setVolume(s, m) {
    vol.sfx = clamp(s == null ? vol.sfx : s, 0, 1); vol.music = clamp(m == null ? vol.music : m, 0, 1);
    if (!ctx) return;
    var t = now();
    glide(sfxBus.gain, vol.sfx * 0.9, t, 0.05); glide(ambBus.gain, vol.sfx * 0.45, t, 0.05); glide(musBus.gain, vol.music * 0.25, t, 0.05);
    if (vol.sfx <= 0.001) for (var k in loops) endLoop(k);
  }
  function mute(on) {
    muted = !!on;
    if (!ctx) return;
    glide(out.gain, muted ? 0 : 1, now(), 0.04);
    clearTimeout(offTimer);
    if (core.offline) return;
    if (muted) offTimer = setTimeout(function () { if (muted && ctx.state === 'running') quiet(ctx.suspend()); }, 250);
    else if (ctx.state !== 'running') quiet(ctx.resume());
  }

  // ---------- shared with js/audio-music.js
  var H = { T: T, swell: swell, hold: hold, low: low, rnd: rnd, vary: vary, clamp: clamp, mtof: mtof, G: G, F: F, O: O, S: S, P: P, wire: wire, glide: glide, env: env, buf: buf,
    Voice: Voice, N: N, vo: vo, vs: vs, play: play, kill: kill, commit: commit, after: after, modes: modes, burst: burst, pop: pop, bell: bell,
    duck: duck, deg: deg, key: key, ok: ok, pump: pump,
    now: function () { return ctx ? ctx.currentTime : 0; }, sfxOut: function () { return sfxBus; },
    addTask: function (fn) { if (tasks.indexOf(fn) < 0) tasks.push(fn); },
    removeTask: function (fn) { var i = tasks.indexOf(fn); if (i >= 0) tasks.splice(i, 1); },
    setKey: function (k, scale) { Sfx.key = k; if (scale) core.scale = scale; },
    stats: function () { var kinds = {}; voices.forEach(function (v) { kinds[v.kind] = (kinds[v.kind] || 0) + 1 + (v.dying ? 1000 : 0); }); return { kinds: kinds, voices: voices.length, loops: Object.keys(loops).length, tasks: tasks.length, state: ctx ? ctx.state : 'none' }; } };
  for (var h in H) core[h] = H[h];

  function fx(name) { return function (a, b) { if (core.fx[name]) core.fx[name](a, b); }; }   // rewards live in audio-music.js
  var api = {
    unlock: unlock, setVolume: setVolume, mute: mute,
    music: function (mood) { core.want.mood = mood || null; if (ctx && core.music) core.music(core.want.mood); },
    ambience: function (name) { core.want.amb = name || null; if (ctx && core.ambience) core.ambience(core.want.amb); },
    pickup: pickup, place: place, snap: snap, dab: dab, strike: strike, lift: lift,
    boil: boil, plunge: plunge, dipHold: dipHold, drip: drip, oxidise: oxidise, sawdust: sawdust, wash: wash,
    scrape: scrape, pin: pin, shake: shake, rinse: rinse, wood: wood,
    reveal: fx('reveal'), seal: fx('seal'), cadence: fx('cadence'), ui: ui
  };
  var Sfx = { key: 55, _core: core };
  Object.keys(api).forEach(function (k) {
    Sfx[k] = function (a, b) { try { api[k](a, b); } catch (e) { warn(e); } };
  });
  window.Sfx = Sfx;
})();
