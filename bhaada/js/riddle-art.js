// Art for the Paheli riddles: Moti the dog, a bundle of chara, wedding guests on their trunks,
// the broken-down bus and the wedding hall. Units are metres, y up. Everything stands on,
// sits on or hangs from something.
import { figure, hash, shade, goatSide } from './scenery.js';

const TAU = Math.PI * 2;

// guests: the safa colour says the side. Kesariya for the groom's, gulabi for the bride's,
// as families do at a Rajasthani wedding so nobody is introduced twice
const SIDE = {
  G: { safa: '#f08a1c', dot: '#c62f22', saree: '#e0702a', trunk: '#5d7a8f' },
  B: { safa: '#e8508a', dot: '#fff3f7', saree: '#c2185b', trunk: '#7b5a8f' },
  // a wedding band in its uniform: red coat, a gold-banded cap
  band: { safa: '#a8201f', dot: '#e9c45a', saree: '#a8201f', trunk: '#3d3a44' },
};
const KURTA = ['#f3ead6', '#f6f3ec', '#7a2233', '#e9d9a6', '#2f5d7c'];
const SKIN = ['#8d5a3b', '#7a4a30', '#a06a45', '#6e4229'];
const look = (side, k) => side === 'band' ? { ...SIDE.band, kurta: '#b3242a', skin: SKIN[k % SKIN.length], woman: false, mous: k % 2 === 0 }
  : ({ ...SIDE[side], kurta: KURTA[(k * 3 + (side === 'B' ? 1 : 0)) % KURTA.length], skin: SKIN[k % SKIN.length], woman: k % 3 === 2, mous: k % 2 === 0 });

// the turban: a wrapped crown and the long tail (turra) down the back, swaying
function safa(ctx, hx, hy, hr, L, t, k) {
  const sway = Math.sin(t * 1.7 + k) * hr * 0.25;
  ctx.fillStyle = shade(L.safa, -0.12);
  ctx.beginPath(); ctx.moveTo(hx - hr * 0.95, hy + hr * 0.5); ctx.quadraticCurveTo(hx - hr * 1.6 + sway, hy - hr * 1.4, hx - hr * 1.5 + sway * 1.6, hy - hr * 3.4);
  ctx.lineTo(hx - hr * 1.0 + sway * 1.6, hy - hr * 3.3); ctx.quadraticCurveTo(hx - hr * 1.0 + sway, hy - hr * 1.2, hx - hr * 0.5, hy + hr * 0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = L.safa;
  ctx.beginPath(); ctx.ellipse(hx - hr * 0.1, hy + hr * 0.7, hr * 1.25, hr * 0.78, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx - hr * 0.25, hy + hr * 1.15, hr * 0.95, hr * 0.5, -0.15, 0, TAU); ctx.fill();
  // the folds of the wrap, and the bandhani dots
  ctx.strokeStyle = shade(L.safa, -0.25); ctx.lineWidth = hr * 0.12; ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.moveTo(hx - hr * 1.15, hy + hr * (0.35 + i * 0.32)); ctx.quadraticCurveTo(hx, hy + hr * (0.75 + i * 0.3), hx + hr * 1.1, hy + hr * (0.55 + i * 0.3)); }
  ctx.stroke();
  ctx.fillStyle = L.dot;
  for (let i = 0; i < 7; i++) ctx.fillRect(hx - hr * 0.9 + hash(i + k * 7) * hr * 1.8, hy + hr * (0.3 + hash(i * 3 + k) * 1.1), hr * 0.12, hr * 0.12);
  // a small brooch at the front
  ctx.fillStyle = '#e9c45a'; ctx.beginPath(); ctx.arc(hx + hr * 0.85, hy + hr * 0.95, hr * 0.17, 0, TAU); ctx.fill();
}

