// The jammed gully, seen from the chawl's top floor: the lane on a grid, everyone parked in it,
// and the tempo that has to get out to the main road. Drag a piece along the way it can roll
// (a scooter any way); let go, and that owner has shifted: one move.

const ease = (k) => 1 - (1 - k) ** 3;
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// colours of the lane, in the paper-and-ink of the menus but out of doors
const C = {
  ground: '#b7ab93', groundDark: '#a59a82', drain: '#5d5a52', kerb: '#d5cdb9',
  wallTop: '#c9b48e', roof: '#8a5a3c', roofLine: '#6d4630', parapet: '#e3d6b8',
  road: '#4a4a4c', roadLine: '#d8cfb6', ink: '#231a12', shadow: 'rgba(25,18,10,0.28)',
};

// each kind of thing in the lane, drawn from above in its own cells (u, v: 0..len, 0..1)
function body(ctx, x, y, w, h, r, fill, stroke = C.ink) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.2; ctx.strokeStyle = stroke; ctx.stroke();
}

export function drawPiece(ctx, p, x, y, cs, T, ghost = false) {
  const vert = p.dir === 'v', L = (p.len ?? 1) * cs;
  ctx.save();
  ctx.translate(x, y);
  // draw everything as if it points right (front at +x); a vertical piece is turned
  if (vert) { ctx.translate(cs, 0); ctx.rotate(Math.PI / 2); }
  if (p.flip) { ctx.translate(L, cs); ctx.rotate(Math.PI); }
  if (ghost) ctx.globalAlpha = 0.45;
  const m = cs * 0.08, w = L - 2 * m, h = cs - 2 * m;
  ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.roundRect(m + 3, m + 4, w, h, cs * 0.16); ctx.fill();
  // seen from straight above: tyres show past the body's sides, glass is pale blue, the front is at the right
  const X = (f) => m + w * f, Y = (f) => m + h * f, bi = cs * 0.05;
  const tyre = (f, len = cs * 0.3, th = cs * 0.075) => { ctx.fillStyle = '#151515'; for (const yy of [m + bi * 0.2, m + h - bi * 0.2 - th]) { ctx.beginPath(); ctx.roundRect(X(f) - len / 2, yy, len, th, th / 2); ctx.fill(); } };
  const glass = (x0, x1, in0, in1) => { ctx.fillStyle = '#a9c4d6'; ctx.beginPath(); ctx.moveTo(x0, Y(in0)); ctx.lineTo(x1, Y(in1)); ctx.lineTo(x1, Y(1 - in1)); ctx.lineTo(x0, Y(1 - in0)); ctx.closePath(); ctx.fill(); };
  const mirrors = (f, col) => { ctx.fillStyle = col; for (const yy of [m + bi - cs * 0.06, m + h - bi]) { ctx.beginPath(); ctx.roundRect(X(f), yy, cs * 0.07, cs * 0.06, 2); ctx.fill(); } };
  const lamps = (front, rear) => { const r = cs * 0.035; ctx.fillStyle = front; for (const yy of [Y(0.2), Y(0.8)]) { ctx.beginPath(); ctx.arc(m + w - r * 1.6, yy, r, 0, 7); ctx.fill(); } if (rear) { ctx.fillStyle = rear; for (const yy of [Y(0.16), Y(0.84) - r * 1.4]) ctx.fillRect(m + 1, yy, r * 1.2, r * 1.4); } };
  switch (p.kind) {
    case 'tempo': {
      // the open load bed with its yellow sides and the tarpaulin roped over it; the blue cab, rounded at the nose
      tyre(0.2); tyre(0.84);
      const cab0 = X(0.64);
      body(ctx, m, m + bi, cab0 - m - 2, h - 2 * bi, 3, '#e9b632');
      ctx.fillStyle = '#4f6b4a'; ctx.fillRect(m + 5, m + bi + 5, cab0 - m - 12, h - 2 * bi - 10);
      ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 1.5;
      for (let k = 1; k < 4; k++) { const xx = m + (cab0 - m) * k / 4; ctx.beginPath(); ctx.moveTo(xx, m + bi + 3); ctx.lineTo(xx, m + h - bi - 3); ctx.stroke(); }
      mirrors(0.86, '#1d1d1b');
      body(ctx, cab0, m + bi, m + w - cab0, h - 2 * bi, [3, cs * 0.24, cs * 0.24, 3], '#2f63a8');
      ctx.fillStyle = '#3d74bc'; ctx.beginPath(); ctx.roundRect(cab0 + 4, Y(0.2), (m + w - cab0) * 0.5, h * 0.6, 4); ctx.fill();   // the roof
      glass(X(0.83), X(0.9), 0.14, 0.2);
      // a marigold string across the top of the windscreen
      for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#f39a1d' : '#f6c844'; ctx.beginPath(); ctx.arc(X(0.82), Y(0.17 + k * 0.11), cs * 0.025, 0, 7); ctx.fill(); }
      lamps('#f4ecd0');
      break;
    }
    case 'cart': {
      // a thela: plank bed, two big wheels at the sides, handles behind
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(m + w * 0.38, m - 2, cs * 0.4, 6); ctx.fillRect(m + w * 0.38, m + h - 4, cs * 0.4, 6);
      body(ctx, m + w * 0.1, m + 3, w * 0.9, h - 6, 2, '#a7784a');
      ctx.strokeStyle = '#7c5531'; ctx.lineWidth = 1;
      for (let k = 1; k < 6; k++) { const xx = m + w * 0.1 + w * 0.9 * k / 6; ctx.beginPath(); ctx.moveTo(xx, m + 4); ctx.lineTo(xx, m + h - 4); ctx.stroke(); }
      ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(m + w * 0.1, m + h * 0.25); ctx.lineTo(m - 1, m + h * 0.25); ctx.moveTo(m + w * 0.1, m + h * 0.75); ctx.lineTo(m - 1, m + h * 0.75); ctx.stroke();
      if (p.load === 'milk') for (let k = 0; k < 3; k++) { ctx.fillStyle = '#c9ccd0'; ctx.beginPath(); ctx.arc(m + w * (0.32 + k * 0.22), m + h / 2, cs * 0.14, 0, 7); ctx.fill(); ctx.strokeStyle = '#6f7378'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#8f9398'; ctx.beginPath(); ctx.arc(m + w * (0.32 + k * 0.22), m + h / 2, cs * 0.06, 0, 7); ctx.fill(); }
      else for (let k = 0; k < 2; k++) { ctx.fillStyle = '#d8c79c'; ctx.beginPath(); ctx.ellipse(m + w * (0.4 + k * 0.3), m + h / 2, cs * 0.24, cs * 0.17, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#9c8a5e'; ctx.lineWidth = 1; ctx.stroke(); }
      break;
    }
    case 'auto': {
      // a three-wheeler from above is a teardrop: wide at the back over two wheels, narrowing to a nose over one
      tyre(0.2);
      ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.roundRect(X(0.9), Y(0.5) - cs * 0.04, w * 0.12, cs * 0.08, cs * 0.04); ctx.fill();
      ctx.fillStyle = '#2f8a4a'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(X(0.04), m + bi); ctx.lineTo(X(0.6), m + bi); ctx.quadraticCurveTo(X(0.86), m + bi, X(0.97), Y(0.36));
      ctx.quadraticCurveTo(X(1.0), Y(0.5), X(0.97), Y(0.64)); ctx.quadraticCurveTo(X(0.86), m + h - bi, X(0.6), m + h - bi);
      ctx.lineTo(X(0.04), m + h - bi); ctx.quadraticCurveTo(m, m + h - bi, m, Y(0.8)); ctx.lineTo(m, Y(0.2)); ctx.quadraticCurveTo(m, m + bi, X(0.04), m + bi); ctx.closePath(); ctx.fill(); ctx.stroke();
      // the canvas hood over the driver and the bench, black-edged, with its two seams
      body(ctx, X(0.03), Y(0.1), w * 0.64, h * 0.8, [cs * 0.22, cs * 0.12, cs * 0.12, cs * 0.22], '#f2c230', '#1d1d1b');
      ctx.strokeStyle = 'rgba(120,90,10,0.45)'; ctx.lineWidth = 1; for (const f of [0.3, 0.7]) { ctx.beginPath(); ctx.moveTo(X(0.06), Y(0.1 + 0.8 * f)); ctx.lineTo(X(0.64), Y(0.1 + 0.8 * f)); ctx.stroke(); }
      glass(X(0.67), X(0.71), 0.2, 0.26);
      ctx.fillStyle = '#f4ecd0'; ctx.beginPath(); ctx.arc(X(0.95), Y(0.5), cs * 0.04, 0, 7); ctx.fill();   // the headlamp on the nose
      break;
    }
    case 'taxi': {
      // a black-and-yellow taxi: black bonnet and boot, the yellow roof between the windscreen and the rear window
      tyre(0.2); tyre(0.8);
      mirrors(0.66, '#1e1e1f');
      body(ctx, m, m + bi, w, h - 2 * bi, [cs * 0.12, cs * 0.2, cs * 0.2, cs * 0.12], '#1e1e1f');
      ctx.fillStyle = '#2e2e30'; ctx.beginPath(); ctx.roundRect(X(0.2), Y(0.09), w * 0.53, h * 0.82, cs * 0.1); ctx.fill();   // the cabin's sloping sides
      glass(X(0.62), X(0.73), 0.17, 0.11);
      glass(X(0.28), X(0.2), 0.18, 0.13);
      ctx.fillStyle = '#e8c21e'; ctx.beginPath(); ctx.roundRect(X(0.28), Y(0.17), w * 0.34, h * 0.66, cs * 0.06); ctx.fill();
      ctx.strokeStyle = '#3a3a3c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(0.76), Y(0.5)); ctx.lineTo(X(0.97), Y(0.5)); ctx.stroke();   // the bonnet's crease
      lamps('#f4ecd0', '#c62f25');
      break;
    }
    case 'lorry': {
      // a small goods lorry or a water tanker: three axles, a green cab with a roof and mirrors, the load behind
      tyre(0.12); tyre(0.3); tyre(0.86);
      const cab0 = X(0.74);
      if (p.load === 'tank') {
        ctx.fillStyle = '#1f1e1c'; ctx.fillRect(m + 2, Y(0.3), cab0 - m - 4, h * 0.4);   // the chassis under the tank
        const g = ctx.createLinearGradient(0, m + bi, 0, m + h - bi); g.addColorStop(0, '#8e9398'); g.addColorStop(0.45, '#e4e6e8'); g.addColorStop(1, '#7b8085');
        body(ctx, m + 2, m + bi, cab0 - m - 6, h - 2 * bi, h / 2 - bi, g);
        ctx.strokeStyle = 'rgba(40,40,40,0.35)'; ctx.lineWidth = 1.5; for (const f of [0.3, 0.55, 0.8]) { const xx = m + (cab0 - m) * f; ctx.beginPath(); ctx.moveTo(xx, m + bi + 2); ctx.lineTo(xx, m + h - bi - 2); ctx.stroke(); }
        ctx.fillStyle = '#5d6166'; ctx.beginPath(); ctx.arc(m + (cab0 - m) * 0.42, Y(0.5), cs * 0.1, 0, 7); ctx.fill();   // the hatch on top
        ctx.fillStyle = '#2f6fb3'; ctx.fillRect(m + (cab0 - m) * 0.62, Y(0.42), (cab0 - m) * 0.14, h * 0.16);   // the water board's paint
      } else {
        body(ctx, m, m + bi, cab0 - m - 2, h - 2 * bi, 2, '#7a4a26');
        for (let k = 0; k < Math.floor((cab0 - m - 8) / (cs * 0.42)); k++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (k + j) % 2 ? '#b58a52' : '#c79a5e'; ctx.fillRect(m + 5 + k * cs * 0.42, m + bi + 5 + j * (h - 2 * bi - 10) / 2, cs * 0.38, (h - 2 * bi - 12) / 2); }
      }
      mirrors(0.9, '#1d1d1b');
      body(ctx, cab0, m + bi, m + w - cab0, h - 2 * bi, [3, cs * 0.16, cs * 0.16, 3], '#3f7d4f');
      ctx.fillStyle = '#4c9160'; ctx.beginPath(); ctx.roundRect(cab0 + 4, Y(0.18), (m + w - cab0) * 0.52, h * 0.64, 4); ctx.fill();
      glass(X(0.93), X(0.97), 0.13, 0.18);
      lamps('#f4ecd0');
      break;
    }
    case 'bus': {
      // a red BEST bus from above: the long roof with its cream edge and two hatches, the windscreen at the front
      tyre(0.16); tyre(0.8);
      body(ctx, m, m + bi, w, h - 2 * bi, cs * 0.12, '#b8281e');
      ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = Math.max(1.5, cs * 0.05); ctx.beginPath(); ctx.roundRect(m + 4, m + bi + 4, w - 8, h - 2 * bi - 8, cs * 0.08); ctx.stroke();
      ctx.fillStyle = '#8f1e16'; for (const f of [0.3, 0.6]) { ctx.beginPath(); ctx.roundRect(X(f), Y(0.32), w * 0.1, h * 0.36, 3); ctx.fill(); }
      glass(X(0.93), X(0.98), 0.12, 0.16);
      mirrors(0.92, '#1d1d1b');
      break;
    }
    case 'scooter': {
      // a scooter on its stand, long and narrow: the round back over the engine, the seat, the floorboard, the leg shield, the handlebar
      const col = p.colour ?? '#7aa3b8', c = Y(0.5), hw = h * 0.5;
      ctx.fillStyle = '#151515';
      ctx.beginPath(); ctx.roundRect(X(0.02), c - cs * 0.035, w * 0.16, cs * 0.07, cs * 0.035); ctx.fill();
      ctx.beginPath(); ctx.roundRect(X(0.84), c - cs * 0.035, w * 0.16, cs * 0.07, cs * 0.035); ctx.fill();
      ctx.fillStyle = col; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(X(0.3), c, w * 0.22, hw * 0.44, 0, 0, 7); ctx.fill(); ctx.stroke();   // the back
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(X(0.48), c - hw * 0.22, w * 0.24, hw * 0.44);   // the floorboard
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X(0.7), c - hw * 0.3); ctx.quadraticCurveTo(X(0.82), c - hw * 0.34, X(0.82), c); ctx.quadraticCurveTo(X(0.82), c + hw * 0.34, X(0.7), c + hw * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();   // the leg shield
      ctx.fillStyle = '#3b2a20'; ctx.beginPath(); ctx.roundRect(X(0.14), c - hw * 0.2, w * 0.32, hw * 0.4, hw * 0.18); ctx.fill();   // the seat
      ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = cs * 0.035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(0.8), c - hw * 0.62); ctx.lineTo(X(0.8), c + hw * 0.62); ctx.stroke();
      ctx.fillStyle = '#c8ccd0'; for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.arc(X(0.76), c + s2 * hw * 0.72, cs * 0.04, 0, 7); ctx.fill(); }   // the mirrors
      ctx.fillStyle = '#f4ecd0'; ctx.beginPath(); ctx.arc(X(0.86), c, cs * 0.04, 0, 7); ctx.fill();   // the headlamp
      break;
    }
  }
  ctx.restore();
}

// Gauri, the lane's cow, from above: white back, the hump, horns forward, a tail behind
export function drawCow(ctx, x, y, cs, face, T) {
  ctx.save(); ctx.translate(x + cs / 2, y + cs / 2); ctx.rotate(face);
  const s = cs / 60;
  ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.ellipse(3, 4, 26 * s, 14 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#efeae0'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(-2 * s, 0, 22 * s, 13 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9d0c0'; ctx.beginPath(); ctx.ellipse(8 * s, 0, 7 * s, 8 * s, 0, 0, 7); ctx.fill();   // the hump
  ctx.fillStyle = '#e8e2d6'; ctx.beginPath(); ctx.ellipse(24 * s, 0, 8 * s, 6 * s, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#6b5a3e'; ctx.lineWidth = 2.2 * s;
  ctx.beginPath(); ctx.moveTo(26 * s, -4 * s); ctx.quadraticCurveTo(30 * s, -11 * s, 25 * s, -14 * s); ctx.moveTo(26 * s, 4 * s); ctx.quadraticCurveTo(30 * s, 11 * s, 25 * s, 14 * s); ctx.stroke();
  const sw = Math.sin(T * 2.2) * 4 * s;
  ctx.strokeStyle = '#8f8676'; ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(-23 * s, 0); ctx.quadraticCurveTo(-30 * s, sw, -33 * s, sw * 1.6); ctx.stroke();
  ctx.restore();
}

// the fixed things in the lane: chawl steps, a hand pump, a paan stall, a drain cover that is up
function drawWall(ctx, kind, x, y, cs) {
  ctx.save(); ctx.translate(x, y);
  const m = cs * 0.06;
  if (kind === 'steps') {
    for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#bdb3a0' : '#cfc6b3'; ctx.fillRect(m, m + k * (cs - 2 * m) / 4, cs - 2 * m, (cs - 2 * m) / 4); }
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(m, m, cs - 2 * m, cs - 2 * m);
  } else if (kind === 'pump') {
    ctx.fillStyle = '#9c968a'; ctx.beginPath(); ctx.arc(cs / 2, cs / 2, cs * 0.36, 0, 7); ctx.fill();
    ctx.fillStyle = '#3c5a6e'; ctx.beginPath(); ctx.arc(cs / 2, cs / 2, cs * 0.13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a3c48'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cs / 2, cs / 2); ctx.lineTo(cs * 0.86, cs * 0.3); ctx.stroke();
    ctx.fillStyle = '#7d8e96'; ctx.beginPath(); ctx.ellipse(cs * 0.3, cs * 0.72, cs * 0.12, cs * 0.06, 0.3, 0, 7); ctx.fill();   // a puddle by the spout
  } else if (kind === 'stall') {
    ctx.fillStyle = C.shadow; ctx.fillRect(m + 3, m + 4, cs - 2 * m, cs - 2 * m);
    ctx.fillStyle = '#8b9aa0'; ctx.fillRect(m, m, cs - 2 * m, cs - 2 * m);
    ctx.strokeStyle = '#6c7a80'; ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(m, m + k * (cs - 2 * m) / 6); ctx.lineTo(cs - m, m + k * (cs - 2 * m) / 6); ctx.stroke(); }
    ctx.strokeStyle = C.ink; ctx.strokeRect(m, m, cs - 2 * m, cs - 2 * m);
    ctx.fillStyle = '#3f7d4f'; ctx.beginPath(); ctx.arc(cs * 0.7, cs * 0.72, cs * 0.08, 0, 7); ctx.fill();   // a betel leaf basket peeking out
  } else if (kind === 'drain') {
    ctx.fillStyle = '#3a3833'; ctx.fillRect(m, m, cs - 2 * m, cs - 2 * m);
    ctx.fillStyle = '#6e6a60'; ctx.save(); ctx.translate(cs * 0.75, cs * 0.3); ctx.rotate(0.5); ctx.fillRect(-cs * 0.3, -cs * 0.08, cs * 0.6, cs * 0.16); ctx.restore();   // the cover, lifted and leaning
    ctx.strokeStyle = '#c54a2a'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(m + 2, m + 2, cs - 2 * m - 4, cs - 2 * m - 4); ctx.setLineDash([]);
  } else if (kind === 'tulsi') {
    ctx.fillStyle = '#c3a37a'; ctx.fillRect(m + cs * 0.12, m + cs * 0.12, cs * 0.64, cs * 0.64);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(m + cs * 0.12, m + cs * 0.12, cs * 0.64, cs * 0.64);
    for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#4e7d3e' : '#3c6a30'; ctx.beginPath(); ctx.arc(cs / 2 + Math.cos(k) * cs * 0.13, cs / 2 + Math.sin(k * 1.7) * cs * 0.13, cs * 0.09, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

export class GullyView {
  constructor(canvas, run, opts = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.run = run; this.G = run.G;
    this.opts = opts;   // onMove(text), onOut(), onHintText(text), sound(e)
    this.T = 0; this.idle = 0;
    this.vis = run.s.pieces.map((p) => ({ x: p.x, y: p.y }));
    this.cowVis = this.cowCellVis();
    this.cowFace = 0;
    this.drag = null; this.sel = -1;
    this.hintMove = null; this.leaving = 0;
    this.demo = opts.demo ? { t: 0, move: this.G.solve(run.s)?.path.find((m) => m.i > 0) } : null;
    this.traffic = Array.from({ length: 4 }, (_, k) => ({ y: hash(k + 3) * 8, kind: k % 3, sp: 1.2 + hash(k) * 1.4 }));
    this.bind();
  }

  cowCellVis() { const c = this.G.cowCell(this.run.s); return c ? { x: c[0], y: c[1] } : null; }

  layout() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.dpr = dpr;
    // the lane, with a row of chawl above and below and the main road to the right
    const gw = this.G.W + 2.6, gh = this.G.H + 2.4;
    this.cs = Math.floor(Math.min(r.width / gw, r.height / gh));
    this.ox = Math.round((r.width - this.G.W * this.cs) / 2 - this.cs * 0.6);
    this.oy = Math.round((r.height - this.G.H * this.cs) / 2);
  }

  cellAt(px, py) { return [(px - this.ox) / this.cs, (py - this.oy) / this.cs]; }

  pieceAt(cx, cy) {
    const s = this.run.s;
    for (let i = s.pieces.length - 1; i >= 0; i--) {
      const p = s.pieces[i], v = this.vis[i], w = p.dir === 'v' ? 1 : p.len ?? 1, h = p.dir === 'v' ? p.len ?? 1 : 1;
      if (cx >= v.x && cx < v.x + w && cy >= v.y && cy < v.y + h) return i;
    }
    return -1;
  }

  bind() {
    const cv = this.cv;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return this.cellAt(e.clientX - r.left, e.clientY - r.top); };
    cv.onpointerdown = (e) => {
      if (this.leaving) return;
      const [cx, cy] = pos(e), i = this.pieceAt(cx, cy);
      this.demo = null;
      if (i < 0) { this.sel = -1; return; }
      const p = this.run.s.pieces[i];
      cv.setPointerCapture(e.pointerId);
      this.sel = i;
      this.drag = { i, sx: cx, sy: cy, x0: p.x, y0: p.y, axis: p.dir === 'free' ? null : p.dir, reach: this.G.reach(this.run.s, i), tx: p.x, ty: p.y };
    };
    cv.onpointermove = (e) => {
      const d = this.drag; if (!d) return;
      const [cx, cy] = pos(e); let dx = cx - d.sx, dy = cy - d.sy;
      if (!d.axis) { if (Math.hypot(dx, dy) < 0.3) return; d.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
      if (d.axis === 'h') dy = 0; else dx = 0;
      // slide only as far as the lane lets it: along the run of free cells from where it is
      const line = d.reach.filter((r) => d.axis === 'h' ? r.y === d.y0 : r.x === d.x0).map((r) => d.axis === 'h' ? r.x : r.y);
      const at = d.axis === 'h' ? d.x0 : d.y0, lo = Math.min(at, ...line), hi = Math.max(at, ...line);
      const want = Math.max(lo, Math.min(hi, at + (d.axis === 'h' ? dx : dy)));
      const v = this.vis[d.i];
      if (d.axis === 'h') { v.x = want; v.y = d.y0; } else { v.y = want; v.x = d.x0; }
      const t = Math.round(want);
      d.tx = d.axis === 'h' ? t : d.x0; d.ty = d.axis === 'h' ? d.y0 : t;
    };
    const up = () => {
      const d = this.drag; if (!d) return;
      this.drag = null;
      if ((d.tx !== d.x0 || d.ty !== d.y0) && d.reach.some((r) => r.x === d.tx && r.y === d.ty)) this.commit(d.i, d.tx, d.ty);
    };
    cv.onpointerup = up; cv.onpointercancel = up;
  }

  // keyboard: a selected piece moves a cell per press; presses in a row on one piece are one move
  key(code) {
    if (this.leaving) return false;
    const s = this.run.s;
    if (code === 'Tab') { this.sel = (this.sel + 1) % s.pieces.length; this.demo = null; return true; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
    if (!dir || this.sel < 0) return false;
    const i = this.sel, p = s.pieces[i];
    if ((p.dir === 'h' && dir[1]) || (p.dir === 'v' && dir[0])) return true;
    const last = this.lastKey;
    if (last && last.i === i && last.n === this.run.moves && this.run.hist.length) {
      // still the same request: work it out from before the first press
      const before = this.run.hist[this.run.hist.length - 1], bp = before.pieces[i];
      const tx = p.x + dir[0], ty = p.y + dir[1];
      if ((tx !== bp.x || ty !== bp.y) && this.G.reach(before, i).some((r) => r.x === tx && r.y === ty)) {
        this.run.undo(); this.run.undos--; this.commit(i, tx, ty, true); return true;
      }
    }
    const tx = p.x + dir[0], ty = p.y + dir[1];
    if (this.G.reach(s, i).some((r) => r.x === tx && r.y === ty)) this.commit(i, tx, ty, true);
    return true;
  }

  commit(i, x, y, byKey = false) {
    const out = this.run.move(i, x, y);
    this.lastKey = byKey ? { i, n: this.run.moves } : null;
    this.idle = 0; this.hintMove = null;
    this.opts.onMove?.(i);
    if (out) this.leaving = 0.001;
  }

  wait() { if (this.leaving || !this.run.s.cow) return; this.run.move(-1, 0, 0); this.lastKey = null; this.idle = 0; this.hintMove = null; this.opts.onMove?.(-1); }
  undo() { if (this.leaving) return; if (this.run.undo()) { this.lastKey = null; this.opts.onMove?.(null); } }
  restart() { if (this.leaving) return; this.run.restart(); this.lastKey = null; this.opts.onMove?.(null); }
  showHint() { this.hintMove = this.run.hint(); this.idle = -1e9; return this.hintMove; }

  tick(dt) {
    this.T += dt; this.idle += dt;
    const s = this.run.s, k = 1 - Math.exp(-dt * 16);
    s.pieces.forEach((p, i) => {
      if (this.drag?.i === i) return;
      const v = this.vis[i]; v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * k;
    });
    const c = this.G.cowCell(s);
    if (c && this.cowVis) {
      const dx = c[0] - this.cowVis.x, dy = c[1] - this.cowVis.y;
      if (Math.hypot(dx, dy) > 0.02) this.cowFace = Math.atan2(dy, dx);
      const kc = 1 - Math.exp(-dt * 5); this.cowVis.x += dx * kc; this.cowVis.y += dy * kc;
    }
    if (this.idle > 40 && !this.hintMove) this.opts.onStall?.();
    if (this.leaving) {
      this.leaving += dt;
      const ti = s.pieces.findIndex((p) => p.kind === 'tempo');
      this.vis[ti].x = this.G.W + ease(Math.min(1, this.leaving / 1.2)) * 3;
      if (this.leaving > 1.4 && !this.done) { this.done = true; this.opts.onOut?.(); }
    }
    if (this.demo) { this.demo.t += dt; if (this.demo.t > 7.5) this.demo = null; }
    this.draw();
  }

  draw() {
    this.layout();
    const { ctx, cs, ox, oy, G } = this, s = this.run.s, T = this.T;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const r = this.cv.getBoundingClientRect();
    ctx.fillStyle = '#a89c84'; ctx.fillRect(0, 0, r.width, r.height);
    const lw = G.W * cs, lh = G.H * cs, ex = ox + lw;
    // the main road at the lane mouth, running up and down the screen, with traffic going by
    const rx = ex, rw = Math.max(cs * 1.8, r.width - ex);
    ctx.fillStyle = C.road; ctx.fillRect(rx, 0, rw, r.height);
    ctx.strokeStyle = C.roadLine; ctx.lineWidth = 2; ctx.setLineDash([cs * 0.4, cs * 0.35]);
    ctx.beginPath(); ctx.moveTo(rx + cs * 1.45, 0); ctx.lineTo(rx + cs * 1.45, r.height); ctx.stroke(); ctx.setLineDash([]);
    for (const t of this.traffic) {
      const yy = ((t.y + T * t.sp) % 10) / 10 * (r.height + cs * 2) - cs;
      ctx.save(); ctx.translate(rx + cs * 2.05, yy); ctx.rotate(Math.PI / 2);
      // the same vehicles as in the lane, seen from above and driving down the screen: a BEST bus, a taxi, an auto
      const q = [{ kind: 'bus', len: 2.6 }, { kind: 'taxi', len: 1.5 }, { kind: 'auto', len: 1.2 }][t.kind];
      drawPiece(ctx, { ...q, dir: 'h' }, -q.len * cs * 0.62 / 2, -cs * 0.62 / 2, cs * 0.62, T);
      ctx.restore();
    }
    // the lane floor: worn pavers, a drain line along one side
    ctx.fillStyle = C.ground; ctx.fillRect(ox, oy, lw, lh);
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (hash(x * 7.1 + y * 3.3) > 0.62) { ctx.fillStyle = C.groundDark; ctx.fillRect(ox + x * cs + cs * 0.15, oy + y * cs + cs * hash(x + y * 9) * 0.6, cs * 0.5, cs * 0.18); }
    ctx.fillStyle = C.drain; ctx.fillRect(ox, oy + lh - 4, lw, 4);
    // the lane mouth, open on the exit row only; the chawl walls close the rest of the right side
    ctx.fillStyle = C.kerb; ctx.fillRect(ex - 3, oy, 3, lh);
    ctx.fillStyle = C.ground; ctx.fillRect(ex - 3, oy + G.exitY * cs, cs * 0.5, cs);
    ctx.fillStyle = '#d6b23a'; ctx.beginPath(); ctx.moveTo(ex + 6, oy + G.exitY * cs + cs * 0.3); ctx.lineTo(ex + 6 + cs * 0.3, oy + G.exitY * cs + cs * 0.5); ctx.lineTo(ex + 6, oy + G.exitY * cs + cs * 0.7); ctx.closePath(); ctx.fill();
    // the chawls above and below: roofs of Mangalore tile, a balcony rail, washing on the line
    const roofs = (y0, h, flip) => {
      for (let k = 0; k < Math.ceil(ex / (cs * 2.2)) + 1; k++) {
        const x0 = ox + lw - (k + 1) * cs * 2.2;
        ctx.fillStyle = k % 2 ? C.roof : '#9a6545'; ctx.fillRect(x0, y0, cs * 2.2 - 2, h);
        ctx.strokeStyle = C.roofLine; ctx.lineWidth = 1;
        for (let j = 1; j < 6; j++) { const yy = y0 + h * j / 6; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + cs * 2.2 - 2, yy); ctx.stroke(); }
      }
      const ry = flip ? y0 : y0 + h - cs * 0.22;
      ctx.fillStyle = C.parapet; ctx.fillRect(0, ry, ex, cs * 0.22);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, flip ? ry + cs * 0.22 : ry); ctx.lineTo(ex, flip ? ry + cs * 0.22 : ry); ctx.stroke();
      // washing hung out over the lane, pegged on a line from the balcony
      const ly = flip ? y0 - cs * 0.18 : y0 + h + cs * 0.18;
      ctx.strokeStyle = 'rgba(35,26,18,0.5)'; ctx.beginPath(); ctx.moveTo(ox, ly); ctx.lineTo(ex - cs * 0.4, ly); ctx.stroke();
      for (let k = 0; k < G.W * 2; k++) if (hash(k * 3.7 + (flip ? 1 : 0)) > 0.5) { ctx.fillStyle = ['#c0392b', '#2f63a8', '#e9b632', '#f1e8d4', '#6b8e4e'][k % 5]; ctx.fillRect(ox + k * cs * 0.5, ly, cs * 0.3, cs * 0.22); }
    };
    // the gully is a dead end: the back of another chawl closes it on the left
    ctx.fillStyle = '#9a6545'; ctx.fillRect(0, oy, ox, lh);
    ctx.strokeStyle = C.roofLine; ctx.lineWidth = 1;
    for (let k = 1; k < 8; k++) { const xx = ox - k * cs * 0.24; if (xx < 0) break; ctx.beginPath(); ctx.moveTo(xx, oy); ctx.lineTo(xx, oy + lh); ctx.stroke(); }
    ctx.fillStyle = C.parapet; ctx.fillRect(ox - cs * 0.22, oy, cs * 0.22, lh);
    ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy + lh); ctx.stroke();
    roofs(oy - cs * 1.4, cs * 1.4, false);
    roofs(oy + lh, Math.max(cs * 1.4, r.height - oy - lh), true);
    // the fixed things
    for (const w of G.L.walls) drawWall(ctx, w[2] ?? 'steps', ox + w[0] * cs, oy + w[1] * cs, cs);
    // the cow's beat, faintly worn into the lane, and the cow
    if (G.L.cow && this.cowVis) {
      ctx.strokeStyle = 'rgba(120,98,64,0.35)'; ctx.lineWidth = cs * 0.12; ctx.setLineDash([2, cs * 0.18]); ctx.lineCap = 'round';
      ctx.beginPath(); G.L.cow.beat.forEach(([x, y], k) => { const px = ox + (x + 0.5) * cs, py = oy + (y + 0.5) * cs; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
    }
    // the hint: where the next move goes, dashed in ballpoint blue
    if (this.hintMove && this.hintMove.i >= 0) {
      const p = s.pieces[this.hintMove.i], w = (p.dir === 'v' ? 1 : p.len ?? 1) * cs, h = (p.dir === 'v' ? p.len ?? 1 : 1) * cs;
      ctx.strokeStyle = '#27497a'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
      ctx.strokeRect(ox + this.hintMove.x * cs + 3, oy + this.hintMove.y * cs + 3, w - 6, h - 6); ctx.setLineDash([]);
    }
    s.pieces.forEach((p, i) => {
      const v = this.vis[i];
      drawPiece(ctx, p, ox + v.x * cs, oy + v.y * cs, cs, T);
      if (i === this.sel && !this.leaving) {
        const w = (p.dir === 'v' ? 1 : p.len ?? 1) * cs, h = (p.dir === 'v' ? p.len ?? 1 : 1) * cs;
        ctx.strokeStyle = '#a3291e'; ctx.lineWidth = 2; ctx.strokeRect(ox + v.x * cs + 1, oy + v.y * cs + 1, w - 2, h - 2);
      }
      if (this.hintMove?.i === i) { const w = (p.dir === 'v' ? 1 : p.len ?? 1) * cs, h = (p.dir === 'v' ? p.len ?? 1 : 1) * cs; ctx.strokeStyle = '#27497a'; ctx.lineWidth = 2.5; ctx.strokeRect(ox + v.x * cs + 1, oy + v.y * cs + 1, w - 2, h - 2); }
    });
    if (this.cowVis) drawCow(ctx, ox + this.cowVis.x * cs, oy + this.cowVis.y * cs, cs, this.cowFace, T);
    // the first time: a hand shows one piece being slid out of the way, and puts it back
    if (this.demo?.move) {
      const m = this.demo.move, p = s.pieces[m.i], ph = this.demo.t % 3.6, k = ph < 0.5 ? 0 : ph < 1.7 ? ease((ph - 0.5) / 1.2) : ph < 2.4 ? 1 : 0;
      if (ph < 2.6) {
        const gx = p.x + (m.x - p.x) * k, gy = p.y + (m.y - p.y) * k;
        drawPiece(ctx, p, ox + gx * cs, oy + gy * cs, cs, T, true);
        const hx = ox + (gx + (p.dir === 'v' ? 0.5 : (p.len ?? 1) / 2)) * cs, hy = oy + (gy + (p.dir === 'v' ? (p.len ?? 1) / 2 : 0.5)) * cs;
        ctx.fillStyle = '#f1e8d4'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(hx + 6, hy + 10, 9, 12, -0.3, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(hx - 1, hy - 8, 6, 16, 3); ctx.fill(); ctx.stroke();
      }
    }
  }
}
