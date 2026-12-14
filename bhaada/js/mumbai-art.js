// Mumbai, drawn: a grey sea under the monsoon, towers and chawls, the local on its embankment,
// flyovers on concrete pillars, standing water, a level crossing, BEST buses, handcarts, and
// the places the jobs run between. World coordinates are metres with y up, as in draw.js.
import { hash, vnoise, mix, shade, DEVA, figure, wText, clouds, birds } from './scenery.js';
import { seatedGuest } from './riddle-art.js';

const TAU = Math.PI * 2;
const pick = (arr, k) => arr[((Math.floor(k) % arr.length) + arr.length) % arr.length];
const WALLS = ['#d9cdb4', '#c9d3cf', '#e0c6a8', '#b9c7c9', '#d7b9a8', '#c8c2a2', '#a9bfb5', '#e2d7c0'];
const SHOPS = [['किराना', 'KIRANA STORES'], ['मेडिकल', 'MEDICAL'], ['वडा पाव', 'VADA PAV'], ['सलून', 'SALOON'], ['चहा', 'CHAI'], ['इलेक्ट्रिकल्स', 'ELECTRICALS']];

// ------------------------------------------------------------------------------- backdrop
// Screen space, into the half-resolution layer: sky, the sea at the horizon, two rows of the
// city, the local train on its embankment, and the rain trees nearest the road.
// ------------------------------------------------------------------------------- landmarks
// The places people know Mumbai by, drawn as clean silhouettes in the backdrop where a job's
// route passes them. Each stands on its own plinth or on the water: nothing hangs in the sky.
// (sx: centre on screen, by: the ground line, h: its height in backdrop pixels)
function arch(ctx, x, y, w, h) {   // a pointed arch opening, base at y, rising h
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h * 0.62);
  ctx.quadraticCurveTo(x - w / 2, y - h * 0.92, x, y - h); ctx.quadraticCurveTo(x + w / 2, y - h * 0.92, x + w / 2, y - h * 0.62);
  ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
}
function dome(ctx, x, y, r, tall = 1) {   // a dome sitting on y, with a short finial
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.bezierCurveTo(x - r, y - r * 1.2 * tall, x + r, y - r * 1.2 * tall, x + r, y); ctx.closePath(); ctx.fill();
  ctx.fillRect(x - r * 0.08, y - r * 1.25 * tall, r * 0.16, r * 0.4);
}
const MARKS = {
  // the Gateway of India: a great central arch, lower wings, four turrets with small domes
  gateway(ctx, sx, by, h, col, dark) {
    ctx.fillStyle = shade(col, -0.08); ctx.fillRect(sx - h * 0.95, by - h * 0.06, h * 1.9, h * 0.08);   // the plinth on the waterfront
    ctx.fillStyle = col;
    ctx.fillRect(sx - h * 0.46, by - h * 0.64, h * 0.92, h * 0.6);                         // central block
    ctx.fillRect(sx - h * 0.82, by - h * 0.42, h * 0.38, h * 0.38); ctx.fillRect(sx + h * 0.44, by - h * 0.42, h * 0.38, h * 0.38);
    ctx.fillRect(sx - h * 0.5, by - h * 0.7, h, h * 0.07);                                    // the parapet
    for (const tx of [-0.41, -0.2, 0.2, 0.41]) { ctx.fillRect(sx + tx * h - h * 0.04, by - h * 0.86, h * 0.08, h * 0.2); dome(ctx, sx + tx * h, by - h * 0.86, h * 0.055); }
    ctx.fillStyle = dark;
    arch(ctx, sx, by - h * 0.04, h * 0.3, h * 0.46);
    for (const wx of [-0.63, 0.63]) arch(ctx, sx + wx * h, by - h * 0.04, h * 0.13, h * 0.24);
    ctx.fillRect(sx - h * 0.46, by - h * 0.58, h * 0.92, h * 0.015);                           // a carved band
  },
  // CST: a long gothic terminus, a row of gables, and the great dome over the centre
  csmt(ctx, sx, by, h, col, dark) {
    ctx.fillStyle = col;
    ctx.fillRect(sx - h * 1.15, by - h * 0.38, h * 2.3, h * 0.38);
    for (let k = -4; k <= 4; k++) { if (!k) continue; const gx = sx + k * h * 0.26; ctx.beginPath(); ctx.moveTo(gx - h * 0.1, by - h * 0.38); ctx.lineTo(gx, by - h * 0.5); ctx.lineTo(gx + h * 0.1, by - h * 0.38); ctx.fill(); }
    ctx.fillRect(sx - h * 0.17, by - h * 0.62, h * 0.34, h * 0.3);                             // the central tower
    ctx.fillStyle = shade(col, -0.18); dome(ctx, sx, by - h * 0.62, h * 0.19, 1.15);
    ctx.fillRect(sx - h * 0.012, by - h * 1.0, h * 0.024, h * 0.12);                           // the figure on top, on its spike
    ctx.fillStyle = col;
    for (const tx of [-1.12, -0.2, 0.2, 1.12]) { ctx.fillRect(sx + tx * h - h * 0.035, by - h * 0.56, h * 0.07, h * 0.2); dome(ctx, sx + tx * h, by - h * 0.56, h * 0.045, 1.4); }
    ctx.fillStyle = dark;
    for (let k = -8; k <= 8; k++) if (Math.abs(k) > 1) arch(ctx, sx + k * h * 0.13, by - h * 0.06, h * 0.06, h * 0.2);
    arch(ctx, sx, by - h * 0.06, h * 0.14, h * 0.3);
    ctx.beginPath(); ctx.arc(sx, by - h * 0.5, h * 0.05, 0, TAU); ctx.fill();                  // the rose window
  },
  // the university clock tower: a slim tower, the clock face, an open lantern and a spire
  clock(ctx, sx, by, h, col, dark) {
    ctx.fillStyle = col;
    ctx.fillRect(sx - h * 0.3, by - h * 0.16, h * 0.6, h * 0.16);                              // the hall it rises from
    ctx.beginPath(); ctx.moveTo(sx - h * 0.07, by - h * 0.16); ctx.lineTo(sx - h * 0.06, by - h * 0.72); ctx.lineTo(sx + h * 0.06, by - h * 0.72); ctx.lineTo(sx + h * 0.07, by - h * 0.16); ctx.fill();
    ctx.fillRect(sx - h * 0.075, by - h * 0.74, h * 0.15, h * 0.03);
    ctx.beginPath(); ctx.moveTo(sx - h * 0.05, by - h * 0.74); ctx.lineTo(sx, by - h); ctx.lineTo(sx + h * 0.05, by - h * 0.74); ctx.fill();
    for (const px of [-0.07, 0.07]) { ctx.beginPath(); ctx.moveTo(sx + px * h - h * 0.012, by - h * 0.74); ctx.lineTo(sx + px * h, by - h * 0.82); ctx.lineTo(sx + px * h + h * 0.012, by - h * 0.74); ctx.fill(); }
    ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.arc(sx, by - h * 0.6, h * 0.035, 0, TAU); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(sx - h * 0.004, by - h * 0.625, h * 0.008, h * 0.026); ctx.fillRect(sx - h * 0.004, by - h * 0.604, h * 0.018, h * 0.008);
    for (let k = 0; k < 4; k++) ctx.fillRect(sx - h * 0.012, by - h * (0.26 + k * 0.08), h * 0.024, h * 0.045);
  },
  // the old textile mills of Girangaon: sawtooth roofs and a tall brick chimney
  chimney(ctx, sx, by, h, col, dark) {
    const brick = mix('#8a4a34', col, 0.35);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(sx - h * 0.62, by);
    for (let k = 0; k < 6; k++) { const x0 = sx - h * 0.62 + k * h * 0.2; ctx.lineTo(x0, by - h * 0.26); ctx.lineTo(x0 + h * 0.2, by - h * 0.18); }
    ctx.lineTo(sx + h * 0.58, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; for (let k = 0; k < 6; k++) ctx.fillRect(sx - h * 0.62 + k * h * 0.2, by - h * 0.25, h * 0.012, h * 0.07);
    ctx.fillStyle = brick;
    ctx.beginPath(); ctx.moveTo(sx + h * 0.24, by - h * 0.2); ctx.lineTo(sx + h * 0.27, by - h); ctx.lineTo(sx + h * 0.33, by - h); ctx.lineTo(sx + h * 0.36, by - h * 0.2); ctx.fill();
    ctx.fillStyle = shade(brick, -0.25); ctx.fillRect(sx + h * 0.262, by - h * 0.97, h * 0.076, h * 0.025); ctx.fillRect(sx + h * 0.255, by - h * 0.8, h * 0.09, h * 0.015);
  },
  // the Worli skyline: tall slim towers, one with a crown, and a crane on the one still going up
  skyline(ctx, sx, by, h, col, dark) {
    const glass = mix(col, '#7f97a3', 0.5);
    const tw = [[-0.55, 0.62, 0.12], [-0.38, 0.86, 0.13], [-0.2, 1.0, 0.11], [0.02, 0.74, 0.14], [0.22, 0.92, 0.12], [0.42, 0.58, 0.16]];
    for (const [x, hh, w] of tw) {
      ctx.fillStyle = glass; ctx.fillRect(sx + x * h, by - hh * h, w * h, hh * h);
      ctx.fillStyle = shade(glass, -0.15); for (let y = by - hh * h + h * 0.03; y < by - h * 0.02; y += h * 0.035) ctx.fillRect(sx + x * h, y, w * h, h * 0.006);
    }
    ctx.fillStyle = glass; ctx.beginPath(); ctx.moveTo(sx - 0.2 * h, by - h); ctx.lineTo(sx - 0.145 * h, by - 1.08 * h); ctx.lineTo(sx - 0.09 * h, by - h); ctx.fill();   // the crown
    // the crane stands on the unfinished tower: mast, jib, counterweight
    ctx.fillStyle = '#c99a2e'; const cx = sx + 0.48 * h, cy = by - 0.58 * h;
    ctx.fillRect(cx, cy - h * 0.22, h * 0.012, h * 0.22); ctx.fillRect(cx - h * 0.1, cy - h * 0.22, h * 0.36, h * 0.01);
    ctx.fillStyle = dark; ctx.fillRect(cx - h * 0.1, cy - h * 0.21, h * 0.04, h * 0.025); ctx.fillRect(cx + h * 0.2, cy - h * 0.21, h * 0.003, h * 0.08);
  },
  // the sea link far off: a long low deck on piers, the pylon, and its fans of cables
  sealink(ctx, sx, by, h, col, dark) {
    const c = mix(col, '#e6e1d6', 0.55);
    ctx.fillStyle = c; ctx.fillRect(sx - h * 2.5, by - h * 0.14, h * 5, h * 0.045);
    for (let k = -10; k <= 10; k++) ctx.fillRect(sx + k * h * 0.21, by - h * 0.11, h * 0.015, h * 0.11);
    ctx.beginPath(); ctx.moveTo(sx - h * 0.05, by - h * 0.14); ctx.lineTo(sx - h * 0.018, by - h); ctx.lineTo(sx + h * 0.018, by - h); ctx.lineTo(sx + h * 0.05, by - h * 0.14); ctx.fill();
    ctx.strokeStyle = mix(c, '#ffffff', 0.4); ctx.lineWidth = 1.3; ctx.beginPath();
    for (let k = 1; k <= 9; k++) { const ty = by - h * (0.5 + k * 0.05); ctx.moveTo(sx, ty); ctx.lineTo(sx - h * (0.2 + k * 0.17), by - h * 0.14); ctx.moveTo(sx, ty); ctx.lineTo(sx + h * (0.2 + k * 0.17), by - h * 0.14); }
    ctx.stroke();
  },
  // Haji Ali out in the sea: the white dargah, its dome and minarets, on the causeway
  hajiali(ctx, sx, by, h, col, dark) {
    ctx.fillStyle = mix(col, '#8f8a7c', 0.5); ctx.fillRect(sx - h * 2.4, by - h * 0.04, h * 2.0, h * 0.04);   // the causeway at low tide
    ctx.fillStyle = mix('#f3efe6', col, 0.25);
    ctx.fillRect(sx - h * 0.5, by - h * 0.36, h * 1.0, h * 0.36);
    dome(ctx, sx, by - h * 0.36, h * 0.24, 1.1);
    for (const mx of [-0.42, 0.42]) { ctx.fillRect(sx + mx * h - h * 0.035, by - h * 0.82, h * 0.07, h * 0.46); dome(ctx, sx + mx * h, by - h * 0.82, h * 0.05, 1.3); }
    ctx.fillStyle = dark; for (let k = -2; k <= 2; k++) arch(ctx, sx + k * h * 0.18, by - h * 0.02, h * 0.08, h * 0.18);
  },
  // Dhobi Ghat: rows of concrete wash pens and thousands of clothes drying on lines
  dhobi(ctx, sx, by, h, col, dark, T) {
    ctx.fillStyle = shade(col, -0.05); ctx.fillRect(sx - h * 1.3, by - h * 0.18, h * 2.6, h * 0.18);
    ctx.fillStyle = dark; for (let k = -12; k <= 12; k++) ctx.fillRect(sx + k * h * 0.1, by - h * 0.17, h * 0.012, h * 0.15);
    const cols = ['#c0392b', '#e9b632', '#2f63a8', '#f1e8d4', '#6b8e4e', '#d06a8a', '#f4f1ea'];
    for (let row = 0; row < 3; row++) {
      const y = by - h * (0.42 + row * 0.2);
      ctx.fillStyle = dark; for (let k = -6; k <= 6; k++) ctx.fillRect(sx + k * h * 0.21, y, h * 0.012, by - h * 0.18 - y);   // the posts
      ctx.fillRect(sx - h * 1.26, y, h * 2.52, h * 0.006);
      for (let k = 0; k < 44; k++) { const x = sx - h * 1.24 + k * h * 0.057; ctx.fillStyle = cols[Math.floor(hash(k * 3.3 + row * 17) * cols.length)]; ctx.fillRect(x, y + h * 0.006, h * 0.042, h * (0.05 + hash(k + row) * 0.04)); }
    }
  },
  // Marine Drive: the curve of the bay with its art deco front, and at dusk the necklace of lamps
  necklace(ctx, sx, by, h, col, dark, T, lit, W, post) {
    // the bay curves away from you: buildings along the front, the promenade wall, the lamps
    const x0 = sx - h * 3, x1 = sx + h * 3, curve = (x) => by - h * 0.22 * (1 - ((x - sx) / (h * 3)) ** 2);
    const bcol = lit ? '#3a3f4a' : shade(col, 0.04);
    // after the haze: only the lights, so they shine through the rain
    for (let k = 0; k < 20; k++) {
      const x = x0 + k * h * 0.3, y = curve(x + h * 0.12), bh = h * (0.22 + hash(k * 2.7) * 0.16), bw = h * 0.26;
      if (!post) { ctx.fillStyle = bcol; ctx.fillRect(x, y - bh, bw, bh); ctx.fillRect(x + bw * 0.3, y - bh - h * 0.04, bw * 0.4, h * 0.04); }   // art deco: a stepped top
      if (post !== lit) continue;
      ctx.fillStyle = lit ? 'rgba(255,210,130,0.9)' : shade(col, -0.2);
      for (let wy = y - bh + h * 0.05; wy < y - h * 0.04; wy += h * 0.06) for (let wx = x + bw * 0.15; wx < x + bw * 0.85; wx += bw * 0.24) if (!lit || hash(wx * 1.7 + wy) < 0.5) ctx.fillRect(wx, wy, Math.max(1.2, bw * 0.12), Math.max(1.2, h * 0.025));
    }
    if (post && !lit) return;
    if (!post) { ctx.fillStyle = lit ? '#59606b' : mix(col, '#d6cfbf', 0.4);
    ctx.beginPath(); ctx.moveTo(x0, curve(x0)); for (let x = x0; x <= x1; x += 3) ctx.lineTo(x, curve(x)); ctx.lineTo(x1, curve(x1) + h * 0.04); for (let x = x1; x >= x0; x -= 3) ctx.lineTo(x, curve(x) + h * 0.04); ctx.fill(); }
    if (lit && post) {
      for (let x = x0; x <= x1; x += h * 0.075) {
        const y = curve(x) - h * 0.05;
        ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - 1.2, y - 1.2, 2.6, 2.6);
        ctx.fillStyle = 'rgba(255,214,140,0.35)'; ctx.fillRect(x - 0.6, curve(x) + h * 0.06, 1.4, h * 0.12);   // its streak on the water
      }
    }
  },
};
const FAR_MARKS = { skyline: 0.34 };
const NEAR_MARKS = { gateway: 0.3, csmt: 0.27, clock: 0.44, chimney: 0.38, dhobi: 0.24, hajiali: 0.17, sealink: 0.3, necklace: 0.16 };
// these stand in the sea: a reach of water is laid in under them first
const WET = { gateway: 2.2, hajiali: 3.2, sealink: 2.6, necklace: 3.2 };
function drawMarks(r, sky, layer, p, horizon, toSx, post = false) {
  const marks = r.marks; if (!marks) return;
  const ctx = r.ctx, H = r.H, W = r.W, lit = !!(sky.night || sky.lamps);
  const col = layer === FAR_MARKS ? mix(sky.far2, '#9a8a70', 0.35) : mix(sky.far, '#a88d63', 0.62), dark = shade(col, -0.45);
  for (const [kind, f] of marks) {
    if (!(kind in layer) || (post && kind !== 'necklace')) continue;
    const h = layer[kind] * H, sx = toSx(f * (r.routeLen ?? 400) * p, p);
    if (sx < -h * 3.5 || sx > W + h * 3.5) continue;
    const by = layer === FAR_MARKS ? horizon + H * 0.012 : horizon + H * 0.05;
    if (WET[kind] && !post) {
      const ww = WET[kind] * h, sea = sky.sea ?? mix(sky.far, sky.low, 0.35);
      ctx.fillStyle = sea; ctx.fillRect(sx - ww, by - h * 0.05, ww * 2, H);
      ctx.fillStyle = mix(sea, '#e8e4da', 0.35); for (let k = 0; k < 14; k++) ctx.fillRect(sx - ww + hash(k * 5.3) * ww * 1.8, by + hash(k * 2.1) * H * 0.06, 6 + hash(k) * 10, 1);
    }
    MARKS[kind](ctx, sx, by, h, col, dark, r.clock, lit, W, post);
  }
}