// the end of the saree drawn over the head, falling down the back
function pallu(ctx, hx, hy, hr, L, backY) {
  ctx.fillStyle = L.saree;
  ctx.beginPath(); ctx.moveTo(hx + hr * 0.75, hy + hr * 0.45);
  ctx.quadraticCurveTo(hx + hr * 0.2, hy + hr * 1.55, hx - hr * 0.8, hy + hr * 1.0);
  ctx.quadraticCurveTo(hx - hr * 1.6, hy - hr * 0.2, hx - hr * 1.5, backY);
  ctx.lineTo(hx - hr * 0.7, backY); ctx.quadraticCurveTo(hx - hr * 0.9, hy - hr * 0.5, hx - hr * 0.6, hy + hr * 0.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e9c45a'; ctx.lineWidth = hr * 0.14; ctx.beginPath();
  ctx.moveTo(hx + hr * 0.75, hy + hr * 0.45); ctx.quadraticCurveTo(hx + hr * 0.2, hy + hr * 1.55, hx - hr * 0.8, hy + hr * 1.0); ctx.stroke();
}

// --------------------------------------------------------------------------- on the tempo
// A guest sits on their own steel trunk, feet on the bed, hand on the knee.
export function seatedGuest(ctx, side, k, t) {
  const L = look(side, k), breathe = Math.sin(t * 2.1 + k) * 0.004;
  // the trunk: painted steel, a brass hasp, a flower painted on the side
  ctx.fillStyle = L.trunk; ctx.beginPath(); ctx.roundRect(-0.23, -0.43, 0.42, 0.25, 0.025); ctx.fill();
  ctx.fillStyle = shade(L.trunk, -0.28); ctx.fillRect(-0.23, -0.23, 0.42, 0.025); ctx.fillRect(-0.23, -0.43, 0.42, 0.02);
  ctx.fillStyle = '#d4a72c'; ctx.fillRect(-0.045, -0.29, 0.05, 0.065);
  ctx.fillStyle = '#f4d35e'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.beginPath(); ctx.arc(-0.14 + Math.cos(a) * 0.022, -0.33 + Math.sin(a) * 0.022, 0.014, 0, TAU); ctx.fill(); }
  // legs: thigh along the trunk top, shin down to the bed
  const hipX = -0.07, hipY = -0.15, kneeX = 0.15, kneeY = -0.14, footX = 0.18, footY = -0.41;
  ctx.lineCap = 'round';
  ctx.strokeStyle = L.woman ? L.saree : '#efe9dc'; ctx.lineWidth = L.woman ? 0.11 : 0.075;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
  ctx.fillStyle = '#3b2a1e'; ctx.beginPath(); ctx.ellipse(footX + 0.035, -0.415, 0.055, 0.02, 0, 0, TAU); ctx.fill();   // jutti
  // torso
  const sh = 0.17 + breathe;
  ctx.fillStyle = L.woman ? L.saree : L.kurta;
  ctx.beginPath(); ctx.moveTo(-0.15, -0.17); ctx.lineTo(0.05, -0.17); ctx.lineTo(0.045, sh - 0.02); ctx.quadraticCurveTo(0.03, sh + 0.02, -0.02, sh + 0.02);
  ctx.lineTo(-0.09, sh + 0.02); ctx.quadraticCurveTo(-0.13, sh + 0.01, -0.13, sh - 0.04); ctx.closePath(); ctx.fill();
  if (!L.woman) { ctx.strokeStyle = shade(L.kurta, -0.2); ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(0.02, sh); ctx.lineTo(0.02, sh - 0.12); ctx.stroke(); }
  // arm to the knee
  ctx.strokeStyle = L.woman ? shade(L.saree, -0.1) : shade(L.kurta, -0.08); ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.moveTo(-0.02, sh - 0.03); ctx.lineTo(0.05, -0.02); ctx.lineTo(0.12, -0.1); ctx.stroke();
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0.13, -0.11, 0.022, 0, TAU); ctx.fill();
  // neck and head
  const hx = -0.03, hy = sh + 0.1, hr = 0.072;
  ctx.fillStyle = L.skin; ctx.fillRect(hx - 0.025, sh - 0.01, 0.05, 0.05);
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + hr * 0.9, hy + hr * 0.1); ctx.lineTo(hx + hr * 1.25, hy - hr * 0.2); ctx.lineTo(hx + hr * 0.85, hy - hr * 0.3); ctx.fill();   // the nose
  ctx.fillStyle = '#1b1512'; ctx.beginPath(); ctx.arc(hx + hr * 0.5, hy + hr * 0.15, hr * 0.12, 0, TAU); ctx.fill();
  if (L.woman) {
    ctx.fillStyle = '#c62f22'; ctx.beginPath(); ctx.arc(hx + hr * 0.75, hy + hr * 0.45, hr * 0.12, 0, TAU); ctx.fill();   // bindi
    pallu(ctx, hx, hy, hr, L, -0.05);
  } else {
    if (L.mous) { ctx.strokeStyle = '#1b1512'; ctx.lineWidth = hr * 0.22; ctx.beginPath(); ctx.moveTo(hx + hr * 0.4, hy - hr * 0.45); ctx.quadraticCurveTo(hx + hr * 0.85, hy - hr * 0.3, hx + hr * 1.05, hy - hr * 0.6); ctx.stroke(); }
    safa(ctx, hx, hy, hr, L, t, k);
  }
}

