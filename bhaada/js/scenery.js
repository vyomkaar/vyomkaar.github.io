import { cattle } from './cattle.js';
import { busPlace, mandapPlace, drawWaiting } from './riddle-art.js';
// The world around the road: sky, fields and village in the distance, and the roadside
// life an Indian road never lacks. Everything is drawn in code, seeded by position, so the
// same road always has the same tea stall in the same place.
export function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }
export function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const TAU = Math.PI * 2;
const pick = (arr, k) => arr[((Math.floor(k) % arr.length) + arr.length) % arr.length];
export const DEVA = '"Yatra One", "Nirmala UI", "Noto Sans Devanagari", "Kohinoor Devanagari", Mangal, sans-serif';
const SANS = '"Mukta", "Segoe UI", system-ui, sans-serif';
const BRIGHT = ['#e8336b', '#f6c12b', '#3aa856', '#2f8fd8', '#f28c28', '#9b4dca'];
const WALLS = ['#f2a7b0', '#8cc2e6', '#f4d56a', '#a9dba0', '#f3eee2', '#f6b26b', '#c7a6e0', '#9fd8d0'];
const SAREES = ['#e8336b', '#f28c28', '#2f8fd8', '#9b4dca', '#18a389', '#d9a21b', '#c0392b'];

export const SKIES = {
  morning: { top: '#78b5e3', mid: '#f7dcb0', low: '#ffc58a', sun: '#ffd98a', glow: 'rgba(255,214,140,0.7)', sunR: 0.045, sunY: 0.43,
    cloud: '#fff6ea', cloudShade: '#f1d2b4', far2: '#aab8d2', far: '#8fa8bf', haze: 'rgba(255,222,184,0.22)',
    mid2: '#86b35a', fields: ['#f0c431', '#8cc152', '#a5cf5c', '#e8b92e', '#79b04a'], near: '#4f8c3c', tree: '#4e9a3e', palm: '#3c7f36',
    earth: ['#b4703f', '#6e3f24'], road: '#45464b', edge: '#efece2', kachha: '#c48d5a', verge: '#6fa63e', kites: true },
  noon: { top: '#3a97df', mid: '#a6d6f0', low: '#f6e7bf', sun: '#fff7d6', glow: 'rgba(255,250,220,0.8)', sunR: 0.04, sunY: 0.12,
    cloud: '#ffffff', cloudShade: '#dbe8f0', far2: '#a7bfcc', far: '#93ae9f', haze: 'rgba(240,236,210,0.16)',
    mid2: '#b9a85a', fields: ['#d8b552', '#a8bf4e', '#c9a046', '#8fb24a', '#e3c86a'], near: '#5b8f36', tree: '#5b9a3a', palm: '#4a8a3a',
    earth: ['#bf7d45', '#7c4a28'], road: '#4a4846', edge: '#efe9d8', kachha: '#cf9a63', verge: '#93ab44', kites: true },
  evening: { top: '#4f6fa8', mid: '#f2a86b', low: '#ffcf86', sun: '#ffb15c', glow: 'rgba(255,150,80,0.75)', sunR: 0.06, sunY: 0.5,
    cloud: '#ffd2b0', cloudShade: '#d98f78', far2: '#8f86a8', far: '#7a7f99', haze: 'rgba(255,170,120,0.24)',
    mid2: '#8a9a4c', fields: ['#d9a43a', '#9aa847', '#c28a3c', '#7e9a42', '#e0b45a'], near: '#4d6f36', tree: '#4f7f38', palm: '#3f6c33',
    earth: ['#a8643a', '#643822'], road: '#403f44', edge: '#eee3d0', kachha: '#b98352', verge: '#7f9640', kites: true },
  // Mumbai: a low grey sea sky, the heavy monsoon, and the worst night of it
  dusk: { top: '#3f5478', mid: '#c98a6c', low: '#e8b48a', sun: null, sunR: 0, sunY: 0.5, lamps: true,
    cloud: '#d9a690', cloudShade: '#9a6f6a', far2: '#6f6a86', far: '#5f6278', haze: 'rgba(220,150,120,0.22)', sea: '#5d6680',
    mid2: '#5f6f4a', fields: ['#6a7f44'], near: '#3a4f34', tree: '#3d5a36', palm: '#36532f',
    earth: ['#8a5a3a', '#523422'], road: '#383a3f', edge: '#e6dccb', kachha: '#9a7350', verge: '#8a827a', city: true },
  overcast: { top: '#7f939d', mid: '#bcc6c4', low: '#d9dbd2', sun: null, sunR: 0, sunY: 0.3,
    cloud: '#d2d8d8', cloudShade: '#9aa8ac', far2: '#93a3a6', far: '#7d8f8e', haze: 'rgba(210,216,212,0.26)', sea: '#6f8a8a',
    mid2: '#6f8f6a', fields: ['#6aa35a'], near: '#3f6f4a', tree: '#3d7f48', palm: '#346f3e',
    earth: ['#8a6a4e', '#4f3a2a'], road: '#3a3d40', edge: '#dcdcd4', kachha: '#8a6e50', verge: '#8f8b82', city: true },
  surge: { top: '#4f6470', mid: '#8fa2a6', low: '#b5c2bf', sun: null, sunR: 0, sunY: 0.3,
    cloud: '#a9b5b8', cloudShade: '#6e7f86', far2: '#71858a', far: '#5f7476', haze: 'rgba(170,186,186,0.34)', sea: '#4f6a6c',
    mid2: '#4f7a55', fields: ['#4f8a4a'], near: '#2f5c3c', tree: '#2f6c3c', palm: '#2a6034',
    earth: ['#7a5c44', '#45332a'], road: '#2f3336', edge: '#cfd3cf', kachha: '#7a5f45', verge: '#7d7a72', rain: true, city: true },
  storm: { top: '#1d2630', mid: '#3a4650', low: '#56626a', sun: null, sunR: 0, sunY: 0.3, night: true,
    cloud: '#4a555e', cloudShade: '#2c353d', far2: '#36424a', far: '#2e3a40', haze: 'rgba(60,72,80,0.3)', sea: '#26343a',
    mid2: '#2e4a3a', fields: ['#2f4a36'], near: '#1d3326', tree: '#22402c', palm: '#1f3a28',
    earth: ['#4a3a2e', '#2a211b'], road: '#25282b', edge: '#a9aca8', kachha: '#5a4838', verge: '#4e4c48', rain: true, city: true },
  monsoon: { top: '#617f94', mid: '#a9bec6', low: '#cfdcd4', sun: null, sunR: 0, sunY: 0.3,
    cloud: '#c6d1d5', cloudShade: '#8e9ea6', far2: '#7fa69e', far: '#5c8f80', haze: 'rgba(205,218,214,0.28)',
    mid2: '#4f9e55', fields: ['#62b553', '#47984a', '#7cc562', '#3f8a44', '#8fd06a'], near: '#2f7a42', tree: '#3a8f45', palm: '#2f7a3c',
    earth: ['#8e5733', '#5a3420'], road: '#353a3e', edge: '#dfe3de', kachha: '#8f6c46', verge: '#4ea046', rain: true },
};