export function mumbaiBackdrop(r, sky) {
  const ctx = r.ctx, W = r.W, H = r.H, c = r.cam, T = r.clock;
  if (!sky.sea) sky = { ...sky, sea: mix(sky.far, sky.low, 0.35) };
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.68);
  g.addColorStop(0, sky.top); g.addColorStop(0.62, sky.mid); g.addColorStop(1, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const yOff = Math.max(-H * 0.12, Math.min(H * 0.12, (c.y - 2) * c.s * 0.03));
  const horizon = H * 0.56 + yOff;
  clouds(ctx, W, H, c, T, sky, r.drift ?? 0);
  if (!sky.night) birds(ctx, W, H, T, sky);
  // the sea: a grey band to the horizon, with lines of breaking water drifting in
  ctx.fillStyle = sky.sea; ctx.fillRect(0, horizon - H * 0.035, W, H * 0.08);
  ctx.fillStyle = mix(sky.sea, sky.low, 0.45);
  for (let i = 0; i < 26; i++) {
    const sx = ((hash(i * 3.1) * W + T * (6 + hash(i) * 6) - c.x * c.s * 0.02) % (W + 60) + W + 60) % (W + 60) - 30, sy = horizon - H * 0.03 + hash(i * 7.7) * H * 0.065;
    ctx.fillRect(sx, sy, 10 + hash(i * 2.2) * 24, 1.2);
  }
  const at = (sx, p) => (sx - W / 2) / c.s * 0.6 + c.x * p;
  const toSx = (u, p) => (u - c.x * p) / 0.6 * c.s + W / 2;
  // far towers, then nearer chawls and old buildings with water tanks and blue tarpaulins
  const row = (p, step, base, hMin, hMax, col, seed, tanks) => {
    const uL = at(0, p), uR = at(W, p);
    for (let k = Math.floor(uL / step) - 1; k <= Math.ceil(uR / step) + 1; k++) {
      const hk = hash(k * 1.7 + seed), w = step * (0.55 + hash(k * 2.9 + seed) * 0.4), h = (hMin + hk * (hMax - hMin)) * H;
      const x0 = toSx(k * step, p), x1 = toSx(k * step + w, p), y = horizon - base;
      ctx.fillStyle = col; ctx.fillRect(x0, y - h, x1 - x0, h + H * 0.2);
      // windows: a few lit at night, otherwise darker panes
      ctx.fillStyle = sky.night || sky.lamps ? 'rgba(255,214,140,0.75)' : shade(col, -0.12);
      for (let wy = y - h + 3; wy < y - 2; wy += 4) for (let wx = x0 + 2; wx < x1 - 2; wx += 4) if (hash(wx * 0.37 + wy * 1.3 + k) < (sky.night ? 0.18 : sky.lamps ? 0.28 : 0.42)) ctx.fillRect(wx, wy, 1.5, 1.6);
      if (tanks && hash(k * 4.4 + seed) < 0.6) { ctx.fillStyle = shade(col, -0.35); ctx.fillRect(x0 + (x1 - x0) * 0.3, y - h - 3, 4, 3); }
      if (tanks && hash(k * 5.9 + seed) < 0.35) { ctx.fillStyle = '#3f6fa3'; ctx.fillRect(x0 + 1, y - h - 1.5, (x1 - x0) * 0.6, 1.5); }
    }
  };
  row(0.02, 9, H * 0.02, 0.07, 0.19, sky.far2, 1, false);
  drawMarks(r, sky, FAR_MARKS, 0.02, horizon, toSx);
  row(0.05, 6, -H * 0.005, 0.04, 0.09, sky.far, 7, true);
  drawMarks(r, sky, NEAR_MARKS, 0.05, horizon, toSx);
  ctx.fillStyle = sky.haze; ctx.fillRect(0, 0, W, H);
  drawMarks(r, sky, NEAR_MARKS, 0.05, horizon, toSx, true);
  // the railway embankment, its overhead masts, and now and then a local going by
  const ey = horizon + H * 0.055, ep = 0.1;
  ctx.fillStyle = mix(sky.mid2, '#6b6256', 0.6); ctx.fillRect(0, ey, W, H);
  ctx.fillStyle = shade(sky.far, -0.2); ctx.fillRect(0, ey - 0.8, W, 1.2);
  ctx.fillStyle = shade(sky.far, -0.3);
  for (let k = Math.floor(at(0, ep) / 9) - 1; k <= Math.ceil(at(W, ep) / 9) + 1; k++) { const sx = toSx(k * 9, ep); ctx.fillRect(sx, ey - 13, 1, 13); ctx.fillRect(sx - 1, ey - 13, 5, 1); }
  ctx.fillRect(0, ey - 12.4, W, 0.5);
  const run = (T * 70) % (W * 3.2) - W * 1.1;   // a train every so often, crossing the whole frame
  if (run > -W && run < W * 1.6) {
    for (let i = 0; i < 9; i++) {
      const tx = run - i * 22;
      if (tx < -24 || tx > W + 4) continue;
      ctx.fillStyle = '#7a2a2a'; ctx.fillRect(tx, ey - 9, 20.5, 7.2);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(tx, ey - 6.6, 20.5, 1.6);
      ctx.fillStyle = sky.night ? 'rgba(255,224,160,0.85)' : 'rgba(40,40,44,0.7)';
      for (let w = 1.5; w < 19; w += 3) ctx.fillRect(tx + w, ey - 8.4, 1.8, 1.6);
      ctx.fillStyle = '#2a2a2c'; ctx.fillRect(tx, ey - 1.9, 20.5, 1);
    }
  }
  // the near rain trees, dark and heavy with water
  const tp = 0.24, ty = horizon + H * 0.15;
  ctx.fillStyle = mix(sky.near, sky.mid, 0.2); ctx.beginPath(); ctx.moveTo(0, H);
  for (let sx = 0; sx <= W + 4; sx += 4) {
    const u = (sx - W / 2) / c.s + c.x * tp, f = u * 0.7 + 3, i = Math.floor(f), fr = f - i;
    const crown = hash(i * 3.3) > 0.45 ? Math.sqrt(Math.max(0, 1 - (2 * fr - 1) ** 2)) * (0.5 + hash(i) * 0.5) : 0.04;
    ctx.lineTo(sx, ty - crown * 0.05 * H - vnoise(u * 3) * H * 0.006);
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
}

// ------------------------------------------------------------------------------- street
// The roadside in world space. Nothing floats: lines run between hooks on window frames, signs
// stand on posts or hang from a building, lamps stand on the pavement or the flyover parapet.
function runs2(pred, a, b) {
  const out = []; let s0 = null;
  for (let q = Math.floor(a); q <= b; q++) { const on = pred(q); if (on && s0 === null) s0 = q; if (!on && s0 !== null) { out.push([s0, q - 1]); s0 = null; } }
  if (s0 !== null) out.push([s0, Math.floor(b)]);
  return out;
}
export function mumbaiRoadside(r, game, sky, x0, x1, v) {
  const ctx = r.ctx, road = game.road, T = r.clock;
  const fin = game.finish ? game.finish.x + game.finish.len * 0.5 : 1e9;
  const nearPlace = (x, m) => Math.abs(x + 9) < m || Math.abs(x - fin) < m + 2;
  const onDeck = (x) => !!road.deckAt(x) || !!road.deckAt(x - 3) || !!road.deckAt(x + 3);
  // the row of buildings across the street, set back behind the far pavement, so drawn at half size
  const S = 0.42, bs = 14 * S, b0 = Math.floor(x0 / bs) - 2, b1 = Math.ceil(x1 / bs) + 1;
  // where a landmark stands behind the street, the row opens onto a maidan so you can see it go by
  const gaps = (r.marks ?? []).filter(([kind]) => kind in NEAR_MARKS).map(([, f]) => f * (r.routeLen ?? 400));
  const inGap = (x) => gaps.some((g) => Math.abs(x - g) < 20);
  for (let k = b0; k <= b1; k++) {
    const x = k * bs + hash(k * 1.3) * S, w = (10 + hash(k * 2.1) * 2.6) * S;
    if (nearPlace(x + w / 2, 11) || road.gustAt(x) > 0 || road.gustAt(x + w) > 0) continue;   // the sea link runs over open water
    if (inGap(x) || inGap(x + w)) continue;
    // beside a flyover the buildings stand down at street level and rise past the deck
    const gy = (q) => road.deckAt(q) ? road.underAt(q) + 0.6 : road.vergeAt(q) + 0.05;
    const y = Math.min(gy(x), gy(x + w)), kind = hash(k * 3.7);
    if (kind < 0.12) { ctx.save(); ctx.translate(x + w / 2, y); ctx.scale(S, S); raintree(ctx, 0, 0, 7 + hash(k) * 2, sky, k); ctx.restore(); continue; }
    const floors = 2 + Math.floor(hash(k * 4.9) * 3) + (road.deckAt(x + w / 2) ? 4 : 0), wall = mix(pick(WALLS, k), sky.mid, 0.42);
    chawlFront(r, ctx, x, y, S, w / S, floors, wall, k, T, sky, kind < 0.55);
  }
  // the sea link: a tall pylon in the median of each cable-stayed span, its cables fanning
  // down to the deck edge on both sides (the near lane hides its foot)
  for (const [ga, gb] of runs2((q) => road.gustAt(q) > 0, x0 - 160, x1 + 160)) {
    const mx = (ga + gb) / 2, base = road.baseAt(mx), top = base + 26;
    ctx.fillStyle = mix('#d4cfc4', sky.mid, 0.25);
    ctx.beginPath(); ctx.moveTo(mx - 1.1, base - 1); ctx.lineTo(mx - 0.45, top); ctx.lineTo(mx + 0.45, top); ctx.lineTo(mx + 1.1, base - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(mix('#d4cfc4', sky.mid, 0.25), -0.15); ctx.fillRect(mx - 0.12, base + 2, 0.24, top - base - 3);
    ctx.strokeStyle = mix('#ece8de', sky.mid, 0.3); ctx.lineWidth = 0.05; ctx.beginPath();
    for (let k = 0; k < 11; k++) {
      const ay = top - 1.2 - k * 0.9, d = 7 + k * 3.6;
      for (const sgn of [-1, 1]) { const ex = mx + sgn * d; if (ex < ga - 2 || ex > gb + 2) continue; ctx.moveTo(mx, ay); ctx.lineTo(ex, road.baseAt(ex) + 0.55); }
    }
    ctx.stroke();
  }
  // the maidan's low railing along the far pavement, post to post
  for (const g of gaps) {
    const a = Math.max(x0, g - 20), b = Math.min(x1, g + 20); if (a >= b) continue;
    ctx.fillStyle = '#3d4a3a';
    for (let q = Math.ceil(a / 1.6) * 1.6; q < b; q += 1.6) { const y = road.vergeAt(q); ctx.fillRect(q, y, 0.07, 0.62); }
    ctx.beginPath(); for (let q = a; q <= b; q += 1) { const y = road.vergeAt(q); if (q === a) ctx.moveTo(q, y + 0.58); else ctx.lineTo(q, y + 0.58); }
    ctx.strokeStyle = '#3d4a3a'; ctx.lineWidth = 0.06; ctx.stroke();
  }
  // the kerb along the far pavement: painted black and yellow where the city has got round to it
  ctx.fillStyle = '#9c988e';
  for (let q = Math.floor(x0); q < x1; q += 1) if (!onDeck(q)) ctx.fillRect(q, road.vergeAt(q) - 0.05, 1.02, 0.1);
  for (let q = Math.floor(x0); q < x1; q += 1) { if (onDeck(q) || hash(Math.floor(q / 40)) < 0.4) continue; ctx.fillStyle = q % 2 ? '#1d1d1b' : '#e0c32a'; ctx.fillRect(q, road.vergeAt(q) - 0.05, 1, 0.06); }
  // street lamps on the pavement, or on the parapet up on a flyover
  const ls = 26;
  for (let k = Math.floor(x0 / ls) - 1; k <= Math.ceil(x1 / ls) + 1; k++) {
    const x = k * ls + 5, deck = road.deckAt(x);
    if (nearPlace(x, 8)) continue;
    const y = deck ? road.baseAt(x) + 0.56 + 0.8 : road.vergeAt(x) - 0.08;
    lamp(ctx, x, y, deck ? 6 : 6.8, sky);
  }
  // life on the pavement: a parked taxi, umbrellas, a vada pav stall (not up on a flyover)
  const ss = 23;
  for (let k = Math.floor((x0 - 6) / ss) - 1; k <= Math.ceil((x1 + 6) / ss) + 1; k++) {
    const x = k * ss + 9 + hash(k * 1.9) * 5;
    if (x < 6 || nearPlace(x, 10) || onDeck(x) || hash(k * 2.3) < 0.25) continue;
    const y = road.vergeAt(x) - 0.06, h = hash(k * 3.1);
    if (h < 0.3) { ctx.save(); ctx.translate(x, y + 0.2); ctx.scale(0.62, 0.62); taxi(r, ctx, 0, 0); ctx.restore(); }   // parked back against the far kerb
    else if (h < 0.55) for (let i = 0; i < 2; i++) umbrellaWalker(ctx, x + i * 1.4, y, T + k + i * 3, k + i, sky);
    else if (h < 0.75) vadaPav(r, ctx, x, y, T);
    else handcartParked(ctx, x, y);
  }
  // bus stops where the buses stop
  for (const f of road.feats) {
    if (f.type !== 'auto' || !f.bus) continue;
    for (let i = 0; i < (f.stops ?? 2); i++) {
      const x = f.x + (f.first ?? 16) + i * 40 + 2;
      if (x > x0 - 6 && x < x1 + 6 && !onDeck(x)) busStop(r, ctx, x, road.vergeAt(x) - 0.06);
    }
  }
}

function raintree(ctx, x, y, h, sky, k) {
  ctx.fillStyle = '#5a4636'; ctx.beginPath(); ctx.moveTo(x - 0.35, y); ctx.lineTo(x + 0.35, y); ctx.lineTo(x + 0.2, y + h * 0.5); ctx.lineTo(x - 0.2, y + h * 0.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a4636'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(x, y + h * 0.45); ctx.lineTo(x - 1.6, y + h * 0.7); ctx.moveTo(x, y + h * 0.48); ctx.lineTo(x + 1.8, y + h * 0.72); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI, cx = x + Math.cos(a) * 2.6 * (0.7 + hash(k + i) * 0.4), cy = y + h * 0.72 + Math.sin(a) * h * 0.22;
    ctx.fillStyle = i % 2 ? sky.tree : shade(sky.tree, -0.1); ctx.beginPath(); ctx.ellipse(cx, cy, 1.5, 1.0, 0, 0, TAU); ctx.fill();
  }
}

// a chawl or an old building: floors with balconies, washing on lines between hooks, a shop below
// drawn in its own frame at scale S, with its bottom-left corner at (ox, oy)
function chawlFront(r, ctx, ox, oy, S, w, floors, wall, k, T, sky, shop) {
  ctx.save(); ctx.translate(ox, oy); ctx.scale(S, S);
  const x = 0, y = 0, fh = 2.9, h = 0.6 + floors * fh;
  ctx.fillStyle = wall; ctx.fillRect(x, y, w, h);
  // the monsoon stains down from every ledge
  ctx.fillStyle = 'rgba(40,46,44,0.13)';
  for (let f = 1; f <= floors; f++) for (let q = 0; q < w; q += 1.3) if (hash(k * 7 + f * 3 + q) < 0.5) ctx.fillRect(x + q, y + 0.6 + f * fh - 1.1 - hash(q + f) * 0.6, 0.5, 1.0 + hash(q * 2 + f) * 0.6);
  ctx.fillStyle = shade(wall, -0.2); ctx.fillRect(x - 0.15, y + h, w + 0.3, 0.25);
  if (hash(k * 6.1) < 0.6) { ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x + w * 0.65, y + h + 0.25, 1.1, 0.9); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x + w * 0.65 - 0.05, y + h + 1.1, 1.2, 0.1); }
  for (let f = shop ? 1 : 0; f < floors; f++) {
    const fy = y + 0.6 + f * fh;
    // windows with grilles, and a balcony railing along the floor
    for (let q = 0.6; q < w - 1.2; q += 1.9) {
      ctx.fillStyle = sky.night && hash(k + f * 3 + q) < 0.4 ? '#f2c66a' : '#3e4548'; ctx.fillRect(x + q, fy + 0.9, 1.1, 1.4);
      ctx.strokeStyle = 'rgba(30,30,30,0.6)'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let gx = 0.22; gx < 1.1; gx += 0.22) { ctx.moveTo(x + q + gx, fy + 0.9); ctx.lineTo(x + q + gx, fy + 2.3); } ctx.stroke();
    }
    ctx.fillStyle = shade(wall, -0.25); ctx.fillRect(x, fy + 0.05, w, 0.12);
    ctx.strokeStyle = shade(wall, -0.35); ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(x, fy + 0.9); ctx.lineTo(x + w, fy + 0.9);
    for (let q = 0; q <= w; q += 0.3) { ctx.moveTo(x + q, fy + 0.17); ctx.lineTo(x + q, fy + 0.9); } ctx.stroke();
    // a washing line from hook to hook along the railing top, clothes pegged on it
    if (hash(k * 2 + f) < 0.35) {
      const a = x + 0.3, b = x + w - 0.3, ly = fy + 1.9;
      ctx.fillStyle = '#555'; ctx.fillRect(a - 0.05, ly - 0.05, 0.1, 0.1); ctx.fillRect(b - 0.05, ly - 0.05, 0.1, 0.1);
      ctx.strokeStyle = 'rgba(60,60,60,0.7)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(a, ly); ctx.quadraticCurveTo((a + b) / 2, ly - 0.25, b, ly); ctx.stroke();
      const cols = ['#c0392b', '#2f6fb3', '#e8c547', '#f3eee2', '#8e44ad', '#27ae60', '#e67e22'];
      for (let q = a + 0.4; q < b - 0.4; q += 0.55 + hash(q + k) * 0.3) {
        if (hash(q * 3 + f) < 0.45) continue;
        const t = (q - a) / (b - a), sag = ly - 4 * 0.25 * 0.5 * t * (1 - t) * 2, sw = Math.sin(T * 1.8 + q) * 0.03;
        ctx.fillStyle = cols[Math.floor(hash(q * 5 + k) * cols.length)];
        ctx.beginPath(); ctx.moveTo(q - 0.17, sag); ctx.lineTo(q + 0.17, sag); ctx.lineTo(q + 0.15 + sw, sag - 0.5); ctx.lineTo(q - 0.15 + sw, sag - 0.5); ctx.closePath(); ctx.fill();
      }
    }
  }
  if (shop) {
    // shutters, an awning on brackets, and a board fixed to the wall above
    const s = pick(SHOPS, k);
    ctx.fillStyle = '#5e646a'; ctx.fillRect(x + 0.4, y, w - 0.8, 2.3);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; for (let q = 0; q < 2.3; q += 0.18) ctx.fillRect(x + 0.4, y + q, w - 0.8, 0.04);
    if (hash(k * 8.3) < 0.6) { ctx.fillStyle = sky.night ? '#f2c66a' : '#2d2b2a'; ctx.fillRect(x + 0.8, y, w * 0.45, 2.1); }
    ctx.fillStyle = pick(['#2f6fb3', '#c0392b', '#27884a', '#d38b1f'], k); ctx.beginPath(); ctx.moveTo(x + 0.2, y + 2.5); ctx.lineTo(x + w - 0.2, y + 2.5); ctx.lineTo(x + w - 0.5, y + 2.85); ctx.lineTo(x + 0.5, y + 2.85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1e9d0'; ctx.fillRect(x + 0.6, y + 2.95, w - 1.2, 0.6);
    ctx.restore();
    wText(r, ox + (x + w / 2) * S, oy + (y + 3.28) * S, s[0], 0.32 * S, '#8f2b1e', DEVA);
    return;
  }
  ctx.restore();
}