// Moti sits up on the bed, tail curled over his back. Scared, the ears go flat and the tail tucks.
export function dogItem(ctx, t, fear, moving) {
  const coat = '#c08a52', dark = '#8e5f33', light = '#ecd3a8', pant = moving ? Math.sin(t * 9) * 0.006 : 0, scared = fear > 0.6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = coat; ctx.lineWidth = 0.05; ctx.beginPath();
  if (scared) { ctx.moveTo(-0.2, -0.13); ctx.quadraticCurveTo(-0.27, -0.22, -0.1, -0.23); }
  else { ctx.moveTo(-0.21, -0.06); ctx.quadraticCurveTo(-0.36, 0.11, -0.24, 0.14); ctx.quadraticCurveTo(-0.17, 0.15, -0.18, 0.09); }
  ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(-0.12, -0.12, 0.13, 0.12, 0, 0, TAU); ctx.fill();   // the haunch he sits on
  ctx.beginPath(); ctx.moveTo(-0.22, -0.19); ctx.quadraticCurveTo(-0.21, 0.04, -0.02, 0.1); ctx.lineTo(0.12, 0.21);
  ctx.quadraticCurveTo(0.21, 0.09, 0.16, -0.05); ctx.lineTo(0.13, -0.19); ctx.closePath(); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0.13, 0.03, 0.04, 0.09, -0.25, 0, TAU); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 0.042; ctx.beginPath(); ctx.moveTo(0.05, -0.05); ctx.lineTo(0.06, -0.24); ctx.stroke();
  ctx.strokeStyle = coat; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.12, -0.04); ctx.lineTo(0.13, -0.24); ctx.stroke();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0.15, -0.243, 0.036, 0.013, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0.075, -0.243, 0.033, 0.012, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(-0.03, -0.238, 0.06, 0.014, 0, 0, TAU); ctx.fill();
  // head
  ctx.save(); ctx.translate(0.16, 0.25 + pant); ctx.rotate(scared ? -0.25 : 0.04);
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(0, 0, 0.085, 0.068, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.04, 0.03); ctx.lineTo(0.15, 0.0); ctx.quadraticCurveTo(0.165, -0.04, 0.12, -0.045); ctx.lineTo(0.03, -0.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0.09, -0.035, 0.05, 0.016, -0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1614'; ctx.beginPath(); ctx.arc(0.152, -0.008, 0.015, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0.035, 0.018, 0.011, 0, TAU); ctx.fill();
  if (moving && !scared) { ctx.fillStyle = '#d9707a'; ctx.beginPath(); ctx.ellipse(0.1, -0.065, 0.022, 0.012, 0.3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = dark; ctx.beginPath();
  if (scared) { ctx.moveTo(-0.03, 0.04); ctx.lineTo(-0.12, 0.06); ctx.lineTo(-0.03, -0.0); }
  else { ctx.moveTo(-0.045, 0.045); ctx.lineTo(-0.025, 0.135); ctx.lineTo(0.015, 0.055); }
  ctx.fill();
  ctx.restore();
  // the collar: a red thread with a small brass bell
  ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.075, 0.15); ctx.quadraticCurveTo(0.13, 0.12, 0.185, 0.16); ctx.stroke();
  ctx.fillStyle = '#d4a72c'; ctx.beginPath(); ctx.arc(0.13, 0.115, 0.016, 0, TAU); ctx.fill();
}

// a bundle of green chara, cut this morning, tied twice with jute
export function charaItem(ctx, w, h, k = 0) {
  ctx.fillStyle = '#56802a'; ctx.beginPath(); ctx.roundRect(-w / 2 + 0.05, -h / 2, w - 0.1, h, h * 0.42); ctx.fill();
  const greens = ['#7aa83c', '#8fbf4a', '#5a7f2a', '#a4c860', '#6b9634'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const y = -h / 2 + 0.035 + hash(i + k * 31) * (h - 0.07), sl = (hash(i * 7 + k) - 0.5) * 0.06;
    ctx.strokeStyle = greens[i % greens.length]; ctx.lineWidth = 0.016 + hash(i * 3) * 0.01;
    ctx.beginPath(); ctx.moveTo(-w / 2 - 0.02 + hash(i * 5) * 0.06, y - sl); ctx.lineTo(w / 2 + 0.02 - hash(i * 11) * 0.06, y + sl); ctx.stroke();
  }
  // leaves splaying out at the cut ends
  ctx.strokeStyle = '#8fbf4a'; ctx.lineWidth = 0.014;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = -h * 0.3 + i * h * 0.15; ctx.beginPath(); ctx.moveTo(s * (w / 2 - 0.04), y); ctx.lineTo(s * (w / 2 + 0.06), y + (i - 2) * 0.03); ctx.stroke(); }
  for (const bx of [-w * 0.24, w * 0.24]) {
    ctx.fillStyle = '#c9a26a'; ctx.fillRect(bx - 0.02, -h / 2 - 0.005, 0.04, h + 0.01);
    ctx.fillStyle = '#9a7a48'; ctx.fillRect(bx - 0.02, -h / 2 - 0.005, 0.008, h + 0.01);
  }
}