// ---------------------------------------------------------------------------------- distance
// Screen space, painted into the half-resolution backdrop layer.
export function drawBackdrop(r, sky) {
  const ctx = r.ctx, W = r.W, H = r.H, c = r.cam, T = r.clock;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.68);
  g.addColorStop(0, sky.top); g.addColorStop(0.62, sky.mid); g.addColorStop(1, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const yOff = Math.max(-H * 0.12, Math.min(H * 0.12, (c.y - 2) * c.s * 0.03));
  const horizon = H * 0.58 + yOff;
  if (sky.sunR) {
    const sx = W * 0.74, sy = H * sky.sunY + yOff * 0.3;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * 0.5);
    rg.addColorStop(0, sky.glow); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = sky.sun; ctx.beginPath(); ctx.arc(sx, sy, H * sky.sunR, 0, TAU); ctx.fill();
  }
  clouds(ctx, W, H, c, T, sky, r.drift ?? 0);
  if (sky.kites) kites(ctx, W, H, T, r.wind ?? 3);
  birds(ctx, W, H, T, sky);

  // hills: two ranges, the nearer one with a temple on some of its tops
  const ridge = (sx, p, amp, base, freq, seed) => {
    const u = (sx - W / 2) / c.s * 0.6 + c.x * p;
    return horizon - base - (vnoise(u * freq + seed) * 0.7 + vnoise(u * freq * 2.7 + seed * 3) * 0.3) * amp * H;
  };
  const range = (p, amp, base, freq, seed, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
    for (let sx = 0; sx <= W + 8; sx += 8) ctx.lineTo(sx, ridge(sx, p, amp, base, freq, seed));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  };
  range(0.02, 0.14, H * 0.07, 0.42, 3, sky.far2);
  range(0.05, 0.08, H * 0.02, 0.75, 11, sky.far);
  {
    const p = 0.05, stepU = 6;
    const uL = (0 - W / 2) / c.s * 0.6 + c.x * p, uR = (W - W / 2) / c.s * 0.6 + c.x * p;
    for (let k = Math.floor(uL / stepU) - 1; k <= Math.ceil(uR / stepU) + 1; k++) {
      if (hash(k * 4.1) < 0.7) continue;
      const u = k * stepU + 2, sx = (u - c.x * p) / 0.6 * c.s + W / 2, y = ridge(sx, p, 0.08, H * 0.02, 0.75, 11) + 2;
      temple(ctx, sx, y, H * 0.045, shade(sky.far.slice(0, 7), -0.12), true);
    }
  }
  ctx.fillStyle = sky.haze; ctx.fillRect(0, 0, W, H);

  // fields: a gentle rise of patchwork, and a village along it
  const p = 0.14;
  const fy = (sx) => { const u = (sx - W / 2) / c.s * 0.6 + c.x * p; return horizon + H * 0.025 - vnoise(u * 0.35 + 37) * H * 0.03; };
  ctx.fillStyle = sky.mid2; ctx.beginPath(); ctx.moveTo(0, H);
  for (let sx = 0; sx <= W + 8; sx += 8) ctx.lineTo(sx, fy(sx));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // rows of fields, taller as they come nearer, split into plots
  const rows = [[0.004, 0.012], [0.019, 0.017], [0.039, 0.024], [0.066, 0.034], [0.103, 0.045]];
  // one shape per colour per row (not a rectangle per 5 px), so this is a handful of fills a frame
  const nf = sky.fields.length, tops = [];
  for (let sx = 0; sx <= W + 5; sx += 5) tops.push(fy(sx));
  rows.forEach(([off, hgt], j) => {
    const plot = 0.9 + j * 0.5, paths = new Array(nf).fill(null), hh = H * (hgt - 0.003), dy = H * off;
    let runCol = -1, runStart = 0;
    const close = (end) => {
      if (runCol < 0) return;
      const P = paths[runCol] ??= new Path2D();
      P.moveTo(runStart * 5, tops[runStart] + dy);
      for (let i = runStart + 1; i <= end; i++) P.lineTo(i * 5, tops[i] + dy);
      for (let i = end; i >= runStart; i--) P.lineTo(i * 5, tops[i] + dy + hh);
      P.closePath();
    };
    for (let i = 0; i < tops.length; i++) {
      const u = (i * 5 - W / 2) / c.s * 0.6 * (1 + j * 0.35) + c.x * (p + j * 0.03);
      const col = Math.floor(hash(Math.floor(u / plot + j * 7.3) * 1.31 + j * 7) * nf);
      if (col !== runCol) { close(i); runCol = col; runStart = i; }
    }
    close(tops.length - 1);
    paths.forEach((P, k) => { if (P) { ctx.fillStyle = sky.fields[k]; ctx.fill(P); } });
  });
  village(ctx, W, H, c, T, sky, p, fy);

  // the near tree line
  // the near tree line: separate crowns, two depths
  const tp = 0.28, ty = horizon + H * 0.17;
  for (const [col, ph, amp, tp2] of [[mix(sky.near, sky.mid, 0.25), 17, 0.05, 0.24], [sky.near, 5, 0.04, tp]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
    for (let sx = 0; sx <= W + 4; sx += 4) {
      const u = (sx - W / 2) / c.s + c.x * tp2;
      const f = u * 0.9 + ph, i = Math.floor(f), fr = f - i;
      const crown = hash(i * 3.3) > 0.35 ? Math.sqrt(Math.max(0, 1 - (2 * fr - 1) ** 2)) * (0.4 + hash(i) * 0.6) : 0.05;
      ctx.lineTo(sx, ty - crown * amp * H - vnoise(u * 3 + ph) * H * 0.006);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
}

// clouds ride the wind: r.drift is how far the air has moved (metres, toward -x). Nearer clouds,
// lower and bigger, cross faster than the far ones, and each one slowly changes shape
export function clouds(ctx, W, H, c, T, sky, drift = 0) {
  const n = sky.rain ? 10 : 7, span = W * 1.8;
  for (let i = 0; i < n; i++) {
    const depth = hash(i * 7.3), s = H * (0.026 + depth * 0.036) * (sky.rain ? 1.7 : 1);
    const speed = W * (0.0035 + depth * 0.006);
    let x = (hash(i * 2.1) * span - c.x * c.s * (0.006 + depth * 0.01) - drift * speed) % span; if (x < 0) x += span; x -= W * 0.4;
    const y = H * (0.05 + (1 - depth) * (sky.rain ? 0.16 : 0.2) + hash(i * 5.7) * 0.07) + Math.sin(T * 0.05 + i) * H * 0.004;
    const morph = T * 0.07 + i * 1.9;
    ctx.fillStyle = sky.cloudShade; blob(ctx, x + s * 0.05, y + s * 0.14, s, morph);
    ctx.fillStyle = sky.cloud; blob(ctx, x, y, s * 0.96, morph);
  }
}
function blob(ctx, x, y, s, m = 0) {
  ctx.beginPath();
  for (const [dx, dy, rr, k] of [[-1.1, 0.05, 0.5, 0], [-0.45, -0.32, 0.72, 1], [0.35, -0.22, 0.62, 2], [0.98, 0.05, 0.46, 3]]) {
    const r2 = rr * (1 + Math.sin(m + k * 2.1) * 0.08), oy = dy + Math.sin(m * 0.8 + k) * 0.04;
    ctx.moveTo(x + dx * s + r2 * s, y + oy * s); ctx.arc(x + dx * s, y + oy * s, r2 * s, 0, TAU);
  }
  ctx.rect(x - 1.1 * s, y - 0.05 * s, 2.1 * s, 0.5 * s);
  ctx.fill();
}
// kites fly downwind of whoever holds the string: the wind blows toward -x, so the string runs
// down and to the right, and a gust pushes the kite further out and makes it dart
function kites(ctx, W, H, T, wind = 3) {
  const gust = Math.max(0, wind - 2.5);
  for (let i = 0; i < 3; i++) {
    const x = W * (0.16 + i * 0.29) + Math.sin(T * 0.31 + i * 2) * W * 0.025 - gust * W * 0.006, y = H * (0.12 + (i % 2) * 0.08) + Math.sin(T * 0.9 + i) * H * 0.014 - gust * H * 0.004;
    const s = H * (0.016 + (i === 1 ? 0.004 : 0)), rot = Math.sin(T * (1.3 + gust * 0.5) + i * 1.7) * (0.25 + gust * 0.06) - 0.15;
    ctx.strokeStyle = 'rgba(70,60,50,0.3)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x, y + s); ctx.quadraticCurveTo(x + W * 0.04, y + H * 0.25, x + W * 0.1, H * 0.95); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const c1 = BRIGHT[i * 2 % BRIGHT.length], c2 = BRIGHT[(i * 2 + 1) % BRIGHT.length];
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, 0); ctx.lineTo(0, s * 1.1); ctx.lineTo(-s * 0.85, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, 0); ctx.lineTo(0, s * 1.1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, s * 1.05); ctx.lineTo(-s * 0.3, s * 1.55); ctx.lineTo(s * 0.3, s * 1.55); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
export function birds(ctx, W, H, T, sky) {
  const k = H / 860, span = W * 1.8;
  ctx.strokeStyle = sky.rain ? 'rgba(40,46,50,0.5)' : 'rgba(45,40,40,0.55)'; ctx.lineWidth = 1.3 * k; ctx.lineCap = 'round';
  for (let f = 0; f < 2; f++) {
    const base = W * 1.1 - ((T * (18 + f * 7) + f * W * 0.9) % span), y0 = H * (0.18 + f * 0.09);
    ctx.beginPath();
    for (let j = 0; j < 5 - f; j++) {
      const x = base + j * 16 * k + (j % 2) * 5 * k, y = y0 + (j % 2 ? 6 : -3) * k * (1 + j * 0.3), fl = Math.sin(T * 9 + j * 1.3) * 3 * k;
      ctx.moveTo(x - 6 * k, y - 2 * k - fl); ctx.quadraticCurveTo(x - 2 * k, y - fl * 0.3, x, y); ctx.quadraticCurveTo(x + 2 * k, y - fl * 0.3, x + 6 * k, y - 2 * k - fl);
    }
    ctx.stroke();
  }
}
// a shikhara with its saffron flag
function temple(ctx, x, y, h, col, distant) {
  const w = h * 0.55;
  ctx.fillStyle = col;
  ctx.fillRect(x - w * 0.9, y - h * 0.28, w * 1.8, h * 0.3);
  ctx.beginPath(); ctx.moveTo(x - w * 0.5, y - h * 0.26); ctx.quadraticCurveTo(x - w * 0.5, y - h * 0.85, x, y - h); ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.85, x + w * 0.5, y - h * 0.26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - h * 1.03, h * 0.06, 0, TAU); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, h * 0.03); ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y - h * 1.45); ctx.stroke();
  ctx.fillStyle = distant ? '#e9822a' : '#f28c28';
  ctx.beginPath(); ctx.moveTo(x, y - h * 1.45); ctx.lineTo(x + h * 0.32, y - h * 1.36); ctx.lineTo(x, y - h * 1.27); ctx.closePath(); ctx.fill();
}
function village(ctx, W, H, c, T, sky, p, fy) {
  const stepU = 0.9, m = c.s * 0.085;
  const uL = (0 - W / 2) / c.s * 0.6 + c.x * p, uR = (W - W / 2) / c.s * 0.6 + c.x * p;
  for (let k = Math.floor(uL / stepU) - 2; k <= Math.ceil(uR / stepU) + 2; k++) {
    if (hash(k * 1.7) < 0.3 || vnoise(k * 0.21 + 5) < 0.42) continue;   // houses come in clusters
    const sx = (k * stepU + hash(k * 9.1) * 0.6 - c.x * p) / 0.6 * c.s + W / 2;
    if (sx < -m * 10 || sx > W + m * 10) continue;
    const y0 = fy(sx) + H * 0.014, kind = hash(k * 2.9);
    const far = (col) => mix(col, sky.mid, 0.28);
    if (kind < 0.1) temple(ctx, sx, y0, m * 6, far('#f6efe2'), false);
    else if (kind < (sky.rain ? 0.42 : 0.26)) palm(ctx, sx, y0, m * (7 + hash(k) * 3), hash(k * 3) - 0.5, far(sky.palm), far('#7a5a3a'), true);
    else if (kind < 0.33) {
      // a water tank on legs
      ctx.strokeStyle = far('#8b8478'); ctx.lineWidth = Math.max(1, m * 0.2);
      ctx.beginPath(); for (const dx of [-1.2, 1.2]) { ctx.moveTo(sx + dx * m, y0); ctx.lineTo(sx + dx * m * 0.7, y0 - m * 7); } ctx.stroke();
      ctx.fillStyle = far('#d7d2c4'); ctx.fillRect(sx - m * 1.8, y0 - m * 9.5, m * 3.6, m * 2.6);
      ctx.beginPath(); ctx.ellipse(sx, y0 - m * 9.5, m * 1.8, m * 0.6, 0, Math.PI, TAU); ctx.fill();
    } else if (kind < 0.4) {
      ctx.fillStyle = far('#e0bb5f'); ctx.beginPath(); ctx.ellipse(sx, y0, m * 1.6, m * 2.4, 0, Math.PI, TAU); ctx.fill();
    } else {
      const w = m * (4 + hash(k * 5) * 3.5), h = m * (2.8 + hash(k * 6) * 1.6), wall = WALLS[Math.floor(hash(k * 7.7) * WALLS.length)];
      ctx.fillStyle = far(wall); ctx.fillRect(sx - w / 2, y0 - h, w, h + m * 2);
      if (hash(k * 8.3) > 0.55) {
        ctx.fillStyle = far('#c0623f'); ctx.beginPath(); ctx.moveTo(sx - w / 2 - m * 0.5, y0 - h); ctx.lineTo(sx + w / 2 + m * 0.5, y0 - h); ctx.lineTo(sx + w / 2 - m, y0 - h - m * 1.6); ctx.lineTo(sx - w / 2 + m, y0 - h - m * 1.6); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = shade(wall, -0.18); ctx.fillRect(sx - w / 2, y0 - h - m * 0.4, w, m * 0.5);
        // saris drying on the roof
        if (hash(k * 4.4) > 0.5) for (let q = 0; q < 3; q++) { ctx.fillStyle = far(pick(SAREES, k + q)); ctx.fillRect(sx - w * 0.35 + q * w * 0.25, y0 - h - m * 1.6, w * 0.18, m * 1.1); }
      }
      ctx.fillStyle = far('#5a4a3c');
      ctx.fillRect(sx - m * 0.6, y0 - m * 1.9, m * 1.2, m * 1.9);
      if (w > m * 5) { ctx.fillRect(sx - w * 0.36, y0 - h * 0.7, m * 0.9, m * 0.9); ctx.fillRect(sx + w * 0.36 - m * 0.9, y0 - h * 0.7, m * 0.9, m * 0.9); }
    }
  }
}
function palm(ctx, x, y, h, lean, frond, trunk, screen) {
  // screen space when `screen`, else world space (y up)
  const d = screen ? -1 : 1, tx = x + lean * h * 0.35, ty = y + d * h;
  ctx.strokeStyle = trunk; ctx.lineWidth = h * 0.05; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * h * 0.05, y + d * h * 0.6, tx, ty); ctx.stroke();
  ctx.strokeStyle = frond; ctx.lineWidth = h * 0.045;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.95 + i * Math.PI * 0.32, len = h * (0.28 + (i % 2) * 0.06);
    const ex = tx + Math.cos(a) * len, ey = ty + d * (Math.sin(a) * len * 0.5 - len * 0.12);
    ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + d * len * 0.22, ex, ey);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------------------------- roadside
