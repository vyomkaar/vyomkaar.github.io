// Side-view renderer. World units are metres, y up. Everything is drawn in code: no images.
import { ITEMS } from './tuning.js';
import { cattle } from './cattle.js';
import { dogItem, charaItem, seatedGuest } from './riddle-art.js';
// the road has a near lane (where the tempo runs) and a far lane behind it; the verge starts ROAD_FAR behind the driving line
export const ROAD_FAR = 0.56, FAR_LANE = 0.36;
import { BED, HOOK_FRONT, HOOK_REAR } from './world.js';

import { SKIES, hash, vnoise, mix, shade, drawBackdrop, drawRoadside, drawPlace, drawTufts, DEVA, figure } from './scenery.js';
import { mumbaiBackdrop, mumbaiRoadside, mumbaiPlace, M_BOARD, drawFlood, drawFloodFront, drawDecks, drawParapet, drawJoint, drawGate, drawBus, drawCart, drawGanpati, drawBox, drawMurtiItem } from './mumbai-art.js';

export class Renderer {
  // size: a fixed { w, h } in pixels for an offscreen renderer (the vertical clip); omit to fill the window
  constructor(canvas, size) {
    // opaque: the sky covers every pixel, and an opaque canvas is cheaper for the browser to composite
    this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.cam = { x: 0, y: 1, s: 60 };
    this.parts = [];
    this.fixed = size ?? null;
    this.portrait = !!size && size.h > size.w;
    this.resize();
    if (!size) addEventListener('resize', () => this.resize());
  }

  resize() {
    // q drops when frames run long, so a cheap phone keeps its frame rate
    this.q = this.q ?? 1;
    // past 1.5 the extra pixels cost a phone far more than they add to flat, drawn art
    this.dpr = this.fixed ? 1 : Math.min(1.5, devicePixelRatio || 1) * this.q;
    this.W = this.fixed ? this.fixed.w : innerWidth; this.H = this.fixed ? this.fixed.h : innerHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    // the backdrop (sky, hills, village, tree line) is painted at half resolution
    this.bg = this.bg ?? document.createElement('canvas');
    this.bgScale = 0.5;
    this.bg.width = Math.max(1, Math.round(this.W * this.bgScale)); this.bg.height = Math.max(1, Math.round(this.H * this.bgScale));
    this.bgc = this.bg.getContext('2d');
  }

  adapt(frameMs) {
    this.ft = (this.ft ?? 16) * 0.95 + frameMs * 0.05;
    this.adaptT = (this.adaptT ?? 0) + frameMs;
    if (this.adaptT < 1500) return;
    this.adaptT = 0;
    // frames that miss 60 fps (an average over ~18 ms) lower the resolution a step; it comes back
    // only after several good windows, and never above a level that was already too slow
    const q0 = this.q;
    this.qCap = this.qCap ?? 1; this.good = this.good ?? 0;
    if (this.ft > 18.5 && this.q > 0.55) {
      if (this.good === 0 && this.raised) this.qCap = Math.min(this.qCap, this.q - 0.05);   // just went up and it did not hold
      this.q = Math.max(0.55, this.q - 0.15); this.good = 0; this.raised = false;
    } else if (this.ft < 17.4) {
      if (++this.good >= 4 && this.q < this.qCap) { this.q = Math.min(this.qCap, this.q + 0.1); this.good = 0; this.raised = true; }
    } else this.good = 0;
    if (q0 !== this.q) this.resize();
  }

