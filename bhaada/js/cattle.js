// Indian cattle in side view, drawn from their anatomy rather than from ovals.
// A desi zebu cow: a hump over the withers, a dewlap hanging from the throat, a long face
// held low, drooping ears and short lyre horns. A water buffalo: flat back, deep barrel,
// heavy head carried level, and horns that curl back and round beside the head.
// Outlines are smooth closed curves through anatomical landmarks; the near legs carry the
// body's shading, the far legs sit in shadow. Origin is the ground under the middle of the
// body, facing +x, units are metres.

function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, f) {
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  const [r, g, b] = rgb(hex); return `rgb(${ch(r)},${ch(g)},${ch(b)})`;
}

// a closed Catmull-Rom curve through the points
function smooth(ctx, p, t = 0.5) {
  const n = p.length; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
    ctx.bezierCurveTo(b[0] + (c[0] - a[0]) * t / 3, b[1] + (c[1] - a[1]) * t / 3, c[0] - (d[0] - b[0]) * t / 3, c[1] - (d[1] - b[1]) * t / 3, c[0], c[1]);
  }
  ctx.closePath();
}

// the lower leg: from the knee or hock down the cannon bone to the fetlock, then pastern and hoof
function shin(ctx, x, y, w, col, hoof, s, hind) {
  const fx = x + s + (hind ? 0.015 : 0.01);
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y + 0.03);
  ctx.quadraticCurveTo(x - w * 0.5, y - 0.04, fx - w * 0.42, y - 0.1);
  ctx.lineTo(fx - w * 0.4, 0.12); ctx.quadraticCurveTo(fx - w * 0.5, 0.07, fx - w * 0.35, 0.06);
  ctx.lineTo(fx + w * 0.5, 0.06); ctx.quadraticCurveTo(fx + w * 0.55, 0.1, fx + w * 0.42, 0.13);
  ctx.lineTo(fx + w * 0.42, y - 0.1);
  ctx.quadraticCurveTo(x + w * 0.5, y - 0.04, x + w * 0.62, y + 0.03);
  ctx.closePath(); ctx.fill();
  // the dewclaw behind the fetlock, and the cloven hoof
  ctx.fillStyle = hoof;
  ctx.beginPath(); ctx.ellipse(fx - w * 0.48, 0.15, w * 0.14, w * 0.2, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(fx - w * 0.42, 0.075); ctx.lineTo(fx + w * 0.5, 0.075); ctx.lineTo(fx + w * 0.78, 0); ctx.lineTo(fx - w * 0.5, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(fx + w * 0.1, 0.07); ctx.lineTo(fx + w * 0.2, 0.005); ctx.stroke();
}

// the far-side legs, whole, under the body
function farLeg(ctx, pts, col) { ctx.fillStyle = col; smooth(ctx, pts, 0.45); ctx.fill(); }

const COW = {
  body: [[-0.74, 1.16], [-0.45, 1.2], [-0.05, 1.17], [0.24, 1.2], [0.36, 1.36], [0.5, 1.39], [0.6, 1.27], [0.7, 1.2], [0.8, 1.12],
    [0.82, 0.94], [0.78, 0.8], [0.72, 0.66], [0.66, 0.56], [0.63, 0.36], [0.53, 0.34], [0.5, 0.56], [0.2, 0.52], [-0.18, 0.53], [-0.4, 0.6],
    [-0.5, 0.52], [-0.6, 0.38], [-0.72, 0.38], [-0.77, 0.62], [-0.8, 0.9], [-0.79, 1.08]],
  frontKnee: [0.58, 0.34], hindHock: [-0.66, 0.38], shinW: 0.085,
  farFront: [[0.42, 0.7], [0.5, 0.66], [0.5, 0.36], [0.47, 0.12], [0.41, 0.12], [0.41, 0.36], [0.38, 0.62]],
  farHind: [[-0.5, 0.8], [-0.4, 0.62], [-0.5, 0.42], [-0.5, 0.12], [-0.56, 0.12], [-0.6, 0.4], [-0.66, 0.66]],
  farFrontShin: [0.455, 0.36], farHindShin: [-0.55, 0.4],
  tail: [-0.77, 1.12], neck: [0.76, 1.06],
  head: [[0.84, 1.18], [0.94, 1.17], [1.04, 1.06], [1.13, 0.92], [1.19, 0.82], [1.17, 0.75], [1.1, 0.74], [1.02, 0.8], [0.92, 0.9], [0.84, 0.98]],
  neckShape: [[0.52, 1.24], [0.74, 1.18], [0.86, 1.14], [0.92, 1.02], [0.9, 0.88], [0.84, 0.78], [0.78, 0.66], [0.72, 0.58], [0.62, 0.62], [0.6, 0.9]],
  muzzle: [[1.11, 0.86], [1.18, 0.86], [1.22, 0.78], [1.17, 0.72], [1.09, 0.74], [1.08, 0.8]],
};
const BUFF = {
  body: [[-0.82, 1.1], [-0.5, 1.16], [-0.1, 1.12], [0.3, 1.14], [0.52, 1.16], [0.7, 1.08], [0.8, 0.98], [0.82, 0.74], [0.76, 0.6],
    [0.68, 0.5], [0.64, 0.32], [0.52, 0.3], [0.5, 0.5], [0.2, 0.42], [-0.2, 0.43], [-0.44, 0.52], [-0.54, 0.46], [-0.62, 0.34], [-0.76, 0.34],
    [-0.82, 0.58], [-0.88, 0.86], [-0.87, 1.02]],
  frontKnee: [0.58, 0.31], hindHock: [-0.69, 0.34], shinW: 0.1,
  farFront: [[0.42, 0.62], [0.52, 0.58], [0.51, 0.32], [0.48, 0.12], [0.41, 0.12], [0.4, 0.33], [0.37, 0.55]],
  farHind: [[-0.54, 0.74], [-0.44, 0.54], [-0.53, 0.38], [-0.52, 0.12], [-0.59, 0.12], [-0.64, 0.36], [-0.72, 0.6]],
  farFrontShin: [0.46, 0.32], farHindShin: [-0.565, 0.36],
  tail: [-0.86, 1.04], neck: [0.74, 0.92],
  head: [[0.84, 1.03], [0.96, 1.0], [1.1, 0.9], [1.22, 0.8], [1.27, 0.71], [1.25, 0.64], [1.16, 0.62], [1.02, 0.66], [0.9, 0.72], [0.82, 0.84]],
  neckShape: [[0.5, 1.12], [0.74, 1.06], [0.88, 1.0], [0.96, 0.86], [0.9, 0.7], [0.74, 0.62], [0.56, 0.7]],
  muzzle: [[1.16, 0.8], [1.24, 0.78], [1.3, 0.7], [1.26, 0.6], [1.14, 0.61], [1.12, 0.7]],
};

export function cattle(ctx, o = {}) {
  const buff = o.kind === 'buffalo', A = buff ? BUFF : COW;
  const coat = o.coat ?? (buff ? '#34333a' : '#ece6d8');
  const t = o.t ?? 0, s = o.step ?? 0, head = o.head ?? 0;
  const far = shade(coat, buff ? -0.4 : -0.22), hoof = buff ? '#17161a' : '#3b342d';
  ctx.save();
  if (o.face === -1) ctx.scale(-1, 1);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // a soft shadow on the ground under it
  const sg = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
  sg.addColorStop(0, 'rgba(0,0,0,0.28)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.scale(1, 0.09); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  // far legs, in shadow
  farLeg(ctx, A.farFront, far); farLeg(ctx, A.farHind, far);
  shin(ctx, A.farFrontShin[0], A.farFrontShin[1], A.shinW * 0.92, far, hoof, -s, false);
  shin(ctx, A.farHindShin[0], A.farHindShin[1], A.shinW * 0.92, far, hoof, s, true);

  // the tail, swinging, with a dark switch at the end
  const sw = Math.sin(t * 1.7) * 0.05 + (o.swish ?? 0), [tx, ty] = A.tail;
  ctx.strokeStyle = shade(coat, -0.12); ctx.lineWidth = 0.035;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.bezierCurveTo(tx - 0.1, ty - 0.05, tx - 0.08 + sw * 0.4, ty - 0.4, tx - 0.04 + sw, 0.36); ctx.stroke();
  ctx.fillStyle = buff ? '#121114' : '#2b2622';
  ctx.beginPath(); ctx.ellipse(tx - 0.04 + sw * 1.05, 0.3, 0.04, 0.1, sw * 1.5, 0, Math.PI * 2); ctx.fill();

  // neck and head first, so the shoulder overlaps where they join
  drawHead(ctx, A, o, buff, coat, head, t);

  // body with near thigh and forearm
  ctx.fillStyle = coat; smooth(ctx, A.body); ctx.fill();
  ctx.save(); smooth(ctx, A.body); ctx.clip();
  // light from above: the back catches it, the belly falls into shade
  const g = ctx.createLinearGradient(0, 1.35, 0, 0.3);
  g.addColorStop(0, buff ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.35)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, buff ? 'rgba(0,0,0,0.35)' : 'rgba(70,55,35,0.28)');
  ctx.fillStyle = g; ctx.fillRect(-1.2, 0, 2.4, 1.6);
  // the round of the shoulder and of the haunch
  const glow = (x, y, r, a) => { const q = ctx.createRadialGradient(x - r * 0.25, y + r * 0.3, r * 0.1, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  glow(0.5, 0.92, 0.3, buff ? 0.1 : 0.28); glow(-0.6, 0.92, 0.32, buff ? 0.1 : 0.28);
  if (!buff) { // the grey that runs over a desi cow's hump and neck
    const q = ctx.createRadialGradient(0.56, 1.2, 0.02, 0.56, 1.12, 0.36); q.addColorStop(0, 'rgba(110,104,98,0.32)'); q.addColorStop(1, 'rgba(110,104,98,0)');
    ctx.fillStyle = q; ctx.fillRect(0.1, 0.7, 0.9, 0.8);
  }
  // muscle lines: the shoulder blade, the fold of the flank, the stifle
  ctx.strokeStyle = buff ? 'rgba(0,0,0,0.3)' : 'rgba(90,70,45,0.2)'; ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.moveTo(0.36, 1.12); ctx.quadraticCurveTo(0.44, 0.86, 0.52, 0.62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.36, 1.02); ctx.quadraticCurveTo(-0.32, 0.8, -0.42, 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.15, 0.56); ctx.quadraticCurveTo(-0.3, 0.72, -0.38, 0.66); ctx.stroke();
  if (buff) { // a few ribs show through a buffalo's thin coat
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 0.02;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0.18 - i * 0.12, 1.0); ctx.quadraticCurveTo(0.12 - i * 0.12, 0.76, 0.18 - i * 0.12, 0.56); ctx.stroke(); }
  }
  ctx.restore();

  // near lower legs
  const legc = shade(coat, buff ? -0.08 : -0.05);
  shin(ctx, A.frontKnee[0], A.frontKnee[1], A.shinW, legc, hoof, s, false);
  shin(ctx, A.hindHock[0], A.hindHock[1], A.shinW, legc, hoof, -s, true);

  // a garland round the neck and a bell on a red cord, for a cow someone looks after
  if (o.garland || o.bell) { ctx.save(); const [nx, ny] = A.neck; ctx.translate(nx, ny); ctx.rotate(head * 0.5); ctx.translate(-nx, -ny); }
  if (o.garland) {
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, x = 0.76 + Math.sin(u * Math.PI) * 0.06 - u * 0.03, y = 1.14 - u * 0.48;
      ctx.fillStyle = i % 2 ? '#ffc93a' : '#f07c16'; ctx.beginPath(); ctx.arc(x, y, 0.036, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,40,0,0.25)'; ctx.beginPath(); ctx.arc(x + 0.01, y - 0.012, 0.016, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (o.bell) {
    const bs = Math.sin(t * 3) * 0.02;
    ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 0.022;
    ctx.beginPath(); ctx.moveTo(0.72, 1.1); ctx.quadraticCurveTo(0.76, 0.84, 0.81 + bs, 0.7); ctx.stroke();
    ctx.fillStyle = '#c99a32'; ctx.beginPath(); ctx.moveTo(0.775 + bs, 0.71); ctx.lineTo(0.845 + bs, 0.71); ctx.lineTo(0.865 + bs, 0.6); ctx.lineTo(0.755 + bs, 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(0.775 + bs, 0.62, 0.02, 0.08);
  }
  if (o.garland || o.bell) ctx.restore();
  ctx.restore();
}

function drawHead(ctx, A, o, buff, coat, head, t) {
  const [nx, ny] = A.neck;
  ctx.save(); ctx.translate(nx, ny); ctx.rotate(head); ctx.translate(-nx, -ny);
  ctx.fillStyle = coat;
  smooth(ctx, A.neckShape, 0.5); ctx.fill();
  smooth(ctx, A.head, 0.5); ctx.fill();
  // shade the underside of the head and the jaw; the muzzle
  ctx.save(); smooth(ctx, A.head, 0.5); ctx.clip();
  const hg = buff ? ctx.createLinearGradient(1.0, 0.95, 0.95, 0.64) : ctx.createLinearGradient(1.05, 1.05, 0.95, 0.8);
  hg.addColorStop(0, buff ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.3)'); hg.addColorStop(1, buff ? 'rgba(0,0,0,0.3)' : 'rgba(80,60,40,0.22)');
  ctx.fillStyle = hg; ctx.fillRect(0.7, 0.5, 0.7, 0.8);
  ctx.fillStyle = buff ? '#151418' : '#3d332c'; smooth(ctx, A.muzzle); ctx.fill();
  ctx.fillStyle = buff ? '#2e2c33' : '#1c1714'; ctx.beginPath(); ctx.ellipse(buff ? 1.23 : 1.16, buff ? 0.72 : 0.8, 0.02, 0.012, 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.ellipse(buff ? 1.21 : 1.15, buff ? 0.76 : 0.83, 0.025, 0.008, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // eye, set at the side, with a dark rim and a catch of light
  const [ex, ey] = buff ? [0.98, 0.9] : [0.99, 1.04];
  ctx.fillStyle = buff ? 'rgba(0,0,0,0.4)' : 'rgba(70,58,48,0.45)'; ctx.beginPath(); ctx.ellipse(ex, ey, 0.04, 0.03, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#120f0d'; ctx.beginPath(); ctx.ellipse(ex, ey, 0.024, 0.019, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(ex + 0.008, ey + 0.007, 0.006, 0, Math.PI * 2); ctx.fill();
  // ear: a desi cow's hangs down beside the face; a buffalo's sticks out under the horn
  const flick = o.perk ? 0.35 : Math.max(0, Math.sin(t * 0.9 + 1.3) - 0.9) * 3;
  ctx.save();
  if (buff) {
    ctx.translate(0.88, 0.94); ctx.rotate(-0.1 - flick * 0.4);
    ctx.fillStyle = shade(coat, -0.15); smooth(ctx, [[0, 0.02], [-0.12, 0.02], [-0.22, -0.04], [-0.12, -0.06], [0, -0.03]], 0.5); ctx.fill();
  } else {
    ctx.translate(0.9, 1.1); ctx.rotate(flick * 0.6);
    ctx.fillStyle = shade(coat, -0.08); smooth(ctx, [[0.02, 0.02], [-0.05, 0.0], [-0.1, -0.12], [-0.06, -0.2], [0.0, -0.12], [0.03, -0.02]], 0.5); ctx.fill();
    ctx.fillStyle = 'rgba(205,150,130,0.45)'; smooth(ctx, [[0.0, -0.01], [-0.05, -0.04], [-0.07, -0.13], [-0.04, -0.16], [-0.01, -0.09]], 0.5); ctx.fill();
  }
  ctx.restore();
  // horns
  if (buff) {
    // curled back and round, ridged
    const horn = [[0.92, 1.0], [0.8, 1.12], [0.62, 1.12], [0.55, 0.98], [0.64, 0.88], [0.75, 0.93], [0.69, 0.99], [0.75, 1.04], [0.86, 0.97]];
    const hg2 = ctx.createLinearGradient(0.92, 1.0, 0.6, 0.9); hg2.addColorStop(0, '#4a4540'); hg2.addColorStop(1, '#8a8176');
    ctx.fillStyle = hg2; smooth(ctx, horn, 0.5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.008; smooth(ctx, horn, 0.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,25,20,0.4)'; ctx.lineWidth = 0.01;
    for (const [x, y, a] of [[0.82, 1.05, 0.3], [0.74, 1.08, 0], [0.66, 1.06, -0.6], [0.61, 0.99, -1.4]]) { ctx.beginPath(); ctx.moveTo(x - Math.sin(a) * 0.03, y - Math.cos(a) * 0.03); ctx.lineTo(x + Math.sin(a) * 0.03, y + Math.cos(a) * 0.03); ctx.stroke(); }
  } else {
    ctx.fillStyle = o.painted ? '#d9662a' : '#c9b99a';
    smooth(ctx, [[0.88, 1.16], [0.86, 1.26], [0.82, 1.34], [0.86, 1.36], [0.93, 1.27], [0.94, 1.16]], 0.4); ctx.fill();
    if (o.painted) { ctx.fillStyle = '#2b82c4'; ctx.beginPath(); ctx.moveTo(0.872, 1.22); ctx.lineTo(0.935, 1.22); ctx.lineTo(0.92, 1.27); ctx.lineTo(0.862, 1.27); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = shade(coat, -0.06); ctx.beginPath(); ctx.ellipse(0.9, 1.16, 0.06, 0.035, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