// World space, metres, y up. Everything here stands just behind the road.
export function drawRoadside(r, game, sky, x0, x1, v) {
  const ctx = r.ctx, road = game.road, T = r.clock, job = game.job;
  const tx = v.chassis.x, fin = game.finish ? game.finish.x + game.finish.len * 0.5 : 1e9;
  const nearPlace = (x) => Math.abs(x + 9) < 9 || Math.abs(x - fin) < 12;

  // trees first, then poles, then life
  const ts = 19, t0 = Math.floor(x0 / ts) - 1, t1 = Math.ceil(x1 / ts) + 1;
  for (let k = t0; k <= t1; k++) {
    if (hash(k * 3.1) < 0.38) continue;
    const x = k * ts + hash(k) * 10, y = road.vergeAt(x) - 0.1;
    if (Math.abs(x + 9) < 11 || Math.abs(x - fin) < 14) continue;
    if ((sky.rain && hash(k * 9) > 0.5) || hash(k * 9) > 0.88) palm(ctx, x, y, 6 + hash(k * 2) * 2.5, hash(k * 5) - 0.5, sky.palm, '#7a5a3a', false);
    else tree(ctx, x, y, 3.6 + hash(k * 7) * 2.4, sky, k, road.surfAt(x) === 'tar');
  }

  // electric poles, wires, the birds on them and, near the fair, bunting
  const step = 32, k0 = Math.floor(x0 / step) - 1, k1 = Math.ceil(x1 / step) + 1;
  let prev = null;
  for (let k = k0; k <= k1; k++) {
    const x = k * step + 9, y = road.vergeAt(x) - 0.1;
    ctx.fillStyle = '#a9a59b'; ctx.fillRect(x - 0.07, y, 0.14, 6.3);
    ctx.fillStyle = '#7f7b72'; ctx.fillRect(x - 0.6, y + 5.85, 1.2, 0.1);
    ctx.fillStyle = '#f1efe8'; for (const dx of [-0.5, 0.5]) ctx.fillRect(x + dx - 0.03, y + 5.95, 0.06, 0.1);
    if (prev) {
      ctx.lineWidth = 0.025; ctx.strokeStyle = 'rgba(30,28,26,0.6)';
      const wire = (off, t) => { const a = { x: prev.x + off, y: prev.y + 6.0 }, b = { x: x + off, y: y + 6.0 }, cpt = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 0.9 }; const u = 1 - t; return { x: u * u * a.x + 2 * u * t * cpt.x + t * t * b.x, y: u * u * a.y + 2 * u * t * cpt.y + t * t * b.y }; };
      for (const off of [-0.5, 0.5]) {
        ctx.beginPath(); ctx.moveTo(prev.x + off, prev.y + 6.0); ctx.quadraticCurveTo((prev.x + x) / 2 + off, (prev.y + y) / 2 + 5.1, x + off, y + 6.0); ctx.stroke();
      }
      // birds sitting on the wire
      const nb = hash(k * 5.3) > 0.5 ? 1 + Math.floor(hash(k * 6.1) * 4) : 0;
      for (let i = 0; i < nb; i++) {
        const p = wire(-0.5, 0.15 + 0.7 * hash(k * 7 + i)), bob = Math.sin(T * 2 + i * 3) > 0.96 ? 0.03 : 0;
        ctx.fillStyle = '#2f2a2a'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 0.1 + bob, 0.1, 0.07, 0.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(p.x + 0.08, p.y + 0.19 + bob, 0.045, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f2b632'; ctx.fillRect(p.x + 0.12, p.y + 0.18 + bob, 0.04, 0.02);
      }
      const fest = Math.abs(x - fin) < 70 || (job.id === 'matka' && x > 380);
      if (fest) {
        for (let t = 0.03; t < 0.97; t += 0.04) {
          const p = wire(0.5, t), sw = Math.sin(T * 3 + t * 20) * 0.04;
          ctx.fillStyle = BRIGHT[Math.floor(t * 25) % BRIGHT.length];
          ctx.beginPath(); ctx.moveTo(p.x - 0.13, p.y - 0.02); ctx.lineTo(p.x + 0.13, p.y - 0.02); ctx.lineTo(p.x + sw, p.y - 0.34); ctx.closePath(); ctx.fill();
        }
      }
    }
    prev = { x, y };
  }

  // roadside life, one spot every 31 m
  const ss = 31, s0 = Math.floor((x0 - 8) / ss) - 1, s1 = Math.ceil((x1 + 8) / ss) + 1;
  const kinds = { morning: ['tapri', 'wall', 'pump', 'buffalo', 'shrine', 'kids', 'thela', 'cows'], noon: ['thela', 'tapri', 'wall', 'kids', 'shrine', 'balloons', 'buffalo', 'pump'], monsoon: ['tapri', 'shrine', 'wall', 'buffalo', 'kids', 'umbrella', 'pump'], evening: ['tapri', 'thela', 'shrine', 'wall', 'cows', 'kids', 'balloons'] }[job.sky] ?? ['tapri', 'wall'];
  for (let k = s0; k <= s1; k++) {
    if (hash(k * 2.3) < 0.22) continue;
    const x = k * ss + 13 + hash(k * 1.9) * 6;
    if (x < 6 || nearPlace(x)) continue;
    const y = road.vergeAt(x) - 0.05, kind = kinds[Math.floor(hash(k * 3.7) * kinds.length)];
    spot(r, kind, x, y, k, T, tx, sky);
  }
  // people on the move
  for (let k = Math.floor(x0 / 90) - 1; k <= Math.ceil(x1 / 90) + 1; k++) {
    if (hash(k * 8.8) < 0.3) continue;
    const x = k * 90 + 30 + (T * 1.0 + hash(k) * 30) % 34, y = road.vergeAt(x) - 0.05;
    if (nearPlace(x)) continue;
    figure(ctx, x, y, { body: pick(SAREES, k), saree: true, pot: hash(k * 3) > 0.4, walk: T * 5 + k, skin: '#8d5a3b', t: T });
  }
  for (let k = Math.floor(x0 / 140) - 1; k <= Math.ceil(x1 / 140) + 1; k++) {
    if (hash(k * 6.6) < 0.25) continue;
    const x = k * 140 + 50 + (T * 3.4 + hash(k) * 60) % 70, y = road.vergeAt(x) - 0.05;
    if (nearPlace(x)) continue;
    cyclist(ctx, x, y, T, k);
  }
}

export function tree(ctx, x, y, h, sky, k, painted) {
  const wide = hash(k * 4.3) > 0.6;
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath(); ctx.moveTo(x - 0.22, y); ctx.lineTo(x + 0.22, y); ctx.lineTo(x + 0.12, y + h * 0.55); ctx.lineTo(x - 0.12, y + h * 0.55); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 0.1;
  ctx.beginPath(); ctx.moveTo(x, y + h * 0.4); ctx.lineTo(x - h * 0.2, y + h * 0.62); ctx.moveTo(x, y + h * 0.45); ctx.lineTo(x + h * 0.22, y + h * 0.66); ctx.stroke();
  if (painted) { // trunks along the road are whitewashed, with a red band
    ctx.fillStyle = '#f2efe6'; ctx.fillRect(x - 0.21, y, 0.42, 0.9);
    ctx.fillStyle = '#c8372d'; ctx.fillRect(x - 0.2, y + 0.9, 0.4, 0.14);
  }
  const cw = wide ? h * 0.55 : h * 0.4, cy = y + h * 0.7;
  const dark = shade(sky.tree, -0.2), light = shade(sky.tree, 0.2);
  for (const [col, ox, oy, sc] of [[dark, 0.06, -0.08, 1], [sky.tree, 0, 0, 0.92], [light, -0.12, 0.12, 0.6]]) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + k, rr = cw * 0.5 * sc * (0.75 + hash(k * 11 + i) * 0.4);
      const ex = x + ox * h + Math.cos(a) * cw * 0.5 * sc, ey = cy + oy * h + Math.sin(a) * cw * 0.28 * sc;
      ctx.moveTo(ex + rr, ey); ctx.ellipse(ex, ey, rr, rr * 0.72, 0, 0, TAU);
    }
    ctx.fill();
  }
  if (wide) { // banyan roots
    ctx.strokeStyle = 'rgba(90,64,40,0.7)'; ctx.lineWidth = 0.03; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const rx = x - cw * 0.6 + i * cw * 0.24; ctx.moveTo(rx, cy - cw * 0.1); ctx.lineTo(rx + 0.05, y + 0.3 + hash(k + i) * 0.8); }
    ctx.stroke();
  }
}