// --------------------------------------------------------------------------- on the banks
function dogSide(ctx, x, y, t, face = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  const coat = '#c08a52', dark = '#8e5f33', light = '#ecd3a8', wag = Math.sin(t * 7) * 0.04;
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(-0.15, 0.27); ctx.lineTo(-0.17, 0.0); ctx.moveTo(0.16, 0.27); ctx.lineTo(0.15, 0.0); ctx.stroke();
  ctx.strokeStyle = coat; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.2, 0.27); ctx.lineTo(-0.22, 0.0); ctx.moveTo(0.21, 0.27); ctx.lineTo(0.22, 0.0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.26, 0.36); ctx.quadraticCurveTo(-0.38 + wag, 0.55, -0.27 + wag, 0.58); ctx.stroke();
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(0, 0.34, 0.27, 0.1, 0.04, 0, TAU); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0.05, 0.27, 0.15, 0.035, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = coat; ctx.beginPath(); ctx.moveTo(0.18, 0.38); ctx.lineTo(0.27, 0.5); ctx.lineTo(0.33, 0.44); ctx.lineTo(0.26, 0.31); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0.31, 0.5, 0.08, 0.062, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.34, 0.53); ctx.lineTo(0.44, 0.49); ctx.quadraticCurveTo(0.45, 0.46, 0.41, 0.455); ctx.lineTo(0.33, 0.45); ctx.fill();
  ctx.fillStyle = '#1a1614'; ctx.beginPath(); ctx.arc(0.44, 0.488, 0.013, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0.33, 0.515, 0.01, 0, TAU); ctx.fill();
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(0.27, 0.54); ctx.lineTo(0.29, 0.63); ctx.lineTo(0.32, 0.55); ctx.fill();
  ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(0.23, 0.43); ctx.lineTo(0.29, 0.39); ctx.stroke();
  ctx.restore();
}

