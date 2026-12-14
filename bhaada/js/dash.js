// The tempo's instrument cluster, drawn on its own small canvas in the HUD.
// Every gauge reads something the game really measures:
//   speedometer  - wheel speed, with the gear the engine model is in
//   rev counter  - the same rpm the engine sound is made from
//   tilt         - the chassis angle; past about 25 degrees the load starts to go
//   jolt         - the hardest knock the cargo took just now, against what the most
//                  fragile piece on board can take before it cracks (or a goat panics)
//   load         - pieces on board against the rated load the overload check counts
// Needles have a little mass, so they sweep and settle instead of jumping.

const TAU = Math.PI * 2;

export class Dash {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.n = { kmh: 0, rpm: 900, tilt: 0 }; this.v = { kmh: 0, rpm: 0, tilt: 0 };
    this.jolt = 0; this.peak = 0; this.peakT = 0; this.flash = 0;
  }

  // a needle as a damped spring toward its reading
  spring(key, target, dt, k = 90, d = 14) {
    // small fixed steps, so a slow frame still lands the needle where it should be
    for (let left = Math.min(0.5, dt); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(1 / 120, left), a = (target - this.n[key]) * k - this.v[key] * d;
      this.v[key] += a * h; this.n[key] += this.v[key] * h;
    }
    return this.n[key];
  }

  size() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w && (this.cv.width !== w || this.cv.height !== h)) { this.cv.width = w; this.cv.height = h; }
    this.s = r.width ? (this.cv.width / 320) : 1;
  }

  update(st, dt) {
    dt = Math.min(0.5, Math.max(0.001, dt));
    this.size();
    const ctx = this.ctx, s = this.s;
    // dial faces, ticks and numerals never move: they are painted once into a layer and copied
    const key = `${this.cv.width}x${this.cv.height}|${st.safe ?? 0}|${document.fonts?.status}`;
    if (this.baseKey !== key) { this.baseKey = key; this.paintBase(st); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    ctx.drawImage(this.base, 0, 0);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    const kmh = this.spring('kmh', st.kmh, dt), rpm = this.spring('rpm', st.rpm, dt, 60, 10), tilt = this.spring('tilt', st.tilt, dt, 50, 11);
    // the jolt bar jumps up and drains; the peak holds a moment so you can read it
    this.jolt = Math.max(st.jolt, this.jolt - dt * 0.9);
    if (st.jolt >= this.peak) { this.peak = st.jolt; this.peakT = 1.6; } else if ((this.peakT -= dt) < 0) this.peak = Math.max(st.jolt, this.peak - dt * 0.6);
    if (st.jolt >= 1) this.flash = 0.6; this.flash = Math.max(0, this.flash - dt);

    this.speedo(64, 64, 56, kmh, st);
    this.revs(170, 50, 36, rpm);
    this.gear(170, 104, st.gear, st.kmh);
    this.tiltGauge(264, 36, tilt);
    this.joltBar(216, 70, 98, st);
    this.load(216, 116, st);
  }

  paintBase(st) {
    this.base = this.base ?? document.createElement('canvas');
    this.base.width = this.cv.width; this.base.height = this.cv.height;
    const main = this.ctx; this.ctx = this.base.getContext('2d');
    this.ctx.setTransform(this.s, 0, 0, this.s, 0, 0);
    this.speedoFace(64, 64, 56, st); this.revsFace(170, 50, 36); this.gearFace(170, 104); this.tiltFace(264, 36);
    this.ctx = main;
  }

  face(x, y, r) {
    const ctx = this.ctx;
    ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#2d241c'); g.addColorStop(1, '#1d1712');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, TAU); ctx.stroke();
  }

  // angle for a value on a 240-degree dial that opens at the bottom
  ang(u) { return Math.PI * (5 / 6) + u * Math.PI * (4 / 3); }

  needle(x, y, r, u, col) {
    const ctx = this.ctx, a = this.ang(u);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-r * 0.16, -1.6); ctx.lineTo(r * 0.86, -0.6); ctx.lineTo(r * 0.86, 0.6); ctx.lineTo(-r * 0.16, 1.6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#3a3029'; ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9a25a'; ctx.beginPath(); ctx.arc(x, y, r * 0.05, 0, TAU); ctx.fill();
  }

  speedoFace(x, y, r, st) {
    const ctx = this.ctx, max = 60;
    this.face(x, y, r);
    // the band this cargo is happy at, faint, from the job's own advice if it has one
    if (st.safe) { ctx.strokeStyle = 'rgba(120,200,120,0.28)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r - 6, this.ang(0), this.ang(st.safe / max)); ctx.stroke(); }
    for (let v = 0; v <= max; v += 5) {
      const a = this.ang(v / max), big = v % 10 === 0, r0 = r - (big ? 11 : 7);
      ctx.strokeStyle = v >= 50 ? '#ff7a5c' : 'rgba(244,236,220,0.85)'; ctx.lineWidth = big ? 1.8 : 1;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); ctx.stroke();
      if (big) {
        ctx.fillStyle = 'rgba(244,236,220,0.8)'; ctx.font = '600 10px "Khand", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(v, x + Math.cos(a) * (r - 20), y + Math.sin(a) * (r - 20) + 0.5);
      }
    }
    ctx.fillStyle = 'rgba(244,236,220,0.55)'; ctx.font = '500 8.5px "Mukta", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('km/h', x, y + r * 0.8);
  }

  speedo(x, y, r, kmh, st) {
    const ctx = this.ctx, max = 60;
    // the number itself, big, at the bottom of the dial
    ctx.fillStyle = '#f6efe0'; ctx.font = '600 25px "Khand", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(Math.round(Math.max(0, st.kmh)), x, y + r * 0.62);
    this.needle(x, y, r, Math.max(-0.01, Math.min(1.02, kmh / max)), '#ff9d2e');
    // a brake lamp and a horn lamp, like the tell-tales on a real dash
    this.lamp(x - r * 0.42, y - r * 0.08, st.braking, '#ff4d3a');
    this.lamp(x + r * 0.42, y - r * 0.08, st.horn, '#ffc93a');
  }

  lamp(x, y, on, col) {
    const ctx = this.ctx;
    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }

  revsFace(x, y, r) {
    const ctx = this.ctx, max = 4000;
    this.face(x, y, r);
    ctx.strokeStyle = 'rgba(255,90,60,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r - 5, this.ang(3400 / max), this.ang(1)); ctx.stroke();
    for (let v = 0; v <= max; v += 500) {
      const a = this.ang(v / max), big = v % 1000 === 0, r0 = r - (big ? 9 : 6);
      ctx.strokeStyle = 'rgba(244,236,220,0.8)'; ctx.lineWidth = big ? 1.5 : 0.9;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); ctx.stroke();
      if (big) { ctx.fillStyle = 'rgba(244,236,220,0.7)'; ctx.font = '600 8.5px "Khand", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v / 1000, x + Math.cos(a) * (r - 16), y + Math.sin(a) * (r - 16) + 0.5); }
    }
    ctx.fillStyle = 'rgba(244,236,220,0.5)'; ctx.font = '500 7.5px "Mukta", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('rpm ×1000', x, y + r * 0.62);
  }

  revs(x, y, r, rpm) {
    const max = 4000;
    this.needle(x, y, r, Math.max(0, Math.min(1.02, rpm / max)), '#f2e6c8');
  }

  gearFace(x, y) {
    const ctx = this.ctx;
    ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.roundRect(x - 20, y - 13, 40, 22, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,0.3)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(244,236,220,0.5)'; ctx.font = '500 7.5px "Mukta", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('GEAR', x - 16, y - 1);
  }

  gear(x, y, g, kmh) {
    const ctx = this.ctx; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8ee08a'; ctx.font = '600 16px "Khand", sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(kmh < 1 ? 'N' : g, x + 16, y + 0.5);
  }

  tiltFace(x, y) {
    const ctx = this.ctx, r = 30;
    ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.arc(x, y + 6, r, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y + 6, r, Math.PI, 0); ctx.stroke();
    // marks every ten degrees, red past twenty-five
    for (let a = -40; a <= 40; a += 10) {
      const t = -Math.PI / 2 + a * Math.PI / 180;
      ctx.strokeStyle = Math.abs(a) >= 30 ? '#ff7a5c' : 'rgba(244,236,220,0.6)'; ctx.lineWidth = a === 0 ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(t) * (r - 6), y + 6 + Math.sin(t) * (r - 6)); ctx.lineTo(x + Math.cos(t) * (r - 2), y + 6 + Math.sin(t) * (r - 2)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(244,236,220,0.5)'; ctx.font = '500 7.5px "Mukta", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('TILT', x, y - 26);
  }

  tiltGauge(x, y, deg) {
    const ctx = this.ctx;
    const bad = Math.abs(deg) > 25, warn = Math.abs(deg) > 15;
    // a tempo in profile that leans as yours does
    ctx.save(); ctx.translate(x, y + 8); ctx.rotate(-deg * Math.PI / 180);
    ctx.fillStyle = bad ? '#ff6a4d' : warn ? '#ffb627' : '#f2e6c8';
    ctx.beginPath(); ctx.roundRect(-13, -9, 16, 6, 1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(3, -13); ctx.lineTo(9, -13); ctx.lineTo(12, -7); ctx.lineTo(12, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.arc(-8, -2, 2.6, 0, TAU); ctx.arc(8, -2, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = bad ? '#ff8a73' : 'rgba(244,236,220,0.75)'; ctx.font = '600 10.5px "Khand", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${Math.round(Math.abs(deg))}°`, x, y + 20);
  }

  joltBar(x, y, w, st) {
    const ctx = this.ctx, u = Math.min(1.3, this.jolt) / 1.3, pk = Math.min(1.3, this.peak) / 1.3, line = 1 / 1.3;
    ctx.fillStyle = 'rgba(244,236,220,0.5)'; ctx.font = '500 7.5px "Mukta", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('JOLT', x, y - 5);
    ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.fill();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#8ee08a'); g.addColorStop(line * 0.6, '#ffd23f'); g.addColorStop(line, '#ff7a3a'); g.addColorStop(1, '#ff3b2e');
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(x, y, w * u, 9);
    ctx.restore();
    // the line where damage starts, and the peak just now
    ctx.fillStyle = '#f6efe0'; ctx.fillRect(x + w * line - 0.75, y - 2, 1.5, 13);
    if (pk > 0.02) { ctx.fillStyle = pk >= line ? '#ff5a3a' : '#f6efe0'; ctx.fillRect(x + w * pk - 1, y + 1, 2, 7); }
    if (st.fragile) { ctx.fillStyle = 'rgba(244,236,220,0.55)'; ctx.font = '500 8px "Mukta", sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`past the line, ${st.fragile}`, x, y + 20); }
    if (this.flash > 0) { ctx.strokeStyle = `rgba(255,80,50,${this.flash * 1.4})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, 13, 6); ctx.stroke(); }
  }

  load(x, y, st) {
    if (!st.rated) return;
    const ctx = this.ctx, over = st.onBoard > st.rated;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,236,220,0.5)'; ctx.font = '500 7.5px "Mukta", sans-serif'; ctx.fillText('LOAD', x, y);
    ctx.fillStyle = over ? '#ff8a73' : '#f6efe0'; ctx.font = '600 14px "Khand", sans-serif';
    ctx.fillText(`${st.onBoard}`, x + 26, y + 1);
    const nw = ctx.measureText(`${st.onBoard}`).width;
    ctx.fillStyle = 'rgba(244,236,220,0.6)'; ctx.font = '500 9px "Mukta", sans-serif';
    ctx.fillText(`rated ${st.rated}`, x + 30 + nw, y);
  }
}