  // camera ------------------------------------------------------------------------------
  follow(v, mode, dt, extraTop = 0) {
    const c = this.cam, ch = v.chassis;
    // a canvas with no size yet (a hidden tab) has nothing to frame; a camera that went bad snaps back
    if (!(this.W > 0 && this.H > 0)) return;
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.s) || c.s <= 0) { c.x = ch.x; c.y = ch.y + 1.3; c.s = this.H / 7; mode = 'snap'; }
    let tx, ty, viewH;
    if (mode === 'load') {
      // frame the tempo in the space to the right of the loading panel
      const inset = this.inset ?? 0, free = Math.max(200, this.W - inset);
      viewH = Math.max(6.4, 7.2 * this.H / free);
      const s = this.H / viewH;
      tx = ch.x + 0.2 - inset / 2 / s; ty = ch.y + 1.35;
    }
    else {
      // look ahead by speed, but a smoothed speed: a bump that spins the wheels for a moment
      // should not jerk the whole view forward
      const raw = Math.abs(v.speedX ?? 0);
      this.spSm = mode === 'snap' || this.spSm == null ? raw : this.spSm + (raw - this.spSm) * (1 - Math.exp(-dt * 1.8));
      const sp = this.spSm;
      tx = ch.x + 1.2 + Math.max(-2, Math.min(5, sp * 0.45));
      ty = ch.y + 1.3 + extraTop * 0.35;
      viewH = 7.0 + Math.min(2.0, sp * 0.15) + extraTop * 0.7;
    }
    if (mode === 'title') tx -= (this.inset ?? 0) / 2 / (this.H / viewH);
    if (this.portrait) { viewH *= 1.12; ty += 0.5; tx = ch.x + 0.2; }
    // keep the hazard ahead on screen: lean the camera toward it, up to 6 m
    if (v.focus != null && mode === 'drive' && !this.portrait) {
      // frame the tempo and the hazard together: centre between them, and pull back if they don't fit
      const lo = ch.x - 2.4, hi = v.focus + 0.8, aspect = this.W / this.H;
      viewH = Math.min(viewH * 1.7, Math.max(viewH, (hi - lo) / aspect));
      const half = viewH * aspect / 2;
      tx = Math.max(tx, Math.min(lo + half, hi - half));
    }
    // on a touch screen the pedals cover the bottom of the screen: lift the road above them
    if (this.touchLift && mode !== 'load' && mode !== 'title') ty -= viewH * 0.17;
    // the dashboard takes the bottom-left corner: keep the road and the tempo above it
    else if (this.hudLift && mode !== 'load' && mode !== 'title') ty -= viewH * this.hudLift;
    if (!Number.isFinite(tx) || !Number.isFinite(ty) || !(viewH > 0)) return;
    if (Math.abs(tx - c.x) > 14 || Math.abs(ty - c.y) > 8) mode = 'snap';
    const k = mode === 'snap' ? 1 : 1 - Math.exp(-dt * 3.2);
    const sTarget = this.H / viewH;
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * (mode === 'snap' ? 1 : 1 - Math.exp(-dt * 2.4));
    c.s += (sTarget - c.s) * (mode === 'snap' ? 1 : 1 - Math.exp(-dt * 1.5));
  }

  toScreen(x, y) { const c = this.cam; return { x: (x - c.x) * c.s + this.W / 2, y: this.H / 2 - (y - c.y) * c.s }; }
  toWorld(sx, sy) { const c = this.cam; return { x: (sx - this.W / 2) / c.s + c.x, y: (this.H / 2 - sy) / c.s + c.y }; }
  worldT() { const c = this.cam, d = this.dpr; this.ctx.setTransform(c.s * d, 0, 0, -c.s * d, (this.W / 2 - c.x * c.s) * d, (this.H / 2 + c.y * c.s) * d); }
  screenT() { this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }

  // frame -------------------------------------------------------------------------------
  draw(game, v, opts = {}) {
    const ctx = this.ctx, sky = SKIES[game.job.sky] ?? SKIES.noon, road = game.road;
    const dtc = Math.min(0.1, opts.dt ?? 0.016);
    this.clock = (this.clock ?? 0) + dtc;
    this.speedX = v.speedX ?? 0;
    // one wind for the whole world, blowing toward -x: a steady breeze with gusts that build and die
    this.wind = 2.6 + 1.6 * vnoise(this.clock * 0.13) + 1.2 * Math.max(0, vnoise(this.clock * 0.47 + 7) - 0.45) * 2 + (game.gustNow ?? 0) * 0.7;
    this.city = game.job.city;
    this.marks = game.job.marks; this.routeLen = game.finish ? game.finish.x : 400;
    this.drift = (this.drift ?? 0) + this.wind * dtc;
    // a short shake on hard hits
    const sh = this.noShake ? 0 : this.shake ?? 0, ox = (Math.random() - 0.5) * sh, oy = (Math.random() - 0.5) * sh;
    this.shake = sh * Math.exp(-(opts.dt ?? 0.016) * 9); if (this.shake < 0.004) this.shake = 0;
    this.cam.x += ox; this.cam.y += oy;
    try { this.drawFrame(game, v, opts, sky, road); } finally { this.cam.x -= ox; this.cam.y -= oy; }
  }

  drawFrame(game, v, opts, sky, road) {
    const ctx = this.ctx;
    // backdrop into the half-resolution layer, then one copy
    const main = this.ctx;
    this.ctx = this.bgc;
    this.bgc.setTransform(this.bgScale, 0, 0, this.bgScale, 0, 0);
    this.drawSky(sky);
    this.ctx = main;
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.imageSmoothingEnabled = true;
    main.drawImage(this.bg, 0, 0, this.cv.width, this.cv.height);
    this.worldT();
    const x0 = this.cam.x - this.W / 2 / this.cam.s - 2, x1 = this.cam.x + this.W / 2 / this.cam.s + 2;
    this.groundAt = (x) => road.heightAt(x);
    const mum = this.city === 'mumbai';
    // in Mumbai the buildings can stand lower than the road (beside a flyover), so the far lane goes over them
    if (mum) { mumbaiRoadside(this, game, sky, x0, x1, v); this.drawFarLane(game, sky, x0, x1); }
    else { this.drawFarLane(game, sky, x0, x1); drawRoadside(this, game, sky, x0, x1, v); }
    // the start and end places are drawn only when they are on screen (with room for who waits beside them)
    const seen = (px) => px > x0 - 18 && px < x1 + 18;
    const place = mum ? (g, px, which) => this.drawMumbaiPlace(g, px, which, sky) : (g, px, which) => drawPlace(this, g, px, which, sky);
    if (seen(-9)) place(game, -9, 'start');
    if (game.finish && seen(game.finish.x + game.finish.len * 0.5)) place(game, game.finish.x + game.finish.len * 0.5, 'end');
    if (road.decks?.length) drawParapet(this, road, x0, x1);
    drawTufts(this, game, sky, x0, x1);
    for (const e of v.ents) if (e.type === 'truck' && e.aside > 0.01) this.drawTruck(e, sky);
    this.drawGround(game, sky, x0, x1, v.t);
    if (road.decks?.length) drawDecks(this, road, sky, x0, x1);
    this.drawFeatures(game, v, sky, x0, x1);
    for (const e of v.ents) if (e.type === 'cow') this.drawCow(e, game);
    for (const e of v.ents) if (e.type === 'naka') this.drawNaka(e);
    for (const e of v.ents) if (e.type === 'baraat' && e.state !== 'gone') this.drawBaraat(e, v.t);
    for (const e of v.ents) if (e.type === 'auto' && !(e.state === 'gone' && e.goneT > 1.2)) this.drawAuto(e, v.t);
    for (const e of v.ents) if (e.type === 'truck' && e.aside <= 0.01 && e.state !== 'gone') this.drawTruck(e, sky);
    for (const e of v.ents) if (e.type === 'gate' && e.x > x0 - 6 && e.x < x1 + 6) drawGate(this, road, e, v.t, false);
    this.drawTempo(v, opts);
    for (const f of road.floods ?? []) if (f.x + f.len > x0 && f.x < x1) drawFloodFront(this, road, f);
    this.drawFlag(v, opts.dt ?? 0.016);
    this.drawParticles(opts.dt ?? 0.016);
    if (sky.rain) this.drawRain(v.t);
    if (opts.loadOverlay) this.drawLoadOverlay(game, v, opts.loadOverlay);
    // hazy distance tint over the far edge for depth
    this.screenT();
  }

  drawSky(sky) { (this.city === 'mumbai' ? mumbaiBackdrop : drawBackdrop)(this, sky); }

  // a Mumbai place: the name board on posts behind it, the place, the finish marks on the road
  drawMumbaiPlace(game, x, which, sky) {
    const ctx = this.ctx, y = game.road.vergeAt(x) - 0.05, job = game.job;
    const name = which === 'start' ? job.from : game.finish.name, kind = which === 'start' ? job.places?.from : job.places?.to;
    const boardY = y + (M_BOARD[kind] ?? 6.4);
    this.signPosts(x, y, boardY, this.signWidth(name, 0.34), '#4f4a42');
    mumbaiPlace(this, game, x, y, kind, which, sky);
    this.signText(x, boardY, name, which === 'start' ? '#2d6b45' : '#8f2b1e', 0.34);
    if (which === 'end') {
      const fz = game.finish;
      ctx.fillStyle = 'rgba(244,240,226,0.9)';
      for (const fx of [fz.x, fz.x + fz.len]) { const fy = game.road.heightAt(fx); ctx.fillRect(fx - 0.06, fy - 0.02, 0.12, 0.06); }
      ctx.fillStyle = 'rgba(244,240,226,0.4)';
      for (let q = fz.x; q < fz.x + fz.len; q += 0.8) { const fy = game.road.heightAt(q); ctx.fillRect(q, fy - 0.01, 0.4, 0.03); }
    }
  }

  // the width of a sign board in metres, so posts can stand under its edges
  signWidth(text, size) {
    const ctx = this.ctx, px = size * this.cam.s;
    ctx.save(); ctx.font = `700 ${px}px "Mukta", "Segoe UI", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + px * 1.2; ctx.restore();
    return w / this.cam.s;
  }
  signPosts(x, y0, y1, w, col = '#5a5a52') {
    const d = Math.max(0.2, w / 2 - Math.min(0.45, w * 0.12)), ctx = this.ctx;
    ctx.fillStyle = col; ctx.fillRect(x - d - 0.045, y0, 0.09, y1 - y0); ctx.fillRect(x + d - 0.045, y0, 0.09, y1 - y0);
  }

  signText(x, y, text, bg, size) {
    const ctx = this.ctx, p = this.toScreen(x, y), px = size * this.cam.s;
    this.screenT();
    ctx.font = `700 ${px}px "Mukta", "Segoe UI", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + px * 1.2;
    ctx.fillStyle = bg; ctx.fillRect(p.x - w / 2, p.y - px * 1.5, w, px * 1.6);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, px * 0.06); ctx.strokeRect(p.x - w / 2 + px * 0.15, p.y - px * 1.35, w - px * 0.3, px * 1.3);
    ctx.fillStyle = '#f6f1e4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, p.x, p.y - px * 0.7);
    this.worldT();
  }

  // the far half of the road, seen beyond the lane the tempo drives in: the same surface,
  // a touch hazier, a dashed centre line on tar, the far edge line, then the grass verge
  drawFarLane(game, sky, x0, x1) {
    const ctx = this.ctx, road = game.road, step = 0.5;
    const xs = []; for (let x = Math.floor(x0 / step) * step; x <= x1 + step; x += step) xs.push(x);
    let i = 0;
    while (i < xs.length - 1) {
      const surf = road.surfAt(xs[i]); let j = i;
      while (j < xs.length - 1 && road.surfAt(xs[j + 1]) === surf) j++;
      const seg = xs.slice(i, Math.min(xs.length, j + 2));
      const col = surf === 'tar' ? sky.road : sky.kachha;
      ctx.fillStyle = shade(col, surf === 'tar' ? 0.07 : 0.05); ctx.beginPath();
      seg.forEach((x, k) => (k ? ctx.lineTo(x, road.baseAt(x) + ROAD_FAR) : ctx.moveTo(x, road.baseAt(x) + ROAD_FAR)));
      for (let k = seg.length - 1; k >= 0; k--) ctx.lineTo(seg[k], road.baseAt(seg[k]) - 0.05);
      ctx.closePath(); ctx.fill();
      // the far edge, and grass at the verge
      ctx.strokeStyle = surf === 'tar' ? shade(sky.edge, -0.12) : shade(col, -0.12); ctx.lineWidth = 0.03;
      ctx.beginPath(); seg.forEach((x, k) => (k ? ctx.lineTo(x, road.baseAt(x) + ROAD_FAR - 0.03) : ctx.moveTo(x, road.baseAt(x) + ROAD_FAR - 0.03))); ctx.stroke();
      ctx.strokeStyle = sky.verge; ctx.lineWidth = 0.08;
      ctx.beginPath(); seg.forEach((x, k) => (k ? ctx.lineTo(x, road.baseAt(x) + ROAD_FAR + 0.03) : ctx.moveTo(x, road.baseAt(x) + ROAD_FAR + 0.03))); ctx.stroke();
      if (surf === 'tar') {   // dashed centre line between the lanes
        ctx.strokeStyle = 'rgba(240,236,222,0.75)'; ctx.lineWidth = 0.028;
        for (const x of seg) if (Math.floor(x / 1.5) % 2 === 0 && x + step <= seg[seg.length - 1]) { ctx.beginPath(); ctx.moveTo(x, road.baseAt(x) + 0.17); ctx.lineTo(x + step, road.baseAt(x + step) + 0.17); ctx.stroke(); }
      }
      i = j + 1;
    }
  }

  drawGround(game, sky, x0, x1, t) {
    const ctx = this.ctx, pts = game.road.points;
    let i0 = 0, lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].x < x0) lo = m; else hi = m; } i0 = lo;
    let i1 = i0; while (i1 < pts.length - 1 && pts[i1].x < x1) i1++;
    const bottom = this.cam.y - this.H / this.cam.s;
    // earth
    const g = ctx.createLinearGradient(0, this.cam.y, 0, bottom);
    g.addColorStop(0, sky.earth[0]); g.addColorStop(1, sky.earth[1]);
    const under = game.road.underAt ?? (() => null), gy = (p) => under(p.x) ?? p.y;
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(pts[i0].x, bottom);
    for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, gy(pts[i]));
    ctx.lineTo(pts[i1].x, bottom); ctx.closePath(); ctx.fill();
    // verge just under the road, and faint strata deeper down
    ctx.strokeStyle = shade(sky.earth[0], -0.18); ctx.lineWidth = 0.5;
    ctx.beginPath(); for (let i = i0; i <= i1; i += 2) i === i0 ? ctx.moveTo(pts[i].x, gy(pts[i]) - 0.55) : ctx.lineTo(pts[i].x, gy(pts[i]) - 0.55); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 0.06;
    for (const d of [1.3, 2.1, 3.4]) { ctx.beginPath(); for (let i = i0; i <= i1; i += 4) { const y = gy(pts[i]) - d - vnoise(pts[i].x * 0.2 + d) * 0.4; i === i0 ? ctx.moveTo(pts[i].x, y) : ctx.lineTo(pts[i].x, y); } ctx.stroke(); }
    // surface band: tar or kachha, drawn as runs
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    let run = null;
    const flush = () => { if (run && run.pts.length > 1) {
      ctx.strokeStyle = run.surf === 'tar' ? sky.road : sky.kachha; ctx.lineWidth = 0.34;
      ctx.beginPath(); run.pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y - 0.16) : ctx.moveTo(p.x, p.y - 0.16)); ctx.stroke();
      ctx.strokeStyle = run.surf === 'tar' ? sky.edge : shade(sky.kachha, 0.15); ctx.lineWidth = 0.035;
      ctx.beginPath(); run.pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y - 0.01) : ctx.moveTo(p.x, p.y - 0.01)); ctx.stroke();
    } };
    for (let i = i0; i <= i1; i++) {
      const s = game.road.surfAt(pts[i].x);
      if (!run || run.surf !== s) { flush(); run = { surf: s, pts: run ? [run.pts[run.pts.length - 1]] : [] }; }
      run.pts.push(pts[i]);
    }
    flush();
    // a road that has lived: tar patches and cracks, oil drips where trucks stand, ruts in kachha
    for (let k = Math.floor(x0 / 6); k < x1 / 6; k++) {
      const x = k * 6 + hash(k * 1.31) * 4, surf = game.road.surfAt(x), y = game.road.heightAt(x), b = game.road.baseAt(x);
      const r = hash(k * 2.77);
      if (surf === 'tar') {
        if (r < 0.35) {   // a repair patch, darker and squarer than the road around it
          const w = 0.8 + hash(k * 3.1) * 1.6, far = hash(k * 4.3) < 0.5;
          ctx.fillStyle = 'rgba(20,20,22,0.28)';
          ctx.beginPath(); ctx.roundRect(x, far ? b + 0.08 : y - 0.3, w, far ? 0.3 : 0.24, 0.03); ctx.fill();
        } else if (r < 0.6) {   // a crack wandering across the lane
          ctx.strokeStyle = 'rgba(15,15,15,0.35)'; ctx.lineWidth = 0.012;
          ctx.beginPath(); ctx.moveTo(x, y - 0.04);
          for (let q = 1; q <= 5; q++) ctx.lineTo(x + q * 0.14 + (hash(k + q) - 0.5) * 0.1, y - 0.04 - q * 0.05 + (hash(k * 2 + q) - 0.5) * 0.04);
          ctx.stroke();
        } else if (r < 0.75) {   // oil drips on the far lane
          ctx.fillStyle = 'rgba(10,10,14,0.22)';
          for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.ellipse(x + q * 0.4 + hash(k + q * 7) * 0.2, b + 0.3 + hash(k * q + 1) * 0.1, 0.12 + hash(k + q) * 0.1, 0.025, 0, 0, Math.PI * 2); ctx.fill(); }
        }
      } else if (surf === 'kachha' && r < 0.7) {   // wheel ruts pressed into the dirt
        ctx.strokeStyle = 'rgba(90,60,35,0.28)'; ctx.lineWidth = 0.04;
        ctx.beginPath(); ctx.moveTo(x, b + 0.12); ctx.lineTo(x + 4, game.road.baseAt(x + 4) + 0.12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 0.5, b + 0.36); ctx.lineTo(x + 3.5, game.road.baseAt(x + 3.5) + 0.36); ctx.stroke();
      }
    }
    // the dusty edge where the road ends and the earth begins
    ctx.strokeStyle = 'rgba(190,150,105,0.5)'; ctx.lineWidth = 0.09;
    ctx.beginPath(); for (let i = i0; i <= i1; i += 2) { const p = pts[i]; i === i0 || under(p.x) != null ? ctx.moveTo(p.x, p.y - 0.37) : ctx.lineTo(p.x, p.y - 0.37); } ctx.stroke();
    ctx.fillStyle = 'rgba(70,50,35,0.45)';
    for (let k = Math.floor(x0 * 4); k < x1 * 4; k++) { if (hash(k * 0.7) < 0.55 || under(k / 4) != null) continue; const x = k / 4 + hash(k) * 0.2; ctx.fillRect(x, game.road.heightAt(x) - 0.41 - hash(k * 1.9) * 0.05, 0.035, 0.03); }
    // pebbles on kachha
    ctx.fillStyle = 'rgba(60,45,30,0.35)';
    for (let k = Math.floor(x0 * 3); k < x1 * 3; k++) {
      const x = k / 3 + hash(k) * 0.3;
      if (game.road.surfAt(x) !== 'kachha' || hash(k * 1.7) < 0.5) continue;
      ctx.fillRect(x, game.road.heightAt(x) - 0.08 - hash(k * 2.3) * 0.2, 0.05, 0.035);
    }
  }

  drawFeatures(game, v, sky, x0, x1) {
    const ctx = this.ctx, road = game.road, t = v.t;
    for (const e of game.road.feats) {
      if (e.x + (e.type === 'flood' ? e.len : 0) < x0 - 6 || e.x > x1 + 6) continue;
      if (e.type === 'breaker' && e.marked) {
        for (let q = -0.42; q < 0.42; q += 0.14) {
          ctx.strokeStyle = Math.round((q + 0.42) / 0.14) % 2 ? '#e6c229' : '#1d1d1b'; ctx.lineWidth = 0.05;
          ctx.beginPath(); ctx.moveTo(e.x + q, road.heightAt(e.x + q) - 0.01); ctx.lineTo(e.x + q + 0.14, road.heightAt(e.x + q + 0.14) - 0.01); ctx.stroke();
        }
        this.postSign(e.x - 9, road.vergeAt(e.x - 9), 'bump');
      } else if (e.type === 'pothole' || e.type === 'puddle') {
        const w = (e.w ?? 1.6) / 2 + (e.water || e.type === 'puddle' ? 0.35 : 0);
        if (e.water || e.type === 'puddle') {
          const lvl = road.baseAt(e.x) - 0.015;
          ctx.fillStyle = 'rgba(92,84,66,0.92)';
          ctx.beginPath(); ctx.moveTo(e.x - w, lvl);
          for (let q = e.x - w; q <= e.x + w; q += 0.05) ctx.lineTo(q, Math.min(lvl, road.heightAt(q) - 0.0));
          ctx.lineTo(e.x + w, lvl); ctx.closePath(); ctx.fill();
          ctx.fillRect(e.x - w, lvl - 0.03, w * 2, 0.03);
          ctx.strokeStyle = 'rgba(220,226,222,0.55)'; ctx.lineWidth = 0.02;
          ctx.beginPath(); ctx.moveTo(e.x - w, lvl); ctx.lineTo(e.x + w, lvl); ctx.stroke();
          // only water over a real hole moves: something below disturbs the surface
          if (e.type === 'pothole') {
            const ph = (t * 0.7) % 1;
            ctx.strokeStyle = `rgba(230,236,232,${0.45 * (1 - ph)})`; ctx.lineWidth = 0.015;
            ctx.beginPath(); ctx.ellipse(e.x, lvl + 0.005, 0.1 + ph * w * 0.8, 0.015, 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else if (e.type === 'flood') {
        drawFlood(this, road, e, t, sky);
      } else if (e.type === 'joint') {
        drawJoint(ctx, road, e.x);
      } else if (e.type === 'sign') {
        const y = road.vergeAt(e.x);
        this.signPosts(e.x, y, y + 2.2, this.signWidth(e.text, 0.3));
        this.signText(e.x, y + 2.2, e.text, '#1f5a3a', 0.3);
      }
    }
    for (const e of v.ents) {
      if (e.x < x0 - 10 || e.x > x1 + 10) continue;
      if (e.type === 'gate') drawGate(this, road, e, t, true);
      else if (e.type === 'check') {
        const y = road.vergeAt(e.x + 3);
        ctx.fillStyle = '#efeae0'; ctx.beginPath(); ctx.moveTo(e.x + 2.8, y); ctx.lineTo(e.x + 3.3, y); ctx.lineTo(e.x + 3.3, y + 0.55); ctx.arc(e.x + 3.05, y + 0.55, 0.25, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e4b22c'; ctx.beginPath(); ctx.moveTo(e.x + 2.8, y + 0.55); ctx.arc(e.x + 3.05, y + 0.55, 0.25, Math.PI, 0, true); ctx.closePath(); ctx.fill();
        if (game.job.endless) {
          // on the open road a boy waits at each milestone with a can of diesel at his feet
          const yb = road.vergeAt(e.x + 4.2);
          figure(ctx, e.x + 4.2, yb, { body: '#c8c2b0', legs: '#4a4640', h: 1.35, skin: '#7a4a30' });
          ctx.fillStyle = '#2f6b3a'; ctx.fillRect(e.x + 4.55, yb, 0.36, 0.46);
          ctx.fillStyle = '#1f2a20'; ctx.fillRect(e.x + 4.6, yb + 0.46, 0.1, 0.08); ctx.fillRect(e.x + 4.7, yb + 0.5, 0.18, 0.04);
        }
      } else if (e.type === 'rock') {
        // drawn by the ground fixture shape; add a shadow tone
        ctx.fillStyle = '#7d776c';
        ctx.beginPath(); ctx.moveTo(e.x - e.s * 2.2, e.y - 0.04); ctx.lineTo(e.x + e.s * 2.0, e.y - 0.04); ctx.lineTo(e.x + e.s, e.y + e.s * 0.8); ctx.lineTo(e.x - e.s * 0.2, e.y + e.s); ctx.lineTo(e.x - e.s * 1.2, e.y + e.s * 0.7); ctx.closePath(); ctx.fill();
      } else if (e.type === 'bridge') {
        // the nala below; in flood it rises with every crossing, brown and quick
        const yb = road.baseAt(e.x), wy = yb - 2.15 + (e.rise ?? 0), flood = !!e.flood;
        const inset = Math.max(0.15, 0.6 - (e.rise ?? 0) * 0.3);
        ctx.fillStyle = flood ? 'rgba(112,94,66,0.92)' : 'rgba(74,86,78,0.9)'; ctx.fillRect(e.x + inset, yb - 2.6, e.len - inset * 2, wy - yb + 2.6);
        ctx.strokeStyle = flood ? 'rgba(230,215,185,0.45)' : 'rgba(200,210,205,0.4)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(e.x + inset, wy); ctx.lineTo(e.x + e.len - inset, wy); ctx.stroke();
        if (flood) {
          // the current runs across the frame: streaks and a bit of foam that drift with it
          const T = this.clock ?? 0;
          ctx.strokeStyle = 'rgba(235,225,200,0.35)'; ctx.lineWidth = 0.025; ctx.beginPath();
          for (let i = 0; i < 9; i++) { const sx = e.x + inset + ((i * 1.7 + T * 1.6) % (e.len - inset * 2 - 0.6)), sy = wy - 0.08 - (i % 3) * 0.13; ctx.moveTo(sx, sy); ctx.lineTo(sx + 0.45, sy); }
          ctx.stroke();
        }
        // posts and a handrope
        ctx.fillStyle = '#5b4a36';
        ctx.fillRect(e.x - 0.15, yb - 0.3, 0.14, 1.4); ctx.fillRect(e.x + e.len + 0.01, yb - 0.3, 0.14, 1.4);
        ctx.strokeStyle = '#c9ad78'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(e.x - 0.08, yb + 1.05);
        for (const p of v.planks) ctx.lineTo(p.x, p.y + 0.85); ctx.lineTo(e.x + e.len + 0.08, yb + 1.05); ctx.stroke();
      } else if (e.type === 'beam') {
        // a railway underbridge: abutments either side, a steel deck above
        const y = e.y;
        ctx.fillStyle = '#8f8a80';
        ctx.fillRect(e.x - 4.6, road.baseAt(e.x - 3.5) - 0.2, 2.6, y - road.baseAt(e.x - 3.5) + 1.2);
        ctx.fillRect(e.x + 2.0, road.baseAt(e.x + 3.5) - 0.2, 2.6, y - road.baseAt(e.x + 3.5) + 1.2);
        ctx.fillStyle = '#3f4447'; ctx.fillRect(e.x - 4.6, y, 9.2, 0.7);
        ctx.fillStyle = '#5b6266'; for (let q = -4.4; q < 4.6; q += 0.6) ctx.fillRect(e.x + q, y + 0.1, 0.08, 0.5);
        ctx.fillStyle = '#2a2a28'; ctx.fillRect(e.x - 4.6, y + 0.7, 9.2, 0.08);
        this.signText(e.x, y - 0.08, `Height ${e.clear.toFixed(2)} m`, '#a33227', 0.22);
      }
    }
    // bridge planks
    ctx.fillStyle = '#7a5c3c'; ctx.strokeStyle = '#4c3826'; ctx.lineWidth = 0.02;
    for (const p of v.planks) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillRect(-0.49, -0.08, 0.98, 0.16); ctx.strokeRect(-0.49, -0.08, 0.98, 0.16); ctx.restore();
    }
  }

  postSign(x, y, kind) {
    const ctx = this.ctx;
    ctx.fillStyle = '#5a5a52'; ctx.fillRect(x - 0.04, y, 0.08, 1.9);
    ctx.fillStyle = '#f2efe6'; ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(x, y + 2.35); ctx.lineTo(x + 0.33, y + 1.78); ctx.lineTo(x - 0.33, y + 1.78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d1d1b'; ctx.beginPath(); ctx.ellipse(x, y + 1.9, 0.14, 0.06, 0, Math.PI, 0, true); ctx.fill();
  }

  drawCow(e, game) {
    if (e.state === 'gone') return;
    const ctx = this.ctx;
    // once it decides to move, it walks across the far lane and off onto the verge
    const k = e.state === 'leaving' ? Math.min(1, e.leave / 2.4) : 0;
    const x = e.x + k * 1.3, y = e.y + k * ROAD_FAR;
    ctx.save(); ctx.globalAlpha = 1 - Math.max(0, k - 0.75) * 3.2; ctx.translate(x, y); const sc = 1 - k * 0.1; ctx.scale(sc, sc);
    cattle(ctx, { kind: 'cow', t: game.t, step: e.state === 'leaving' ? Math.sin(e.leave * 6) * 0.07 : 0,
      head: e.look > 0 ? 0.2 : -0.05 + Math.sin(game.t * 1.1) * 0.03, perk: e.look > 0, painted: true, garland: true, bell: true });
    ctx.restore();
  }

  // an auto rickshaw: yellow and green, the driver, a fare getting in when it stops
  drawAuto(e, t) {
    const ctx = this.ctx, k = e.state === 'gone' ? Math.max(e.aside, Math.min(1, e.goneT / 1.2)) : e.aside;
    ctx.save(); ctx.globalAlpha = e.state === 'gone' ? Math.max(0, 1 - e.goneT / 1.2) : 1;
    ctx.translate(e.x, e.y + k * FAR_LANE); ctx.rotate(e.a); ctx.scale(1 - k * 0.1, 1 - k * 0.1);
    if (k > 0) ctx.filter = `brightness(${1 - k * 0.25})`;
    // the warning: a twitch toward the kerb and the indicator
    const tw = e.state === 'twitch' ? Math.sin(e.twitch * 38) * (e.bus ? 0.008 : 0.04) : 0;
    ctx.rotate(tw);
    if (e.bus) { drawBus(this, e, t, k); ctx.restore(); return; }
    // an auto-rickshaw side on, nose to the right: one wheel under the nose, two at the back under the engine
    const RW = -0.48, FW = 0.6;
    for (const wx of [RW, FW]) this.wheel(wx, 0.2, 0.2, -e.x / 0.2, { rim: 0.5, holes: 4, lugs: 4, rimCol: '#a8a49a' });
    const arch = (cx, a0, a1) => { for (let q = 0; q <= 8; q++) { const a = a0 + (a1 - a0) * q / 8; ctx.lineTo(cx + 0.26 * Math.cos(a), 0.2 + 0.26 * Math.sin(a)); } };
    // the inside, seen through the open side: dark cabin, the passenger bench and its backrest
    ctx.fillStyle = '#2a2a27'; ctx.fillRect(-0.68, 0.44, 1.28, 0.94);
    ctx.fillStyle = '#5a3a2a'; ctx.fillRect(-0.68, 0.6, 0.6, 0.1); ctx.fillRect(-0.68, 0.6, 0.12, 0.5);
    ctx.fillStyle = '#3e2a20'; ctx.fillRect(0.1, 0.6, 0.32, 0.08);   // the driver's saddle
    figure(ctx, 0.28, 0.46, { body: '#d8c9a3', legs: '#d8c9a3', skin: '#7a4a30', sit: true, seat: 0.22, h: 0.95 });   // feet on the floor, hips on the saddle
    const seated = e.rider >= 0.6;
    if (e.rider > 0 && seated) figure(ctx, -0.95 + e.rider * 0.6, 0.46, { body: '#e8336b', legs: '#7a2a48', skin: '#8d5a3b', sit: true, seat: 0.24, h: 0.95, t });
    // the handlebar, in front of the driver
    ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.04; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0.6, 0.9); ctx.lineTo(0.5, 1.0); ctx.lineTo(0.44, 0.98); ctx.stroke();
    // the steel body in green: rear arch, the floor, front arch, the rounded nose up to the dashboard, the low step by the driver's feet, the bench box, the round back over the engine
    ctx.fillStyle = '#2f8a4a'; ctx.beginPath();
    ctx.moveTo(-0.86, 0.36); ctx.lineTo(-0.76, 0.3); arch(RW, 2.75, 0.39); ctx.lineTo(0.36, 0.3); arch(FW, 2.75, 0.62);
    ctx.quadraticCurveTo(0.92, 0.46, 0.88, 0.64); ctx.quadraticCurveTo(0.86, 0.86, 0.72, 0.9); ctx.lineTo(0.6, 0.9);
    ctx.quadraticCurveTo(0.52, 0.86, 0.5, 0.46); ctx.lineTo(0.0, 0.46); ctx.lineTo(-0.06, 0.6); ctx.lineTo(-0.68, 0.6);
    ctx.lineTo(-0.8, 0.68); ctx.quadraticCurveTo(-0.92, 0.52, -0.86, 0.36); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1f6a36'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(-0.84, 0.42); ctx.lineTo(-0.74, 0.42); ctx.moveTo(-0.22, 0.4); ctx.lineTo(0.34, 0.4); ctx.stroke();
    // a passenger still stepping in stands in front of the body
    if (e.rider > 0 && !seated) figure(ctx, -0.95 + e.rider * 0.6, 0.05, { body: '#e8336b', skin: '#8d5a3b', saree: true, h: 1.5, wave: e.rider < 0.3, t });
    // the canvas hood in yellow: rounded at the front, a long flat top, wrapping down over the back to the body
    ctx.fillStyle = '#f2c230'; ctx.beginPath();
    ctx.moveTo(0.6, 1.42); ctx.quadraticCurveTo(0.56, 1.58, 0.34, 1.58); ctx.quadraticCurveTo(-0.12, 1.62, -0.56, 1.58);
    ctx.quadraticCurveTo(-0.9, 1.56, -0.9, 1.24); ctx.quadraticCurveTo(-0.9, 0.9, -0.8, 0.66);
    ctx.lineTo(-0.68, 0.66); ctx.lineTo(-0.68, 1.3); ctx.quadraticCurveTo(-0.68, 1.37, -0.6, 1.37); ctx.lineTo(0.56, 1.37); ctx.closePath(); ctx.fill();
    // the black rain strip along the hood's edge, and the small rear window in the canvas
    ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.6, 1.37); ctx.lineTo(0.57, 1.37); ctx.stroke();
    ctx.fillStyle = '#3b4a50'; ctx.beginPath(); ctx.moveTo(-0.86, 1.1); ctx.quadraticCurveTo(-0.85, 1.36, -0.74, 1.4); ctx.lineTo(-0.74, 1.12); ctx.closePath(); ctx.fill();
    // the windscreen, raked back, in a black frame, and the grab pole behind the driver
    ctx.fillStyle = 'rgba(184,208,216,0.75)'; ctx.beginPath(); ctx.moveTo(0.72, 0.92); ctx.lineTo(0.6, 1.4); ctx.lineTo(0.56, 1.38); ctx.lineTo(0.64, 0.92); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.73, 0.9); ctx.lineTo(0.6, 1.42); ctx.stroke();
    ctx.strokeStyle = '#a8a49a'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(0.02, 0.46); ctx.lineTo(0.02, 1.37); ctx.stroke();
    // the headlamp on the nose, the tail lamp at the back
    ctx.fillStyle = '#1d1d1b'; ctx.beginPath(); ctx.arc(0.87, 0.7, 0.065, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ecd0'; ctx.beginPath(); ctx.arc(0.875, 0.7, 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e23b3b'; ctx.fillRect(-0.92, 0.48, 0.06, 0.1);
    if ((e.state === 'twitch' || e.state === 'stopping' || e.state === 'stopped') && Math.floor(performance.now() / 240) % 2) { ctx.fillStyle = '#ffb02e'; ctx.fillRect(-0.93, 0.62, 0.07, 0.08); ctx.fillRect(0.84, 0.82, 0.07, 0.07); }
    if (e.state === 'stopping' || e.state === 'stopped') { ctx.fillStyle = '#ff3b2e'; ctx.fillRect(-0.93, 0.48, 0.08, 0.1); }
    ctx.restore();
  }

  // a baraat: lamp bearers, the band, dancers, and the groom on a white mare
  drawBaraat(e, t) {
    if (e.state === 'gone') return;
    const ctx = this.ctx, k = e.state === 'turning' ? Math.min(1, e.gone / 2.6) : 0;
    // turning off, the procession crosses the far lane onto the verge and into the lane beyond
    ctx.save(); ctx.globalAlpha = 1 - Math.max(0, k - 0.7) * 3.3; ctx.translate(e.x, e.y + k * ROAD_FAR); ctx.scale(1 - k * 0.1, 1 - k * 0.1);
    if (e.ganpati) { drawGanpati(this, e, t); ctx.restore(); return; }
    const L = e.len, beat = Math.sin(t * 11);
    // the mare and the groom, toward the back
    const hx = -L + 1.6;
    ctx.fillStyle = '#f2efe8'; ctx.beginPath(); ctx.ellipse(hx, 1.05, 0.62, 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2efe8'; ctx.lineWidth = 0.1; ctx.lineCap = 'round'; ctx.beginPath();
    for (const lx of [-0.45, -0.3, 0.35, 0.5]) { ctx.moveTo(hx + lx, 0.95); ctx.lineTo(hx + lx + Math.sin(t * 4 + lx * 5) * 0.05, 0.02); }
    ctx.stroke(); ctx.beginPath(); ctx.moveTo(hx + 0.5, 1.15); ctx.lineTo(hx + 0.78, 1.55); ctx.stroke();
    ctx.fillStyle = '#f2efe8'; ctx.beginPath(); ctx.ellipse(hx + 0.88, 1.52, 0.2, 0.09, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(hx - 0.4, 1.1, 0.8, 0.2); ctx.fillStyle = '#f6c12b'; ctx.fillRect(hx - 0.4, 1.07, 0.8, 0.05);
    // the groom sits on the saddle cloth, legs down the mare's side; the sehra sits on his head
    figure(ctx, hx, 0.82, { body: '#f3e2b8', legs: '#f3e2b8', skin: '#8d5a3b', sit: true, seat: 0.48, h: 1.2 });
    const crown = 1.3 + 1.2 * 0.43 + 1.2 * 0.075;
    ctx.fillStyle = '#e8a13a'; ctx.beginPath(); ctx.arc(hx, crown, 0.12, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 0.02; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(hx + i * 0.04, crown - 0.07); ctx.lineTo(hx + i * 0.04, crown - 0.27); } ctx.stroke();
    // lamp bearers at both ends, lamps on their heads
    for (const lx of [-L + 0.3, -0.3]) {
      figure(ctx, lx, 0, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', h: 1.55, walk: t * 4 + lx });
      // the lamp rests on a cloth pad on his head, on a brass stand, and sways as he walks
      const top = 1.55 * 0.47 + 1.55 * 0.43 + 1.55 * 0.075, sway = Math.sin(t * 4 + lx) * 0.03;
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(lx, top + 0.01, 0.13, 0.035, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a050'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(lx - 0.1, top + 0.03); ctx.lineTo(lx - 0.06 + sway, top + 0.24); ctx.moveTo(lx + 0.1, top + 0.03); ctx.lineTo(lx + 0.06 + sway, top + 0.24); ctx.stroke();
      ctx.fillStyle = '#c9a050'; ctx.fillRect(lx - 0.11 + sway, top + 0.23, 0.22, 0.04);
      const ly = top + 0.37;
      ctx.fillStyle = 'rgba(255,230,150,0.35)'; ctx.beginPath(); ctx.arc(lx + sway, ly, 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2c4'; ctx.beginPath(); ctx.arc(lx + sway, ly, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a050'; ctx.fillRect(lx - 0.04 + sway, ly + 0.09, 0.08, 0.05);
    }
    // the band in red and gold: a big drum, trumpets
    for (let i = 0; i < 4; i++) {
      const bx = -L + 3.0 + i * 0.62;
      figure(ctx, bx, 0, { body: '#c0392b', legs: '#f1ede2', skin: '#8d5a3b', h: 1.55, cap: true, walk: t * 4 + i });
      ctx.fillStyle = '#f6c12b';
      if (i === 1) { ctx.beginPath(); ctx.ellipse(bx + 0.2, 0.85, 0.08, 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.save(); ctx.translate(bx + 0.08, 1.3); ctx.rotate(0.15 + (i % 2) * 0.1); ctx.fillRect(0, -0.02, 0.32, 0.04); ctx.beginPath(); ctx.moveTo(0.3, 0); ctx.lineTo(0.42, -0.07); ctx.lineTo(0.42, 0.07); ctx.fill(); ctx.restore(); }
    }
    // the dancers up front, jumping on the beat
    const cols = ['#e8336b', '#2f8fd8', '#f28c28', '#9b4dca'];
    for (let i = 0; i < 4; i++) {
      const dx = -L + 5.6 + i * 0.42, jump = Math.max(0, Math.sin(t * 11 + i * 1.7)) * 0.12;
      figure(ctx, dx, jump, { body: cols[i], legs: '#3d3a44', skin: '#8d5a3b', h: 1.5, saree: i % 2 === 1, trim: '#f6c12b', wave: true, t: t * 3 + i });
    }
    ctx.restore();
  }

  // the overload check: a red-and-white boom on a post, and a havaldar with a register
  drawNaka(e) {
    const ctx = this.ctx, x = e.x, y = e.y, a = (e.open ?? 0) * 1.35;
    ctx.fillStyle = '#5b6168'; ctx.fillRect(x + 1.4, y, 0.16, 1.2);
    ctx.fillStyle = '#f2f0ea'; ctx.fillRect(x + 2.2, y, 1.4, 1.6); ctx.fillStyle = '#2f5d8a'; ctx.fillRect(x + 2.1, y + 1.6, 1.6, 0.18);
    ctx.save(); ctx.translate(x + 1.48, y + 1.0); ctx.rotate(Math.PI - a);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f2f0ea' : '#d63a2b'; ctx.fillRect(i * 0.32, -0.06, 0.32, 0.12); }
    ctx.restore();
    figure(this.ctx, x + 1.95, y, { body: '#b59a62', legs: '#b59a62', skin: '#7a4a30', cap: true, hold: true, h: 1.65 });
    // the sign, in screen space so it reads
    const p = this.toScreen(x + 2.9, y + 1.25), px = 0.17 * this.cam.s;
    this.screenT(); ctx.save(); ctx.font = `700 ${px}px "Mukta", sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#2f5d8a';
    ctx.fillText('OVERLOAD', p.x, p.y); ctx.fillText('CHECK', p.x, p.y + px * 1.05); ctx.restore(); this.worldT();
  }

  // a wheel that rolls: tread blocks on the tyre, a sidewall, a steel rim with its hub,
  // lug nuts and valve, all turning with the wheel so the motion reads at any speed
  wheel(x, y, r, ang, o = {}) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = o.tyre ?? '#1b1a19'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    // tread: notches round the edge
    const n = Math.max(12, Math.round(r * 44));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.save(); ctx.rotate(a); ctx.fillRect(r * 0.9, -r * 0.035, r * 0.1, r * 0.07); ctx.restore(); }
    // sidewall, a lighter ring with a lettering band
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = r * 0.03; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, -0.5, 0.4); ctx.stroke();
    // rim
    const rimR = r * (o.rim ?? 0.6);
    ctx.fillStyle = o.rimCol ?? '#8f8b83'; ctx.beginPath(); ctx.arc(0, 0, rimR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(0, 0, rimR * 0.86, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.rimCol ?? '#8f8b83'; ctx.beginPath(); ctx.arc(0, 0, rimR * 0.78, 0, Math.PI * 2); ctx.fill();
    // ventilation holes in a steel rim
    ctx.fillStyle = 'rgba(20,20,20,0.75)';
    const holes = o.holes ?? 6;
    for (let i = 0; i < holes; i++) { const a = i / holes * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.ellipse(Math.cos(a) * rimR * 0.58, Math.sin(a) * rimR * 0.58, rimR * 0.13, rimR * 0.085, a, 0, Math.PI * 2); ctx.fill(); }
    // hub and lug nuts
    ctx.fillStyle = shade(o.rimCol ?? '#8f8b83', -0.25); ctx.beginPath(); ctx.arc(0, 0, rimR * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9c4b8';
    const lugs = o.lugs ?? 6;
    for (let i = 0; i < lugs; i++) { const a = i / lugs * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * rimR * 0.26, Math.sin(a) * rimR * 0.26, rimR * 0.05, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3e3b36'; ctx.beginPath(); ctx.arc(0, 0, rimR * 0.1, 0, Math.PI * 2); ctx.fill();
    // the valve stem, the one thing a child's eye follows round
    ctx.fillStyle = '#2a2826'; ctx.fillRect(rimR * 0.84, -rimR * 0.03, rimR * 0.14, rimR * 0.06);
    ctx.restore();
    // light from above stays put while the wheel turns
    const g = ctx.createLinearGradient(x, y + r, x, y - r);
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // a goods truck, the kind every Indian highway is lined with: a painted wooden body under a
  // roped tarpaulin, a cab with a crown over it, dual rear wheels, and a tailboard asking for
  // the horn. Wheels roll with the distance it covers, the body rides a little on its springs.
  drawTruck(e, sky) {
    const ctx = this.ctx, T = this.clock ?? 0;
    const k = e.aside, fade = e.state === 'gone' ? Math.max(0, 1 - e.goneT / 1.5) : 1;
    if (fade <= 0) return;
    const R = 0.5, roll = -e.x / R;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(e.x, e.y + k * FAR_LANE); ctx.rotate(e.a); ctx.scale(1 - k * 0.1, 1 - k * 0.1);
    if (k > 0) ctx.filter = `brightness(${1 - k * 0.25})`;
    if (e.cart) { drawCart(this, e, T); ctx.restore(); return; }
    // a shadow on the road
    const sg = ctx.createRadialGradient(-0.3, 0, 0.2, -0.3, 0, 3.2);
    sg.addColorStop(0, 'rgba(0,0,0,0.3)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.scale(1, 0.06); ctx.fillStyle = sg; ctx.fillRect(-3.6, -3.2, 6.6, 6.4); ctx.restore();
    // the body rides on its leaf springs: a slow sway from the road, more at speed
    const ride = Math.sin(e.x * 1.3) * 0.012 + Math.sin(e.x * 0.47 + 1) * 0.01;
    // far-side wheels, darker, peeking under the body
    for (const wx of [-2.25, -1.2, 1.75]) this.wheel(wx + 0.06, R + 0.02, R * 0.96, roll + 0.4, { tyre: '#121211', rimCol: '#4c4a46' });
    // chassis rails, springs, fuel tank, battery box
    ctx.save(); ctx.translate(0, ride);
    ctx.fillStyle = '#1f1e1c'; ctx.fillRect(-3.1, 0.6, 5.35, 0.16);
    ctx.fillStyle = '#2d2b28';
    for (const wx of [-1.72, 1.75]) { ctx.fillRect(wx - (wx < 0 ? 0.9 : 0.45), 0.56, wx < 0 ? 1.8 : 0.9, 0.05); ctx.fillRect(wx - (wx < 0 ? 0.75 : 0.35), 0.52, wx < 0 ? 1.5 : 0.7, 0.04); }
    const tg = ctx.createLinearGradient(0, 0.92, 0, 0.5);
    tg.addColorStop(0, '#d8d6cf'); tg.addColorStop(0.4, '#a9a69d'); tg.addColorStop(1, '#6c6a64');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(-0.55, 0.42, 1.0, 0.36, 0.14); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.02;
    for (const q of [-0.3, 0.2]) { ctx.beginPath(); ctx.moveTo(q, 0.42); ctx.lineTo(q, 0.78); ctx.stroke(); }
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-0.12, 0.78, 0.1, 0.05);
    ctx.fillStyle = '#34322f'; ctx.fillRect(0.5, 0.45, 0.32, 0.3);
    ctx.restore();
    // near wheels with the inner of the rear pair just showing
    for (const wx of [-2.25, -1.2]) {
      ctx.fillStyle = '#121211'; ctx.beginPath(); ctx.arc(wx - 0.04, R, R, 0, Math.PI * 2); ctx.fill();
      this.wheel(wx, R, R, roll, { rim: 0.55, holes: 0, lugs: 10, rimCol: '#7d7a72' });
    }
    this.wheel(1.75, R, R, roll, { rim: 0.55, holes: 0, lugs: 6, rimCol: '#9a968c' });

    ctx.save(); ctx.translate(0, ride * 1.6);
    // mudguards and mud flaps, the rear one with a reflector
    ctx.fillStyle = '#22211f';
    ctx.beginPath(); ctx.moveTo(-2.86, 1.0); ctx.lineTo(-0.6, 1.0); ctx.lineTo(-0.6, 0.86); ctx.lineTo(-2.86, 0.86); ctx.fill();
    ctx.beginPath(); ctx.arc(1.75, R, R + 0.09, Math.PI * 0.05, Math.PI * 0.95); ctx.lineTo(1.75 - (R + 0.02), R); ctx.arc(1.75, R, R + 0.02, Math.PI * 0.95, Math.PI * 0.05, true); ctx.closePath(); ctx.fill();
    const flap = Math.sin(T * 5 + e.x) * 0.02;
    ctx.fillStyle = '#151514'; ctx.beginPath(); ctx.moveTo(-2.88, 0.92); ctx.lineTo(-2.78, 0.92); ctx.lineTo(-2.78 + flap, 0.14); ctx.lineTo(-2.9 + flap, 0.14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c62f25'; ctx.fillRect(-2.875 + flap * 0.4, 0.4, 0.07, 0.1);
    ctx.fillStyle = '#151514'; ctx.beginPath(); ctx.moveTo(1.06, 0.92); ctx.lineTo(1.15, 0.92); ctx.lineTo(1.15 + flap, 0.2); ctx.lineTo(1.05 + flap, 0.2); ctx.closePath(); ctx.fill();

    // cargo body: painted wooden planks with a carved top rail
    const bx0 = -3.05, bx1 = 0.8, by0 = 0.98, by1 = 2.45;
    ctx.fillStyle = '#c7581f'; ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    ctx.strokeStyle = 'rgba(70,25,8,0.45)'; ctx.lineWidth = 0.015;
    for (let y = by0 + 0.18; y < by1; y += 0.18) { ctx.beginPath(); ctx.moveTo(bx0, y); ctx.lineTo(bx1, y); ctx.stroke(); }
    // uprights, painted green with gold caps
    for (const q of [bx0, -2.1, -1.15, -0.2, bx1 - 0.1]) { ctx.fillStyle = '#245c3f'; ctx.fillRect(q, by0, 0.1, by1 - by0 + 0.1); ctx.fillStyle = '#e1b23a'; ctx.fillRect(q - 0.01, by1 + 0.06, 0.12, 0.06); }
    // painted panels: a flower in each bay, a border of triangles above
    // the rear bay carries the lettering on a dark panel, the other two a painted flower each
    ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.roundRect(-2.98, 1.2, 0.84, 0.66, 0.06); ctx.fill();
    ctx.strokeStyle = '#e1b23a'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.roundRect(-2.95, 1.23, 0.78, 0.6, 0.05); ctx.stroke();
    for (const cx of [-1.62, -0.67]) {
      ctx.fillStyle = '#f2e3bf'; ctx.beginPath(); ctx.ellipse(cx, 1.55, 0.3, 0.28, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ctx.fillStyle = i % 2 ? '#d6402e' : '#2f78b8'; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 0.15, 1.55 + Math.sin(a) * 0.14, 0.08, 0.04, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#e1b23a'; ctx.beginPath(); ctx.arc(cx, 1.55, 0.06, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2f5d8a'; ctx.fillRect(bx0, 2.08, bx1 - bx0, 0.26);
    ctx.fillStyle = '#f2e3bf';
    for (let q = bx0 + 0.05; q < bx1 - 0.1; q += 0.2) { ctx.beginPath(); ctx.moveTo(q, 2.11); ctx.lineTo(q + 0.1, 2.31); ctx.lineTo(q + 0.2, 2.11); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#e8c547'; ctx.fillRect(bx0, by0, bx1 - bx0, 0.07); ctx.fillRect(bx0, 1.95, bx1 - bx0, 0.05);
    // hooks along the body for the tarpaulin ropes
    ctx.fillStyle = '#1d1d1b'; for (let q = bx0 + 0.25; q < bx1; q += 0.55) ctx.fillRect(q, 2.34, 0.05, 0.07);
    // tarpaulin over the load, bulging, roped down in a criss-cross
    const tq = ctx.createLinearGradient(0, 3.25, 0, 2.4);
    tq.addColorStop(0, '#5a7a5c'); tq.addColorStop(1, '#2f4a37');
    ctx.fillStyle = tq; ctx.beginPath(); ctx.moveTo(bx0 - 0.04, 2.45);
    ctx.bezierCurveTo(bx0 - 0.08, 3.05, -2.2, 3.3, -1.1, 3.28); ctx.bezierCurveTo(0.1, 3.3, bx1 + 0.08, 3.05, bx1 + 0.04, 2.45); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 0.02;
    for (const q of [-2.4, -1.6, -0.6, 0.2]) { ctx.beginPath(); ctx.moveTo(q, 2.5); ctx.quadraticCurveTo(q + 0.1, 2.9, q - 0.05, 3.2); ctx.stroke(); }
    ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 0.022;
    ctx.beginPath();
    const hooks = []; for (let q = bx0 + 0.27; q < bx1; q += 0.55) hooks.push(q);
    const tarpY = (q) => { const u = (q - bx0) / (bx1 - bx0); return 2.45 + Math.sin(u * Math.PI) * 0.8; };
    for (let i = 0; i < hooks.length - 1; i++) { ctx.moveTo(hooks[i] + 0.025, 2.38); ctx.lineTo(hooks[i] + 0.3, tarpY(hooks[i] + 0.3) - 0.08); ctx.lineTo(hooks[i + 1] + 0.025, 2.38); }
    ctx.stroke();
    // the cab
    ctx.fillStyle = '#2f5d8a';
    ctx.beginPath(); ctx.moveTo(0.9, 0.82); ctx.lineTo(2.42, 0.82); ctx.lineTo(2.42, 1.55); ctx.lineTo(2.14, 2.22); ctx.lineTo(0.9, 2.28); ctx.closePath(); ctx.fill();
    const cg = ctx.createLinearGradient(0, 2.3, 0, 0.8); cg.addColorStop(0, 'rgba(255,255,255,0.18)'); cg.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = cg; ctx.fill();
    // door, its window and handle, the step under it
    ctx.strokeStyle = 'rgba(10,25,45,0.55)'; ctx.lineWidth = 0.018;
    ctx.beginPath(); ctx.moveTo(1.08, 0.86); ctx.lineTo(1.08, 2.2); ctx.moveTo(1.98, 0.86); ctx.lineTo(1.98, 1.5); ctx.stroke();
    ctx.fillStyle = '#9fc0cc'; ctx.beginPath(); ctx.moveTo(1.16, 1.5); ctx.lineTo(1.92, 1.5); ctx.lineTo(1.92, 2.08); ctx.lineTo(1.16, 2.12); ctx.closePath(); ctx.fill();
    // the driver, elbow on the sill
    ctx.fillStyle = '#2a211b'; ctx.beginPath(); ctx.arc(1.5, 1.86, 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9e2d0'; ctx.beginPath(); ctx.moveTo(1.3, 1.5); ctx.quadraticCurveTo(1.32, 1.72, 1.5, 1.72); ctx.quadraticCurveTo(1.68, 1.72, 1.7, 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5038'; ctx.beginPath(); ctx.ellipse(1.82, 1.53, 0.12, 0.045, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(1.2, 2.08); ctx.lineTo(1.4, 2.1); ctx.lineTo(1.25, 1.55); ctx.lineTo(1.16, 1.55); ctx.closePath(); ctx.fill();
    // windscreen edge, a stripe, the handle and the step
    ctx.fillStyle = '#b9d2da'; ctx.beginPath(); ctx.moveTo(2.0, 1.55); ctx.lineTo(2.36, 1.55); ctx.lineTo(2.11, 2.15); ctx.lineTo(2.0, 2.16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c547'; ctx.fillRect(0.9, 1.3, 1.52, 0.07); ctx.fillStyle = '#d6402e'; ctx.fillRect(0.9, 1.37, 1.52, 0.03);
    ctx.fillStyle = '#c9c4b8'; ctx.fillRect(1.15, 1.42, 0.14, 0.035);
    ctx.fillStyle = '#2b2a28'; ctx.fillRect(1.1, 0.7, 0.4, 0.05);
    // bumper and headlamp, the mirror out on its arm
    ctx.fillStyle = '#b9b5ab'; ctx.fillRect(2.3, 0.72, 0.22, 0.14);
    ctx.fillStyle = '#f4efd8'; ctx.beginPath(); ctx.arc(2.42, 1.08, 0.08, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(2.18, 1.98); ctx.lineTo(2.5, 2.05); ctx.lineTo(2.5, 1.86); ctx.stroke();
    ctx.fillStyle = '#1d1d1b'; ctx.fillRect(2.46, 1.72, 0.08, 0.22);
    // the crown over the cab, painted and studded
    ctx.fillStyle = '#d6402e'; ctx.beginPath(); ctx.moveTo(0.9, 2.28); ctx.lineTo(2.14, 2.22); ctx.quadraticCurveTo(1.55, 2.92, 0.9, 2.66); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8c547'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.92, 2.6); ctx.quadraticCurveTo(1.55, 2.82, 2.08, 2.26); ctx.stroke();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = ['#ffd23f', '#2f9a5a', '#ffffff', '#2f8fd8', '#ffd23f'][i]; ctx.beginPath(); ctx.arc(1.05 + i * 0.22, 2.38 + Math.sin(i / 4 * Math.PI) * 0.16, 0.05, 0, Math.PI * 2); ctx.fill(); }
    // exhaust stack behind the cab, and what comes out of it
    ctx.fillStyle = '#2b2a28'; ctx.fillRect(0.82, 1.0, 0.07, 1.85); ctx.fillRect(0.8, 2.82, 0.11, 0.06);
    for (let i = 0; i < 4; i++) {
      const ph = ((T * 0.9 + i / 4) % 1);
      ctx.fillStyle = `rgba(70,70,70,${0.22 * (1 - ph)})`; ctx.beginPath(); ctx.arc(0.85 - ph * 0.9, 2.95 + ph * 0.7, 0.08 + ph * 0.25, 0, Math.PI * 2); ctx.fill();
    }
    // tail lights, the swinging black tassel against the evil eye, and the indicator
    ctx.fillStyle = '#b8322a'; ctx.fillRect(-3.12, 1.02, 0.1, 0.14);
    if (e.blink && Math.floor(performance.now() / 260) % 2) { ctx.fillStyle = '#ffb02e'; ctx.fillRect(-3.12, 1.2, 0.1, 0.12); ctx.fillStyle = 'rgba(255,176,46,0.3)'; ctx.beginPath(); ctx.arc(-3.07, 1.26, 0.25, 0, Math.PI * 2); ctx.fill(); }
    const sw = Math.sin(T * 3.1 + e.x * 0.5) * 0.12;
    ctx.save(); ctx.translate(-3.0, 0.62); ctx.rotate(sw);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.22); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(-0.04, -0.22); ctx.lineTo(0.04, -0.22); ctx.lineTo(0.06, -0.38); ctx.lineTo(-0.06, -0.38); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
    ctx.restore();
    // "Horn OK Please" painted on the rear of the body, readable
    if (k < 0.5 && fade > 0.5) {
      const p = this.toScreen(e.x - 2.94, e.y + 1.62 + k * FAR_LANE), px = 0.13 * this.cam.s;
      this.screenT(); ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(-e.a); ctx.font = `400 ${px * 1.1}px "Yatra One", Georgia, serif`; ctx.fillStyle = '#f4ead0'; ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(60,20,5,0.6)'; ctx.shadowBlur = px * 0.2;
      ctx.fillText('HORN', px * 0.5, 0); ctx.fillText('OK PLEASE', px * 0.5, px * 1.25);
      ctx.restore();
      // and on the cab door, what every truck painter writes there: look, but with love
      const d = this.toScreen(e.x + 1.53, e.y + 1.08 + k * FAR_LANE), dz = 0.105 * this.cam.s;
      if (dz > 6) {
        ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(-e.a); ctx.font = `400 ${dz}px ${DEVA}`; ctx.fillStyle = '#ffe08a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('देखो मगर प्यार से', 0, 0); ctx.restore();
      }
      this.worldT();
    }
  }

  // the wedding tempo (a secret number). Everything is fixed to the tempo itself: a string of
  // fairy lights tied along the side board and taped round the cab, and a marigold toran hung
  // from the roof edge over the door, the way a tempo is dressed for a baraat
  drawShaadiLights(v) {
    const ctx = this.ctx, ch = v.chassis, T = this.clock ?? 0;
    const colours = ['#ff3b5c', '#ffd23f', '#3ad1ff', '#7cff6b'];
    ctx.save(); ctx.translate(ch.x, ch.y); ctx.rotate(ch.a);
    // walk a wire along a path and put a bulb every `gap` metres
    let n = 0;
    const string = (path, gap) => {
      ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 0.012; ctx.beginPath(); path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      let carry = 0;
      for (let i = 1; i < path.length; i++) {
        const [x0, y0] = path[i - 1], [x1, y1] = path[i], len = Math.hypot(x1 - x0, y1 - y0);
        for (let d = carry; d < len; d += gap) {
          const f = d / len, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, on = (Math.floor(T * 5) + n) % 3 !== 0, c = colours[n % 4]; n++;
          if (on) { ctx.fillStyle = c; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(x, y, 0.065, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
          ctx.fillStyle = on ? c : '#5a554e'; ctx.beginPath(); ctx.arc(x, y, 0.028, 0, Math.PI * 2); ctx.fill();
          carry = d + gap - len;
        }
        if (carry < 0) carry = 0;
      }
    };
    // along the top of the side board, tied at each slat and sagging a little between them
    const board = [];
    for (let x = BED.x0 - 0.06; x <= BED.x1 + 0.08 + 1e-6; x += 0.07) {
      const ph = ((x - BED.x0) % 0.56 + 0.56) % 0.56 / 0.56;
      board.push([x, 0.19 - Math.sin(ph * Math.PI) * 0.045]);
    }
    string(board, 0.13);
    // taped round the cab: up the back edge and along the roof, and a second run along the
    // painted waist stripe (the front edge already carries the marigold garland)
    string([[0.97, 0.2], [0.97, 1.09], [1.77, 1.08]], 0.13);
    string([[0.99, 0.115], [2.02, 0.115]], 0.13);
    // a marigold toran from the roof edge, drooping over the door, with strands hanging at each end
    const bead = (x, y, i) => { ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(x, y, 0.038, 0, Math.PI * 2); ctx.fill(); };
    for (let i = 0; i <= 11; i++) { const u = i / 11; bead(1.02 + u * 0.58, 1.04 - Math.sin(u * Math.PI) * 0.1, i); }
    const swing = Math.sin(T * 3.2) * 0.03 - ch.a * 0.2;
    for (const [hx, hy] of [[1.02, 1.04], [1.6, 1.04]]) for (let i = 1; i <= 4; i++) bead(hx + swing * i * 0.5, hy - i * 0.07, i + 1);
    ctx.restore();
  }

  // the saffron pennant on the cab roof. Its top hem is a chain of light weights tied end to
  // end and pinned to the pole: the air moving past it (the wind, plus the tempo's own speed)
  // drags each weight, gravity pulls it down, so it droops in still air and streams straight
  // back at speed. The cloth hangs from the hem, and a ripple runs down it, quicker and
  // deeper the harder the air blows.
  drawFlag(v, dt) {
    const ch = v.chassis, c = Math.cos(ch.a), s = Math.sin(ch.a);
    const N = 9, LEN = 0.42, HT = 0.17, seg = LEN / (N - 1);
    const top = { x: ch.x + 0.99 * c - 1.52 * s, y: ch.y + 0.99 * s + 1.52 * c };
    let F = this.flag;
    if (!F || Math.hypot(top.x - F.px, top.y - F.py) > 3) {
      F = this.flag = { p: [], q: [], px: top.x, py: top.y, phase: 0 };
      for (let i = 0; i < N; i++) { const x = top.x - i * seg, y = top.y; F.p.push({ x, y }); F.q.push({ x, y }); }
    }
    F.px = top.x; F.py = top.y;
    const windX = -(this.wind ?? 3);
    const steps = Math.min(10, Math.max(1, Math.ceil(dt / (1 / 120)))), h = dt / steps;
    let air = 0;
    for (let k = 0; k < steps && h > 0; k++) {
      for (let i = 1; i < N; i++) {
        const P = F.p[i], Q = F.q[i], vx = (P.x - Q.x) / h, vy = (P.y - Q.y) / h;
        const ax = (windX - vx) * 3.2, ay = (0 - vy) * 3.2 - 6.5;
        const nx = P.x + (P.x - Q.x) * 0.99 + ax * h * h, ny = P.y + (P.y - Q.y) * 0.99 + ay * h * h;
        Q.x = P.x; Q.y = P.y; P.x = nx; P.y = ny;
      }
      F.q[0].x = F.p[0].x; F.q[0].y = F.p[0].y; F.p[0].x = top.x; F.p[0].y = top.y;
      for (let it = 0; it < 6; it++) for (let i = 0; i < N - 1; i++) {
        const A = F.p[i], B = F.p[i + 1], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6, e = (d - seg) / d;
        if (i === 0) { B.x -= dx * e; B.y -= dy * e; } else { A.x += dx * e * 0.5; A.y += dy * e * 0.5; B.x -= dx * e * 0.5; B.y -= dy * e * 0.5; }
      }
    }
    // how fast the air goes past the free end, for the ripple
    { const P = F.p[N - 1], Q = F.q[N - 1]; const vx = h > 0 ? (P.x - Q.x) / h : 0; air = Math.abs(windX - vx); }
    F.air = (F.air ?? air) + (air - (F.air ?? air)) * 0.1;
    F.phase += dt * (5 + Math.min(16, F.air) * 0.9);
    const amp = 0.008 + Math.min(16, F.air) * 0.0022;
    // the two edges: the hem, and the bottom hanging off it on the side toward the ground
    const up = [], lo = [], light = [];
    for (let i = 0; i < N; i++) {
      const A = F.p[Math.max(0, i - 1)], B = F.p[Math.min(N - 1, i + 1)];
      let tx = B.x - A.x, ty = B.y - A.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      let nx = -ty, ny = tx; if (ny > 0) { nx = -nx; ny = -ny; }
      const u = i / (N - 1), w = Math.sin(F.phase - i * 1.15) * amp * u * 2;
      const hgt = HT * (1 - u * 0.85);
      const P = F.p[i];
      up.push({ x: P.x + nx * w * 0.6, y: P.y + ny * w * 0.6 });
      lo.push({ x: P.x + nx * (hgt + w), y: P.y + ny * (hgt + w) });
      light.push(Math.cos(F.phase - i * 1.15) * Math.min(1, u * 3) * Math.min(1, 0.3 + F.air * 0.08));
    }
    lo[0] = { x: ch.x + 0.99 * c - (1.52 - HT) * s, y: ch.y + 0.99 * s + (1.52 - HT) * c };
    const ctx = this.ctx;
    for (let i = 0; i < N - 1; i++) {
      const l = (light[i] + light[i + 1]) / 2;
      ctx.fillStyle = l >= 0 ? mix('#ff8c1a', '#ffbf6a', l * 0.8) : mix('#ff8c1a', '#b8520c', -l * 0.8);
      ctx.beginPath(); ctx.moveTo(up[i].x, up[i].y); ctx.lineTo(up[i + 1].x, up[i + 1].y); ctx.lineTo(lo[i + 1].x, lo[i + 1].y); ctx.lineTo(lo[i].x, lo[i].y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.005; ctx.stroke();
    }
    ctx.strokeStyle = '#d9a72c'; ctx.lineWidth = 0.012;
    ctx.beginPath(); up.forEach((P, i) => (i ? ctx.lineTo(P.x, P.y) : ctx.moveTo(P.x, P.y))); ctx.stroke();
  }

  drawTempo(v, opts) {
    const ctx = this.ctx, ch = v.chassis;
    // a soft shadow on the road under the tempo, fainter as it leaves the ground
    {
      const gx = (v.rear.x + v.front.x) / 2 + 0.1, gy = Math.min(v.rear.y - 0.33, v.front.y - 0.3);
      const lift = Math.max(0, Math.min(1, (gy - (this.groundAt?.(gx) ?? gy)) / 1.5));
      const sg = ctx.createRadialGradient(gx, 0, 0.1, gx, 0, 2.2);
      sg.addColorStop(0, `rgba(0,0,0,${0.32 * (1 - lift)})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.translate(0, this.groundAt?.(gx) ?? gy); ctx.scale(1, 0.07); ctx.fillStyle = sg; ctx.fillRect(gx - 2.4, -2.4, 4.8, 4.8); ctx.restore();
    }
    // suspension struts behind everything
    // items first, so the side board can hide their feet
    const items = v.items.filter((i) => !i.lost);
    // lost cargo on the road
    for (const it of v.items) if (it.lost) this.drawItem(it, opts);
    // cab and bed (behind the cargo)
    ctx.save(); ctx.translate(ch.x, ch.y); ctx.rotate(ch.a);
    // frame
    ctx.fillStyle = '#262422'; ctx.fillRect(-1.42, -0.34, 2.4, 0.24);
    // cab body
    ctx.fillStyle = '#2a8bd0';
    ctx.beginPath(); ctx.moveTo(0.96, -0.36); ctx.lineTo(2.02, -0.36); ctx.lineTo(2.04, 0.30); ctx.lineTo(1.78, 1.02); ctx.lineTo(0.96, 1.06); ctx.closePath(); ctx.fill();
    // roof
    ctx.fillStyle = '#e9e4d6'; ctx.beginPath(); ctx.moveTo(0.92, 1.0); ctx.lineTo(1.82, 0.98); ctx.lineTo(1.78, 1.1); ctx.lineTo(0.92, 1.12); ctx.closePath(); ctx.fill();
    // windscreen and door window, driver inside
    ctx.fillStyle = '#a8c3cc'; ctx.beginPath(); ctx.moveTo(1.64, 0.36); ctx.lineTo(1.97, 0.36); ctx.lineTo(1.74, 0.94); ctx.lineTo(1.64, 0.94); ctx.closePath(); ctx.fill();
    ctx.fillRect(1.08, 0.40, 0.48, 0.52);
    ctx.fillStyle = '#2c2a28'; ctx.beginPath(); ctx.ellipse(1.42, 0.7, 0.1, 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(1.3, 0.4, 0.24, 0.22);
    // stripe and headlamp, bumper
    ctx.fillStyle = '#1d5f96'; ctx.beginPath(); ctx.moveTo(0.96, -0.36); ctx.lineTo(2.02, -0.36); ctx.lineTo(2.03, 0.08); ctx.lineTo(0.96, 0.08); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(0.96, 0.08, 1.07, 0.07);
    ctx.fillStyle = '#e23b3b'; ctx.fillRect(0.96, 0.15, 1.07, 0.025);
    // a saffron flag on the roof, and a marigold garland down the front
    ctx.fillStyle = '#6b6b66'; ctx.fillRect(0.98, 1.1, 0.025, 0.42);
    ctx.fillStyle = '#c9a03a'; ctx.beginPath(); ctx.arc(0.99, 1.54, 0.025, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i <= 8; i++) { const t = i / 8, gx = 1.79 + t * 0.26 + Math.sin(t * Math.PI) * 0.05, gy = 0.98 - t * 0.7; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(gx, gy, 0.035, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f5eccc'; ctx.beginPath(); ctx.arc(1.98, 0.02, 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1d1b'; ctx.fillRect(1.9, -0.42, 0.2, 0.12);
    // bulkhead and tailgate
    ctx.fillStyle = '#6a4f34'; ctx.fillRect(0.88, -0.1, 0.08, 0.64); ctx.fillRect(-1.42, -0.1, 0.07, 0.44);
    // bed floor
    ctx.fillStyle = '#5d4630'; ctx.fillRect(BED.x0, -0.1, BED.x1 - BED.x0, 0.1);
    ctx.restore();

    for (const it of items) this.drawItem(it, opts);

    // ropes over the load
    for (const r of v.ropes) {
      const hot = Math.min(1, Math.max(0, (r.t - 0.5) / 0.5));
      ctx.strokeStyle = `rgb(${210 + hot * 30},${176 - hot * 90},${120 - hot * 70})`; ctx.lineWidth = 0.028 + hot * 0.015;
      ctx.beginPath(); ctx.moveTo(r.ax, r.ay); ctx.lineTo(r.cx, r.cy); ctx.lineTo(r.bx, r.by); ctx.stroke();
    }

    // side board, in front of the cargo's feet
    ctx.save(); ctx.translate(ch.x, ch.y); ctx.rotate(ch.a);
    ctx.fillStyle = '#e0a526'; ctx.fillRect(BED.x0 - 0.07, -0.1, BED.x1 - BED.x0 + 0.15, 0.3);
    { const art = ['#e23b3b', '#2a8bd0', '#2f9a5a', '#ffffff'];
      for (let q = 0, x = BED.x0 - 0.07; x < BED.x1 + 0.05; q++, x += 0.12) { ctx.fillStyle = art[q % 4]; ctx.beginPath(); ctx.moveTo(x, 0.2); ctx.lineTo(x + 0.12, 0.2); ctx.lineTo(x + 0.06, 0.12); ctx.closePath(); ctx.fill(); }
      // little painted flowers between the slats
      for (let x = BED.x0 + 0.28; x < BED.x1 - 0.1; x += 0.56) { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.fillStyle = '#e23b3b'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 0.035, 0.01 + Math.sin(a) * 0.035, 0.022, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, 0.01, 0.018, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#9a6a1c'; for (let q = BED.x0; q < BED.x1; q += 0.56) ctx.fillRect(q, -0.1, 0.03, 0.22); }
    ctx.fillStyle = '#c8372d'; ctx.fillRect(BED.x0 - 0.1, -0.08, 0.05, 0.1); // the reflector
    // hooks
    ctx.fillStyle = '#2b2a28';
    for (const h of [HOOK_FRONT, HOOK_REAR]) { ctx.beginPath(); ctx.arc(h.x, h.y, 0.035, 0, Math.PI * 2); ctx.fill(); }
    // mudguard over the front wheel
    ctx.fillStyle = '#1d5f96'; ctx.beginPath(); ctx.arc(1.56, -0.6, 0.4, 0.15, Math.PI - 0.15); ctx.lineTo(1.24, -0.42); ctx.arc(1.56, -0.6, 0.34, Math.PI - 0.2, 0.2, true); ctx.closePath(); ctx.fill();
    // black tassels against the evil eye, and the lemon and chillies under the bumper
    const sway = Math.sin(this.clock * 4.5) * 0.25 - ch.a * 0.8 + (v.mode === 'brake' ? 0.25 : 0);
    const hang = (hx, hy, len, fn) => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(sway); ctx.strokeStyle = '#2a2622'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke(); fn(len); ctx.restore(); };
    hang(1.98, -0.42, 0.08, (l) => { ctx.fillStyle = '#e9d43a'; ctx.beginPath(); ctx.ellipse(0, -l - 0.05, 0.04, 0.05, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2f8a2f'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-0.025 + i * 0.025, -l - 0.16, 0.012, 0.06, (i - 1) * 0.2, 0, Math.PI * 2); ctx.fill(); } });
    for (const tx of [1.3, BED.x0 + 0.05]) hang(tx, -0.36, 0.1, (l) => { ctx.fillStyle = '#1b1a19'; ctx.beginPath(); ctx.moveTo(-0.03, -l); ctx.lineTo(0.03, -l); ctx.lineTo(0.045, -l - 0.12); ctx.lineTo(-0.045, -l - 0.12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e23b3b'; ctx.fillRect(-0.03, -l - 0.01, 0.06, 0.025); });
    ctx.restore();
    { // the door says "have a good journey"
      const lx = 1.3, ly = -0.13, px = ch.x + Math.cos(ch.a) * lx - Math.sin(ch.a) * ly, py = ch.y + Math.sin(ch.a) * lx + Math.cos(ch.a) * ly;
      const p = this.toScreen(px, py), sz = 0.13 * this.cam.s;
      if (sz > 5) { this.screenT(); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-ch.a); ctx.font = `400 ${sz}px ${DEVA}`; ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('शुभ यात्रा', 0, 0); ctx.restore(); this.worldT(); }
    }

    // wheels and springs
    for (const [w, r, ly] of [[v.rear, 0.33, -0.57], [v.front, 0.30, -0.60]]) {
      const top = { x: ch.x + Math.cos(ch.a) * (w === v.rear ? -0.55 : 1.56) - Math.sin(ch.a) * -0.3, y: ch.y + Math.sin(ch.a) * (w === v.rear ? -0.55 : 1.56) + Math.cos(ch.a) * -0.3 };
      ctx.strokeStyle = '#4a4744'; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.moveTo(top.x, top.y);
      const n = 6;
      for (let i = 1; i <= n; i++) { const f = i / n; ctx.lineTo(top.x + (w.x - top.x) * f + (i % 2 ? 0.05 : -0.05), top.y + (w.y - top.y) * f); }
      ctx.stroke();
      this.wheel(w.x, w.y, r, w.a, { rim: 0.58, holes: 5, lugs: 5, rimCol: '#a39f95' });
    }
    // brake lights glow when braking
    if (v.mode === 'brake' || v.forced) {
      const p = { x: ch.x + Math.cos(ch.a) * -1.42 - Math.sin(ch.a) * 0.0, y: ch.y + Math.sin(ch.a) * -1.42 + Math.cos(ch.a) * 0.0 };
      ctx.fillStyle = 'rgba(255,70,50,0.9)'; ctx.beginPath(); ctx.arc(p.x - 0.02, p.y - 0.25, 0.05, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(p.x, p.y - 0.25, 0, p.x, p.y - 0.25, 0.4); g.addColorStop(0, 'rgba(255,60,40,0.35)'); g.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - 0.4, p.y - 0.65, 0.8, 0.8);
    }
    if (this.shaadi) this.drawShaadiLights(v);
  }

  drawItem(it, opts) {
    const ctx = this.ctx, d = ITEMS[it.type];
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a);
    if (opts.hover === it.id) { ctx.shadowColor = 'rgba(255,240,200,0.9)'; ctx.shadowBlur = 12; }
    if (d.kind === 'matka') {
      const r = d.r;
      ctx.fillStyle = it.broken ? '#7d4a35' : '#b65a3a';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#c9714d'; ctx.beginPath(); ctx.arc(-r * 0.25, r * 0.25, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8f412a'; ctx.fillRect(-r * 0.42, r * 0.82, r * 0.84, r * 0.22); // the neck
      ctx.fillStyle = '#e8d2a6'; ctx.fillRect(-r, -r * 0.08, r * 2, r * 0.07);        // painted band
      if (it.broken) {
        ctx.strokeStyle = '#2b1810'; ctx.lineWidth = 0.02;
        ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.5); ctx.lineTo(-r * 0.1, 0); ctx.lineTo(-r * 0.3, -r * 0.5); ctx.moveTo(-r * 0.1, 0); ctx.lineTo(r * 0.5, -r * 0.2); ctx.stroke();
      } else if (it.cond < 0.85) {
        ctx.strokeStyle = 'rgba(43,24,16,0.7)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(r * 0.2, r * 0.6); ctx.lineTo(r * 0.35, r * 0.2); ctx.stroke();
      }
    } else if (d.kind === 'house') {
      const w = d.w, h = d.h; ctx.shadowBlur = 0;
      if (it.type === 'fridge') {
        ctx.fillStyle = '#eef1f2'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.06); ctx.fill();
        ctx.fillStyle = '#c9cfd2'; ctx.fillRect(-w / 2, h / 2 - 0.48, w, 0.025);
        ctx.fillStyle = '#9aa3a8'; ctx.fillRect(w / 2 - 0.09, h / 2 - 0.42, 0.03, 0.22); ctx.fillRect(w / 2 - 0.09, -0.1, 0.03, 0.3);
        ctx.fillStyle = '#e23b3b'; ctx.fillRect(-0.12, h / 2 - 0.2, 0.24, 0.05);
      } else if (it.type === 'almirah') {
        ctx.fillStyle = '#7f8c8d'; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = '#5f6a6b'; ctx.lineWidth = 0.02; ctx.strokeRect(-w / 2 + 0.04, -h / 2 + 0.04, w / 2 - 0.05, h - 0.08); ctx.strokeRect(0.01, -h / 2 + 0.04, w / 2 - 0.05, h - 0.08);
        ctx.fillStyle = '#d4a72c'; ctx.fillRect(-0.05, 0, 0.03, 0.14); ctx.fillRect(0.02, 0, 0.03, 0.14);
        ctx.fillStyle = '#e8336b'; ctx.beginPath(); ctx.arc(-w / 4, h / 2 - 0.25, 0.06, 0, Math.PI * 2); ctx.fill();
      } else if (it.type === 'filmlight') {
        // a black road case with steel corners, its front open on the lamp's ringed glass lens
        ctx.fillStyle = '#1f1f21'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.03); ctx.fill();
        ctx.fillStyle = '#b8bcc0'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) ctx.fillRect(sx * w / 2 - (sx > 0 ? 0.08 : 0), sy * h / 2 - (sy > 0 ? 0.08 : 0), 0.08, 0.08);
        ctx.fillStyle = '#3a3a3d'; ctx.beginPath(); ctx.arc(0, 0, h * 0.34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = it.broken ? '#e8e2d0' : '#9fb7c0'; ctx.lineWidth = 0.018;
        for (const rr of [0.1, 0.18, 0.26]) { ctx.beginPath(); ctx.arc(0, 0, h * rr, 0, Math.PI * 2); ctx.stroke(); }
        if (it.broken) { ctx.beginPath(); ctx.moveTo(-0.1, 0.12); ctx.lineTo(0.02, -0.01); ctx.lineTo(0.12, 0.08); ctx.moveTo(0.02, -0.01); ctx.lineTo(-0.02, -0.14); ctx.stroke(); }
        ctx.fillStyle = '#f28c28'; ctx.fillRect(-w / 2 + 0.06, h / 2 - 0.07, 0.16, 0.035);
      } else if (it.type === 'stand') {
        // three folded chrome stands tied together, their feet at the bottom and the spigots at the top
        for (const dx of [-0.06, 0, 0.06]) { ctx.fillStyle = '#c9ccd0'; ctx.fillRect(dx - 0.022, -h / 2 + 0.04, 0.044, h - 0.08); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(dx - 0.03, -h / 2, 0.06, 0.08); ctx.fillRect(dx - 0.015, h / 2 - 0.08, 0.03, 0.08); }
        ctx.fillStyle = '#e23b3b'; ctx.fillRect(-w / 2, -0.25, w, 0.05); ctx.fillRect(-w / 2, 0.3, w, 0.05);
      } else if (it.type === 'gadda') {
        ctx.fillStyle = '#e9e2cf'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill();
        ctx.fillStyle = '#2f8fd8'; for (let q = -w / 2 + 0.1; q < w / 2 - 0.1; q += 0.16) ctx.fillRect(q, -h / 2 + 0.02, 0.05, h - 0.04);
        ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(-w / 4, -h / 2); ctx.lineTo(-w / 4, h / 2); ctx.moveTo(w / 4, -h / 2); ctx.lineTo(w / 4, h / 2); ctx.stroke();
      } else {
        ctx.fillStyle = '#c9a26a'; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-w / 2 + 0.07, -h / 2 + 0.08, w - 0.14, h - 0.18);
        ctx.fillStyle = '#e23b3b'; ctx.fillRect(-w / 2, h / 2 - 0.08, w, 0.04);
      }
    } else if (d.kind === 'dog') {
      ctx.shadowBlur = 0;
      if (it.face < 0) ctx.scale(-1, 1);
      dogItem(ctx, (this.clock ?? 0) + it.id, it.fear ?? 0, Math.abs(this.speedX ?? 0) > 1);
    } else if (d.kind === 'chara') {
      ctx.shadowBlur = 0;
      charaItem(ctx, d.w, d.h, it.id);
    } else if (d.kind === 'box') {
      ctx.shadowBlur = 0;
      drawBox(ctx, it, d, this.clock ?? 0);
    } else if (d.kind === 'murti') {
      ctx.shadowBlur = 0;
      drawMurtiItem(ctx, d, this.clock ?? 0);
    } else if (d.kind === 'person') {
      ctx.shadowBlur = 0;
      seatedGuest(ctx, d.side, it.id, this.clock ?? 0);
    } else if (d.kind === 'goat') {
      // a goat standing on the bed; it faces where it last shifted, and its ears go up when scared
      const coats = [['#f2ede4', '#d8cfc0'], ['#3a302a', '#241d19'], ['#8a5a34', '#6a4226'], ['#f2ede4', '#3a302a']][it.id % 4];
      ctx.shadowBlur = 0;
      if (it.face < 0) ctx.scale(-1, 1);
      ctx.scale(d.w / 0.62, d.h / 0.5); ctx.translate(0, 0.03);
      const w = 0.62, h = 0.5, bob = Math.sin((this.clock ?? 0) * 6 + it.id) * 0.01;
      ctx.strokeStyle = coats[1]; ctx.lineWidth = 0.05; ctx.lineCap = 'round'; ctx.beginPath();
      for (const lx of [-0.2, -0.12, 0.14, 0.21]) { ctx.moveTo(lx, -0.02); ctx.lineTo(lx, -h / 2 + 0.02); } ctx.stroke();
      ctx.fillStyle = coats[0]; ctx.beginPath(); ctx.ellipse(0, 0.04 + bob, w * 0.42, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      if (it.id % 4 === 3) { ctx.fillStyle = coats[1]; ctx.beginPath(); ctx.ellipse(-0.06, 0.06 + bob, 0.09, 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = coats[0]; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-w * 0.4, 0.08); ctx.lineTo(-w * 0.46, 0.16); ctx.stroke();
      ctx.save(); ctx.translate(w * 0.34, 0.14 + bob); ctx.rotate(0.35);
      ctx.fillStyle = coats[0]; ctx.beginPath(); ctx.ellipse(0.07, 0.02, 0.1, 0.06, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(0.02, 0.06); ctx.quadraticCurveTo(-0.04, 0.16, -0.08, 0.13); ctx.stroke();
      ctx.fillStyle = coats[1]; ctx.beginPath(); ctx.ellipse(-0.02, it.fear > 0.6 ? 0.08 : -0.02, 0.07, 0.025, it.fear > 0.6 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b1a19'; ctx.beginPath(); ctx.arc(0.08, 0.04, 0.012, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = coats[0]; ctx.beginPath(); ctx.moveTo(0.12, -0.03); ctx.lineTo(0.16, -0.1); ctx.lineTo(0.1, -0.04); ctx.fill();
      ctx.restore();
    } else if (d.kind === 'egg') {
      // a crate of pulp trays, eggs showing along the edge of each tray
      const w = d.w, h = d.h;
      ctx.fillStyle = '#b98a52'; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#8f6534'; ctx.fillRect(-w / 2, -h / 2, w, 0.03); ctx.fillRect(-w / 2, h / 2 - 0.03, w, 0.03);
      for (let row = 0; row < 4; row++) {
        const y = -h / 2 + 0.055 + row * 0.064;
        ctx.fillStyle = '#d8cfbb'; ctx.fillRect(-w / 2 + 0.02, y - 0.012, w - 0.04, 0.022);
        for (let i = 0; i < 7; i++) {
          const ex = -w / 2 + 0.05 + i * 0.066, cracked = (it.cond < 1) && ((i * 7 + row * 3 + it.id) % 10) / 10 > it.cond;
          ctx.fillStyle = cracked ? '#f2b632' : '#f6efe2';
          ctx.beginPath(); ctx.ellipse(ex, y + 0.022, 0.024, 0.03, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = '#e23b3b'; ctx.fillRect(-0.09, -0.02, 0.18, 0.05);
    } else if (d.kind === 'sack') {
      ctx.fillStyle = '#b39963'; roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 0.07); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#8a7248'; ctx.lineWidth = 0.012;
      for (let q = -d.w / 2 + 0.08; q < d.w / 2; q += 0.08) { ctx.beginPath(); ctx.moveTo(q, -d.h / 2 + 0.03); ctx.lineTo(q, d.h / 2 - 0.03); ctx.stroke(); }
      ctx.strokeStyle = '#d9c48a'; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(-d.w / 2, d.h / 2 - 0.02); ctx.lineTo(-d.w / 2 - 0.05, d.h / 2 + 0.04); ctx.moveTo(d.w / 2, d.h / 2 - 0.03); ctx.lineTo(d.w / 2 + 0.04, d.h / 2 + 0.05); ctx.stroke();
    } else {
      const can = d.kind === 'can', w = d.w, h = d.h;
      const verts = can
        ? [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * 0.22], [w * 0.3, h * 0.4], [w * 0.3, h / 2], [-w * 0.3, h / 2], [-w * 0.3, h * 0.4], [-w / 2, h * 0.22]]
        : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * 0.25], [w * 0.32, h * 0.42], [w * 0.22, h / 2], [-w * 0.22, h / 2], [-w * 0.32, h * 0.42], [-w / 2, h * 0.25]];
      const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      if (can) { g.addColorStop(0, '#8e979b'); g.addColorStop(0.4, '#d5dadb'); g.addColorStop(1, '#7c8488'); }
      else { g.addColorStop(0, '#8d221d'); g.addColorStop(0.4, '#cf3b31'); g.addColorStop(1, '#7a1d19'); }
      ctx.fillStyle = g; ctx.beginPath(); verts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      if (can) {
        ctx.fillStyle = '#6f777b'; ctx.fillRect(-w / 2, -h * 0.12, w, 0.025); ctx.fillRect(-w / 2, -h * 0.38, w, 0.025);
        if (!it.spilled) { ctx.fillStyle = '#646c70'; ctx.fillRect(-w * 0.34, h / 2 - 0.02, w * 0.68, 0.05); }
        else { ctx.fillStyle = 'rgba(248,246,238,0.95)'; ctx.beginPath(); ctx.ellipse(0, h / 2 + 0.01, w * 0.3, 0.04, 0, 0, Math.PI * 2); ctx.fill(); }
      } else {
        ctx.fillStyle = '#3b3b39'; ctx.fillRect(-w * 0.22, h / 2 - 0.05, w * 0.44, 0.05);
        ctx.fillStyle = '#efe7d4'; ctx.fillRect(-w / 2, -h * 0.05, w, 0.04);
        ctx.fillStyle = '#2a2a28'; ctx.fillRect(-w / 2, -h / 2, w, 0.05);
      }
      if (it.cond < 0.9 && !it.spilled) { ctx.fillStyle = 'rgba(30,26,24,0.35)'; ctx.beginPath(); ctx.ellipse(w * 0.15, -h * 0.2, w * 0.18, h * 0.08, 0.4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (it.roped && opts.loadOverlay) { ctx.strokeStyle = 'rgba(232,197,71,0.9)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(0, 0, 0.08, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }

  drawLoadOverlay(game, v, o) {
    const ctx = this.ctx, ch = v.chassis;
    // where the load's weight sits, between the wheels: a notch under the frame
    if (o.stats.kg > 0) {
      ctx.save(); ctx.translate(ch.x, ch.y); ctx.rotate(ch.a);
      const x = o.stats.comX, risky = x < -0.75 || x > 1.2;
      ctx.fillStyle = risky ? '#e0765f' : 'rgba(246,241,228,0.95)';
      ctx.beginPath(); ctx.moveTo(x, -0.36); ctx.lineTo(x - 0.09, -0.52); ctx.lineTo(x + 0.09, -0.52); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (o.ghost) {
      // the teaching hand
      ctx.fillStyle = 'rgba(246,241,228,0.9)'; ctx.beginPath(); ctx.arc(o.ghost.x, o.ghost.y + 0.3, 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,26,24,0.6)'; ctx.lineWidth = 0.015; ctx.stroke();
    }
    if (o.ropeMode) {
      this.screenT();
      ctx.fillStyle = 'rgba(232,197,71,0.08)'; ctx.fillRect(0, 0, this.W, this.H);
      this.worldT();
    }
  }

  // particles ---------------------------------------------------------------------------
  burst(x, y, kind, n = 10, vx0 = 0) {
    const col = { smoke: 'rgba(80,78,76,', dust: 'rgba(196,160,118,', water: 'rgba(200,205,198,', milk: 'rgba(250,248,240,', shard: 'rgba(160,80,50,', spark: 'rgba(255,220,160,' }[kind];
    for (let i = 0; i < n; i++) {
      const soft = kind === 'dust' || kind === 'smoke';
      this.parts.push({ x, y, vx: vx0 + (Math.random() - 0.5) * (soft ? 1.2 : 3), vy: kind === 'smoke' ? 0.3 + Math.random() * 0.4 : Math.random() * (soft ? 0.8 : 3), life: 0, max: kind === 'smoke' ? 0.8 + Math.random() * 0.5 : soft ? 0.9 + Math.random() : 0.6 + Math.random() * 0.5, col, size: kind === 'shard' ? 0.05 : kind === 'smoke' ? 0.07 + Math.random() * 0.05 : soft ? 0.12 + Math.random() * 0.12 : 0.035, g: soft ? -0.3 : 9, round: soft });
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    for (const p of this.parts) {
      p.life += dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.col + (a * (p.round ? 0.55 : 0.8)).toFixed(3) + ')';
      const s = p.size * (p.g < 0 ? 1 + p.life * 2.2 : 1);
      if (p.round) { ctx.beginPath(); ctx.arc(p.x, p.y, s / 2, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
  }

  drawRain(t) {
    const ctx = this.ctx;
    this.screenT();
    ctx.strokeStyle = 'rgba(210,220,222,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 140; i++) {
      const x = (hash(i) * this.W * 1.2 + t * 90 * (0.5 + hash(i * 3))) % (this.W * 1.1) - this.W * 0.05;
      const y = (hash(i * 7) * this.H + t * 700 * (0.7 + hash(i * 5) * 0.5)) % this.H;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 16);
    }
    ctx.stroke();
    this.worldT();
  }
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
