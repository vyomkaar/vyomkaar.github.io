/* Chhaap · process scenes: into the fire (boil), into the vat (indigo), wash it out (dabu).
 * Each is a 10–25 s hands-on mini-scene around the same cloth record (design §2.3). */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx, TAU = Math.PI * 2;
  const T = () => window.CH_SCRIPT;
  const scene = name => { const S = CH.scenes(); return S && S[name] ? S[name] : null; };
  const drawOr = (fn, fb) => { if (!(fn && CH.tryDraw(fn))) fb(); };

  // ======================= BOIL: ghan ki rangai in the copper vessel
  const Boil = {
    enter(cur) {
      this.cur = cur; this.c = cur.cloth; this.c.boil = 0;
      this.phase = 'lower'; this.drop = 0; this.prog = 0; this.speed = 0; this.ang = null; this.grab = null; this.stirAngle = 0; this.revealT = 0;
      // the fire: heat drifts down while you stir; a stick of wood brings it up. The band is where the red comes true.
      this.lv = CH.lvl(cur.order, 'fire'); this.heat = 0.62; this.heatTo = 0.62; this.stick = null; this.still = 0; this.flare = 0;
      this.log = this.c.proc; this.log.fireT = 0; this.log.fireOut = 0; this.log.cool = 0; this.log.hot = 0; this.log.streaks = 0;
      CH.sfx('ambience', 'bhatti'); CH.sfx('music', null);
      CH.UI.process.show(T().process.boil, null); CH.UI.toast(T().hints.boilLower, null, 4);
      if (this.lv && CH.Teach) CH.Teach.want('fire');
    },
    exit() { sfx('boil', null); CH.UI.process.hide(); this.c.animating = false; },
    resize() {
      const GW = App.GW, H = App.H, s = scene('bhatti');
      let L = null; if (s && s.layout) CH.tryDraw(() => { L = s.layout(GW, H); });
      this.L = L || { mouth: { x: GW * 0.14, y: H * 0.6, w: GW * 0.72, h: 36 }, stir: { cx: GW / 2, cy: H * 0.66, r: GW * 0.26 } };
      const m = this.L.mouth; let w = m.w * 0.82, h = w / this.c.aspect; if (h > H * 0.36) { h = H * 0.36; w = h * this.c.aspect; }
      this.cw = w; this.ch = h; this.cx = m.x + m.w / 2 - w / 2; this.yUp = m.y - h - 26; this.yDown = m.y - 12;
      this.pile = { x: 12, y: H * 0.8, w: GW * 0.24, h: H * 0.1 }; this.mouthF = { x: GW / 2 - GW * 0.17, y: H * 0.84, w: GW * 0.34, h: H * 0.16 };
      this.gauge = { x: GW - 30, y: H * 0.42, w: 12, h: H * 0.3 };
    },
    BAND: [0.4, 0.8],
    clothY() { return U.lerp(this.yUp, this.yDown, this.drop); },
    overCloth(x, y) { return U.inRect(x, y, { x: this.cx, y: this.clothY(), w: this.cw, h: this.ch }, 30); },
    down(x, y) {
      if (this.lv && (this.phase === 'stir' || this.phase === 'lower') && U.inRect(x, y, this.pile, 10)) { this.stick = { x, y }; sfx('pickup'); return; }
      if (this.phase === 'lower' || this.phase === 'lift') { if (this.overCloth(x, y) || this.phase === 'lift') this.grab = { y, d0: this.drop }; }
      else if (this.phase === 'stir') this.ang = Math.atan2(y - this.L.stir.cy, x - this.L.stir.cx);
    },
    move(x, y) {
      if (this.stick) { this.stick.x = x; this.stick.y = y; return; }
      const span = this.yDown - this.yUp;
      if (this.grab && this.phase === 'lower') { this.drop = U.clamp(this.grab.d0 + (y - this.grab.y) / span); if (this.drop > 0.55) this.toStir(); }
      else if (this.grab && this.phase === 'lift') { this.drop = U.clamp(this.grab.d0 + (y - this.grab.y) / span); if (this.drop < 0.75) this.toReveal(); }
      else if (this.phase === 'stir' && this.ang != null) {
        const a = Math.atan2(y - this.L.stir.cy, x - this.L.stir.cx); let d = a - this.ang; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        this.ang = a; this.stirAngle += d; this.stirInput(Math.abs(d));
      }
    },
    up(x, y) {
      if (this.stick) { if (U.inRect(x, y, this.mouthF, 16)) this.feed(); this.stick = null; return; }
      this.grab = null; this.ang = null;
    },
    feed() { this.heatTo = Math.min(1.15, this.heatTo + 0.26); this.flare = 1; sfx('wood'); sfx('boil', { stir: 0.8, steam: 1 }); this.log.feeds = (this.log.feeds || 0) + 1; },
    key(k) {
      if (k !== ' ' && k !== 'ArrowDown' && k !== 'ArrowUp') return false;
      if (this.phase === 'lower') this.toStir(); else if (this.phase === 'stir') { this.stirAngle += 0.6; this.stirInput(0.6); } else if (this.phase === 'lift') this.toReveal();
      return true;
    },
    stirInput(d) { const cool = this.lv && this.heat < this.BAND[0]; this.prog = Math.min(this.progCap ?? 1, this.prog + d / (6 * TAU) * (cool ? 0.35 : 1)); this.speed = Math.min(1, this.speed + d * 0.5); if (this.prog >= 1 && this.phase === 'stir') { this.phase = 'lift'; CH.UI.toast(T().hints.boilLift, null, 4); } },
    toStir() { if (this.phase !== 'lower') return; this.phase = 'stir'; this.progCap = 0; this.grab = null; sfx('plunge', 1); CH.UI.toast(T().hints.boilStir, null, 5); },
    toReveal() { if (this.phase !== 'lift') return; this.phase = 'reveal'; this.grab = null; this.c.animating = true; sfx('boil', null); sfx('reveal', 'red'); },
    update(dt) {
      this.speed = Math.max(0, this.speed - dt * 1.6); this.flare = Math.max(0, this.flare - dt * 1.5);
      if (this.phase === 'stir') this.progCap = Math.min(1, (this.progCap || 0) + dt / 7 * (this.speed > 0.04 ? 1 : 0.3)); // the dye takes its time: circling faster doesn't hurry it
      if (this.lv && this.phase === 'stir') {
        this.heatTo = Math.max(0.05, this.heatTo - dt * 0.042 * this.lv); this.heat = U.lerp(this.heat, this.heatTo, 1 - Math.exp(-dt * 2.2));
        if (this.phase === 'stir') {
          const g = this.log; g.fireT += dt;
          if (this.heat < this.BAND[0]) { g.fireOut += dt; g.cool += dt; } else if (this.heat > this.BAND[1]) { g.fireOut += dt; g.hot += dt; }
          if (this.speed < 0.04) { this.still += dt; if (this.still > 1.6 && !this.streakNow) { this.streakNow = true; g.streaks++; CH.UI.toast(T().hints.boilStreak, 'sunita', 3.5); } }
          else { this.still = 0; this.streakNow = false; }
          const tone = this.c.tone = this.c.tone || {}; tone.dull = U.clamp(g.cool / Math.max(6, g.fireT)); tone.stain = U.clamp(g.hot / Math.max(6, g.fireT));
          CH.UI.process.note(this.heat < this.BAND[0] ? T().hints.fireLow : this.heat > this.BAND[1] ? T().hints.fireHigh : '');
        }
      }
      if (this.phase === 'lower' && !this.grab) this.drop = Math.max(0, this.drop - dt * 2);
      if ((this.phase === 'lift' && !this.grab) || this.phase === 'stir') this.drop = Math.min(1, this.drop + dt * (this.phase === 'stir' ? 2.5 : 2)); // it slides the rest of the way in
      if (this.phase === 'stir' || this.phase === 'lift') sfx('boil', { stir: this.speed, steam: this.prog });
      if (this.phase === 'reveal') {
        this.drop = Math.max(0, this.drop - dt * 1.4);
        this.c.boil = Math.min(1, this.c.boil + dt / 2.6); this.c.touch();
        if (this.c.boil >= 1) {
          this.phase = 'done'; this.c.animating = false;
          if (this.cur.order.n === 4) { const line = T().dialog.afterBoil[0]; CH.UI.toast(line.text, line.who, 6); }
          CH.UI.process.show(T().process.boil, 'Continue', () => CH.Flow.afterProcess());
        }
      }
    },
    draw(ctx, GW, H) {
      const t = App.t, s = { fire: this.lv ? U.clamp(0.35 + this.heat * 0.75 + this.flare * 0.3, 0.3, 1.3) : 1, steam: this.phase === 'lower' ? 0.15 : Math.max(0.2, this.prog), boil: this.phase === 'stir' ? 0.35 + 0.65 * this.speed : 0.3, dawn: this.phase === 'reveal' || this.phase === 'done' ? 0.6 + 0.4 * this.c.boil : this.prog * 0.6, stirAngle: this.stirAngle };
      const S = scene('bhatti');
      drawOr(S && S.back && (() => S.back(ctx, GW, H, t, s)), () => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2640'); g.addColorStop(0.6, '#b0603a'); g.addColorStop(1, '#3a2418'); ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); });
      const y = this.clothY(), sw = Math.sin(t * 1.3) * (this.phase === 'reveal' ? 0.012 : 0.004);
      ctx.save(); ctx.translate(this.cx + this.cw / 2, y); ctx.rotate(sw);
      ctx.fillStyle = '#5a3a24'; ctx.fillRect(-this.cw / 2 - 18, -6, this.cw + 36, 6); // the stick it hangs from
      this.c.draw(ctx, -this.cw / 2, 0, this.cw, this.ch); ctx.restore();
      drawOr(S && S.front && (() => S.front(ctx, GW, H, t, s)), () => { const m = this.L.mouth; ctx.fillStyle = '#B86B3C'; ctx.beginPath(); ctx.ellipse(m.x + m.w / 2, m.y + H * 0.12, m.w * 0.55, H * 0.14, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#7a3f1c'; ctx.fillRect(m.x, m.y, m.w, 8); });
      if (this.phase === 'stir') { // where to circle
        const st = this.L.stir; ctx.save(); ctx.strokeStyle = 'rgba(255,240,220,' + (0.25 + 0.2 * Math.sin(t * 4)) + ')'; ctx.setLineDash([6, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.cx, st.cy, st.r, 0, TAU); ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(255,240,220,0.8)'; ctx.fillRect(GW * 0.2, H - 34, GW * 0.6 * this.prog, 4);
      }
      if (this.lv && this.phase !== 'done' && this.phase !== 'reveal') this.drawFire(ctx, GW, H, t);
    },
    /** The woodpile, a stick in the hand, and the heat needle with its band. */
    drawFire(ctx, GW, H, t) {
      const P = this.pile, stick = (x, y, a, l) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#5A3520'; ctx.fillRect(-l / 2, -4, l, 8); ctx.fillStyle = '#8A5A36'; ctx.fillRect(-l / 2, -4, l, 2.5); ctx.fillStyle = '#C9A274'; ctx.beginPath(); ctx.ellipse(l / 2, 0, 2.5, 4, 0, 0, TAU); ctx.fill(); ctx.restore(); };
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(P.x + P.w / 2, P.y + P.h * 0.85, P.w * 0.55, P.h * 0.22, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 6; i++) stick(P.x + P.w * (0.25 + (i % 3) * 0.25), P.y + P.h * (0.75 - Math.floor(i / 3) * 0.28), (i % 2 ? 0.12 : -0.1), P.w * 0.7);
      ctx.font = '500 11px Mukta, sans-serif'; ctx.fillStyle = 'rgba(246,239,224,0.8)'; ctx.textAlign = 'center'; ctx.fillText(T().table.wood, P.x + P.w / 2, P.y - 4);
      if (this.stick) stick(this.stick.x, this.stick.y, -0.5, P.w * 0.7);
      const G = this.gauge, [lo, hi] = this.BAND, yOf = v => G.y + G.h * (1 - U.clamp(v / 1.15));
      ctx.fillStyle = 'rgba(20,10,4,0.55)'; ctx.fillRect(G.x - 3, G.y - 3, G.w + 6, G.h + 6);
      ctx.fillStyle = 'rgba(120,160,90,0.45)'; ctx.fillRect(G.x, yOf(hi), G.w, yOf(lo) - yOf(hi));
      const hv = this.heat, col = hv < lo ? '#7E9CB8' : hv > hi ? '#E0533A' : '#F2C14E', y = yOf(hv);
      ctx.fillStyle = col; ctx.fillRect(G.x, y, G.w, G.y + G.h - y);
      ctx.fillStyle = '#F6EFE0'; ctx.beginPath(); ctx.moveTo(G.x - 8, y); ctx.lineTo(G.x - 2, y - 4); ctx.lineTo(G.x - 2, y + 4); ctx.fill();
      ctx.font = '500 11px Mukta, sans-serif'; ctx.fillStyle = 'rgba(246,239,224,0.85)'; ctx.fillText(T().table.heat, G.x + G.w / 2, G.y - 8);
      if (this.flare > 0.05) { ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(GW / 2, H * 0.93, 4, GW / 2, H * 0.93, GW * 0.4); g.addColorStop(0, 'rgba(255,170,60,' + 0.5 * this.flare + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(0, H * 0.6, GW, H * 0.4); }
      ctx.restore();
    },
  };

  // ======================= VAT: indigo, green → blue in the air
  const Vat = {
    enter(cur) {
      // dabu left without sawdust sticks and cracks in the vat: it costs craft, and it shows after the wash
      for (const p of cur.cloth.prints) if (p.paste === 'dabu' && !p.cracked && (p.sawdust ?? 1) < 0.75) { p.cracked = true; p.q = (p.q ?? 1) * 0.55; }
      this.cur = cur; this.c = cur.cloth; this.drop = 0; this.grab = null; this.holdT = 0; this.holdDepth = 0; this.counted = false; this.oxRun = false; this.pendingOx = false; this.wasUnder = false; this.drips = [];
      this.lv = CH.lvl(cur.order, 'breathe'); this.c.proc.wasted = this.c.proc.wasted || 0; if (this.lv && CH.Teach) CH.Teach.want('breathe');
      CH.sfx('ambience', 'vat'); CH.sfx('music', 'day3');
      CH.UI.process.show(T().process.vat, null); CH.UI.toast(T().hints.vatDip, null, 4); this.note();
    },
    exit() { sfx('dipHold', null); CH.UI.process.hide(); this.c.oxid = 1; this.c.animating = false; },
    resize() {
      const GW = App.GW, H = App.H, s = scene('vat');
      let L = null; if (s && s.layout) CH.tryDraw(() => { L = s.layout(GW, H); });
      this.L = L || { bar: { x: GW * 0.18, y: H * 0.15, w: GW * 0.64 }, surface: H * 0.52, vat: { x: GW * 0.06, y: H * 0.5, w: GW * 0.88, h: H * 0.4 } };
      const maxH = this.L.surface - this.L.bar.y - 18; let h = maxH, w = h * this.c.aspect; if (w > GW * 0.62) { w = GW * 0.62; h = w / this.c.aspect; }
      this.cw = w; this.ch = h; this.cx = GW / 2 - w / 2; this.top = this.L.bar.y + 6;
      // the vat is sunk in the ground: the cloth goes fully under and is clipped at the waterline
      this.maxDrop = Math.max(10, this.L.surface - this.top + 12);
    },
    depth() { return U.clamp((this.top + this.drop + this.ch - this.L.surface) / this.ch); },
    note() { CH.UI.process.note('Dips: ' + this.c.dips.length + '  ·  aim: ' + (this.cur.order.dipPar || 2)); },
    down(x, y) { if (U.inRect(x, y, { x: this.cx, y: this.top + this.drop, w: this.cw, h: this.ch }, 34)) { this.grab = { y, d0: this.drop }; this.holdT = 0; this.holdDepth = 0; this.counted = false; } },
    move(x, y) { if (this.grab) this.drop = U.clamp(this.grab.d0 + (y - this.grab.y) * 1.6, 0, this.maxDrop); },
    up() { if (this.grab) { this.grab = null; sfx('dipHold', null); } },
    key(k) { if (k === ' ' && !this.auto) { this.auto = { t: 0 }; return true; } return false; },
    update(dt) {
      if (this.auto) { // keyboard: one full, honest dip
        this.auto.t += dt; const a = this.auto.t;
        if (!this.grab) this.grab = { y: 0, d0: 0, auto: true };
        this.drop = a < 0.5 ? this.maxDrop * U.ease.out(a / 0.5) : this.maxDrop; if (a > 2.2) { this.grab = null; this.auto = null; }
      }
      const d = this.depth(), under = d > 0.06;
      if (under && !this.wasUnder) sfx('plunge', d);
      this.wasUnder = under;
      if (this.grab && under) {
        this.holdT += dt; this.holdDepth = Math.max(this.holdDepth, d);
        sfx('dipHold', U.clamp(this.holdT / 1.5));
        if (this.holdT >= 1.5 && !this.counted && this.lv && this.c.dips.length && this.c.oxid < 0.92) { // still green: the dye has nothing to bite on
          this.counted = true; this.c.proc.wasted++; sfx('plunge', 0.4); CH.UI.toast(U.pick(T().reactions.wastedDip), 'sunita', 3.5);
        }
        if (this.holdT >= 1.5 && !this.counted) {
          this.counted = true; this.c.dips.push(this.holdDepth > 0.95 ? 1 : this.holdDepth); this.c.oxid = 0; this.c.touch(); this.oxRun = false; this.pendingOx = true; this.note();
          CH.UI.process.show(T().process.vat, T().process.doneDip, () => CH.Flow.afterProcess());
        }
      }
      if (!this.grab) { this.drop = Math.max(0, this.drop - dt * (this.drop > 40 ? 520 : 200)); }
      if (this.pendingOx && d < 0.04 && !this.oxRun) { this.pendingOx = false; this.oxRun = true; sfx('oxidise'); this.c.animating = true; if (this.c.dips.length === 1) CH.UI.toast(T().hints.vatAgain, null, 4); }
      if (this.oxRun && d < 0.06) { this.c.oxid = Math.min(1, this.c.oxid + dt / (this.lv ? 3.4 : 2.5)); this.c.touch(); if (this.c.oxid >= 1) { this.oxRun = false; this.c.animating = false; this.counted = false; sfx('reveal', 'blue'); } }
      if (!under && this.c.dips.length && this.drop < 30 && Math.random() < dt * 3) { this.drips.push({ x: this.cx + Math.random() * this.cw, y: this.top + this.drop + this.ch, v: 0 }); if (Math.random() < 0.5) sfx('drip'); }
      this.drips = this.drips.filter(p => { p.v += 900 * dt; p.y += p.v * dt; return p.y < this.L.surface; });
    },
    draw(ctx, GW, H) {
      const t = App.t, S = scene('vat'), s = { ripple: this.grab ? 0.8 : 0.25, depth: this.depth() };
      drawOr(S && S.back && (() => S.back(ctx, GW, H, t, s)), () => { ctx.fillStyle = '#e9dfca'; ctx.fillRect(0, 0, GW, H); });
      ctx.fillStyle = '#6b4226'; ctx.fillRect(this.L.bar.x, this.L.bar.y - 4, this.L.bar.w, 7);
      const ty = Math.min(this.top + this.drop, this.L.surface); // the cloth hangs from the bar on two cords
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2; ctx.beginPath();
      for (const fx of [0.12, 0.88]) { ctx.moveTo(this.cx + this.cw * fx, this.L.bar.y); ctx.lineTo(this.cx + this.cw * fx, ty); }
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, GW, this.L.surface + 3); ctx.clip();
      this.c.draw(ctx, this.cx, this.top + this.drop, this.cw, this.ch); ctx.restore();
      ctx.fillStyle = '#23314F'; for (const p of this.drips) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.6, 3, 0, 0, TAU); ctx.fill(); }
      drawOr(S && S.front && (() => S.front(ctx, GW, H, t, s)), () => { const v = this.L.vat; ctx.fillStyle = 'rgba(35,49,79,0.92)'; ctx.fillRect(v.x, this.L.surface, v.w, v.y + v.h - this.L.surface); });
      if (this.grab && this.depth() > 0.06 && !this.counted) { // hold ring
        const p = U.clamp(this.holdT / 1.5), cx = GW / 2, cy = this.L.surface - 26;
        ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 16, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke(); ctx.restore();
      }
    },
  };

  // ======================= WASH: rub the dabu away
  const Wash = {
    enter(cur) {
      this.cur = cur; this.c = cur.cloth; this.prev = null; this.speed = 0; this.checkT = 0; this.frac = this.c.washedFraction(); this.finished = false; this.drops = [];
      CH.sfx('ambience', 'wash'); CH.UI.process.show(T().process.wash, null); CH.UI.toast(T().hints.wash, null, 4);
      this.rnd = U.rng(77);
    },
    exit() { sfx('wash', 0); CH.UI.process.hide(); },
    resize() {
      const GW = App.GW, H = App.H, s = scene('wash');
      let L = null; if (s && s.layout) CH.tryDraw(() => { L = s.layout(GW, H); });
      this.L = L || { slab: { x: GW * 0.06, y: H * 0.16, w: GW * 0.88, h: H * 0.66 } };
      const sl = this.L.slab; let w = sl.w * 0.9, h = w / this.c.aspect; if (h > sl.h * 0.9) { h = sl.h * 0.9; w = h * this.c.aspect; }
      this.r = { x: sl.x + (sl.w - w) / 2, y: sl.y + (sl.h - h) / 2, w, h };
    },
    down(x, y) { this.prev = { x, y }; this.rubAt(x, y, 4); },
    move(x, y) {
      if (!this.prev || this.finished) return; const d = Math.hypot(x - this.prev.x, y - this.prev.y), n = Math.max(1, Math.ceil(d / 8));
      for (let i = 1; i <= n; i++) this.rubAt(U.lerp(this.prev.x, x, i / n), U.lerp(this.prev.y, y, i / n), d / n);
      this.prev = { x, y }; this.speed = Math.min(1, this.speed + d / 160);
    },
    up() { this.prev = null; },
    key(k) { if (k === ' ') { for (let i = 0; i < 40; i++) this.rubAt(this.r.x + Math.random() * this.r.w, this.r.y + Math.random() * this.r.h, 10); this.speed = 1; return true; } return false; },
    rubAt(x, y, d) {
      if (!U.inRect(x, y, this.r, 10)) return; const k = this.r.w / 1000;
      this.c.rub((x - this.r.x) / k, (y - this.r.y) / k, 92, 0.14 + Math.min(0.22, d * 0.025));
      if (this.rnd() < 0.35) this.drops.push({ x, y, vx: (this.rnd() - 0.5) * 90, vy: -40 - this.rnd() * 60, t: 0 });
    },
    update(dt) {
      this.speed = Math.max(0, this.speed - dt * 2); sfx('wash', this.finished ? 0 : this.speed);
      this.drops = this.drops.filter(p => { p.t += dt; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < 0.6; });
      if (this.finished) return;
      this.checkT -= dt; if (this.checkT <= 0) { this.checkT = 0.3; this.frac = this.c.washedFraction(); CH.UI.process.note('Washed: ' + Math.round(this.frac * 100) + '%'); }
      if (this.frac >= 0.88) {
        this.finished = true; this.c.washDone = true; this.c.touch(); sfx('reveal', 'white'); CH.UI.process.note('');
        if (this.c.prints.some(p => p.cracked)) CH.UI.toast(T().hints.cracked, 'sunita', 5);
        CH.UI.process.show(T().process.wash, 'Continue', () => CH.Flow.afterProcess());
      }
    },
    draw(ctx, GW, H) {
      const t = App.t, S = scene('wash'), s = { water: 0.4 + 0.6 * this.speed };
      drawOr(S && S.back && (() => S.back(ctx, GW, H, t, s)), () => { ctx.fillStyle = '#9aa3a8'; ctx.fillRect(0, 0, GW, H); });
      const r = this.r; this.c.draw(ctx, r.x, r.y, r.w, r.h);
      ctx.fillStyle = 'rgba(220,235,245,0.8)'; for (const p of this.drops) { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, TAU); ctx.fill(); }
      drawOr(S && S.front && (() => S.front(ctx, GW, H, t, s)), () => {});
    },
  };

  // ======================= SUN: the dyed cloth dries on the ground before it can take a second dabu
  const Sun = {
    enter(cur) {
      this.cur = cur; this.c = cur.cloth; if (this.c.dryT == null) this.c.dryT = 0; this.said = false;
      CH.sfx('ambience', 'sun'); CH.sfx('music', 'day3');
      CH.UI.process.show(T().process.sun, T().process.toTable, () => CH.Flow.continue()); CH.UI.toast(T().hints.sun, 'sunita', 5);
    },
    exit() { CH.UI.process.hide(); },
    resize() {
      const GW = App.GW, H = App.H, s = scene('sun');
      let L = null; if (s && s.layout) CH.tryDraw(() => { L = s.layout(GW, H); });
      const a = (L && L.cloth) || { x: GW * 0.08, y: H * 0.24, w: GW * 0.84, h: H * 0.5 };
      let w = a.w, h = w / this.c.aspect; if (h > a.h) { h = a.h; w = h * this.c.aspect; }
      this.r = { x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) / 2, w, h };
    },
    down() {}, move() {}, up() {},
    key(k) { if (k === 'Enter') { CH.Flow.continue(); return true; } return false; },
    update(dt) {
      const c = this.c; c.dryT += dt; const f = U.clamp(c.dryT / 12);
      CH.UI.process.note(f < 1 ? 'Drying: ' + Math.round(f * 100) + '%' : 'Dry.');
      if (f >= 1 && !this.said) { this.said = true; c.touch(); }
    },
    draw(ctx, GW, H) {
      const t = App.t, S = scene('sun'), s = { dry: U.clamp(this.c.dryT / 12) };
      drawOr(S && S.back && (() => S.back(ctx, GW, H, t, s)), () => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f2d9a0'); g.addColorStop(1, '#b89466'); ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); });
      const r = this.r; ctx.save(); ctx.shadowColor = 'rgba(40,20,5,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; ctx.fillStyle = '#000'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.restore();
      this.c.draw(ctx, r.x, r.y, r.w, r.h);
      drawOr(S && S.front && (() => S.front(ctx, GW, H, t, s)), () => {});
    },
  };

  // ======================= BLEACH: the washed cloth on the sand in the sun, kept damp so it whitens evenly
  const Bleach = {
    enter(cur) {
      this.cur = cur; this.c = cur.cloth; this.lv = CH.lvl(cur.order, 'sun') || 1; this.sun = 0; this.done = false; this.prev = null; this.drops = []; this.rnd = U.rng(91);
      this.cols = 6; this.rows = Math.max(5, Math.round(6 / this.c.aspect)); const n = this.cols * this.rows;
      this.wet = new Array(n).fill(1); this.dryT = new Array(n).fill(0); this.rate = []; for (let k = 0; k < n; k++) this.rate.push(0.8 + 0.4 * this.rnd());
      CH.sfx('ambience', 'sun'); CH.sfx('music', null);
      CH.UI.process.show(T().process.bleach, null); CH.UI.toast(T().hints.bleach, 'sunita', 5);
      if (CH.Teach) CH.Teach.want('sun');
    },
    exit() { CH.UI.process.hide(); sfx('wash', 0); },
    resize() { Sun.resize.call(this); },
    down(x, y) { if (this.done) return; this.prev = { x, y }; this.water(x, y); },
    move(x, y) {
      if (!this.prev || this.done) return;
      const d = Math.hypot(x - this.prev.x, y - this.prev.y), n = Math.max(1, Math.ceil(d / 10));
      for (let i = 1; i <= n; i++) this.water(U.lerp(this.prev.x, x, i / n), U.lerp(this.prev.y, y, i / n));
      this.prev = { x, y }; sfx('wash', Math.min(0.5, d / 30));
    },
    up() { this.prev = null; sfx('wash', 0); },
    key(k) { if (k === ' ' && !this.done) { const r = this.r; for (let j = 0; j < 4; j++) this.water(r.x + r.w * (0.2 + 0.6 * this.rnd()), r.y + r.h * (0.2 + 0.6 * this.rnd())); return true; } return false; },
    water(x, y) {
      const r = this.r, cw = r.w / this.cols, ch = r.h / this.rows, reach = Math.max(cw, ch) * 0.95;
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        const d = Math.hypot(r.x + (i + 0.5) * cw - x, r.y + (j + 0.5) * ch - y);
        if (d < reach) { const k = j * this.cols + i; this.wet[k] = Math.min(1, this.wet[k] + 0.4); }
      }
      if (this.rnd() < 0.6) this.drops.push({ x: x + (this.rnd() - 0.5) * 20, y: y - 24, vy: 60, t: 0 });
    },
    update(dt) {
      this.drops = this.drops.filter(p => { p.t += dt; p.vy += 500 * dt; p.y += p.vy * dt; return p.t < 0.35; });
      if (this.done) return;
      this.sun = Math.min(1, this.sun + dt / 16);
      for (let k = 0; k < this.wet.length; k++) {
        this.wet[k] = Math.max(0, this.wet[k] - dt / 4.6 * this.lv * this.rate[k]);
        if (this.wet[k] <= 0) this.dryT[k] += dt;
      }
      CH.UI.process.note(T().hints.bleachNote.replace('{n}', Math.round(this.sun * 100)));
      if (this.sun >= 1) {
        const miss = this.dryT.reduce((a, v) => a + Math.min(1, v / 3), 0) / this.dryT.length;
        this.done = true; this.prev = null; sfx('wash', 0);
        this.c.proc.sunMiss = miss; this.c.tone = this.c.tone || {}; this.c.tone.yellow = miss; this.c.touch();
        CH.UI.process.note(miss > 0.15 ? T().hints.bleachPatchy : ''); sfx('reveal', 'white');
        CH.UI.process.show(T().process.bleach, 'Continue', () => CH.Flow.afterProcess());
      }
    },
    draw(ctx, GW, H) {
      const t = App.t, S = scene('sun'), sd = { dry: this.sun };
      drawOr(S && S.back && (() => S.back(ctx, GW, H, t, sd)), () => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f2d9a0'); g.addColorStop(1, '#b89466'); ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); });
      const r = this.r; ctx.save(); ctx.shadowColor = 'rgba(40,20,5,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; ctx.fillStyle = '#000'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.restore();
      this.c.draw(ctx, r.x, r.y, r.w, r.h);
      // damp cloth is a shade darker; a patch the sun has caught dry goes yellow
      const cw = r.w / this.cols, ch = r.h / this.rows, R = Math.max(cw, ch) * 0.9;
      const blot = (x, y, rgb, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')'); g.addColorStop(0.55, 'rgba(' + rgb + ',' + (a * 0.6).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2); };
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) { // soft patches: damp is a shade darker, sun-caught dry goes yellow
        const k = j * this.cols + i, w = this.wet[k], y = Math.min(1, this.dryT[k] / 3), x0 = r.x + (i + 0.5) * cw, y0 = r.y + (j + 0.5) * ch;
        if (w > 0) blot(x0, y0, '50,60,75', 0.1 * w);
        if (y > 0) blot(x0, y0, '220,184,80', 0.32 * y);
        if (!this.done && w < 0.22) { const f = 1 - w / 0.22; ctx.strokeStyle = 'rgba(255,236,190,' + (0.35 * f).toFixed(3) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x0, y0, Math.min(cw, ch) * 0.3, 0, TAU); ctx.stroke(); }
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(220,235,245,0.85)'; for (const p of this.drops) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.4, 2.6, 0, 0, TAU); ctx.fill(); }
      if (this.prev) { // the water pot, tipped
        ctx.save(); ctx.translate(this.prev.x + 6, this.prev.y - 26); ctx.rotate(-0.55);
        ctx.fillStyle = '#8A4E2C'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6E3B20'; ctx.fillRect(-6, -13, 12, 4); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-4, -4, 5, 3, -0.4, 0, TAU); ctx.fill(); ctx.restore();
      }
      drawOr(S && S.front && (() => S.front(ctx, GW, H, t, sd)), () => {});
    },
  };

  CH.Process = { boil: Boil, vat: Vat, wash: Wash, sun: Sun, bleach: Bleach };
})();
