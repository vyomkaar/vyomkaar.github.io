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
      CH.sfx('ambience', 'bhatti'); CH.sfx('music', null);
      CH.UI.process.show(T().process.boil, null); CH.UI.toast(T().hints.boilLower, null, 4);
    },
    exit() { sfx('boil', null); CH.UI.process.hide(); this.c.animating = false; },
    resize() {
      const GW = App.GW, H = App.H, s = scene('bhatti');
      let L = null; if (s && s.layout) CH.tryDraw(() => { L = s.layout(GW, H); });
      this.L = L || { mouth: { x: GW * 0.14, y: H * 0.6, w: GW * 0.72, h: 36 }, stir: { cx: GW / 2, cy: H * 0.66, r: GW * 0.26 } };
      const m = this.L.mouth; let w = m.w * 0.82, h = w / this.c.aspect; if (h > H * 0.36) { h = H * 0.36; w = h * this.c.aspect; }
      this.cw = w; this.ch = h; this.cx = m.x + m.w / 2 - w / 2; this.yUp = m.y - h - 26; this.yDown = m.y - 12;
    },
    clothY() { return U.lerp(this.yUp, this.yDown, this.drop); },
    overCloth(x, y) { return U.inRect(x, y, { x: this.cx, y: this.clothY(), w: this.cw, h: this.ch }, 30); },
    down(x, y) {
      if (this.phase === 'lower' || this.phase === 'lift') { if (this.overCloth(x, y) || this.phase === 'lift') this.grab = { y, d0: this.drop }; }
      else if (this.phase === 'stir') this.ang = Math.atan2(y - this.L.stir.cy, x - this.L.stir.cx);
    },
    move(x, y) {
      const span = this.yDown - this.yUp;
      if (this.grab && this.phase === 'lower') { this.drop = U.clamp(this.grab.d0 + (y - this.grab.y) / span); if (this.drop > 0.55) this.toStir(); }
      else if (this.grab && this.phase === 'lift') { this.drop = U.clamp(this.grab.d0 + (y - this.grab.y) / span); if (this.drop < 0.75) this.toReveal(); }
      else if (this.phase === 'stir' && this.ang != null) {
        const a = Math.atan2(y - this.L.stir.cy, x - this.L.stir.cx); let d = a - this.ang; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        this.ang = a; this.stirAngle += d; this.stirInput(Math.abs(d));
      }
    },
    up() { this.grab = null; this.ang = null; },
    key(k) {
      if (k !== ' ' && k !== 'ArrowDown' && k !== 'ArrowUp') return false;
      if (this.phase === 'lower') this.toStir(); else if (this.phase === 'stir') { this.stirAngle += 0.6; this.stirInput(0.6); } else if (this.phase === 'lift') this.toReveal();
      return true;
    },
    stirInput(d) { this.prog = Math.min(1, this.prog + d / (6 * TAU)); this.speed = Math.min(1, this.speed + d * 0.5); if (this.prog >= 1 && this.phase === 'stir') { this.phase = 'lift'; CH.UI.toast(T().hints.boilLift, null, 4); } },
    toStir() { if (this.phase !== 'lower') return; this.phase = 'stir'; this.grab = null; sfx('plunge', 1); CH.UI.toast(T().hints.boilStir, null, 5); },
    toReveal() { if (this.phase !== 'lift') return; this.phase = 'reveal'; this.grab = null; this.c.animating = true; sfx('boil', null); sfx('reveal', 'red'); },
    update(dt) {
      this.speed = Math.max(0, this.speed - dt * 1.6);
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
      const t = App.t, s = { fire: 1, steam: this.phase === 'lower' ? 0.15 : Math.max(0.2, this.prog), boil: this.phase === 'stir' ? 0.35 + 0.65 * this.speed : 0.3, dawn: this.phase === 'reveal' || this.phase === 'done' ? 0.6 + 0.4 * this.c.boil : this.prog * 0.6, stirAngle: this.stirAngle };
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
    },
  };

  // ======================= VAT: indigo, green → blue in the air
  const Vat = {
    enter(cur) {
      // dabu left without sawdust sticks and cracks in the vat: it costs craft, and it shows after the wash
      for (const p of cur.cloth.prints) if (p.paste === 'dabu' && !p.cracked && (p.sawdust ?? 1) < 0.75) { p.cracked = true; p.q = (p.q ?? 1) * 0.55; }
      this.cur = cur; this.c = cur.cloth; this.drop = 0; this.grab = null; this.holdT = 0; this.holdDepth = 0; this.counted = false; this.oxRun = false; this.wasUnder = false; this.drips = [];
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
        if (this.holdT >= 1.5 && !this.counted) {
          this.counted = true; this.c.dips.push(this.holdDepth > 0.95 ? 1 : this.holdDepth); this.c.oxid = 0; this.c.touch(); this.oxRun = false; this.note();
          CH.UI.process.show(T().process.vat, T().process.doneDip, () => CH.Flow.afterProcess());
        }
      }
      if (!this.grab) { this.drop = Math.max(0, this.drop - dt * (this.drop > 40 ? 520 : 200)); }
      if (this.counted && !this.grab && d < 0.02 && !this.oxRun) { this.oxRun = true; sfx('oxidise'); this.c.animating = true; if (this.c.dips.length === 1) CH.UI.toast(T().hints.vatAgain, null, 4); }
      if (this.oxRun) { this.c.oxid = Math.min(1, this.c.oxid + dt / 2.5); this.c.touch(); if (this.c.oxid >= 1) { this.oxRun = false; this.c.animating = false; this.counted = false; sfx('reveal', 'blue'); } }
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

  CH.Process = { boil: Boil, vat: Vat, wash: Wash, sun: Sun };
})();