function standingGuest(ctx, x, y, side, k, t) {
  const L = look(side, k), h = 1.62, hip = y + h * 0.47, head = hip + h * 0.43, hr = h * 0.075;
  if (L.woman) figure(ctx, x, y, { body: L.saree, skin: L.skin, saree: true, trim: '#e9c45a', h });
  else figure(ctx, x, y, { body: L.kurta, legs: '#efe9dc', skin: L.skin, h, hold: k % 2 === 1 });
  if (L.woman) pallu(ctx, x, head, hr, L, hip + h * 0.12);
  else safa(ctx, x, head, hr, L, t, k);
}

// Who is still waiting on this bank: the pieces of the riddle, standing on the verge.
// `bank` is a map of piece type to count; `dir` is which way the row runs from x.
export function drawWaiting(ctx, bank, x, y, t, dir = 1) {
  let q = x;
  const step = { goat: 0.95, dog: 0.95, chara: 1.05, guestG: 0.62, guestB: 0.62 };
  for (const [type, n] of Object.entries(bank)) {
    for (let i = 0; i < n; i++) {
      if (type === 'goat') goatSide(ctx, q, y, 2, t);
      else if (type === 'dog') dogSide(ctx, q, y, t, dir);
      else if (type === 'chara') { ctx.save(); ctx.translate(q, y + 0.21); charaItem(ctx, 0.9, 0.42, 3); ctx.restore(); }
      else if (type === 'guestG' || type === 'guestB') standingGuest(ctx, q, y, type === 'guestG' ? 'G' : 'B', i + (type === 'guestB' ? 3 : 0), t);
      q += (step[type] ?? 0.9) * dir;
    }
  }
}