function lamp(ctx, x, y, h, sky) {
  ctx.fillStyle = '#6d7276'; ctx.fillRect(x - 0.07, y, 0.14, h);
  ctx.strokeStyle = '#6d7276'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.quadraticCurveTo(x, y + h + 0.5, x - 0.9, y + h + 0.45); ctx.stroke();
  ctx.fillStyle = '#4b4f52'; ctx.fillRect(x - 1.3, y + h + 0.3, 0.55, 0.16);
  if (sky.night || sky.rain || sky.lamps) { ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x - 1.25, y + h + 0.26, 0.45, 0.06); }
}

function taxi(r, ctx, x, y) {
  // a black-and-yellow taxi in the old upright saloon shape, nose to the right: black below the waist, the yellow cabin with its glass, the roof rack
  const arch = (cx) => { for (let q = 0; q <= 8; q++) { const a = Math.PI - 0.3 - (Math.PI - 0.6) * q / 8; ctx.lineTo(x + cx + 0.38 * Math.cos(a), y + 0.3 + 0.38 * Math.sin(a)); } };
  for (const wx of [-1.2, 1.2]) { ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(x + wx, y + 0.3, 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#9a9a96'; ctx.beginPath(); ctx.arc(x + wx, y + 0.3, 0.15, 0, TAU); ctx.fill(); ctx.fillStyle = '#5c5c58'; ctx.beginPath(); ctx.arc(x + wx, y + 0.3, 0.05, 0, TAU); ctx.fill(); }
  // the yellow cabin: raked windscreen, flat roof, the rear window sloping to the boot
  ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.moveTo(x + 0.82, y + 0.94); ctx.lineTo(x + 0.32, y + 1.42); ctx.quadraticCurveTo(x + 0.26, y + 1.48, x + 0.16, y + 1.48);
  ctx.lineTo(x - 0.82, y + 1.48); ctx.quadraticCurveTo(x - 0.92, y + 1.48, x - 0.98, y + 1.42); ctx.lineTo(x - 1.4, y + 0.96); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9fb7c0'; ctx.beginPath(); ctx.moveTo(x + 0.66, y + 1.0); ctx.lineTo(x + 0.28, y + 1.38); ctx.lineTo(x - 0.24, y + 1.38); ctx.lineTo(x - 0.24, y + 1.0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 0.34, y + 1.0); ctx.lineTo(x - 0.34, y + 1.38); ctx.lineTo(x - 0.86, y + 1.38); ctx.lineTo(x - 1.2, y + 1.0); ctx.closePath(); ctx.fill();
  // the roof rack, on four short legs
  ctx.fillStyle = '#1c1c1c'; ctx.fillRect(x - 0.78, y + 1.58, 1.0, 0.05); for (const q of [-0.74, -0.4, -0.06, 0.16]) ctx.fillRect(x + q, y + 1.48, 0.04, 0.12);
  // the black body: boot, rear arch, sill, front arch, the rounded nose, the bonnet back to the windscreen
  ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.moveTo(x - 1.98, y + 0.36); ctx.lineTo(x - 1.6, y + 0.32); arch(-1.2); ctx.lineTo(x + 0.8, y + 0.32); arch(1.2);
  ctx.lineTo(x + 1.98, y + 0.34); ctx.quadraticCurveTo(x + 2.06, y + 0.5, x + 2.04, y + 0.78); ctx.quadraticCurveTo(x + 2.02, y + 0.9, x + 1.9, y + 0.92); ctx.lineTo(x + 0.8, y + 0.96);
  ctx.lineTo(x - 1.4, y + 0.98); ctx.lineTo(x - 1.9, y + 0.94); ctx.quadraticCurveTo(x - 2.02, y + 0.9, x - 2.02, y + 0.7); ctx.closePath(); ctx.fill();
  // door seams, a handle, chrome bumpers, the round headlamp and the tail lamp
  ctx.strokeStyle = '#3a3a38'; ctx.lineWidth = 0.025; ctx.beginPath(); for (const q of [0.66, -0.29, -1.18]) { ctx.moveTo(x + q, y + 0.42); ctx.lineTo(x + q, y + 0.96); } ctx.stroke();
  ctx.fillStyle = '#b8b8b2'; ctx.fillRect(x + 0.4, y + 0.82, 0.14, 0.04); ctx.fillRect(x - 0.6, y + 0.82, 0.14, 0.04);
  ctx.fillRect(x + 1.94, y + 0.36, 0.16, 0.1); ctx.fillRect(x - 2.1, y + 0.36, 0.16, 0.1);
  ctx.fillStyle = '#e8e2d0'; ctx.beginPath(); ctx.arc(x + 2.0, y + 0.7, 0.09, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c62f25'; ctx.fillRect(x - 2.04, y + 0.66, 0.07, 0.14);
}

function umbrellaWalker(ctx, x, y, t, k, sky) {
  const walk = sky.rain ? t * 3 : null, cols = ['#1d1d1d', '#2f3e6b', '#7a2233', '#1f5a3a'];
  figure(ctx, x, y, { body: pick(['#e8e2d0', '#5a7a9a', '#c0392b', '#7f8c8d'], k), legs: '#3d3a44', skin: '#7a4a30', h: 1.6, walk, hold: true, saree: k % 3 === 1 });
  // the umbrella is held in the raised hand, its shaft running down to it
  const hx = x + 0.32, hy = y + 1.6 * 0.8 - 0.19;
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + 0.75); ctx.stroke();
  ctx.fillStyle = pick(cols, k); ctx.beginPath(); ctx.moveTo(hx - 0.62, hy + 0.62); ctx.quadraticCurveTo(hx, hy + 1.05, hx + 0.62, hy + 0.62); ctx.closePath(); ctx.fill();
}

function vadaPav(r, ctx, x, y, T) {
  ctx.fillStyle = '#6b4a2e'; for (const lx of [-0.8, 0.8]) ctx.fillRect(x + lx - 0.04, y, 0.08, 2.2);
  ctx.fillStyle = '#d24a2a'; ctx.beginPath(); ctx.moveTo(x - 1.1, y + 2.2); ctx.lineTo(x + 1.1, y + 2.2); ctx.lineTo(x + 0.9, y + 2.55); ctx.lineTo(x - 0.9, y + 2.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9a36a'; ctx.fillRect(x - 0.9, y + 0.8, 1.8, 0.1); ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 0.9, y, 1.8, 0.8);
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(x - 0.3, y + 0.95, 0.32, 0.08, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) { const ph = (T * 0.5 + i / 3) % 1; ctx.fillStyle = `rgba(240,240,236,${(0.4 * (1 - ph)).toFixed(3)})`; ctx.beginPath(); ctx.arc(x - 0.3 + Math.sin(T + i) * 0.06, y + 1.05 + ph * 0.8, 0.06 + ph * 0.1, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e9c45a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 0.2 + i * 0.15, y + 0.96, 0.06, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#f1e9d0'; ctx.fillRect(x - 0.75, y + 1.7, 1.5, 0.4); wText(r, x, y + 1.92, 'वडा पाव', 0.24, '#8f2b1e', DEVA);
  figure(ctx, x + 0.55, y, { body: '#f1ede2', legs: '#3d3a44', skin: '#7a4a30', h: 1.55, hold: true });
}

function handcartParked(ctx, x, y) {
  ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.arc(x, y + 0.38, 0.38, 0, TAU); ctx.fill(); ctx.fillStyle = '#3d2b1c'; ctx.beginPath(); ctx.arc(x, y + 0.38, 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(x - 1.1, y + 0.72, 2.2, 0.1); ctx.fillRect(x + 1.1, y + 0.75, 0.9, 0.05);
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 1.05, y, 0.06, 0.72);
  ctx.fillStyle = '#c8a24e'; ctx.beginPath(); ctx.ellipse(x - 0.4, y + 0.95, 0.4, 0.18, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#8fae4a'; ctx.beginPath(); ctx.ellipse(x + 0.4, y + 0.95, 0.4, 0.17, 0, 0, TAU); ctx.fill();
}

function busStop(r, ctx, x, y) {
  ctx.fillStyle = '#5c6a70'; for (const lx of [-1.6, 1.6]) ctx.fillRect(x + lx - 0.05, y, 0.1, 2.5);
  ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 1.9, y + 2.5, 3.8, 0.22);
  ctx.fillStyle = '#7a8a90'; ctx.fillRect(x - 1.4, y + 0.5, 2.8, 0.08); ctx.fillRect(x - 1.3, y, 0.06, 0.5); ctx.fillRect(x + 1.24, y, 0.06, 0.5);
  ctx.fillStyle = '#5c6a70'; ctx.fillRect(x + 2.3, y, 0.07, 2.6); ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(x + 2.33, y + 2.7, 0.3, 0, TAU); ctx.fill();
  wText(r, x + 2.33, y + 2.62, 'बस', 0.2, '#fff', DEVA);
}

// ------------------------------------------------------------------------------- road features
// standing water, behind the tempo: the brown pool over the dip, its surface, ripples over the
// holes it hides, and rain rings on it
export function drawFlood(r, road, e, t, sky) {
  const ctx = r.ctx, lvl = e.level, a = e.x, b = e.x + e.len;
  // the water over the far lane, with soft ends where the road rises out of it
  ctx.fillStyle = 'rgba(124,102,68,0.94)'; ctx.beginPath();
  ctx.moveTo(a + 0.4, lvl); ctx.lineTo(b - 0.4, lvl); ctx.quadraticCurveTo(b + 0.4, lvl + 0.28, b - 0.9, lvl + 0.56);
  ctx.lineTo(a + 0.9, lvl + 0.56); ctx.quadraticCurveTo(a - 0.4, lvl + 0.28, a + 0.4, lvl); ctx.closePath(); ctx.fill();
  // and in the dip of the near lane
  ctx.beginPath(); ctx.moveTo(a, lvl);
  for (let q = a; q <= b; q += 0.2) ctx.lineTo(q, Math.min(lvl, road.heightAt(q)));
  ctx.lineTo(b, lvl); ctx.closePath(); ctx.fill();
  // slow streaks of light on the surface, drifting with the run-off
  ctx.strokeStyle = 'rgba(236,228,206,0.45)'; ctx.lineWidth = 0.02; ctx.beginPath();
  for (let i = 0; i < Math.ceil(e.len / 1.6); i++) {
    const q = a + 1 + ((i * 1.6 + t * 0.25) % Math.max(1, e.len - 2.5)), y = lvl + 0.08 + hash(i + e.x) * 0.4;
    ctx.moveTo(q, y); ctx.lineTo(q + 0.5 + hash(i * 2 + e.x) * 0.6, y);
  }
  ctx.stroke();
  // only water over a real hole moves: something below disturbs it
  for (const f of road.feats) {
    if (f.type !== 'pothole' || f.x < a || f.x > b) continue;
    for (const off of [0, 0.5]) {
      const ph = (t * 0.7 + f.x + off) % 1;
      ctx.strokeStyle = `rgba(240,234,214,${(0.7 * (1 - ph)).toFixed(3)})`; ctx.lineWidth = 0.022;
      ctx.beginPath(); ctx.ellipse(f.x, lvl + 0.1, 0.12 + ph * 0.75, 0.04 + ph * 0.06, 0, 0, TAU); ctx.stroke();
    }
  }
  if (sky.rain) {
    ctx.strokeStyle = 'rgba(236,230,212,0.4)'; ctx.lineWidth = 0.014;
    for (let i = 0; i < Math.ceil(e.len / 1.5); i++) { const k = Math.floor(t * 1.3 + hash(i + e.x)), ph = (t * 1.3 + hash(i + e.x)) % 1, q = a + 0.8 + hash(i * 3.3 + k) * (e.len - 1.6), y = lvl + 0.05 + hash(i * 5.1 + k) * 0.45; ctx.beginPath(); ctx.ellipse(q, y, 0.05 + ph * 0.2, 0.015 + ph * 0.03, 0, 0, TAU); ctx.stroke(); }
  }
}
// the near face of the water, drawn over the tempo, so its wheels stand in it
export function drawFloodFront(r, road, e) {
  const ctx = r.ctx, lvl = e.level, a = e.x, b = e.x + e.len;
  ctx.fillStyle = 'rgba(132,110,74,0.72)'; ctx.beginPath(); ctx.moveTo(a + 0.2, lvl);
  for (let q = a + 0.2; q <= b - 0.2; q += 0.25) ctx.lineTo(q, lvl);
  for (let q = b - 0.2; q >= a + 0.2; q -= 0.25) ctx.lineTo(q, Math.min(lvl, road.heightAt(q)) - 0.3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,232,210,0.7)'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(a + 0.5, lvl); ctx.lineTo(b - 0.5, lvl); ctx.stroke();
}

// a flyover deck: the slab under the road, pillars down to the street, the far parapet
export function drawDecks(r, road, sky, x0, x1) {
  const ctx = r.ctx;
  for (const d of road.decks) {
    if (d.b < x0 - 2 || d.a > x1 + 2) continue;
    const a = Math.max(d.a, x0 - 2), b = Math.min(d.b, x1 + 2), H = (q) => road.baseAt(q) - road.underAt(q);
    // low down the ramp is a filled embankment between retaining walls; once it is high, a slab on pillars
    // runs of x where a test holds, so each part is one closed shape
    const runs = (test) => { const out = []; let cur = null; for (let q = a; q <= b + 0.01; q += 0.5) { if (test(q)) { (cur ??= []).push(q); } else if (cur) { out.push(cur); cur = null; } } if (cur) out.push(cur); return out; };
    const shape = (xs, top, bot) => { ctx.beginPath(); xs.forEach((q, i) => i ? ctx.lineTo(q, top(q)) : ctx.moveTo(q, top(q))); for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], bot(xs[i])); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = '#9a968c';
    for (const xs of runs((q) => H(q) < 2.6)) shape(xs, (q) => road.baseAt(q) - 0.2, (q) => road.underAt(q) - 0.1);
    ctx.strokeStyle = 'rgba(60,60,58,0.22)'; ctx.lineWidth = 0.03; ctx.beginPath();
    for (let q = Math.ceil(a / 1.2) * 1.2; q < b; q += 1.2) if (H(q) < 2.6 && H(q) > 0.3) { ctx.moveTo(q, road.underAt(q)); ctx.lineTo(q, road.baseAt(q) - 0.25); }
    ctx.stroke();
    // a sea link stands in the sea: grey water from the street line down
    for (const xs of runs((q) => road.gustAt(q) > 0 || road.gustAt(q - 20) > 0 || road.gustAt(q + 20) > 0)) {
      const lo = xs[0], hi = xs[xs.length - 1], y0 = Math.max(road.underAt(lo), road.baseAt((lo + hi) / 2) - 0.85);
      // the water never comes above the underside of the deck, so a low ramp runs down into it
      ctx.fillStyle = sky.sea ?? '#5f7a7c'; shape(xs, (q) => Math.min(y0, road.baseAt(q) - 0.8), () => y0 - 40);
      ctx.strokeStyle = 'rgba(230,236,232,0.35)'; ctx.lineWidth = 0.04; ctx.beginPath();
      for (let q = Math.ceil(lo / 2.3) * 2.3; q < hi; q += 2.3) { const yy = y0 - 0.5 - hash(q) * 3.5, dx = ((r.clock ?? 0) * 0.4 + hash(q * 2) * 2) % 2; ctx.moveTo(q + dx, yy); ctx.lineTo(q + dx + 0.9, yy); }
      ctx.stroke();
    }
    for (let q = Math.ceil(d.a / 16) * 16 + 4; q < d.b - 3; q += 16) {
      if (q < x0 - 3 || q > x1 + 3 || H(q) < 2.6) continue;
      const top = road.baseAt(q) - 0.75, bot = road.underAt(q) - 0.3;
      ctx.fillStyle = '#8e8b84'; ctx.fillRect(q - 0.55, bot, 1.1, top - bot);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(q + 0.25, bot, 0.3, top - bot);
      ctx.fillStyle = '#9b9891'; ctx.fillRect(q - 1.1, top - 0.35, 2.2, 0.35);
      ctx.fillStyle = 'rgba(40,50,50,0.18)'; ctx.fillRect(q - 0.55, bot + (top - bot) * 0.5, 1.1, 0.8);
    }
    // the slab, with its edge, where the deck stands clear of the street
    ctx.fillStyle = '#a39f96';
    for (const xs of runs((q) => H(q) >= 2.4)) shape(xs, (q) => road.baseAt(q) - 0.2, (q) => road.baseAt(q) - 0.78);
  }
}
// the parapet along the far side of a deck, standing on the deck where the verge would be
export function drawParapet(r, road, x0, x1) {
  const ctx = r.ctx;
  for (const d of road.decks) {
    if (d.b < x0 - 2 || d.a > x1 + 2) continue;
    const a = Math.max(d.a, x0 - 2), b = Math.min(d.b, x1 + 2);
    ctx.fillStyle = '#b4b0a6'; ctx.beginPath();
    for (let q = a; q <= b; q += 1) q === a ? ctx.moveTo(q, road.baseAt(q) + 0.5) : ctx.lineTo(q, road.baseAt(q) + 0.5);
    for (let q = b; q >= a; q -= 1) ctx.lineTo(q, road.baseAt(q) + 1.35);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0c32a'; for (let q = Math.ceil(a / 3) * 3; q < b; q += 3) ctx.fillRect(q, road.baseAt(q) + 1.0, 1.4, 0.12);
  }
}
export function drawJoint(ctx, road, x) {
  ctx.fillStyle = '#7d8286'; ctx.fillRect(x - 0.09, road.heightAt(x) - 0.03, 0.18, 0.05);
  ctx.fillStyle = '#4c5054'; ctx.fillRect(x - 0.01, road.heightAt(x) - 0.03, 0.02, 0.05);
}

// the level crossing: rails across the road, the boom, flashing lights, and the train
export function drawGate(r, road, e, t, behind) {
  const ctx = r.ctx, x = e.x, y = road.heightAt(x), tx = x + 2.6, ty = road.heightAt(tx);
  if (behind) {
    // the track bed across both lanes, the train when it comes (it runs across the road, toward us)
    ctx.fillStyle = '#5d5850'; ctx.fillRect(tx - 1.4, ty - 0.05, 2.8, 0.6);
    if (e.train >= 0 && e.train < 7.6) {
      const k = Math.min(1, e.train / 0.6) * Math.min(1, (7.6 - e.train) / 0.6), gap = Math.floor(e.train * 1.4) % 3 === 2 && e.train > 1.2;
      ctx.save(); ctx.globalAlpha = k;
      // a local's front, coming at us: the coach side running back into the distance, the cab face with two windscreens and a destination board, the pantograph to the wire
      ctx.fillStyle = '#5e5a74'; ctx.beginPath(); ctx.moveTo(tx - 1.6, ty + 0.3); ctx.lineTo(tx - 2.6, ty + 1.0); ctx.lineTo(tx - 2.6, ty + 3.7); ctx.lineTo(tx - 1.6, ty + 4.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a3850'; for (let q = 0; q < 3; q++) ctx.fillRect(tx - 1.85 - q * 0.28, ty + 2.2 - q * 0.04, 0.16, 0.7 - q * 0.12);
      ctx.fillStyle = '#efeae0'; ctx.beginPath(); ctx.moveTo(tx - 1.6, ty + 0.3); ctx.lineTo(tx + 1.6, ty + 0.3); ctx.lineTo(tx + 1.6, ty + 3.7); ctx.quadraticCurveTo(tx + 1.55, ty + 4.05, tx + 1.2, ty + 4.08); ctx.lineTo(tx - 1.2, ty + 4.08); ctx.quadraticCurveTo(tx - 1.55, ty + 4.05, tx - 1.6, ty + 3.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b3f8f'; ctx.fillRect(tx - 1.6, ty + 0.3, 3.2, 1.2); ctx.fillStyle = '#f2c230'; ctx.fillRect(tx - 1.6, ty + 1.5, 3.2, 0.12);
      ctx.fillStyle = gap ? 'rgba(170,180,180,0.5)' : '#2a2c2e'; ctx.beginPath(); ctx.roundRect(tx - 1.36, ty + 2.0, 1.26, 1.2, 0.1); ctx.roundRect(tx + 0.1, ty + 2.0, 1.26, 1.2, 0.1); ctx.fill();
      ctx.fillStyle = '#111'; ctx.fillRect(tx - 0.9, ty + 3.36, 1.8, 0.38); wText(r, tx, ty + 3.47, 'धीमी', 0.24, '#ff9a2e', DEVA);
      ctx.fillStyle = '#ffe8a0'; ctx.beginPath(); ctx.arc(tx, ty + 3.92, 0.1, 0, TAU); ctx.fill();
      if (e.train < 1.4) { ctx.beginPath(); ctx.arc(tx - 1.05, ty + 1.0, 0.16, 0, TAU); ctx.arc(tx + 1.05, ty + 1.0, 0.16, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c62f25'; for (const dx of [-1.35, 1.35]) ctx.fillRect(tx + dx - 0.07, ty + 0.62, 0.14, 0.14);
      ctx.fillStyle = '#4a4a46'; ctx.fillRect(tx - 0.3, ty + 0.18, 0.6, 0.14);   // the coupler
      ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(tx - 0.5, ty + 4.1); ctx.lineTo(tx, ty + 4.5); ctx.lineTo(tx + 0.5, ty + 4.1); ctx.moveTo(tx - 0.4, ty + 4.5); ctx.lineTo(tx + 0.4, ty + 4.5); ctx.stroke();
      ctx.fillStyle = '#2a2a2c'; ctx.fillRect(tx - 1.4, ty + 0.1, 2.8, 0.18); for (const dx of [-0.72, 0.72]) { ctx.beginPath(); ctx.arc(tx + dx, ty + 0.14, 0.14, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    return;
  }
  // rails on the road surface, and the boom on its post with the lights
  ctx.fillStyle = '#8c8f92'; for (const dx of [-0.72, 0.72]) ctx.fillRect(tx + dx - 0.05, ty - 0.04, 0.1, 0.06);
  ctx.fillStyle = '#4a4a46'; ctx.fillRect(x - 0.62, y, 0.14, 1.4);
  const on = e.state !== 'open' && Math.floor(t * 3) % 2 === 0;
  ctx.fillStyle = '#1d1d1b'; ctx.fillRect(x - 0.85, y + 1.4, 0.6, 0.26);
  ctx.fillStyle = on ? '#ff3b2e' : '#5a1f1a'; ctx.beginPath(); ctx.arc(x - 0.7, y + 1.53, 0.09, 0, TAU); ctx.fill();
  ctx.fillStyle = !on && e.state !== 'open' ? '#ff3b2e' : '#5a1f1a'; ctx.beginPath(); ctx.arc(x - 0.4, y + 1.53, 0.09, 0, TAU); ctx.fill();
  const ang = (1 - e.down) * 1.45;
  ctx.save(); ctx.translate(x - 0.55, y + 1.05); ctx.rotate(ang);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f2efe8' : '#c0392b'; ctx.fillRect(i * 0.5, -0.06, 0.5, 0.12); }
  ctx.restore();
  ctx.fillStyle = '#f2c230'; ctx.fillRect(x - 1.3, y, 0.06, 1.9); ctx.fillStyle = '#f1e9d0'; ctx.fillRect(x - 1.75, y + 1.9, 0.96, 0.5);
  wText(r, x - 1.27, y + 2.12, 'फाटक', 0.22, '#8f2b1e', DEVA);
}

// a BEST bus: red, a cream band, windows full of people, the route board
export function drawBus(r, e, t, k) {
  // a red double-decker: two decks of windows, the cream band between them, the destination
  // board over the windscreen, the door behind the front wheel
  const ctx = r.ctx, red = '#b3261e', glass = '#2b3236';
  ctx.fillStyle = red; ctx.beginPath(); ctx.roundRect(-5.2, 0.32, 10.4, 4.1, [0.45, 0.45, 0.12, 0.12]); ctx.fill();
  ctx.fillStyle = '#eadbb8'; ctx.fillRect(-5.2, 2.32, 10.4, 0.22);                       // the band between the decks
  ctx.fillStyle = shade(red, -0.25); ctx.fillRect(-5.2, 0.32, 10.4, 0.14);               // the skirt
  // lower deck windows with passengers, and the door
  ctx.fillStyle = glass; ctx.fillRect(-4.8, 1.3, 7.5, 0.86);
  ctx.fillStyle = shade(red, -0.1); for (let q = -4.8 + 1.25; q < 2.7; q += 1.25) ctx.fillRect(q - 0.05, 1.3, 0.1, 0.86);   // pillars
  const head = (x, y, i) => { ctx.fillStyle = ['#7a4a30', '#8d5a3b', '#6e4229'][i % 3]; ctx.beginPath(); ctx.arc(x, y + 0.18, 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = ['#d9cbb0', '#3f5f8a', '#a3473a', '#e3d8c2'][i % 4]; ctx.beginPath(); ctx.roundRect(x - 0.2, y - 0.16, 0.4, 0.22, [0.12, 0.12, 0, 0]); ctx.fill(); };
  for (let i = 0; i < 6; i++) if (hash(i * 3.1 + e.x0) < 0.7) head(-4.2 + i * 1.25, 1.42, i);
  ctx.fillStyle = '#1d1d1b'; ctx.fillRect(2.95, 0.46, 0.95, 1.95);                          // the door, open
  ctx.fillStyle = '#9fb7c0'; ctx.fillRect(4.15, 1.05, 0.95, 1.15);                         // the windscreen
  ctx.fillStyle = '#3a2a20'; ctx.beginPath(); ctx.arc(4.5, 1.32, 0.14, 0, TAU); ctx.fill(); // the driver
  // upper deck: one long run of windows to the front
  ctx.fillStyle = glass; ctx.beginPath(); ctx.roundRect(-4.8, 2.95, 9.85, 0.95, [0, 0.3, 0, 0]); ctx.fill();
  ctx.fillStyle = shade(red, -0.1); for (let q = -4.8 + 1.25; q < 4.6; q += 1.25) ctx.fillRect(q - 0.05, 2.95, 0.1, 0.95);
  for (let i = 0; i < 8; i++) if (hash(i * 5.7 + e.x0 + 1) < 0.55) head(-4.2 + i * 1.25, 3.07, i + 1);
  // the destination board, in Marathi, over the windscreen
  ctx.fillStyle = '#111'; ctx.fillRect(3.05, 2.56, 2.0, 0.34);
  // wheels in their arches, headlamp, bumper
  for (const wx of [-3.2, 3.35]) {
    ctx.fillStyle = '#1d1a18'; ctx.beginPath(); ctx.arc(wx, 0.5, 0.66, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#121211'; ctx.beginPath(); ctx.arc(wx, 0.5, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a8a86'; ctx.beginPath(); ctx.arc(wx, 0.5, 0.22, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#f3e6b0'; ctx.fillRect(5.05, 0.7, 0.15, 0.22);
  ctx.fillStyle = '#3a3a38'; ctx.fillRect(4.9, 0.36, 0.4, 0.16);
  if ((e.state === 'twitch' || e.state === 'stopping') && Math.floor(t * 4) % 2) { ctx.fillStyle = '#ffb02e'; ctx.fillRect(5.05, 0.98, 0.12, 0.16); ctx.fillRect(-5.2, 0.98, 0.12, 0.16); }
  if (e.state === 'stopping' || e.state === 'stopped') { ctx.fillStyle = '#ff3b2e'; ctx.fillRect(-5.22, 0.6, 0.1, 0.2); }
  // last of all: world text resets the frame to the world, so nothing of the bus may follow it
  { const sc = 1 - k * 0.1; wText(r, e.x + 4.05 * sc, e.y + k * 0.36 + 2.71 * sc, pick(['दादर', 'वरळी', 'कुलाबा', 'अंधेरी', 'सायन'], Math.floor(hash(e.x0 * 1.7) * 5)), 0.24 * sc, '#ffb02e', DEVA); }
}

// a handcart pushed by its man: sacks and baskets on a wooden bed, two big wheels
export function drawCart(r, e, t) {
  const ctx = r.ctx, roll = -e.x / 0.42;
  ctx.save(); ctx.translate(-1.9, 0);
  ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.arc(0, 0.42, 0.42, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 0.035; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = roll + i * Math.PI / 3; ctx.moveTo(0, 0.42); ctx.lineTo(Math.cos(a) * 0.38, 0.42 + Math.sin(a) * 0.38); } ctx.stroke();
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-1.1, 0.8, 2.2, 0.12);
  ctx.fillStyle = '#c8b48a'; ctx.beginPath(); ctx.roundRect(-1.0, 0.92, 0.8, 0.42, 0.1); ctx.fill(); ctx.beginPath(); ctx.roundRect(-0.15, 0.92, 0.8, 0.38, 0.1); ctx.fill();
  ctx.fillStyle = '#7a8f3a'; ctx.beginPath(); ctx.ellipse(0.75, 1.1, 0.3, 0.18, 0, 0, TAU); ctx.fill();
  // the handles run back to the man, who leans into them
  ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(-1.1, 0.82); ctx.lineTo(-1.75, 1.0); ctx.lineTo(-1.75, 1.06); ctx.lineTo(-1.1, 0.9); ctx.closePath(); ctx.fill();
  ctx.restore();
  figure(ctx, -3.85, 0, { body: '#e8e2d0', legs: '#3d3a44', skin: '#6e4229', h: 1.6, walk: e.state === 'lane' || e.state === 'aside' ? t * 5 : null, hold: true });
}

// a Ganpati procession: dhol-tasha players, a saffron flag, and the mandal's murti on a decorated trolley
export function drawGanpati(r, e, t) {
  const ctx = r.ctx, L = e.len;
  // the trolley at the back with its draped murti, pulled by two volunteers
  const tx = -L + 1.8;
  for (const wx of [-0.9, 0.9]) { ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(tx + wx, 0.25, 0.25, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#c9a050'; ctx.fillRect(tx - 1.3, 0.48, 2.6, 0.18);
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(tx - 1.25 + i * 0.23, 0.46, 0.07, 0, TAU); ctx.fill(); }
  murtiShape(ctx, tx, 0.66, 1.3, '#d9381e', t);
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(tx + 1.3, 0.55); ctx.lineTo(tx + 2.4, 0.95); ctx.stroke();
  figure(ctx, tx + 2.5, 0, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', h: 1.6, walk: t * 4, hold: true, cap: true });
  // the dhol-tasha pathak in white with saffron caps, drums slung, beating together
  const beat = Math.abs(Math.sin(t * 9));
  for (let i = 0; i < 5; i++) {
    const bx = -L + 4.6 + i * 0.75;
    figure(ctx, bx, 0, { body: '#f4f1e8', legs: '#f4f1e8', skin: ['#8d5a3b', '#7a4a30', '#6e4229'][i % 3], h: 1.6, walk: t * 4 + i, hold: true });
    ctx.fillStyle = '#e8741a'; ctx.fillRect(bx - 0.12, 1.6 * 0.995, 0.24, 0.07);
    ctx.fillStyle = i % 2 ? '#7a4a2a' : '#c9a050'; ctx.beginPath(); ctx.ellipse(bx + 0.18, 0.95, i % 2 ? 0.16 : 0.24, i % 2 ? 0.12 : 0.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(bx + 0.25, 1.15 + beat * 0.08); ctx.lineTo(bx + 0.4, 1.0 + beat * 0.1); ctx.stroke();
  }
  // a saffron flag on a bamboo pole, carried at the front
  const fx = -0.5;
  figure(ctx, fx, 0, { body: '#f4f1e8', legs: '#f4f1e8', skin: '#7a4a30', h: 1.6, walk: t * 4, hold: true });
  ctx.fillStyle = '#7a5a3a'; ctx.fillRect(fx + 0.28, 0.9, 0.05, 2.6);
  ctx.fillStyle = '#ff8c1a'; const wv = Math.sin(t * 4) * 0.1; ctx.beginPath(); ctx.moveTo(fx + 0.33, 3.45); ctx.lineTo(fx + 1.2, 3.25 + wv); ctx.lineTo(fx + 0.33, 2.95); ctx.closePath(); ctx.fill();
  // gulal in the air
  for (let i = 0; i < 10; i++) { const ph = (t * 0.6 + i / 10) % 1; ctx.fillStyle = `rgba(232,51,107,${(0.5 * (1 - ph)).toFixed(3)})`; ctx.beginPath(); ctx.arc(-L + 4 + hash(i) * 5, 1.8 + ph * 1.2, 0.06 + ph * 0.1, 0, TAU); ctx.fill(); }
}

// Ganpati draped for the road, as families bring him home: the cloth over the face is lifted at
// home, at the sthapana. A seated, rounded form on a low wooden paat, the cloth tied at the top.
export function murtiShape(ctx, x, y, h, cloth, t) {
  const w = h * 0.5;
  ctx.fillStyle = '#7a5230'; ctx.fillRect(x - w * 0.62, y, w * 1.24, h * 0.07);
  ctx.fillStyle = cloth; ctx.beginPath();
  ctx.moveTo(x - w * 0.56, y + h * 0.07);
  ctx.quadraticCurveTo(x - w * 0.62, y + h * 0.5, x - w * 0.36, y + h * 0.7);
  ctx.quadraticCurveTo(x - w * 0.42, y + h * 0.92, x, y + h * 0.98);
  ctx.quadraticCurveTo(x + w * 0.42, y + h * 0.92, x + w * 0.36, y + h * 0.7);
  ctx.quadraticCurveTo(x + w * 0.62, y + h * 0.5, x + w * 0.56, y + h * 0.07);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(cloth, -0.18);
  ctx.beginPath(); ctx.moveTo(x - w * 0.2, y + h * 0.07); ctx.quadraticCurveTo(x - w * 0.1, y + h * 0.45, x - w * 0.3, y + h * 0.68); ctx.lineTo(x - w * 0.22, y + h * 0.68); ctx.quadraticCurveTo(x, y + h * 0.45, x - w * 0.08, y + h * 0.07); ctx.closePath(); ctx.fill();
  // a gold border on the cloth, and the knot at the top with a marigold
  ctx.strokeStyle = '#e9c45a'; ctx.lineWidth = h * 0.02; ctx.beginPath(); ctx.moveTo(x - w * 0.56, y + h * 0.1); ctx.lineTo(x + w * 0.56, y + h * 0.1); ctx.stroke();
  ctx.fillStyle = '#ff8c1a'; ctx.beginPath(); ctx.arc(x, y + h * 0.99, h * 0.045, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.2; ctx.beginPath(); ctx.arc(x - w * 0.36 + Math.cos(a) * 0.04, y + h * 0.71 + Math.sin(a) * 0.04, h * 0.022, 0, TAU); ctx.fill(); }
}

// ------------------------------------------------------------------------------- cargo
export function drawBox(ctx, it, d, T) {
  const w = d.w, h = d.h, L = d.look;
  const dent = (it.cond ?? 1) < 0.9 && !it.broken;
  if (L === 'fish') {
    ctx.fillStyle = '#2f6fb3'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#245a92'; for (let q = -w / 2 + 0.06; q < w / 2 - 0.05; q += 0.1) ctx.fillRect(q, -h / 2 + 0.05, 0.05, h - 0.14);
    ctx.fillStyle = '#eef3f4'; ctx.fillRect(-w / 2 + 0.02, h / 2 - 0.07, w - 0.04, 0.07);
    // two pomfret-shaped fish lying on the ice, a tail fork each, an eye
    const fish = (fx, fy, len, ang, col) => {
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(ang); ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, len * 0.42, len * 0.2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-len * 0.36, 0); ctx.lineTo(-len * 0.56, len * 0.14); ctx.lineTo(-len * 0.52, 0); ctx.lineTo(-len * 0.56, -len * 0.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d2226'; ctx.beginPath(); ctx.arc(len * 0.26, len * 0.04, len * 0.035, 0, TAU); ctx.fill();
      ctx.restore();
    };
    fish(-0.1, h / 2 + 0.03, 0.3, 0.18, '#c4cdd2'); fish(0.13, h / 2 + 0.02, 0.26, -0.22, '#b3bec4');
  } else if (L === 'mango') {
    ctx.fillStyle = '#d8b27a'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#b8915a'; ctx.fillRect(-w / 2, -h / 2, w, 0.03); ctx.fillRect(-w / 2, h / 2 - 0.03, w, 0.03); ctx.fillRect(-w / 2, -0.015, w, 0.03);
    ctx.fillStyle = '#f2a623'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-w / 2 + 0.08 + i * 0.11, h / 2 + 0.01, 0.06, 0.045, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#6a8f2a'; ctx.fillRect(-w / 2 + 0.02, h / 2 - 0.02, w - 0.04, 0.02);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-0.1, -0.09, 0.2, 0.06);
  } else if (L === 'trunk') {
    ctx.fillStyle = '#3f5f7a'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.03); ctx.fill();
    ctx.fillStyle = '#2d465b'; ctx.fillRect(-w / 2, h / 2 - 0.1, w, 0.03); ctx.fillRect(-w * 0.3, -h / 2, 0.04, h); ctx.fillRect(w * 0.26, -h / 2, 0.04, h);
    ctx.fillStyle = '#d4a72c'; ctx.fillRect(-0.03, h / 2 - 0.16, 0.06, 0.09);
    ctx.fillStyle = '#f4d35e'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.beginPath(); ctx.arc(-0.14 + Math.cos(a) * 0.03, -0.02 + Math.sin(a) * 0.03, 0.018, 0, TAU); ctx.fill(); }
  } else if (L === 'sewing') {
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-w / 2, -h / 2, w, 0.08);
    ctx.fillStyle = '#1d1d1b'; ctx.beginPath(); ctx.moveTo(-w / 2 + 0.04, -h / 2 + 0.08); ctx.lineTo(w / 2 - 0.08, -h / 2 + 0.08); ctx.lineTo(w / 2 - 0.08, -h / 2 + 0.14); ctx.lineTo(-w / 2 + 0.18, -h / 2 + 0.14); ctx.lineTo(-w / 2 + 0.18, h / 2 - 0.06); ctx.lineTo(w / 2 - 0.02, h / 2 - 0.06); ctx.lineTo(w / 2 - 0.02, h / 2); ctx.lineTo(-w / 2 + 0.04, h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a050'; ctx.fillRect(-w / 2 + 0.2, h / 2 - 0.05, w * 0.5, 0.02);
    ctx.fillStyle = '#8a8f92'; ctx.beginPath(); ctx.arc(-w / 2 + 0.1, 0.05, 0.08, 0, TAU); ctx.fill();
  } else if (L === 'pao') {
    for (let i = 0; i < 3; i++) {
      const ty = -h / 2 + i * (h / 3);
      ctx.fillStyle = '#9a7a5a'; ctx.fillRect(-w / 2, ty, w, 0.025);
      for (let q = 0; q < 6; q++) { ctx.fillStyle = dent && (q + i + it.id) % 3 === 0 ? '#b0763a' : '#d99a4e'; ctx.beginPath(); ctx.ellipse(-w / 2 + 0.06 + q * 0.105, ty + 0.05, 0.05, dent && (q + i) % 2 ? 0.025 : 0.04, 0, 0, TAU); ctx.fill(); }
    }
  } else if (L === 'dabba') {
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.45);
    for (let i = 0; i < 4; i++) {
      const cx = -w / 2 + 0.08 + i * 0.13;
      ctx.fillStyle = ['#c9cdd0', '#2f6fb3', '#c0392b', '#e8c547'][i]; ctx.fillRect(cx - 0.05, -h / 2 + 0.05, 0.1, h - 0.1);
      ctx.fillStyle = '#9aa0a4'; ctx.fillRect(cx - 0.055, -0.02, 0.11, 0.015); ctx.fillRect(cx - 0.055, h / 4, 0.11, 0.015);
      ctx.fillStyle = '#2a2a2a'; ctx.fillRect(cx - 0.02, h / 2 - 0.05, 0.04, 0.05);
    }
    ctx.fillStyle = '#e8e2d0'; ctx.fillRect(-w / 2 + 0.04, -h / 2 + 0.06, 0.12, 0.05);
  } else if (L === 'cement') {
    ctx.fillStyle = it.broken ? '#9a9890' : '#d9d3c4'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.05); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-w / 2 + 0.1, -0.04, w - 0.2, 0.06);
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-0.12, -h / 2 + 0.02, 0.24, 0.025);
  } else if (L === 'board') {
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = ['#f2c230', '#2f8fd8', '#e8336b', '#27884a'][it.id % 4]; ctx.fillRect(-w / 2 + 0.02, -h / 2 + 0.04, w - 0.04, h - 0.08);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let q = -h / 2 + 0.2; q < h / 2 - 0.2; q += 0.22) ctx.fillRect(-0.02, q, 0.04, 0.12);
  } else if (L === 'tasha') {
    ctx.fillStyle = '#c9a050'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#efe4c8'; ctx.beginPath(); ctx.ellipse(0, h / 2 - 0.04, w / 2 - 0.02, 0.05, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a2233'; ctx.lineWidth = 0.02; ctx.beginPath(); for (let q = -w / 2 + 0.06; q < w / 2; q += 0.1) { ctx.moveTo(q, -h / 2 + 0.06); ctx.lineTo(q + 0.05, h / 2 - 0.06); } ctx.stroke();
  } else if (L === 'rice') {
    ctx.fillStyle = '#e6dcc2'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 0.07); ctx.fill();
    ctx.fillStyle = '#2f6fb3'; ctx.fillRect(-w / 2 + 0.08, -0.06, w - 0.16, 0.1);
    ctx.fillStyle = '#c8bb9a'; ctx.fillRect(-w / 2 + 0.05, h / 2 - 0.05, w - 0.1, 0.03);
  } else if (L === 'water') {
    ctx.fillStyle = '#2b6a9a'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.35);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(190,220,236,0.85)'; ctx.fillRect(-w / 2 + 0.03 + i * 0.09, -h / 2 + 0.02, 0.07, h - 0.04); ctx.fillStyle = '#2b6a9a'; ctx.fillRect(-w / 2 + 0.045 + i * 0.09, h / 2 - 0.03, 0.04, 0.03); }
  } else if (L === 'medic') {
    ctx.fillStyle = '#efe9dc'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#c9bea4'; ctx.fillRect(-w / 2, 0.06, w, 0.025);
    ctx.fillStyle = '#27884a'; ctx.fillRect(-0.035, -0.11, 0.07, 0.2); ctx.fillRect(-0.1, -0.045, 0.2, 0.07);
  } else { ctx.fillStyle = '#b98a52'; ctx.fillRect(-w / 2, -h / 2, w, h); }
  if (dent && L !== 'pao') { ctx.fillStyle = 'rgba(30,26,24,0.28)'; ctx.beginPath(); ctx.ellipse(w * 0.15, h * 0.1, w * 0.16, h * 0.14, 0.4, 0, TAU); ctx.fill(); }
}

export function drawMurtiItem(ctx, d, T) {
  murtiShape(ctx, 0, -d.h / 2, d.h, '#c62f22', T);
}
export function drawBandsman(ctx, it, T) { seatedGuest(ctx, 'band', it.id, T); }

// ------------------------------------------------------------------------------- places
// The board height for each place's name, so the posts stand clear of the building.
export const M_BOARD = { dock: 4.6, hotel: 9.4, market: 9.0, mithai: 6.6, chawl: 10.6, tower: 13.4, bakery: 6.2, cafe: 6.2, chawl2: 5.2, station: 7.4, godown: 6.2, site: 9.6, paint: 5.6, shop: 6.2, murtikar: 6.2, pandal: 9.2, gas: 5.6, canteen: 6.0, band: 6.6, hall: 8.2, depot: 6.6, camp: 8.0, chemist: 6.6, hospital: 12.2 };

export function mumbaiPlace(r, game, x, y, kind, which, sky) {
  const ctx = r.ctx, T = r.clock;
  const block = (bx, w, h, wall, o = {}) => {
    ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(bx - w / 2 - 0.15, y, w + 0.3, 0.3);
    ctx.fillStyle = wall; ctx.fillRect(bx - w / 2, y + 0.3, w, h);
    ctx.fillStyle = shade(wall, -0.18); ctx.fillRect(bx - w / 2 - 0.15, y + 0.3 + h, w + 0.3, 0.3);
    if (o.floors) for (let f = 1; f <= o.floors; f++) {
      const fy = y + 0.3 + h - f * (h - 2.6) / o.floors;
      for (let q = bx - w / 2 + 0.7; q < bx + w / 2 - 1.1; q += 1.8) { ctx.fillStyle = sky.night && hash(q + f) < 0.5 ? '#f2c66a' : '#3e4548'; ctx.fillRect(q, fy + 0.5, 1.0, 1.3); }
    }
  };
  const shutterAt = (bx, w, h, open) => { ctx.fillStyle = open ? '#2d2b2a' : '#5e646a'; ctx.fillRect(bx - w / 2, y + 0.3, w, h); if (!open) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; for (let q = 0; q < h; q += 0.18) ctx.fillRect(bx - w / 2, y + 0.3 + q, w, 0.04); } };
  const awning = (bx, w, at, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx - w / 2, y + at); ctx.lineTo(bx + w / 2, y + at); ctx.lineTo(bx + w / 2 - 0.3, y + at + 0.4); ctx.lineTo(bx - w / 2 + 0.3, y + at + 0.4); ctx.closePath(); ctx.fill(); };
  const plaque = (bx, by, w, txt, col, bg = '#f1e9d0') => { ctx.fillStyle = bg; ctx.fillRect(bx - w / 2, by, w, 0.6); wText(r, bx, by + 0.32, txt, 0.3, col, DEVA); };
  const person = (px, o) => figure(ctx, px, y, { skin: '#7a4a30', legs: '#3d3a44', h: 1.6, ...o });
  const crates = (cx, n, col) => { for (let i = 0; i < n; i++) { ctx.fillStyle = col; ctx.fillRect(cx + (i % 3) * 0.66, y + Math.floor(i / 3) * 0.34, 0.6, 0.3); ctx.fillStyle = shade(col, -0.2); ctx.fillRect(cx + (i % 3) * 0.66, y + Math.floor(i / 3) * 0.34 + 0.13, 0.6, 0.03); } };
  switch (kind) {
    case 'dock': {
      // the jetty edge, two fishing boats with flags at their masts, crates and baskets on the stone
      // the harbour water behind the jetty wall; the boats ride in it
      ctx.fillStyle = sky.sea ?? '#5f7a7c'; ctx.fillRect(x - 7.5, y + 0.3, 15, 0.45);
      ctx.fillStyle = 'rgba(230,236,232,0.4)'; for (let q = -7; q < 7; q += 1.3) ctx.fillRect(x + q + (T * 0.3 % 1.3), y + 0.62, 0.5, 0.03);
      ctx.fillStyle = '#7d7a72'; ctx.fillRect(x - 7, y, 14, 0.3);
      for (const [bx, col] of [[x - 4.5, '#2f6fb3'], [x + 2.5, '#c0392b']]) {
        // a fishing boat: the bow rising to a tall stem at the right, a low stern, painted bands, the wheelhouse aft, a mast with flags
        const bob = Math.sin(T * 1.3 + bx) * 0.03, by = y + 0.4 + bob;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx - 2.2, by + 0.7); ctx.lineTo(bx + 1.4, by + 0.72); ctx.quadraticCurveTo(bx + 2.2, by + 0.8, bx + 2.55, by + 1.25);
        ctx.quadraticCurveTo(bx + 2.2, by + 0.3, bx + 1.4, by + 0.05); ctx.lineTo(bx - 1.7, by + 0.05); ctx.quadraticCurveTo(bx - 2.15, by + 0.2, bx - 2.2, by + 0.7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f2efe8'; ctx.fillRect(bx - 2.15, by + 0.52, 3.6, 0.08); ctx.fillStyle = '#f6c12b'; ctx.fillRect(bx - 2.15, by + 0.38, 3.5, 0.06);
        ctx.fillStyle = '#5a3a24'; ctx.fillRect(bx - 1.95, by + 0.72, 1.0, 0.7); ctx.fillStyle = '#f2efe8'; ctx.fillRect(bx - 2.0, by + 1.38, 1.1, 0.1);
        ctx.fillStyle = '#9fb7c0'; ctx.fillRect(bx - 1.8, by + 1.02, 0.3, 0.24); ctx.fillRect(bx - 1.4, by + 1.02, 0.3, 0.24);
        ctx.fillStyle = '#6b4a2e'; ctx.fillRect(bx - 0.04, by + 0.7, 0.08, 3.0);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#e8336b', '#f6c12b', '#3aa856'][i]; ctx.beginPath(); ctx.moveTo(bx + 0.04, by + 3.6 - i * 0.35); ctx.lineTo(bx + 0.5 + Math.sin(T * 3 + i) * 0.05, by + 3.5 - i * 0.35); ctx.lineTo(bx + 0.04, by + 3.4 - i * 0.35); ctx.fill(); }
        ctx.fillStyle = '#3f6b5a'; ctx.beginPath(); ctx.ellipse(bx + 0.8, by + 0.82, 0.45, 0.14, 0, 0, TAU); ctx.fill();   // a heap of net on the deck
      }
      crates(x - 1.5, 6, '#2f6fb3');
      person(x + 5.4, { body: '#2f6fb3', saree: true, trim: '#e8c547' }); person(x - 6.2, { body: '#f1ede2', cap: true, wave: true, t: T * 0.3 });
      break;
    }
    case 'hotel': block(x, 9, 8.6, '#d8cdb6', { floors: 3 }); shutterAt(x - 2, 2.4, 2.4, true); awning(x - 2, 3.2, 2.7, '#27884a'); plaque(x + 2, y + 2.8, 3.2, 'हॉटेल सागर', '#27884a'); person(x + 3.6, { body: '#f1ede2', hold: true }); break;
    case 'market': {
      // a long market hall with arches and a clock tower at one end
      block(x - 1, 11, 4.6, '#b9a58a');
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#4a3f36'; ctx.beginPath(); ctx.moveTo(x - 6 + i * 2.1, y + 0.3); ctx.lineTo(x - 6 + i * 2.1, y + 2.4); ctx.arc(x - 5.4 + i * 2.1, y + 2.4, 0.6, Math.PI, 0, true); ctx.lineTo(x - 4.8 + i * 2.1, y + 0.3); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#a8947a'; ctx.fillRect(x + 3.4, y + 0.3, 2, 8.2); ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.moveTo(x + 3.2, y + 8.5); ctx.lineTo(x + 5.6, y + 8.5); ctx.lineTo(x + 4.4, y + 9.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2efe8'; ctx.beginPath(); ctx.arc(x + 4.4, y + 7.2, 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#222'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x + 4.4, y + 7.2); ctx.lineTo(x + 4.4, y + 7.6); ctx.moveTo(x + 4.4, y + 7.2); ctx.lineTo(x + 4.7, y + 7.1); ctx.stroke();
      crates(x - 6.4, 5, '#d8b27a'); person(x - 2.2, { body: '#e8e2d0', cap: true });
      break;
    }
    case 'mithai': block(x, 6.6, 5.8, '#e7d6b0', { floors: 1 }); shutterAt(x, 4.4, 2.4, true); awning(x, 5.2, 2.7, '#d38b1f'); plaque(x, y + 3.2, 3.6, 'जोशी मिठाई', '#8f2b1e');
      ctx.fillStyle = '#c9a050'; ctx.fillRect(x - 2, y + 0.9, 4, 0.12); for (let i = 0; i < 9; i++) { ctx.fillStyle = ['#f2a623', '#f6efe2', '#e8336b'][i % 3]; ctx.beginPath(); ctx.arc(x - 1.8 + i * 0.45, y + 1.1, 0.12, 0, TAU); ctx.fill(); }
      person(x + 3.4, { body: '#f1ede2', wave: true, t: T * 0.3 }); break;
    case 'chawl': case 'chawl2': {
      const tall = kind === 'chawl';
      chawlFront(r, ctx, x - 5, y, 1, 10, tall ? 3 : 1, '#c9d3cf', 3, T, sky, false);
      if (tall) { person(x - 2.4, { body: '#2f8fd8', saree: true }); person(x - 1.6, { body: '#f1ede2' }); }
      else { for (let i = 0; i < 4; i++) { const cx = x - 3 + i * 1.6; ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(cx - 0.45, y + 0.35, 0.33, 0, TAU); ctx.arc(cx + 0.45, y + 0.35, 0.33, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 0.45, y + 0.35); ctx.lineTo(cx, y + 0.75); ctx.lineTo(cx + 0.45, y + 0.35); ctx.stroke(); }
        person(x + 3.2, { body: '#f4f1e8', legs: '#f4f1e8', cap: true, wave: true, t: T * 0.3 }); }
      break;
    }
    case 'tower': block(x, 8, 12.8, '#e4e0d6', { floors: 4 }); ctx.fillStyle = '#9aa0a4'; ctx.fillRect(x - 1.2, y + 0.3, 2.4, 2.6); ctx.fillStyle = '#2d2b2a'; ctx.fillRect(x - 1, y + 0.3, 2, 2.4);
      person(x + 2.4, { body: '#e8336b', saree: true, wave: true, t: T * 0.3 }); person(x + 3.2, { body: '#f1ede2' }); break;
    case 'bakery': case 'cafe': {
      block(x, 7.6, 5.4, kind === 'bakery' ? '#e1cba4' : '#cfd8d2', { floors: 1 });
      shutterAt(x - 1.2, 3.6, 2.4, true); awning(x - 1.2, 4.6, 2.7, kind === 'bakery' ? '#7a2233' : '#2f6fb3');
      plaque(x + 2.4, y + 2.8, 2.8, kind === 'bakery' ? 'बेकरी' : 'इराणी कॅफे', '#7a2233');
      if (kind === 'bakery') { ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x + 2.8, y + 5.7, 0.6, 1.4); for (let i = 0; i < 3; i++) { const ph = (T * 0.4 + i / 3) % 1; ctx.fillStyle = `rgba(230,230,226,${(0.5 * (1 - ph)).toFixed(3)})`; ctx.beginPath(); ctx.arc(x + 3.1, y + 7.2 + ph * 1.4, 0.2 + ph * 0.3, 0, TAU); ctx.fill(); } }
      else { for (const cx of [x + 1.4, x + 3.2]) { ctx.fillStyle = '#3a2a1e'; ctx.fillRect(cx - 0.35, y + 0.75, 0.7, 0.06); ctx.fillRect(cx - 0.03, y, 0.06, 0.75); } person(x + 2.3, { body: '#f1ede2', sit: true, h: 1.3, seat: 0.5 }); }
      break;
    }
    case 'station': {
      // a platform shed on columns, the yellow station board, and the footbridge stair
      ctx.fillStyle = '#8f8b84'; ctx.fillRect(x - 7, y, 14, 0.9);
      for (let q = -6; q <= 6; q += 3) { ctx.fillStyle = '#5a5e62'; ctx.fillRect(x + q - 0.08, y + 0.9, 0.16, 3.4); }
      ctx.fillStyle = '#7a2a2a'; ctx.beginPath(); ctx.moveTo(x - 7.4, y + 4.3); ctx.lineTo(x + 7.4, y + 4.3); ctx.lineTo(x + 6.6, y + 5.0); ctx.lineTo(x - 6.6, y + 5.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4cf2f'; ctx.fillRect(x - 2.2, y + 2.6, 4.4, 1.2); ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.04; ctx.strokeRect(x - 2.15, y + 2.65, 4.3, 1.1);
      wText(r, x, y + 3.42, 'दादर', 0.34, '#1d1d1b', DEVA); wText(r, x, y + 2.95, 'DADAR', 0.24, '#1d1d1b');
      for (let i = 0; i < 6; i++) person(x - 5 + i * 1.7, { body: ['#e8e2d0', '#5a7a9a', '#c0392b', '#2f8fd8', '#f1ede2', '#7f8c8d'][i], saree: i % 3 === 2, cap: i === 4 });
      break;
    }
    case 'studio': {
      // a sound stage: a long shed under a barrel roof, its great door slid open, the red 'shooting on' lamp on a bracket above,
      // the stage number painted on the wall, a director's chair and a spot boy with cutting chai
      ctx.fillStyle = '#8d9aa0'; ctx.fillRect(x - 7, y + 0.3, 14, 6.2);
      ctx.fillStyle = '#7a868c'; ctx.beginPath(); ctx.moveTo(x - 7.3, y + 6.5); ctx.quadraticCurveTo(x, y + 9.2, x + 7.3, y + 6.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,55,0.35)'; ctx.lineWidth = 0.04; ctx.beginPath(); for (let q = -6; q <= 6; q += 1.5) { ctx.moveTo(x + q, y + 6.5); ctx.lineTo(x + q, y + 6.5 + 1.3 * (1 - (q / 7.3) ** 2)); } ctx.stroke();
      ctx.fillStyle = '#1e1f21'; ctx.fillRect(x - 3.2, y + 0.3, 4.6, 4.8);   // the open doorway
      ctx.fillStyle = '#6f7b81'; ctx.fillRect(x + 1.4, y + 0.3, 2.4, 4.8); ctx.fillStyle = '#5d686e'; for (let q = 0; q < 4; q++) ctx.fillRect(x + 1.5 + q * 0.6, y + 0.4, 0.04, 4.6);   // the slid-back door
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 3.4, y + 5.1, 5.0, 0.12);   // the door's rail
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 1.0, y + 5.4, 0.06, 0.5); ctx.fillRect(x - 1.0, y + 5.86, 0.4, 0.06);   // the bracket off the wall
      const on = Math.floor(T * 1.2) % 2 === 0; ctx.fillStyle = on ? '#ff3b2e' : '#8a2a22'; ctx.beginPath(); ctx.arc(x - 0.62, y + 5.66, 0.2, 0, TAU); ctx.fill();
      plaque(x + 4.8, y + 3.6, 2.6, 'स्टेज ४', '#1d1d1b', '#f2c230');
      // inside, a film light on its tripod, aimed at the set
      ctx.strokeStyle = '#c9ccd0'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x - 2.2, y + 2.3); ctx.lineTo(x - 2.2, y + 0.5); ctx.moveTo(x - 2.2, y + 0.5); ctx.lineTo(x - 2.55, y + 0.3); ctx.moveTo(x - 2.2, y + 0.5); ctx.lineTo(x - 1.85, y + 0.3); ctx.stroke();
      ctx.save(); ctx.translate(x - 2.2, y + 2.45); ctx.rotate(-0.5); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-0.25, -0.2, 0.5, 0.4); ctx.fillStyle = '#ffe9a8'; ctx.fillRect(0.25, -0.16, 0.06, 0.32); ctx.restore();
      // the director's chair: crossed legs, canvas seat and back
      const cx = x + 5.6; ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(cx - 0.3, y); ctx.lineTo(cx + 0.3, y + 0.6); ctx.moveTo(cx + 0.3, y); ctx.lineTo(cx - 0.3, y + 0.6); ctx.moveTo(cx - 0.3, y + 0.6); ctx.lineTo(cx - 0.3, y + 1.3); ctx.stroke();
      ctx.fillStyle = '#1d1d1b'; ctx.fillRect(cx - 0.36, y + 0.58, 0.72, 0.08); ctx.fillRect(cx - 0.34, y + 1.0, 0.1, 0.32);
      person(x - 5.2, { body: '#f1ede2', cap: true, hold: true });
      ctx.fillStyle = '#c9a050'; ctx.fillRect(x - 4.95, y + 1.1, 0.4, 0.04); for (let q = 0; q < 3; q++) { ctx.fillStyle = '#e8d9b8'; ctx.fillRect(x - 4.92 + q * 0.13, y + 1.14, 0.08, 0.12); }   // the chai tray
      break;
    }
    case 'godown': block(x, 9, 5.6, '#9aa0a0'); shutterAt(x - 1, 4.2, 3.4, true); ctx.fillStyle = '#d9d3c4'; for (let i = 0; i < 9; i++) ctx.fillRect(x - 2.8 + (i % 3) * 0.7, y + 0.3 + Math.floor(i / 3) * 0.2, 0.66, 0.18);
      plaque(x + 3, y + 3.4, 2.4, 'गोदाम', '#4a4a46'); person(x + 3.4, { body: '#7f8c8d', cap: true }); break;
    case 'site': {
      // a building frame going up: concrete floors, bamboo scaffolding lashed at every crossing, a green net
      ctx.fillStyle = '#9b9891'; for (let f = 0; f < 3; f++) ctx.fillRect(x - 5, y + 0.3 + f * 3, 10, 0.3);
      for (let q = -5; q <= 5; q += 2.5) { ctx.fillStyle = '#8e8b84'; ctx.fillRect(x + q - 0.2, y + 0.3, 0.4, 9); }
      ctx.strokeStyle = '#c9a36a'; ctx.lineWidth = 0.08; ctx.beginPath();
      for (let q = -6; q <= 6; q += 1.5) { ctx.moveTo(x + q, y); ctx.lineTo(x + q, y + 9.4); }
      for (let h = 1; h < 9.4; h += 1.5) { ctx.moveTo(x - 6, y + h); ctx.lineTo(x + 6, y + h); } ctx.stroke();
      ctx.fillStyle = 'rgba(40,120,70,0.35)'; ctx.fillRect(x + 1.5, y + 3, 4.5, 6);
      ctx.fillStyle = '#d9d3c4'; for (let i = 0; i < 6; i++) ctx.fillRect(x - 6.5 + (i % 3) * 0.66, y + Math.floor(i / 3) * 0.18, 0.62, 0.17);
      person(x - 2, { body: '#e8c547', cap: true }); person(x + 0.6, { body: '#c0392b', saree: true });
      break;
    }
    case 'paint': case 'shop': {
      block(x, 7, 5.6, kind === 'paint' ? '#c8c2a2' : '#e8e2d0', { floors: 1 });
      shutterAt(x - 0.8, 4, 2.4, kind === 'paint'); awning(x - 0.8, 5, 2.7, kind === 'paint' ? '#2f6fb3' : '#c0392b');
      if (kind === 'shop') { for (let i = 0; i <= 12; i++) { const t = i / 12; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(x - 2.8 + t * 4, y + 2.65 - Math.sin(t * Math.PI) * 0.25, 0.08, 0, TAU); ctx.fill(); } plaque(x + 2.5, y + 2.8, 2.6, 'उद्घाटन', '#c0392b'); }
      else { for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#f2c230', '#2f8fd8', '#e8336b'][i]; ctx.fillRect(x + 1.8 + i * 0.35, y + 0.3, 0.12, 1.5); } plaque(x + 2.4, y + 2.8, 2.6, 'पेंटर', '#2f6fb3'); }
      person(x + 3.3, { body: '#f1ede2', wave: which === 'end', t: T * 0.3 });
      break;
    }
    case 'murtikar': {
      // the workshop: a tarpaulin roof on bamboo, murtis under cloth on their stands, waiting for their families
      for (const q of [-4.5, 0, 4.5]) { ctx.fillStyle = '#8a6a44'; ctx.fillRect(x + q - 0.06, y, 0.12, 4.0); }
      ctx.fillStyle = '#3f6fa3'; ctx.beginPath(); ctx.moveTo(x - 5.2, y + 4.0); ctx.lineTo(x + 5.2, y + 4.0); ctx.lineTo(x + 4.6, y + 4.6); ctx.lineTo(x - 4.6, y + 4.6); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 3.6 + i * 2.2, y, 1.2, 0.5); murtiShape(ctx, x - 3.0 + i * 2.2, y + 0.5, 1.3 + (i % 2) * 0.3, ['#c62f22', '#e8741a', '#a8201f', '#d9381e'][i], T); }
      plaque(x, y + 4.7, 3.6, 'मूर्तिकार', '#8f2b1e', '#f6e7c4');
      break;
    }
    case 'pandal': {
      // the family's home: a toran over the door, a rangoli on the step, and everyone out to receive him
      block(x, 7.4, 8.4, '#e0c6a8', { floors: 2 }); ctx.fillStyle = '#5a3a26'; ctx.fillRect(x - 0.8, y + 0.3, 1.6, 2.3);
      for (let i = 0; i <= 14; i++) { const t = i / 14; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(x - 1.4 + t * 2.8, y + 2.8 - Math.sin(t * Math.PI) * 0.2, 0.08, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#e8336b'; ctx.beginPath(); ctx.ellipse(x, y + 0.31, 0.9, 0.05, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f6c12b'; ctx.beginPath(); ctx.ellipse(x, y + 0.32, 0.5, 0.03, 0, 0, TAU); ctx.fill();
      person(x - 2.4, { body: '#9b4dca', saree: true, trim: '#e9c45a' }); person(x - 3.2, { body: '#f1ede2', cap: true, wave: true, t: T * 0.3 }); person(x + 2.2, { body: '#e8336b', saree: true, trim: '#e9c45a', h: 1.5 }); person(x + 3.0, { body: '#f3e2b8', h: 1.2 });
      break;
    }
    case 'gas': block(x, 7.2, 5.0, '#d9d3c4'); shutterAt(x - 1, 3.6, 2.4, true); for (let i = 0; i < 6; i++) { ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 2.6 + i * 0.6, y + 0.3, 0.3, 0.62); } plaque(x + 2.4, y + 2.9, 2.6, 'गॅस एजन्सी', '#c0392b'); person(x + 3.2, { body: '#7f8c8d', cap: true }); break;
    case 'canteen': {
      ctx.fillStyle = '#8e8b84'; ctx.fillRect(x - 6, y, 0.4, 3.2); ctx.fillRect(x + 5.6, y, 0.4, 3.2);
      ctx.strokeStyle = '#5a5e62'; ctx.lineWidth = 0.06; ctx.beginPath(); for (let q = -5.4; q < 5.6; q += 0.4) { ctx.moveTo(x + q, y); ctx.lineTo(x + q, y + 2.6); } ctx.moveTo(x - 5.6, y + 2.6); ctx.lineTo(x + 5.6, y + 2.6); ctx.stroke();
      block(x, 5, 4.6, '#b9c7c9'); plaque(x, y + 3.2, 3, 'कॅन्टीन', '#2f6fb3'); person(x - 3, { body: '#2f6fb3', cap: true }); person(x + 3, { body: '#2f6fb3' });
      break;
    }
    case 'band': case 'hall': {
      const hall = kind === 'hall';
      block(x, hall ? 10 : 6.6, hall ? 7.4 : 5.8, hall ? '#efe2c8' : '#d7b9a8', { floors: hall ? 1 : 1 });
      if (hall) {
        for (let i = 0; i < 24; i++) { const t = i / 23; ctx.fillStyle = BRIGHT(i); ctx.beginPath(); ctx.arc(x - 5 + t * 10, y + 7.6 - Math.sin(t * Math.PI) * 0.4, 0.07, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 1.6, y + 0.3, 3.2, 3); for (let i = 0; i <= 10; i++) { const t = i / 10; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(x - 1.6 + t * 3.2, y + 3.3, 0.09, 0, TAU); ctx.fill(); }
        plaque(x, y + 4.2, 3.6, 'मंगल कार्यालय', '#8f2b1e');
        person(x + 3, { body: '#f3e2b8', h: 1.65 }); person(x + 3.8, { body: '#e8336b', saree: true, trim: '#e9c45a' });
      } else { shutterAt(x, 3.6, 2.4, true); plaque(x, y + 3.1, 3.2, 'बँड पार्टी', '#a8201f'); ctx.fillStyle = '#c9a050'; ctx.beginPath(); ctx.ellipse(x + 2.6, y + 0.4, 0.4, 0.4, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case 'depot': case 'camp': {
      const camp = kind === 'camp';
      block(x, camp ? 10 : 8, camp ? 7.4 : 5.8, camp ? '#e2d7c0' : '#c9d3cf', { floors: camp ? 2 : 1 });
      plaque(x, y + (camp ? 6.4 : 4.8), camp ? 4.4 : 3.6, camp ? 'नगरपालिका शाळा' : 'वॉर्ड ऑफिस', '#2f6fb3');
      if (camp) { ctx.fillStyle = '#3f6fa3'; ctx.beginPath(); ctx.moveTo(x - 4.6, y + 2.6); ctx.lineTo(x - 0.4, y + 2.6); ctx.lineTo(x - 1, y + 3.1); ctx.lineTo(x - 4, y + 3.1); ctx.closePath(); ctx.fill(); for (const q of [-4.4, -0.6]) { ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x + q, y, 0.08, 2.6); } for (let i = 0; i < 5; i++) person(x - 3.6 + i * 0.8, { body: ['#e8336b', '#f1ede2', '#2f8fd8', '#e8c547', '#9b4dca'][i], saree: i % 2 === 0, h: i === 3 ? 1.1 : 1.55 }); }
      else { ctx.fillStyle = '#e6dcc2'; for (let i = 0; i < 8; i++) ctx.fillRect(x + 1.2 + (i % 4) * 0.62, y + 0.3 + Math.floor(i / 4) * 0.3, 0.6, 0.28); person(x - 2.4, { body: '#f1ede2', cap: true, hold: true }); }
      break;
    }
    case 'chemist': block(x, 6.8, 5.8, '#e8e2d0', { floors: 1 }); shutterAt(x, 4.6, 2.4, true); ctx.fillStyle = '#27884a'; ctx.fillRect(x + 2.6, y + 3.0, 0.24, 0.8); ctx.fillRect(x + 2.32, y + 3.28, 0.8, 0.24); plaque(x - 0.8, y + 2.9, 3.2, 'केमिस्ट', '#27884a'); person(x + 1.6, { body: '#f4f1e8', hold: true }); break;
    case 'hospital': {
      block(x, 12, 11.4, '#e8e4da', { floors: 4 });
      ctx.fillStyle = '#2f6fb3'; ctx.fillRect(x - 0.9, y + 9.2, 1.8, 1.8); wText(r, x, y + 9.82, 'H', 0.9, '#ffffff');
      ctx.fillStyle = '#9aa0a4'; ctx.fillRect(x - 2.4, y + 2.6, 4.8, 0.25); for (const q of [-2.2, 2.2]) ctx.fillRect(x + q - 0.07, y + 0.3, 0.14, 2.3);
      person(x - 1, { body: '#f4f4f4', hold: true }); person(x + 0.6, { body: '#e8e8f2', saree: true, trim: '#2f6fb3' });
      break;
    }
    default: block(x, 6, 5, '#d9cdb4', { floors: 1 });
  }
}
const BRIGHT = (i) => ['#e8336b', '#f6c12b', '#3aa856', '#2f8fd8', '#f28c28', '#9b4dca'][i % 6];