export function figure(ctx, x, y, o) {
  const h = o.h ?? 1.6, sw = o.walk != null ? Math.sin(o.walk) * 0.16 : 0;
  // y is where the feet rest. Seated, `seat` is how far above the feet the seat is, so the hips sit on it
  const hip = o.seat != null ? y + o.seat : y + h * 0.47, sh = hip + h * 0.33, head = hip + h * 0.43, hr = h * 0.075, skin = o.skin ?? '#8d5a3b';
  ctx.lineCap = 'round';
  if (!o.saree && !o.sit) {
    ctx.strokeStyle = o.legs ?? '#3d3a44'; ctx.lineWidth = h * 0.075;
    ctx.beginPath(); ctx.moveTo(x, hip); ctx.lineTo(x + sw * h * 0.5, y); ctx.moveTo(x, hip); ctx.lineTo(x - sw * h * 0.5, y); ctx.stroke();
  }
  if (o.sit) {
    ctx.strokeStyle = o.legs ?? '#f1ede2'; ctx.lineWidth = h * 0.08;
    ctx.beginPath(); ctx.moveTo(x, hip); ctx.lineTo(x + h * 0.22, hip); ctx.lineTo(x + h * 0.24, y); ctx.stroke();
  }
  ctx.fillStyle = o.body;
  if (o.saree) {
    ctx.beginPath(); ctx.moveTo(x - h * 0.09, sh); ctx.lineTo(x + h * 0.09, sh); ctx.lineTo(x + h * 0.15 + sw * 0.15, y); ctx.lineTo(x - h * 0.15 + sw * 0.15, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = o.trim ?? '#f6c12b';
    ctx.beginPath(); ctx.moveTo(x - h * 0.15 + sw * 0.15, y); ctx.lineTo(x + h * 0.15 + sw * 0.15, y); ctx.lineTo(x + h * 0.145, y + h * 0.05); ctx.lineTo(x - h * 0.145, y + h * 0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - h * 0.09, sh); ctx.lineTo(x - h * 0.03, sh); ctx.lineTo(x + h * 0.13, y + h * 0.4); ctx.lineTo(x + h * 0.08, y + h * 0.4); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(x - h * 0.1, (o.sit ? hip : y + h * 0.4), h * 0.2, sh - (o.sit ? hip : y + h * 0.4));
  }
  ctx.strokeStyle = skin; ctx.lineWidth = h * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.06, sh - h * 0.02);
  if (o.pot) ctx.lineTo(x - h * 0.08, head + hr * 1.6); else ctx.lineTo(x - h * 0.1 - sw * h * 0.2, y + h * 0.5);
  ctx.moveTo(x + h * 0.06, sh - h * 0.02);
  if (o.wave) { const a = 1.1 + Math.sin(o.t * 11 + x) * 0.45; ctx.lineTo(x + h * 0.06 + Math.cos(a) * h * 0.3, sh + Math.sin(a) * h * 0.3); }
  else if (o.hold) ctx.lineTo(x + h * 0.2, sh - h * 0.12);
  else ctx.lineTo(x + h * 0.1 + sw * h * 0.2, y + h * 0.5);
  ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, head, hr, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1c1512'; ctx.beginPath(); ctx.arc(x, head + hr * 0.1, hr * 1.04, 0.15, Math.PI - 0.15); ctx.fill();
  if (o.saree) { ctx.beginPath(); ctx.arc(x - hr * 1.0, head, hr * 0.5, 0, TAU); ctx.fill(); }
  if (o.cap) { ctx.fillStyle = '#f4f1e8'; ctx.fillRect(x - hr * 0.9, head + hr * 0.5, hr * 1.8, hr * 0.6); }
  if (o.pot) { ctx.fillStyle = '#b65a3a'; ctx.beginPath(); ctx.arc(x, head + hr * 2.1, hr * 1.25, 0, TAU); ctx.fill(); ctx.fillStyle = '#8f412a'; ctx.fillRect(x - hr * 0.5, head + hr * 3.1, hr, hr * 0.5); }
}