// --------------------------------------------------------------------------- the places
// The bus that brought both families, broken down short of the nala. Its side panel is
// propped open, the driver is in the engine, steam leaks out. Bags are tied on the roof rack.
export function busPlace(r, ctx, x, y, t) {
  const x0 = x - 4.6, L = 8.6, base = y + 0.62, H = 2.5;
  ctx.fillStyle = 'rgba(30,25,20,0.22)'; ctx.beginPath(); ctx.ellipse(x0 + L / 2, y + 0.02, L * 0.55, 0.12, 0, 0, TAU); ctx.fill();
  for (const wx of [x0 + 1.6, x0 + L - 1.7]) {
    ctx.fillStyle = '#1e1e1e'; ctx.beginPath(); ctx.arc(wx, y + 0.5, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a8f93'; ctx.beginPath(); ctx.arc(wx, y + 0.5, 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a5f63'; ctx.beginPath(); ctx.arc(wx, y + 0.5, 0.08, 0, TAU); ctx.fill();
  }
  // body: cream, a red waist stripe, a blue skirt, wheel arches cut in
  ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.roundRect(x0, base, L, H, [0.12, 0.35, 0.1, 0.1]); ctx.fill();
  ctx.fillStyle = '#3d6ea5'; ctx.fillRect(x0, base, L, 0.45);
  ctx.fillStyle = '#c8352b'; ctx.fillRect(x0, base + 1.08, L, 0.16);
  ctx.fillStyle = '#2a2a2a';
  for (const wx of [x0 + 1.6, x0 + L - 1.7]) { ctx.beginPath(); ctx.arc(wx, y + 0.5, 0.6, 0, Math.PI); ctx.fill(); }
  // windows, some with curtains drawn
  for (let i = 0; i < 7; i++) {
    const wx = x0 + 0.35 + i * 1.0;
    ctx.fillStyle = '#6f8fa3'; ctx.fillRect(wx, base + 1.38, 0.82, 0.8);
    if (i % 3 === 1) { ctx.fillStyle = '#b0413e'; ctx.fillRect(wx, base + 1.7, 0.3, 0.48); }
    ctx.fillStyle = '#d9cfb7'; ctx.fillRect(wx - 0.09, base + 1.38, 0.09, 0.8);
  }
  // the windscreen and the door at the front
  ctx.fillStyle = '#5f7f93'; ctx.beginPath(); ctx.moveTo(x0 + L - 0.02, base + 1.3); ctx.lineTo(x0 + L - 0.02, base + 2.25); ctx.lineTo(x0 + L - 0.35, base + 2.3); ctx.lineTo(x0 + L - 0.35, base + 1.3); ctx.fill();
  ctx.fillStyle = '#4a4a46'; ctx.fillRect(x0 + L - 1.15, base + 0.05, 0.7, 2.15);
  ctx.fillStyle = '#7d7b72'; ctx.fillRect(x0 + L - 1.15, y + 0.3, 0.7, 0.1);   // the step
  // the open engine panel: hinged at its top edge, propped on a rod that stands on the skirt
  const px = x0 + L - 2.6;
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(px, base + 0.05, 0.95, 0.7);
  ctx.fillStyle = '#6b6b66'; ctx.beginPath(); ctx.arc(px + 0.45, base + 0.4, 0.16, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3d6ea5'; ctx.save(); ctx.translate(px, base + 0.75); ctx.rotate(0.85); ctx.fillRect(0, 0, 0.95, 0.06); ctx.restore();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(px + 0.85, base + 0.06); ctx.lineTo(px + 0.6, base + 0.75 + Math.sin(0.85) * 0.7); ctx.stroke();
  // steam out of the engine bay
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.35 + i / 4) % 1, sx = px + 0.4 + Math.sin(k * 6 + i) * 0.15, sy = base + 0.6 + k * 1.6;
    ctx.fillStyle = `rgba(240,240,235,${0.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(sx, sy, 0.12 + k * 0.25, 0, TAU); ctx.fill();
  }
  // the roof rack stands on the roof; bags and a trunk lie on it, roped down
  ctx.fillStyle = '#4c4c48'; for (let i = 0; i < 6; i++) ctx.fillRect(x0 + 0.6 + i * 1.4, base + H, 0.05, 0.22);
  ctx.fillRect(x0 + 0.55, base + H + 0.2, 7.1, 0.05);
  const bags = [['#7b5a8f', 1.0, 0.42], ['#2f8fd8', 0.8, 0.35], ['#c9ae74', 1.1, 0.4], ['#5d7a8f', 0.9, 0.38], ['#b0413e', 0.7, 0.33]];
  let bx = x0 + 0.8; for (const [c, w, h] of bags) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(bx, base + H + 0.25, w, h, 0.06); ctx.fill(); bx += w + 0.3; }
  ctx.strokeStyle = '#c9ad78'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(x0 + 0.6, base + H + 0.22); ctx.lineTo(x0 + 3.5, base + H + 0.72); ctx.lineTo(x0 + 7.6, base + H + 0.22); ctx.stroke();
  // the name painted on the side, in the shop-painted style
  const p = r.toScreen(x0 + L * 0.42, base + 0.82), px2 = 0.3 * r.cam.s;
  r.screenT(); ctx.font = `700 ${px2}px "Mukta", "Segoe UI", system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillStyle = '#c8352b'; ctx.fillText('SHUBH YATRA', p.x, p.y); ctx.textAlign = 'start'; r.worldT();
  // the driver, in at the engine with a spanner
  figure(ctx, px + 1.25, y, { body: '#e9e2cf', legs: '#3d3a44', skin: '#7a4a30', h: 1.66, hold: true });
  ctx.strokeStyle = '#9aa3a8'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(px + 1.25 + 0.33, y + 0.92); ctx.lineTo(px + 1.25 + 0.12, y + 1.0); ctx.stroke();
}

// Sharma Bhawan: the hall, a marigold arch on two posts at the gate, garlands hanging from
// the arch, a string of lights along the parapet, banana plants in pots either side.
export function mandapPlace(building, ctx, x, y, t) {
  building(x + 0.6, 6.8, 3.4, '#f2e2c4', '#b0413e');
  const gx = x - 1.0, gw = 3.2, gh = 2.9;
  ctx.fillStyle = '#d4a72c'; ctx.fillRect(gx - gw / 2, y, 0.16, gh); ctx.fillRect(gx + gw / 2 - 0.16, y, 0.16, gh);
  // the arch rests on the posts
  ctx.strokeStyle = '#f28c28'; ctx.lineWidth = 0.22; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx - gw / 2 + 0.08, gh + y); ctx.quadraticCurveTo(gx, y + gh + 1.0, gx + gw / 2 - 0.08, y + gh); ctx.stroke();
  ctx.strokeStyle = '#f6c12b'; ctx.lineWidth = 0.08; ctx.setLineDash([0.1, 0.12]);
  ctx.beginPath(); ctx.moveTo(gx - gw / 2 + 0.08, gh + y); ctx.quadraticCurveTo(gx, y + gh + 1.0, gx + gw / 2 - 0.08, y + gh); ctx.stroke(); ctx.setLineDash([]);
  // marigold strings hang from the arch, swaying a little
  for (let i = 1; i < 7; i++) {
    const u = i / 7, ax = gx - gw / 2 + 0.08 + u * (gw - 0.16), ay = y + gh + 2 * u * (1 - u) * 1.0, len = 0.7 + (i % 2) * 0.35, sw = Math.sin(t * 1.3 + i) * 0.04;
    for (let j = 0; j < 7; j++) { const q = j / 6; ctx.fillStyle = j % 2 ? '#f6c12b' : '#f28c28'; ctx.beginPath(); ctx.arc(ax + sw * q, ay - q * len, 0.055, 0, TAU); ctx.fill(); }
  }
  // lights along the parapet: the wire runs from hook to hook, bulbs on it
  const top = y + 0.3 + 3.4, lx0 = x + 0.6 - 3.3, lx1 = x + 0.6 + 3.3;
  ctx.strokeStyle = '#3a3a36'; ctx.lineWidth = 0.02; ctx.beginPath();
  for (let q = lx0; q <= lx1 + 1e-6; q += 0.2) { const sag = 0.18 * Math.sin(((q - lx0) / 1.1) * Math.PI) ** 2; if (q === lx0) ctx.moveTo(q, top - sag); else ctx.lineTo(q, top - sag); }
  ctx.stroke();
  const cols = ['#ffd75e', '#ff6b6b', '#6be3ff', '#b7ff6b'];
  for (let q = lx0 + 0.1, i = 0; q < lx1; q += 0.2, i++) { const sag = 0.18 * Math.sin(((q - lx0) / 1.1) * Math.PI) ** 2, on = Math.sin(t * 3 + i * 0.9) > -0.3;
    ctx.fillStyle = on ? cols[i % 4] : shade(cols[i % 4], -0.5); ctx.beginPath(); ctx.arc(q, top - sag - 0.05, 0.045, 0, TAU); ctx.fill(); }
  // banana plants in brass pots at the gate
  for (const bx of [gx - gw / 2 - 0.45, gx + gw / 2 + 0.45]) {
    ctx.fillStyle = '#c9a050'; ctx.beginPath(); ctx.moveTo(bx - 0.22, y); ctx.lineTo(bx + 0.22, y); ctx.lineTo(bx + 0.28, y + 0.4); ctx.lineTo(bx - 0.28, y + 0.4); ctx.fill();
    ctx.fillStyle = '#5e8a2e'; ctx.fillRect(bx - 0.05, y + 0.4, 0.1, 1.2);
    for (let k = 0; k < 4; k++) { const a = -0.9 + k * 0.6 + Math.sin(t * 0.9 + k + bx) * 0.05; ctx.save(); ctx.translate(bx, y + 1.55); ctx.rotate(a);
      ctx.fillStyle = k % 2 ? '#4f8a2a' : '#6aa63a'; ctx.beginPath(); ctx.ellipse(0, 0.5, 0.12, 0.55, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  // the band waits at the gate: a drummer, standing
  figure(ctx, gx + 0.7, y, { body: '#b0413e', legs: '#f1ede2', skin: '#7a4a30', h: 1.62, cap: true, hold: true });
  ctx.fillStyle = '#d4a72c'; ctx.beginPath(); ctx.ellipse(gx + 0.95, y + 0.95, 0.12, 0.2, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7a4a30'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(gx + 0.66, y + 1.3); ctx.lineTo(gx + 0.95, y + 1.15); ctx.stroke();   // the strap over his shoulder
}
