/* Chhaap — the courtyard around the table: light that follows the day, neem shadow, dust in the light,
 * a sparrow on the rail, someone passing, and Dadosa's finger on a print that went wrong.
 * Everything here stays at the edges or stays faint: it never hides the work. With reduced motion the
 * drifting things stand still; what carries meaning (his tap on a bad print) stays. */
(function () {
  'use strict';
  const { U, App } = CH, TAU = Math.PI * 2;
  // what time it is at the table, order by order (the story's days)
  const TIME = { 1: 'morning', 2: 'morning', 3: 'noon', 4: 'morning', 5: 'noon', 6: 'evening', 7: 'morning', 8: 'noon', 9: 'evening', 10: 'morning', 11: 'afternoon', 12: 'evening' };
  const LIGHT = { // [colour, alpha, from-x, from-y] of the light falling across the table
    morning: ['255,222,160', 0.16, 0, 0], noon: ['255,250,235', 0.1, 0.5, 0], afternoon: ['255,205,130', 0.15, 1, 0.1], evening: ['255,170,90', 0.2, 1, 0.3],
  };
  const BAD = ['ghost', 'smudge', 'bleed', 'slid', 'turned', 'offRegister', 'damp'];
  const still = () => CH.save && CH.save.settings && CH.save.settings.reduced;

  CH.Ambient = {
    reset(ws) {
      this.ws = ws; this.n = ws.cloth.prints.length; this.tap = null; this.bird = null; this.birdT = 12 + Math.random() * 10; this.pass = null;
      this.passT = 35 + Math.random() * 25; this.time = (ws.order && TIME[ws.order.n]) || (ws.order && ws.order.daily ? 'noon' : 'morning');
      const r = U.rng(41); this.motes = []; for (let i = 0; i < 14; i++) this.motes.push({ x: r(), y: r(), s: 0.6 + r() * 1.2, p: r() * TAU });
      this.leaves = []; for (let i = 0; i < 7; i++) this.leaves.push({ x: r(), y: r() * 0.6, r: 18 + r() * 26, a: r() * TAU, p: r() * TAU });
    },
    update(dt, ws) {
      if (this.ws !== ws || ws.cloth.prints.length < this.n) this.reset(ws);
      const ps = ws.cloth.prints;
      if (ps.length > this.n) { // a new print: a bad one gets Dadosa's finger; any strike startles the bird
        const p = ps[ps.length - 1]; this.n = ps.length;
        if (p.f && p.f.some(k => BAD.includes(k)) && !p.spot) this.tap = { p, t: 0 };
        if (this.bird && this.bird.ph === 'sit') this.bird.ph = 'off';
      }
      if (this.tap && (this.tap.t += dt) > 1.6) this.tap = null;
      if (still()) return;
      // the sparrow: lands on the rail, hops, looks about, leaves (or is startled off)
      const b = this.bird;
      if (!b) { if ((this.birdT -= dt) < 0) { const side = Math.random() < 0.5 ? 0 : 1; this.bird = { side, y: App.H * (0.25 + Math.random() * 0.3), ph: 'in', t: 0, hop: 0, look: 1 }; } }
      else {
        b.t += dt;
        if (b.ph === 'in' && b.t > 0.7) { b.ph = 'sit'; b.t = 0; }
        else if (b.ph === 'sit') { if (Math.random() < dt * 0.8) b.hop = 0.25; if (Math.random() < dt * 0.6) b.look *= -1; b.hop = Math.max(0, b.hop - dt); if (b.t > 7) b.ph = 'off'; }
        else if (b.ph === 'off') { b.off = (b.off || 0) + dt; if (b.off > 0.8) { this.bird = null; this.birdT = 18 + Math.random() * 20; } }
      }
      // someone walks past the table: only their shadow crosses
      if (!this.pass) { if ((this.passT -= dt) < 0) this.pass = { t: 0, dir: Math.random() < 0.5 ? 1 : -1 }; }
      else if ((this.pass.t += dt) > 5) { this.pass = null; this.passT = 50 + Math.random() * 40; }
    },
    under(ctx, GW, H, ws) {
      if (this.ws !== ws) return;
      const t = App.t, m = still() ? 0 : 1;
      // neem leaves high above: soft dappled shadow drifting over the table edges
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      for (const l of this.leaves) {
        const x = (l.x * GW + Math.sin(t * 0.13 + l.p) * 24 * m), y = l.y * H + Math.cos(t * 0.11 + l.p) * 14 * m, g = ctx.createRadialGradient(x, y, 0, x, y, l.r * 2.2);
        g.addColorStop(0, 'rgba(60,70,40,0.16)'); g.addColorStop(1, 'rgba(60,70,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - l.r * 2.2, y - l.r * 2.2, l.r * 4.4, l.r * 4.4);
      }
      ctx.restore();
    },
    over(ctx, GW, H, ws) {
      if (this.ws !== ws) return;
      const t = App.t, L = LIGHT[this.time] || LIGHT.morning, m = still() ? 0 : 1;
      // the light of the hour, laid over everything, faint
      ctx.save(); ctx.globalCompositeOperation = 'soft-light';
      const g = ctx.createLinearGradient(L[2] * GW, L[3] * H, (1 - L[2]) * GW, H); g.addColorStop(0, 'rgba(' + L[0] + ',' + (L[1] * 2.2).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + L[0] + ',0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); ctx.restore();
      // dust turning in a shaft of light
      if (m) {
        ctx.save(); ctx.fillStyle = 'rgba(255,240,200,0.5)';
        for (const d of this.motes) {
          const x = (d.x * GW * 0.6 + L[2] * GW * 0.4 + Math.sin(t * 0.2 + d.p) * 30) % GW, y = (d.y * H * 0.7 + t * 4 * d.s) % (H * 0.7);
          ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 0.7 + d.p); ctx.beginPath(); ctx.arc(x, y, d.s, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      // a passer-by's shadow crossing the table
      if (this.pass) {
        const p = this.pass, f = p.t / 5, x = p.dir > 0 ? -GW * 0.4 + f * GW * 1.8 : GW * 1.4 - f * GW * 1.8, sway = Math.sin(p.t * 6) * 4;
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.translate(x, H * 0.08 + sway); ctx.rotate(0.25 * p.dir);
        const sg = ctx.createRadialGradient(0, H * 0.25, 10, 0, H * 0.25, H * 0.35); sg.addColorStop(0, 'rgba(40,30,20,0.09)'); sg.addColorStop(1, 'rgba(40,30,20,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, H * 0.25, GW * 0.09, H * 0.26, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      // the sparrow on the rail
      const b = this.bird;
      if (b) {
        const rx = b.side ? GW - 6 : 6, k = b.ph === 'in' ? 1 - U.ease.out(U.clamp(b.t / 0.7)) : b.ph === 'off' ? U.ease.inOut ? U.ease.inOut(U.clamp(b.off / 0.8)) : b.off / 0.8 : 0;
        const away = (b.side ? 1 : -1) * k * 90, x = rx + away, y = b.y - k * 70 - (b.hop > 0 ? Math.sin(b.hop / 0.25 * Math.PI) * 5 : 0), face = b.ph === 'sit' ? b.look * (b.side ? -1 : 1) : (b.side ? 1 : -1);
        this.sparrow(ctx, x, y, face, k > 0.05 ? t : null);
      }
      // Dadosa's finger: two taps on the print that went wrong
      if (this.tap) this.finger(ctx, ws, this.tap);
    },
    sparrow(ctx, x, y, face, flap) {
      ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(1, 7, 6, 1.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7A5A3C'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.6, -0.15, 0, TAU); ctx.fill(); // body
      ctx.fillStyle = '#5A3F28'; ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-12, -3); ctx.lineTo(-11, 1); ctx.closePath(); ctx.fill(); // tail
      ctx.fillStyle = '#D9C7A6'; ctx.beginPath(); ctx.ellipse(1, 2, 4.5, 2.4, -0.1, 0, TAU); ctx.fill(); // breast
      ctx.fillStyle = '#6B4A2E'; ctx.beginPath(); ctx.arc(6, -3, 3.2, 0, TAU); ctx.fill(); // head
      ctx.fillStyle = '#2A1E14'; ctx.beginPath(); ctx.arc(7, -3.6, 0.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(11.5, -2.4); ctx.lineTo(9, -1.8); ctx.fill(); // eye, beak
      ctx.fillStyle = '#4E3723'; ctx.beginPath(); // wing, beating in flight
      const w = flap != null ? Math.sin(flap * 40) * 6 : 0; ctx.ellipse(-1, -1 - w * 0.4, 5, 2.6 + Math.abs(w) * 0.5, -0.3, 0, TAU); ctx.fill();
      if (flap == null) { ctx.strokeStyle = '#3A2A1C'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 7); ctx.moveTo(2, 4); ctx.lineTo(2.5, 7); ctx.stroke(); }
      ctx.restore();
    },
    finger(ctx, ws, tap) {
      const p = tap.p, cr = ws.cr, k = ws.k, x = cr.x + p.x * k, y = cr.y + p.y * k, t = tap.t;
      const inn = U.clamp(t / 0.35), out = U.clamp((t - 1.25) / 0.35), reach = U.ease.out(inn) * (1 - U.ease.inOut(out));
      const tapZ = t > 0.35 && t < 1.25 ? Math.abs(Math.sin((t - 0.35) / 0.45 * Math.PI)) : 0, fx = x + 10, fy = y - 8 - tapZ * 6;
      const sx = U.lerp(App.GW + 40, fx + 60, reach), sy = U.lerp(-40, fy - 70, reach);
      if (reach < 0.02) return;
      ctx.save();
      if (tapZ < 0.15 && t > 0.4 && t < 1.25) { ctx.strokeStyle = 'rgba(255,240,210,' + (0.6 * (1 - tapZ / 0.15)) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + 2, y - 2, 6 + (1 - tapZ / 0.15) * 6, 0, TAU); ctx.stroke(); }
      const a = Math.atan2(fy - sy, fx - sx), L = Math.hypot(fx - sx, fy - sy), SK = '#9A6A48', SD = '#73492F';
      ctx.translate(sx, sy); ctx.rotate(a);
      const cap = (x0, x1, y, r) => { ctx.beginPath(); ctx.moveTo(x0, y - r); ctx.lineTo(x1, y - r); ctx.arc(x1, y, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x0, y + r); ctx.arc(x0, y, r, Math.PI / 2, Math.PI * 1.5); ctx.fill(); };
      ctx.fillStyle = 'rgba(30,15,5,0.16)'; ctx.save(); ctx.translate(8, 12); cap(-40, L - 30, 0, 13); cap(L - 30, L - 2, -3, 3.4); ctx.restore(); // shadow on the cloth
      ctx.fillStyle = SK; cap(L - 92, L - 44, 0, 10.5); // forearm
      const sl = ctx.createLinearGradient(0, -15, 0, 15); sl.addColorStop(0, '#F6EFE2'); sl.addColorStop(1, '#D9CDB6'); ctx.fillStyle = sl; // kurta sleeve, a fold at the cuff
      ctx.beginPath(); ctx.moveTo(-60, -15); ctx.lineTo(L - 84, -14); ctx.quadraticCurveTo(L - 76, 0, L - 84, 14); ctx.lineTo(-60, 15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(110,90,60,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L - 100, -12); ctx.quadraticCurveTo(L - 104, 0, L - 99, 12); ctx.stroke();
      ctx.fillStyle = SK; ctx.beginPath(); ctx.moveTo(L - 54, -11); ctx.quadraticCurveTo(L - 34, -14, L - 24, -7); ctx.lineTo(L - 22, 10); ctx.quadraticCurveTo(L - 36, 15, L - 54, 11); ctx.closePath(); ctx.fill(); // palm, back of the hand up
      ctx.fillStyle = SD; for (const [dy, r] of [[1.5, 4.3], [6.5, 4.1], [11, 3.6]]) { ctx.beginPath(); ctx.arc(L - 24, dy, r, 0, Math.PI * 2); ctx.fill(); } // three fingers curled under
      ctx.fillStyle = SK; cap(L - 26, L - 3, -4.2, 3.6); // the pointing finger
      ctx.fillStyle = SD; ctx.save(); ctx.translate(L - 46, -11); ctx.rotate(0.35); cap(0, 13, 0, 3.4); ctx.restore(); // thumb along the side
      ctx.strokeStyle = 'rgba(60,35,20,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(L - 14, -7.6); ctx.lineTo(L - 14, -0.8); ctx.moveTo(L - 40, -6); ctx.quadraticCurveTo(L - 34, -3, L - 30, -6); ctx.stroke(); // knuckle creases
      ctx.fillStyle = 'rgba(255,232,205,0.55)'; ctx.beginPath(); ctx.ellipse(L - 4.5, -5, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); // nail
      ctx.restore();
    },
  };
})();