function cyclist(ctx, x, y, T, k) {
  const r = 0.34, ph = T * 6 + k;
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 0.035;
  for (const dx of [-0.55, 0.55]) { ctx.beginPath(); ctx.arc(x + dx, y + r, r, 0, TAU); ctx.stroke(); }
  ctx.strokeStyle = '#1f5f8f'; ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.moveTo(x - 0.55, y + r); ctx.lineTo(x - 0.05, y + r); ctx.lineTo(x + 0.4, y + 0.85); ctx.lineTo(x - 0.15, y + 0.85); ctx.lineTo(x - 0.55, y + r); ctx.moveTo(x + 0.55, y + r); ctx.lineTo(x + 0.42, y + 1.0); ctx.stroke();
  // milk cans or a sack on the carrier, sometimes
  if (hash(k * 2.2) > 0.5) { ctx.fillStyle = '#c7cbcc'; ctx.fillRect(x - 0.8, y + 0.7, 0.24, 0.34); }
  const hipX = x - 0.12, hipY = y + 1.0, pedal = { x: x - 0.05 + Math.cos(ph) * 0.15, y: y + r + Math.sin(ph) * 0.15 };
  ctx.strokeStyle = '#3d3a44'; ctx.lineWidth = 0.09;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(pedal.x + 0.12, (hipY + pedal.y) / 2 + 0.1); ctx.lineTo(pedal.x, pedal.y); ctx.stroke();
  ctx.fillStyle = '#f1ede2'; ctx.save(); ctx.translate(hipX, hipY); ctx.rotate(-0.25); ctx.fillRect(-0.1, 0, 0.22, 0.62); ctx.restore();
  ctx.strokeStyle = '#8d5a3b'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(hipX + 0.15, hipY + 0.5); ctx.lineTo(x + 0.4, y + 1.02); ctx.stroke();
  ctx.fillStyle = '#8d5a3b'; ctx.beginPath(); ctx.arc(hipX + 0.2, hipY + 0.75, 0.11, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4f1e8'; ctx.fillRect(hipX + 0.1, hipY + 0.82, 0.2, 0.07);
}

export function wText(r, x, y, text, size, color, font = SANS, weight = 700, align = 'center') {
  const ctx = r.ctx, p = r.toScreen(x, y), px = size * r.cam.s;
  if (px < 4) return;
  r.screenT(); ctx.font = `${weight} ${px}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x, p.y); r.worldT();
}

function steam(ctx, x, y, T) {
  for (let i = 0; i < 4; i++) {
    const ph = (T * 0.45 + i / 4) % 1;
    ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - ph)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x + Math.sin(T * 2 + i * 2) * 0.08 + ph * 0.15, y + ph * 0.9, 0.05 + ph * 0.12, 0, TAU); ctx.fill();
  }
}

function tapri(r, x, y, T, sc = 1, board = 'चाय') {
  const ctx = r.ctx;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
  ctx.fillStyle = '#a5814f'; ctx.fillRect(x - 1.25, y, 0.08, 2.2); ctx.fillRect(x + 1.17, y, 0.08, 2.05);
  ctx.fillStyle = '#2f78c4'; ctx.beginPath(); ctx.moveTo(x - 1.5, y + 2.25); ctx.quadraticCurveTo(x, y + 2.05, x + 1.5, y + 2.05); ctx.lineTo(x + 1.5, y + 1.92); ctx.quadraticCurveTo(x, y + 1.9, x - 1.5, y + 2.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 1.1, y, 1.5, 0.9);
  ctx.fillStyle = '#f2c230'; ctx.fillRect(x - 1.02, y + 0.1, 1.34, 0.7);
  // snack packets on a string
  ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 0.015; ctx.beginPath(); ctx.moveTo(x - 1.17, y + 1.85); ctx.lineTo(x + 1.17, y + 1.8); ctx.stroke();
  for (let i = 0; i < 8; i++) { ctx.fillStyle = BRIGHT[i % BRIGHT.length]; ctx.fillRect(x - 1.05 + i * 0.28, y + 1.52, 0.18, 0.26); }
  // stove and kettle
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 0.05, y + 0.9, 0.36, 0.12);
  ctx.fillStyle = '#c2c4bd'; ctx.beginPath(); ctx.ellipse(x + 0.13, y + 1.14, 0.16, 0.13, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c2c4bd'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(x + 0.26, y + 1.16); ctx.lineTo(x + 0.4, y + 1.26); ctx.stroke();
  steam(ctx, x + 0.4, y + 1.3, T);
  // the chaiwala, and a customer on the bench
  figure(ctx, x - 0.55, y + 0.15, { body: '#f1ede2', legs: '#f1ede2', h: 1.45, skin: '#7a4a30', hold: true });
  ctx.fillStyle = '#7b5a3a'; ctx.fillRect(x + 1.4, y + 0.42, 1.2, 0.07); ctx.fillRect(x + 1.45, y, 0.06, 0.42); ctx.fillRect(x + 2.5, y, 0.06, 0.42);
  figure(ctx, x + 1.75, y + 0.0, { body: '#5a8fc2', legs: '#3d3a44', h: 1.55, sit: true, seat: 0.49, hold: true, skin: '#8d5a3b', cap: hash(Math.floor(x)) > 0.5 });
  ctx.restore();
  wText(r, x - 0.35 * sc, y + 0.48 * sc, board, 0.34 * sc, '#c0392b', DEVA);
}

function spot(r, kind, x, y, k, T, tx, sky) {
  const ctx = r.ctx, near = Math.abs(tx - x) < 16;
  switch (kind) {
    case 'tapri': tapri(r, x, y, T); break;
    case 'thela': {
      for (const dx of [-0.6, 0.6]) { ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.arc(x + dx, y + 0.32, 0.3, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = '#9b6b3c'; ctx.fillRect(x - 1.05, y + 0.58, 2.1, 0.14);
      const fr = ['#f6c12b', '#f39a1f', '#d93a2b', '#58a83f', '#9b4dca'];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 12 - row * 3; i++) { ctx.fillStyle = pick(fr, i + row + k); ctx.beginPath(); ctx.arc(x - 0.9 + row * 0.2 + i * 0.16, y + 0.82 + row * 0.13, 0.08, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 0.03, y + 0.7, 0.06, 1.5);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = BRIGHT[i % BRIGHT.length]; ctx.beginPath(); ctx.moveTo(x, y + 2.2); ctx.arc(x, y + 2.05, 1.25, i * Math.PI / 6, (i + 1) * Math.PI / 6); ctx.closePath(); ctx.fill(); }
      figure(ctx, x + 1.4, y, { body: '#2fa38a', legs: '#f1ede2', skin: '#7a4a30', h: 1.62, wave: near, t: T });
      break;
    }
    case 'wall': {
      const texts = [['गुप्ता टेंट हाउस', DEVA], ['Tuition · Class 6 to 10', SANS], ['शुद्ध देसी घी', DEVA], ['Raju Driving School', SANS], ['जय जवान जय किसान', DEVA], ['Kisan Seeds & Fertiliser', SANS], ['राम ढाबा 2 km →', DEVA], ['Shubh Vivah Bands', SANS]];
      ctx.fillStyle = '#efe6cf'; ctx.fillRect(x - 3.2, y, 6.4, 1.45); ctx.fillStyle = '#d3c7a8'; ctx.fillRect(x - 3.3, y + 1.45, 6.6, 0.12);
      for (let j = 0; j < 2; j++) {
        const bg = pick(['#2f7fc1', '#d8452f', '#1e8f5a', '#f2b632'], k + j), px = x - 1.55 + j * 3.1;
        ctx.fillStyle = bg; ctx.fillRect(px - 1.4, y + 0.22, 2.8, 1.0);
        const [t, f] = pick(texts, k * 2 + j);
        wText(r, px, y + 0.72, t, t.length > 16 ? 0.2 : 0.27, bg === '#f2b632' ? '#7a1f12' : '#fdfaf0', f);
      }
      break;
    }
    case 'shrine': {
      ctx.fillStyle = '#e9e1cf'; ctx.fillRect(x - 0.8, y, 1.6, 0.3); ctx.fillRect(x - 0.6, y + 0.3, 1.2, 0.2);
      ctx.fillStyle = '#f08a24'; ctx.fillRect(x - 0.42, y + 0.5, 0.84, 0.7);
      ctx.beginPath(); ctx.moveTo(x - 0.5, y + 1.2); ctx.quadraticCurveTo(x, y + 1.9, x + 0.5, y + 1.2); ctx.fill();
      ctx.fillStyle = '#7a2414'; ctx.fillRect(x - 0.18, y + 0.5, 0.36, 0.45);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(x - 0.45 + i * 0.11, y + 1.12 - Math.sin(i / 8 * Math.PI) * 0.12, 0.05, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(x + 1.0, y, 0.05, 3.4);
      ctx.fillStyle = '#f28c28'; const fl = Math.sin(T * 6 + k) * 0.06;
      ctx.beginPath(); ctx.moveTo(x + 1.05, y + 3.4); ctx.lineTo(x + 1.7, y + 3.22 + fl); ctx.lineTo(x + 1.05, y + 3.02); ctx.closePath(); ctx.fill();
      break;
    }
    case 'pump': {
      const pumping = Math.sin(T * 3 + k);
      ctx.fillStyle = '#2f5d4a'; ctx.fillRect(x - 0.08, y, 0.16, 0.95); ctx.fillRect(x - 0.12, y + 0.85, 0.26, 0.14);
      ctx.fillRect(x + 0.08, y + 0.68, 0.22, 0.06);
      ctx.strokeStyle = '#2f5d4a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x - 0.05, y + 0.95); ctx.lineTo(x - 0.75, y + 1.05 + pumping * 0.2); ctx.stroke();
      ctx.fillStyle = '#c7cbcc'; ctx.fillRect(x + 0.18, y, 0.3, 0.3);
      figure(ctx, x - 0.95, y, { body: pick(SAREES, k), saree: true, skin: '#8d5a3b', h: 1.55 });
      figure(ctx, x + 0.9, y, { body: '#f6c12b', legs: '#2f3a6a', skin: '#8d5a3b', h: 1.05, wave: near, t: T });
      break;
    }
    case 'buffalo': case 'cows': {
      ctx.fillStyle = '#e0bb5f'; ctx.beginPath(); ctx.ellipse(x - 1.4, y, 1.1, 1.5, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(150,110,40,0.5)'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(x - 2.3 + i * 0.4, y + 0.2); ctx.lineTo(x - 2.0 + i * 0.35, y + 1.2); } ctx.stroke();
      animal(ctx, x + 0.9, y, kind === 'cows' ? '#efe8da' : '#2e2d31', kind === 'cows', T + k);
      break;
    }
    case 'kids': {
      ctx.fillStyle = pick(WALLS, k); ctx.fillRect(x - 2.4, y, 3.6, 2.6); ctx.fillStyle = shade(pick(WALLS, k), -0.2); ctx.fillRect(x - 2.5, y + 2.6, 3.8, 0.2);
      ctx.fillStyle = '#4a3a2e'; ctx.fillRect(x - 1.0, y, 0.8, 1.8);
      for (let i = 0; i < 3; i++) figure(ctx, x + 1.6 + i * 0.55, y, { body: pick(BRIGHT, k + i), legs: '#3d3a44', skin: '#8d5a3b', h: 0.95 + i * 0.12, wave: near, t: T + i });
      break;
    }
    case 'balloons': {
      figure(ctx, x, y, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', h: 1.6, hold: true });
      ctx.strokeStyle = 'rgba(60,50,40,0.6)'; ctx.lineWidth = 0.01;
      for (let i = 0; i < 7; i++) { const bx = x + 0.2 + Math.sin(i * 2.1) * 0.5 + Math.sin(T * 1.5 + i) * 0.04, by = y + 2.0 + (i % 3) * 0.3; ctx.beginPath(); ctx.moveTo(x + 0.2, y + 1.15); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = BRIGHT[i % BRIGHT.length]; ctx.beginPath(); ctx.ellipse(bx, by + 0.13, 0.12, 0.15, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case 'umbrella': {
      figure(ctx, x, y, { body: pick(SAREES, k), saree: true, skin: '#8d5a3b', h: 1.55 });
      ctx.fillStyle = '#1d1d1f'; ctx.beginPath(); ctx.moveTo(x - 0.65, y + 1.7); ctx.quadraticCurveTo(x, y + 2.25, x + 0.65, y + 1.7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1d1d1f'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(x, y + 1.95); ctx.lineTo(x, y + 1.2); ctx.stroke();
      break;
    }
  }
}

// a goat seen from the side, for yards and markets
export function goatSide(ctx, x, y, k, T) {
  const c = [['#f2ede4', '#d8cfc0'], ['#3a302a', '#241d19'], ['#8a5a34', '#6a4226'], ['#f2ede4', '#3a302a']][k % 4];
  const graze = Math.sin(T * 0.8 + k * 2) > 0.3;
  ctx.strokeStyle = c[1]; ctx.lineWidth = 0.05; ctx.lineCap = 'round'; ctx.beginPath();
  for (const lx of [-0.2, -0.12, 0.14, 0.21]) { ctx.moveTo(x + lx, y + 0.28); ctx.lineTo(x + lx, y); } ctx.stroke();
  ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(x, y + 0.34, 0.27, 0.12, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 0.3, y + (graze ? 0.12 : 0.46), 0.09, 0.055, graze ? 0.9 : -0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = c[0]; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(x - 0.26, y + 0.38); ctx.lineTo(x - 0.31, y + 0.46); ctx.stroke();
}

function animal(ctx, x, y, col, cow, T) {
  // roadside cattle graze facing back down the road; the head comes up now and then
  const up = Math.sin(T * 0.25 + x) > 0.55;
  ctx.save(); ctx.translate(x, y);
  cattle(ctx, { kind: cow ? 'cow' : 'buffalo', coat: cow ? '#ece5d6' : '#2f2e33', face: -1, t: T + x, head: up ? (cow ? -0.05 : -0.18) : -1.2 });
  ctx.restore();
}

// grass and wild flowers just behind the road edge
export function drawTufts(r, game, sky, x0, x1) {
  const ctx = r.ctx, road = game.road;
  if (sky.city) return;   // a city pavement has no grass on it
  ctx.strokeStyle = sky.verge; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
  ctx.beginPath();
  const fl = [];
  for (let k = Math.floor(x0 * 2); k < x1 * 2; k++) {
    if (hash(k * 1.37) < 0.35) continue;
    const x = k / 2 + hash(k) * 0.4, y = road.vergeAt(x) - 0.02;
    if (road.deckAt?.(x)) continue;
    for (let b = -1; b <= 1; b++) { const hgt = 0.12 + hash(k * 3 + b) * 0.2; ctx.moveTo(x + b * 0.05, y); ctx.lineTo(x + b * 0.1 + 0.03, y + hgt); }
    if (hash(k * 5.1) > 0.82) fl.push([x + 0.04, y + 0.3, k]);
  }
  ctx.stroke();
  for (const [x, y, k] of fl) { ctx.fillStyle = ['#ffd23f', '#ffffff', '#ff6f91', '#ff9f1c'][k & 3]; ctx.beginPath(); ctx.arc(x, y, 0.055, 0, TAU); ctx.fill(); }
}

// ---------------------------------------------------------------------------------- places
export function drawPlace(r, game, x, which, sky) {
  const ctx = r.ctx, y = game.road.vergeAt(x) - 0.05, job = game.job, T = r.clock;
  const name = which === 'start' ? job.from : game.finish.name;
  const kind = (which === 'start' ? job.places?.from : job.places?.to) ?? job.id + (which === 'start' ? '-from' : '-to');
  const BOARD = { 'milk-from': 4.1, 'milk-to': 5.3, 'matka-from': 4.4, 'matka-to': 3.9, 'cyl-from': 4.0, 'cyl-to': 5.0, poultry: 4.0, dhaba: 4.6, school: 4.8, house: 6.0, flat: 9.4, pen: 4.0, haat: 3.6, bazaar: 3.6, bus: 4.4, mandap: 5.0 };
  const boardY = y + (BOARD[kind] ?? 4.0);
  // the name board stands on two posts behind the place, like a hoarding over the roof;
  // at the open-fronted dhaba the posts stand on the canopy instead
  r.signPosts(x, kind === 'dhaba' ? y + 3.2 : y, boardY, r.signWidth(name, 0.34), '#4f4a42');
  const building = (bx, w, h, wall, trim, roof) => {
    ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(bx - w / 2 - 0.15, y, w + 0.3, 0.3);
    ctx.fillStyle = wall; ctx.fillRect(bx - w / 2, y + 0.3, w, h);
    // a painted border along the top, in the style of truck art
    for (let q = 0; q < w / 0.3 - 1; q++) { ctx.fillStyle = q % 2 ? trim : '#ffd23f'; ctx.beginPath(); ctx.moveTo(bx - w / 2 + q * 0.3, y + 0.3 + h - 0.05); ctx.lineTo(bx - w / 2 + q * 0.3 + 0.3, y + 0.3 + h - 0.05); ctx.lineTo(bx - w / 2 + q * 0.3 + 0.15, y + 0.3 + h - 0.3); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = trim; ctx.fillRect(bx - w / 2, y + 0.3 + h - 0.05, w, 0.12);
    if (roof === 'tile') { ctx.fillStyle = '#b5583a'; ctx.beginPath(); ctx.moveTo(bx - w / 2 - 0.6, y + h + 0.35); ctx.lineTo(bx + w / 2 + 0.6, y + h + 0.35); ctx.lineTo(bx + w / 2 - 0.6, y + h + 1.5); ctx.lineTo(bx - w / 2 + 0.6, y + h + 1.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,30,20,0.4)'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let q = bx - w / 2; q < bx + w / 2; q += 0.35) { ctx.moveTo(q, y + h + 0.38); ctx.lineTo(q + 0.25, y + h + 1.46); } ctx.stroke(); }
    else if (roof === 'thatch') { ctx.fillStyle = '#caa45c'; ctx.beginPath(); ctx.moveTo(bx - w / 2 - 0.8, y + h + 0.2); ctx.quadraticCurveTo(bx, y + h + 2.6, bx + w / 2 + 0.8, y + h + 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,40,0.5)'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let q = -w / 2; q < w / 2; q += 0.3) { ctx.moveTo(bx + q, y + h + 0.25); ctx.lineTo(bx + q * 0.8, y + h + 1.2); } ctx.stroke(); }
    else { ctx.fillStyle = shade(wall, -0.15); ctx.fillRect(bx - w / 2 - 0.1, y + h + 0.42, w + 0.2, 0.3); }
  };
  const toran = (bx, by, w) => {
    for (let i = 0; i <= 14; i++) { const t = i / 14, px = bx - w / 2 + t * w, py = by - Math.sin(t * Math.PI) * 0.22; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff8c1a'; ctx.beginPath(); ctx.arc(px, py, 0.07, 0, TAU); ctx.fill(); if (i % 3 === 0) { ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.ellipse(px, py - 0.16, 0.04, 0.1, 0, 0, TAU); ctx.fill(); } }
  };
  const shutter = (bx, w, h) => { ctx.fillStyle = '#5b6168'; ctx.fillRect(bx - w / 2, y + 0.3, w, h); ctx.fillStyle = 'rgba(255,255,255,0.1)'; for (let i = 0; i < h / 0.2; i++) ctx.fillRect(bx - w / 2, y + 0.4 + i * 0.2, w, 0.04); };
  switch (kind) {
    case 'milk-from': {
      building(x, 6.4, 3.2, '#eef3f6', '#2f6fb3');
      shutter(x - 0.8, 2.2, 2.2); toran(x - 0.8, y + 2.7, 2.4);
      wText(r, x + 1.8, y + 2.0, 'दूध डेयरी', 0.42, '#2f6fb3', DEVA);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = '#c7cbcc'; ctx.fillRect(x + 3.5 + i * 0.42, y, 0.3, 0.55); ctx.fillStyle = '#8e979b'; ctx.fillRect(x + 3.56 + i * 0.42, y + 0.55, 0.18, 0.08); }
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 5.6, y, 0.1, 1.2);
      animal(ctx, x - 4.4, y, '#2e2d31', false, T);
      figure(ctx, x + 2.6, y, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', cap: true, wave: true, t: T * 0.3 }); break;
    }
    case 'milk-to': {
      // a railway station: yellow name board, platform shed, and the tea stall in front
      ctx.fillStyle = '#e7c86a'; ctx.fillRect(x - 6, y + 0.3, 12, 3.2); ctx.fillStyle = '#b5372c'; ctx.fillRect(x - 6.2, y + 3.5, 12.4, 0.35);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = '#b5372c'; ctx.beginPath(); ctx.moveTo(x - 5.3 + i * 2, y + 0.3); ctx.lineTo(x - 5.3 + i * 2, y + 2.4); ctx.arc(x - 4.8 + i * 2, y + 2.4, 0.5, Math.PI, 0, true); ctx.lineTo(x - 4.3 + i * 2, y + 0.3); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#f2f0ea'; ctx.beginPath(); ctx.arc(x, y + 4.4, 0.45, 0, TAU); ctx.fill(); ctx.fillStyle = '#b5372c'; ctx.fillRect(x - 0.6, y + 3.85, 1.2, 0.15);
      ctx.strokeStyle = '#222'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(x, y + 4.4); ctx.lineTo(x, y + 4.7); ctx.moveTo(x, y + 4.4); ctx.lineTo(x + 0.2, y + 4.35); ctx.stroke();
      ctx.fillStyle = '#4a4a46'; ctx.fillRect(x + 4.1, y, 0.08, 1.7); ctx.fillRect(x + 6.3, y, 0.08, 1.7);
      ctx.fillStyle = '#f4cf2f'; ctx.fillRect(x + 3.9, y + 1.6, 2.7, 1.05); ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 0.04; ctx.strokeRect(x + 3.95, y + 1.65, 2.6, 0.95);
      wText(r, x + 5.25, y + 2.36, 'स्टेशन चौक', 0.3, '#1d1d1b', DEVA);
      wText(r, x + 5.25, y + 1.92, 'STATION CHOWK', 0.22, '#1d1d1b');
      tapri(r, x - 2.4, y, T, 1.15, 'तिवारी टी स्टॉल'); break;
    }
    case 'matka-from': {
      building(x - 0.5, 5.2, 2.6, '#c98f5e', '#8a4b2a', 'thatch');
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 1.2, y + 0.3, 1.1, 1.9);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 7 - row; i++) { ctx.fillStyle = row === 2 ? '#c9714d' : '#b65a3a'; ctx.beginPath(); ctx.arc(x + 2.6 + i * 0.46 + row * 0.23, y + 0.22 + row * 0.38, 0.21, 0, TAU); ctx.fill(); }
      // the wheel, turning
      ctx.fillStyle = '#5b4632'; ctx.fillRect(x - 4.6, y, 0.2, 0.45); ctx.fillStyle = '#7a5c3c'; ctx.beginPath(); ctx.ellipse(x - 4.5, y + 0.5, 0.55, 0.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b65a3a'; ctx.beginPath(); ctx.ellipse(x - 4.5, y + 0.72, 0.2 + Math.sin(T * 8) * 0.01, 0.18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 5.62, y, 0.36, 0.22); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 5.66, y + 0.2, 0.44, 0.05);   // his low patla
      figure(ctx, x - 5.4, y, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', sit: true, seat: 0.25, hold: true, h: 1.45 }); break;
    }
    case 'matka-to': {
      // the fair: a giant wheel, striped tents, and stall 14
      const cx = x + 5.2, cy = y + 4.5, R = 3.5, a0 = T * 0.25;
      ctx.strokeStyle = '#7b6a5a'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(cx - 2.2, y); ctx.lineTo(cx, cy); ctx.lineTo(cx + 2.2, y); ctx.stroke();
      ctx.strokeStyle = '#d6402e'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 0.04; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * TAU; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = a0 + i / 8 * TAU, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; ctx.fillStyle = BRIGHT[i % BRIGHT.length]; ctx.fillRect(px - 0.3, py - 0.65, 0.6, 0.5); ctx.fillStyle = '#333'; ctx.fillRect(px - 0.02, py - 0.15, 0.04, 0.15); }
      for (const [tx, c1, c2] of [[x - 3.2, '#d6402e', '#f6efe2'], [x + 0.2, '#f2b632', '#2f9a5a']]) {
        for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? c1 : c2; ctx.beginPath(); ctx.moveTo(tx - 1.5 + i * 0.5, y); ctx.lineTo(tx - 1.0 + i * 0.5, y); ctx.lineTo(tx - 0.5 + i * 0.25 - 0.75 + 0.75, y + 2.6); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(tx - 1.7, y + 1.4); ctx.lineTo(tx, y + 2.7); ctx.lineTo(tx + 1.7, y + 1.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f28c28'; ctx.beginPath(); ctx.moveTo(tx, y + 2.7); ctx.lineTo(tx, y + 3.3); ctx.lineTo(tx + 0.4, y + 3.15); ctx.lineTo(tx, y + 3.0); ctx.fill();
      }
      for (let i = 0; i < 3; i++) figure(ctx, x - 1.6 + i * 0.7, y, { body: BRIGHT[(i * 2) % BRIGHT.length], legs: '#3d3a44', skin: '#8d5a3b', h: i === 1 ? 1.0 : 1.6, saree: i === 0, wave: true, t: T + i }); break;
    }
    case 'cyl-from': {
      building(x, 6.4, 3.0, '#f4ead2', '#d63a2b');
      shutter(x - 1.0, 2.4, 2.1);
      wText(r, x + 1.9, y + 2.0, 'गैस एजेंसी', 0.38, '#d63a2b', DEVA);
      ctx.strokeStyle = '#5b6168'; ctx.lineWidth = 0.04; ctx.strokeRect(x + 3.6, y, 2.4, 1.5);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = '#cf3b31'; ctx.fillRect(x + 3.7 + i * 0.38, y + 0.05, 0.28, 0.62); ctx.fillRect(x + 3.75 + i * 0.38, y + 0.75, 0.2, 0.08); }
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 3.6 + i * 0.48, y); ctx.lineTo(x + 3.6 + i * 0.48, y + 1.5); ctx.stroke(); } break;
    }
    case 'cyl-to': {
      building(x, 6.2, 2.9, '#f2cf63', '#2f8a4a', 'tile');
      ctx.fillStyle = '#f4f1e8'; for (const dx of [-2.6, -0.9, 0.9, 2.6]) ctx.fillRect(x + dx - 0.12, y + 0.3, 0.24, 2.5);
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 0.5, y + 0.3, 1.0, 1.9); toran(x, y + 2.5, 1.6);
      ctx.fillStyle = '#e9d9b8'; ctx.fillRect(x + 3.6, y, 0.7, 0.8); ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.arc(x + 3.95, y + 1.05, 0.35, 0, TAU); ctx.fill();
      // a diya lit in the window: the gas has come
      ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.moveTo(x - 2.08, y + 1.3); ctx.lineTo(x - 2.08, y + 1.78); ctx.arc(x - 1.8, y + 1.78, 0.28, Math.PI, 0); ctx.lineTo(x - 1.52, y + 1.3); ctx.closePath(); ctx.fill();
      { const fl = Math.sin(T * 9) * 0.008, g = ctx.createRadialGradient(x - 1.8, y + 1.5, 0, x - 1.8, y + 1.5, 0.26);
        g.addColorStop(0, 'rgba(255,190,80,0.55)'); g.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = g; ctx.fillRect(x - 2.08, y + 1.3, 0.56, 0.6);
        ctx.fillStyle = '#b5583a'; ctx.beginPath(); ctx.ellipse(x - 1.8, y + 1.36, 0.1, 0.045, 0, 0, Math.PI); ctx.fill();          // the clay lamp
        ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.ellipse(x - 1.78, y + 1.43 + fl, 0.028, 0.06, 0, 0, TAU); ctx.fill(); }   // its flame
      // the sarpanch on a cane moodha by the door
      ctx.fillStyle = '#b8894a'; ctx.beginPath(); ctx.moveTo(x + 1.52, y + 0.3); ctx.lineTo(x + 1.94, y + 0.3); ctx.lineTo(x + 1.8, y + 0.42); ctx.lineTo(x + 1.94, y + 0.56); ctx.lineTo(x + 1.52, y + 0.56); ctx.lineTo(x + 1.66, y + 0.42); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x + 1.5, y + 0.54, 0.46, 0.04);
      figure(ctx, x + 1.7, y + 0.3, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', sit: true, seat: 0.28, cap: true, h: 1.5 }); break;
    }
    case 'poultry': {
      // a poultry shed: low wall, wire mesh, tin roof, hens pecking out front, crates stacked
      ctx.fillStyle = '#e9e2cf'; ctx.fillRect(x - 4, y + 0.3, 8, 0.8);
      ctx.strokeStyle = 'rgba(80,80,80,0.55)'; ctx.lineWidth = 0.025; ctx.beginPath();
      for (let q = -4; q <= 4.01; q += 0.25) { ctx.moveTo(x + q, y + 1.1); ctx.lineTo(x + q + 0.25, y + 2.3); ctx.moveTo(x + q + 0.25, y + 1.1); ctx.lineTo(x + q, y + 2.3); }
      ctx.stroke(); ctx.fillStyle = '#6b6f73'; for (const q of [-4, -1.3, 1.3, 4]) ctx.fillRect(x + q - 0.06, y + 0.3, 0.12, 2.1);
      ctx.fillStyle = '#9aa3a8'; ctx.beginPath(); ctx.moveTo(x - 4.6, y + 2.3); ctx.lineTo(x + 4.6, y + 2.3); ctx.lineTo(x + 3.8, y + 3.1); ctx.lineTo(x - 3.8, y + 3.1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,60,0.3)'; ctx.beginPath(); for (let q = -4.4; q < 4.4; q += 0.3) { ctx.moveTo(x + q, y + 2.32); ctx.lineTo(x + q * 0.86, y + 3.08); } ctx.stroke();
      wText(r, x, y + 0.72, 'पोल्ट्री फार्म', 0.34, '#c0392b', DEVA);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row > 1 ? 1 : 0); i++) { ctx.fillStyle = '#b98a52'; ctx.fillRect(x + 4.6 + i * 0.54, y + row * 0.32, 0.5, 0.3); ctx.fillStyle = '#f6efe2'; ctx.fillRect(x + 4.65 + i * 0.54, y + row * 0.32 + 0.2, 0.4, 0.05); }
      for (let i = 0; i < 5; i++) { const hx = x - 5.6 + i * 0.7 + Math.sin(T * 0.7 + i) * 0.15, peck = Math.sin(T * (5 + i)) > 0.6 ? -0.08 : 0;
        ctx.fillStyle = i % 2 ? '#f4efe6' : '#b5652d'; ctx.beginPath(); ctx.ellipse(hx, y + 0.2, 0.2, 0.15, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + 0.17, y + 0.34 + peck, 0.08, 0, TAU); ctx.fill(); ctx.fillStyle = '#d63a2b'; ctx.fillRect(hx + 0.13, y + 0.4 + peck, 0.07, 0.05); ctx.fillStyle = '#e8a13a'; ctx.fillRect(hx + 0.24, y + 0.32 + peck, 0.06, 0.03); }
      figure(ctx, x + 2.4, y, { body: '#e8336b', legs: '#3d3a44', skin: '#8d5a3b', saree: true, trim: '#f6c12b', wave: true, t: T * 0.4 }); break;
    }
    case 'dhaba': {
      // a highway dhaba: charpais out front, a tandoor glowing, string lights
      ctx.fillStyle = '#7d4a2b'; for (const q of [-3.6, 3.6]) ctx.fillRect(x + q - 0.08, y, 0.16, 2.8);
      ctx.fillStyle = '#2f8a4a'; ctx.fillRect(x - 4.0, y + 2.75, 8, 0.3); ctx.fillStyle = '#f2b632'; ctx.fillRect(x - 4.0, y + 3.05, 8, 0.12);
      // the string lights hang on a wire tied to both posts, just under the canopy
      ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 0.02; ctx.beginPath(); for (let i = 0; i <= 30; i++) { const u = i / 30, px = x - 3.55 + u * 7.1, py = y + 2.7 - Math.sin(u * Math.PI) * 0.18; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
      for (let i = 0; i < 15; i++) { const u = (i + 0.5) / 15, px = x - 3.55 + u * 7.1, on = Math.sin(T * 3 + i * 1.7) > -0.2; ctx.fillStyle = on ? BRIGHT[i % BRIGHT.length] : 'rgba(80,80,80,0.6)'; ctx.beginPath(); ctx.arc(px, y + 2.64 - Math.sin(u * Math.PI) * 0.18, 0.06, 0, TAU); ctx.fill(); }
      for (const cx of [x - 2.2, x + 0.6]) { ctx.fillStyle = '#6b4a2e'; ctx.fillRect(cx - 0.9, y + 0.42, 1.8, 0.1); ctx.fillRect(cx - 0.85, y, 0.08, 0.45); ctx.fillRect(cx + 0.77, y, 0.08, 0.45);
        ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 0.03; ctx.beginPath(); for (let q = -0.8; q < 0.8; q += 0.12) { ctx.moveTo(cx + q, y + 0.47); ctx.lineTo(cx + q + 0.1, y + 0.47); } ctx.stroke(); }
      figure(ctx, x - 2.4, y, { body: '#2f8fd8', legs: '#3d3a44', skin: '#8d5a3b', sit: true, seat: 0.52, h: 1.5 });
      figure(ctx, x + 0.9, y, { body: '#f28c28', legs: '#3d3a44', skin: '#7a4a30', sit: true, seat: 0.52, cap: true, h: 1.5 });
      ctx.fillStyle = '#c9a27a'; ctx.beginPath(); ctx.moveTo(x + 2.4, y); ctx.lineTo(x + 3.3, y); ctx.lineTo(x + 3.1, y + 0.9); ctx.lineTo(x + 2.6, y + 0.9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,${120 + Math.sin(T * 7) * 30 | 0},40,0.9)`; ctx.beginPath(); ctx.ellipse(x + 2.85, y + 0.9, 0.22, 0.06, 0, 0, TAU); ctx.fill();
      figure(ctx, x + 3.6, y, { body: '#f1ede2', legs: '#3d3a44', skin: '#7a4a30', cap: true, hold: true, h: 1.75 });
      // the painted board stands on the canopy
      ctx.fillStyle = '#9c2f22'; ctx.fillRect(x - 2.0, y + 3.17, 4.0, 0.58); ctx.fillStyle = '#f2b632'; ctx.fillRect(x - 2.0, y + 3.17, 4.0, 0.05); ctx.fillRect(x - 2.0, y + 3.7, 4.0, 0.05);
      wText(r, x, y + 3.45, 'गुरनाम दा ढाबा', 0.36, '#fff3d6', DEVA); break;
    }
    case 'school': {
      // a government primary school: blue and white, a flag, the salty handpump, kids at the gate
      building(x, 7, 2.8, '#f3eee2', '#2f6fb3', 'flat');
      ctx.fillStyle = '#2f6fb3'; ctx.fillRect(x - 3.5, y + 0.3, 7, 0.6);
      for (const q of [-2.4, -0.8, 0.8, 2.4]) { ctx.fillStyle = '#4a3020'; ctx.fillRect(x + q - 0.35, y + 1.0, 0.7, 1.0); ctx.fillStyle = '#7fb6e0'; ctx.fillRect(x + q - 0.28, y + 1.4, 0.56, 0.5); }
      wText(r, x, y + 2.55, 'प्राथमिक शाला, डोंगरी', 0.34, '#2f6fb3', DEVA);
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(x - 5.2, y, 0.06, 4.4);
      const wv = Math.sin(T * 3) * 0.08; for (const [c, k] of [['#ff9933', 0], ['#ffffff', 1], ['#138808', 2]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 5.14, y + 4.3 - k * 0.22); ctx.lineTo(x - 4.2, y + 4.3 - k * 0.22 + wv); ctx.lineTo(x - 4.2, y + 4.08 - k * 0.22 + wv); ctx.lineTo(x - 5.14, y + 4.08 - k * 0.22); ctx.fill(); }
      ctx.fillStyle = '#5b6168'; ctx.fillRect(x + 4.4, y, 0.14, 0.9); ctx.save(); ctx.translate(x + 4.47, y + 0.85); ctx.rotate(Math.sin(T * 2) * 0.2 - 0.3); ctx.fillRect(0, -0.04, 0.6, 0.07); ctx.restore();
      for (let i = 0; i < 4; i++) figure(ctx, x - 3.9 + i * 0.55, y, { body: i % 2 ? '#f3eee2' : '#7fb6e0', legs: '#2f6fb3', skin: '#8d5a3b', h: 1.0 + (i % 2) * 0.1, wave: i !== 2, t: T + i * 0.7 });
      figure(ctx, x + 3.6, y, { body: '#18a389', legs: '#3d3a44', skin: '#8d5a3b', saree: true, trim: '#f6c12b', h: 1.6 }); break;
    }
    case 'house': {
      // the old house: a narrow two-storey in the bazaar, a family waiting with the last bags
      building(x, 4.4, 4.6, '#f2a7b0', '#8a4b2a');
      for (const q of [-1.2, 1.2]) { ctx.fillStyle = '#4a3020'; ctx.fillRect(x + q - 0.4, y + 2.9, 0.8, 1.0); ctx.fillStyle = '#7fb6e0'; ctx.fillRect(x + q - 0.32, y + 3.0, 0.64, 0.8); }
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 0.5, y + 0.3, 1.0, 1.9); toran(x, y + 2.4, 1.4);
      figure(ctx, x + 2.8, y, { body: '#9b4dca', legs: '#3d3a44', skin: '#8d5a3b', saree: true, trim: '#f6c12b', h: 1.6 });
      figure(ctx, x + 3.5, y, { body: '#2f8fd8', legs: '#3d3a44', skin: '#8d5a3b', h: 1.1, wave: true, t: T });
      ctx.fillStyle = '#c0392b'; ctx.fillRect(x + 2.0, y, 0.45, 0.35); ctx.fillStyle = '#3a6ea5'; ctx.fillRect(x + 4.0, y, 0.5, 0.3); break;
    }
    case 'flat': {
      // the new flat: a four-storey block with balconies, plants, a watchman at the gate
      ctx.fillStyle = '#e9e2cf'; ctx.fillRect(x - 3.2, y + 0.3, 6.4, 8.4);
      for (let f = 0; f < 4; f++) for (let c = 0; c < 3; c++) { const wx = x - 2.4 + c * 2.0, wy = y + 1.0 + f * 2.0;
        ctx.fillStyle = '#7fb6e0'; ctx.fillRect(wx - 0.45, wy, 0.9, 1.0); ctx.fillStyle = '#9aa3a8'; ctx.fillRect(wx - 0.6, wy - 0.1, 1.2, 0.12);
        if ((f + c) % 2) { ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.arc(wx + 0.4, wy + 0.1, 0.16, 0, TAU); ctx.fill(); } }
      ctx.fillStyle = '#8a8f93'; ctx.fillRect(x - 3.3, y + 8.6, 6.6, 0.2);
      figure(ctx, x + 3.8, y, { body: '#5b6168', legs: '#3d3a44', skin: '#7a4a30', cap: true, h: 1.7 }); break;
    }
    case 'pen': {
      // Bhola's yard: a bamboo pen, goats inside, a neem tree, Bhola waving
      ctx.strokeStyle = '#a07a45'; ctx.lineWidth = 0.08; ctx.beginPath();
      for (let q = -4; q <= 0.01; q += 0.5) { ctx.moveTo(x + q, y); ctx.lineTo(x + q, y + 1.1); }
      ctx.moveTo(x - 4.1, y + 0.45); ctx.lineTo(x + 0.1, y + 0.45); ctx.moveTo(x - 4.1, y + 0.95); ctx.lineTo(x + 0.1, y + 0.95); ctx.stroke();
      for (let i = 0; i < 4; i++) goatSide(ctx, x - 3.4 + i * 0.85, y, i, T);
      building(x + 2.6, 3.0, 2.2, '#e9c48f', '#8a4b2a', 'thatch');
      ctx.fillStyle = '#4a3020'; ctx.fillRect(x + 2.2, y + 0.3, 0.8, 1.5);
      figure(ctx, x + 0.9, y, { body: '#f1ede2', legs: '#f1ede2', skin: '#7a4a30', cap: true, wave: true, t: T * 0.4 }); break;
    }
    case 'haat': {
      // the Sunday haat: a cattle-and-goat corner, tarps, buyers looking teeth over
      const tarps = ['#f6c12b', '#2f8fd8', '#e8336b'];
      for (let i = 0; i < 3; i++) { const sx = x - 3.2 + i * 3.0;
        ctx.fillStyle = '#6b4a2e'; ctx.fillRect(sx - 1.2, y, 0.07, 2.1); ctx.fillRect(sx + 1.13, y, 0.07, 2.1);
        ctx.fillStyle = tarps[i]; ctx.beginPath(); ctx.moveTo(sx - 1.4, y + 2.0); ctx.lineTo(sx + 1.4, y + 2.0); ctx.lineTo(sx + 1.1, y + 2.5); ctx.lineTo(sx - 1.1, y + 2.5); ctx.closePath(); ctx.fill();
        goatSide(ctx, sx - 0.4, y, i + 1, T); figure(ctx, sx + 0.5, y, { body: SAREES[i + 2], legs: '#3d3a44', skin: '#8d5a3b', cap: i !== 1, saree: i === 1, h: 1.6, hold: i === 0 }); }
      animal(ctx, x + 6.2, y, '#2e2d31', false, T); break;
    }
    case 'bazaar': {
      // the weekly bazaar: stalls under tarps, heaps of vegetables, a weighing scale
      const tarps = ['#2f8fd8', '#e8336b', '#f6c12b', '#3aa856'];
      for (let i = 0; i < 4; i++) { const sx = x - 5.4 + i * 3.0;
        ctx.fillStyle = '#6b4a2e'; ctx.fillRect(sx - 1.2, y, 0.07, 2.1); ctx.fillRect(sx + 1.13, y, 0.07, 2.1);
        ctx.fillStyle = tarps[i]; ctx.beginPath(); ctx.moveTo(sx - 1.4, y + 2.0); ctx.lineTo(sx + 1.4, y + 2.0); ctx.lineTo(sx + 1.1, y + 2.5); ctx.lineTo(sx - 1.1, y + 2.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a6a44'; ctx.fillRect(sx - 1.1, y + 0.5, 2.2, 0.1);
        const heap = ['#d63a2b', '#3aa856', '#f28c28', '#f6efe2'][i]; ctx.fillStyle = heap;
        for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc(sx - 0.8 + (k % 4) * 0.4 + (k > 3 ? 0.2 : 0), y + 0.7 + (k > 3 ? 0.18 : 0), 0.13, 0, TAU); ctx.fill(); }
        figure(ctx, sx + 0.2, y, { body: SAREES[i + 1], legs: '#3d3a44', skin: '#8d5a3b', saree: i % 2 === 0, cap: i === 1, wave: i === 3, t: T + i, h: 1.55 }); }
      // the weighing scale hangs from a wooden stand, its pans on strings
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x + 5.55, y, 0.08, 1.78); ctx.fillRect(x + 5.55, y + 1.72, 0.9, 0.06);
      ctx.strokeStyle = '#333'; ctx.lineWidth = 0.03; const tilt = Math.sin(T * 1.3) * 0.08; ctx.beginPath(); ctx.moveTo(x + 6.4, y + 1.72); ctx.lineTo(x + 6.4, y + 1.2); ctx.moveTo(x + 6.0, y + 1.2 - tilt); ctx.lineTo(x + 6.8, y + 1.2 + tilt); ctx.stroke();
      ctx.lineWidth = 0.012; ctx.beginPath(); for (const sgn of [-1, 1]) { const bx = x + 6.4 + sgn * 0.4, by = y + 1.2 + sgn * tilt, py = y + 0.9 + sgn * tilt; ctx.moveTo(bx, by); ctx.lineTo(bx - 0.18, py); ctx.moveTo(bx, by); ctx.lineTo(bx + 0.18, py); } ctx.stroke();
      ctx.fillStyle = '#c9a050'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + 6.4 + sgn * 0.4, y + 0.9 + sgn * tilt, 0.2, 0.05, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(x + 5.9, y, 1.0, 0.45); ctx.fillStyle = '#d63a2b'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + 6.05 + k * 0.23, y + 0.55, 0.11, 0, TAU); ctx.fill(); } break;
    }
    case 'bus': busPlace(r, ctx, x, y, T); break;
    case 'mandap': mandapPlace(building, ctx, x, y, T); break;
    default: building(x, 6.4, 3.2, '#d9cfb7', '#8a4b2a');
  }
  // a riddle: whoever is waiting on this bank stands on the verge, toward the water
  if (job.waiting) {
    const bank = { ...(which === 'start' ? job.waiting.from : job.waiting.to) };
    if (which === 'start' && game.state === 'load') for (const it of game.items) if (bank[it.type] > 0) bank[it.type]--;
    if (which === 'start') drawWaiting(ctx, bank, x + 4.0, y, T, 1);
    else drawWaiting(ctx, bank, game.finish.x + game.finish.len + 0.6, y, T, 1);
  }
  r.signText(x, boardY, name, which === 'start' ? '#2d6b45' : '#8f2b1e', 0.34);
  if (which === 'end') {
    const fz = game.finish;
    ctx.fillStyle = 'rgba(244,240,226,0.9)';
    for (const fx of [fz.x, fz.x + fz.len]) { const fy = game.road.heightAt(fx); ctx.fillRect(fx - 0.06, fy - 0.02, 0.12, 0.06); }
    ctx.fillStyle = 'rgba(244,240,226,0.4)';
    for (let q = fz.x; q < fz.x + fz.len; q += 0.8) { const fy = game.road.heightAt(q); ctx.fillRect(q, fy - 0.01, 0.4, 0.03); }
  }
}
