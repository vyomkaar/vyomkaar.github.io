/* Chhaap · teaching by showing. The first time a tool or a rule matters, a small card names it, says the
 * gesture and what goes wrong without it, and a faint hand does the gesture once or twice on the real tool.
 * Each card shows once per save; all of them can be read again from the menu. After that the game only
 * nudges (a ring where to look) when the player stalls. */
(function () {
  'use strict';
  const { U, App } = CH, TAU = Math.PI * 2;
  const T = () => window.CH_SCRIPT;
  const $ = s => document.querySelector(s);

  /** What each order brings to the table, shown as it starts. Tools that only matter when something goes
   *  wrong (blotting, the scraper, the rinse bowl) wait for that moment instead. */
  const AT_START = { 3: ['turn', 'pins'], 4: ['wet'], 7: ['dabu', 'sawdust'] };
  const EVENTS = { overink: 'blot', thin: 'scraper', clog: 'rinse', bleed: 'wet', printed1: 'strike' };

  const Teach = CH.Teach = {
    queue: [], cur: null,
    seen(k) { return (CH.save.data.taught || []).includes(k); },
    mark(k) { const d = CH.save.data; d.taught = d.taught || []; if (!d.taught.includes(k)) d.taught.push(k); CH.save.write(); },
    want(k) { if (!T().tools[k] || this.seen(k) || (this.cur && this.cur.k === k) || this.queue.includes(k)) return; this.queue.push(k); this.next(); },
    next() { if (this.cur || !this.queue.length) return; const k = this.queue.shift(); this.cur = { k, t0: App.t }; this.render(k); },
    onOrder(ws) { this.queue = []; this.cur = null; this.hide(); const n = ws.order.n; (AT_START[n] || []).forEach(k => this.want(k)); },
    /** Things that happen at the table and in the process scenes. */
    event(name, ws) {
      if (name === 'printed' && ws.order.n === 1 && ws.stats.stamps === 2) this.want('strike');
      if (EVENTS[name]) this.want(EVENTS[name]);
      if (name === 'badprint' && !this.seen('freshhint')) { this.mark('freshhint'); setTimeout(() => CH.UI.toast(T().hints.freshHint, 'dadosa', 6), 2600); }
    },
    render(k) {
      let box = $('#teach'); if (!box) { box = document.createElement('div'); box.id = 'teach'; $('#ui').appendChild(box); }
      const t = T().tools[k], s = CH.UI.el('div', 'slip'), tx = CH.UI.el('div', 'tx');
      s.appendChild(this.icon(k, 56));
      tx.appendChild(CH.UI.el('b', null, t.name)); tx.appendChild(CH.UI.el('div', 'how', t.how)); if (t.why) tx.appendChild(CH.UI.el('div', 'why', t.why));
      tx.appendChild(CH.UI.button(T().ui.gotIt, 'ghost', () => this.dismiss()));
      s.appendChild(tx); box.replaceChildren(s);
      const slip = document.querySelector('#hud .slip.mini, #proc .ptitle');
      box.style.top = (slip && slip.offsetHeight ? slip.getBoundingClientRect().bottom / App.k + 8 : 120) + 'px';
      box.className = 'show'; CH.sfx('ui', 'paper');
    },
    dismiss() { if (this.cur) this.mark(this.cur.k); this.cur = null; this.hide(); setTimeout(() => this.next(), 500); },
    hide() { const b = $('#teach'); if (b) b.className = ''; },
    leave() { this.queue = []; this.cur = null; this.hide(); },

    /** The ghost hand, doing the gesture on the real tool for the first seconds of a card. */
    draw(ctx, ws) {
      const c = this.cur; if (!c || App.t - c.t0 > 7) return;
      const t = (App.t - c.t0) % 2.2, f = U.ease.inOut(U.clamp((t - 0.2) / 1.3)), H = CH.Workshop.ghostHand, b = ws.b, B = ws.band.items;
      const lerp = (a, z) => ({ x: U.lerp(a.x, z.x, f), y: U.lerp(a.y, z.y, f) }), mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
      if (c.k === 'blot' && b) H(ctx, t < 1.6 ? lerp({ x: b.dx, y: b.dy }, mid(B.waste)) : mid(B.waste), t >= 1.6);
      else if (c.k === 'scraper' || c.k === 'dabu') { const tr = ws.trays[c.k === 'dabu' ? ws.order.trays.indexOf('dabu') : b.tray] || ws.trays[0]; H(ctx, lerp(mid(tr.row), { x: tr.x + tr.w / 2, y: tr.y + tr.h * 0.9 }), false); }
      else if (c.k === 'rinse' && B.rinse && b) H(ctx, lerp({ x: b.dx, y: b.dy }, mid(B.rinse)), false);
      else if (c.k === 'pins') { const i = ws.cloth.pins.indexOf(false); if (i >= 0) { const r = ws.cr, P = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]][i]; H(ctx, { x: P[0] - 6, y: P[1] - 10 }, true); } }
      else if (c.k === 'sawdust' && B.saw) H(ctx, lerp(mid(B.saw), { x: ws.cr.x + ws.cr.w * 0.6, y: ws.cr.y + ws.cr.h * 0.4 }), false);
      else if (c.k === 'turn' && b) { // two fingertips twisting round the block
        const a = f * Math.PI / 2, r = ws.shownPx(b) * 0.45;
        for (const s of [0, Math.PI]) H(ctx, { x: b.dx + Math.cos(a + s) * r - 6, y: b.dy + Math.sin(a + s) * r - 10 }, false);
      }
    },

    /** Every card met so far, from the menu. */
    list() {
      const UI = CH.UI, m = $('#menu'); m.replaceChildren(); m.className = 'show';
      const s = UI.el('div', 'slip order'); s.appendChild(UI.el('h2', null, T().ui.tools));
      const got = Object.keys(T().tools).filter(k => this.seen(k));
      if (!got.length) s.appendChild(UI.el('p', null, T().ui.noTools));
      for (const k of got) { const t = T().tools[k], r = UI.el('div', 'toolrow'), tx = UI.el('div'); r.appendChild(this.icon(k, 40)); tx.appendChild(UI.el('b', null, t.name)); tx.appendChild(UI.el('p', null, t.how)); r.appendChild(tx); s.appendChild(r); }
      s.appendChild(UI.button(T().ui.close, 'primary', () => { m.className = ''; })); m.appendChild(s);
    },

    /** A small drawing of the tool, in the slip's ink. */
    icon(k, px) {
      const d = App.dpr, cv = document.createElement('canvas'); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
      const c = cv.getContext('2d'); c.scale(d * px / 56, d * px / 56); c.lineCap = 'round'; c.lineJoin = 'round';
      const ink = '#2E2A26', red = '#9E2B25', wood = '#7A4A2C', block = (x, y, s, rot) => { c.save(); c.translate(x, y); c.rotate(rot || 0); c.fillStyle = wood; c.fillRect(-s / 2, -s / 2, s, s); c.fillStyle = '#A8744A'; c.beginPath(); c.arc(0, 0, s * 0.2, 0, TAU); c.fill(); c.fillStyle = '#140904'; c.beginPath(); c.moveTo(-s * 0.08, -s / 2); c.lineTo(0, -s / 2 + s * 0.1); c.lineTo(s * 0.08, -s / 2); c.fill(); c.restore(); };
      c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 2;
      if (k === 'blot') { c.fillStyle = '#D9CFBC'; c.fillRect(4, 34, 48, 16); c.fillStyle = 'rgba(46,42,38,.35)'; c.fillRect(10, 38, 14, 8); block(30, 26, 22, 0.1); c.fillStyle = ink; c.beginPath(); c.ellipse(30, 40, 2, 3, 0, 0, TAU); c.fill(); }
      else if (k === 'scraper' || k === 'dabu') { c.fillStyle = '#4a2a18'; c.fillRect(8, 20, 40, 30); c.fillStyle = k === 'dabu' ? '#4A4038' : '#5A4A3A'; c.fillRect(12, 24, 32, 22); c.fillStyle = '#A77B4F'; c.fillRect(6, 12, 44, 8); c.strokeStyle = '#F6EFE0'; c.beginPath(); c.moveTo(28, 14); c.lineTo(28, 40); c.moveTo(23, 35); c.lineTo(28, 41); c.lineTo(33, 35); c.stroke(); }
      else if (k === 'strike') { block(28, 28, 34, 0); c.fillStyle = 'rgba(20,8,2,.6)'; for (const [x, y] of [[20, 20], [36, 36]]) { c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,240,220,.6)'; c.beginPath(); c.moveTo(45, 11); c.lineTo(28, 28); c.lineTo(45, 28); c.fill(); }
      else if (k === 'turn') { block(28, 28, 26, 0.35); c.strokeStyle = red; c.lineWidth = 2.5; c.beginPath(); c.arc(28, 28, 22, -2.4, -0.3); c.stroke(); c.beginPath(); c.moveTo(46, 13); c.lineTo(47.5, 21); c.lineTo(40, 20); c.stroke(); }
      else if (k === 'pins') { c.fillStyle = '#E3D3A0'; c.beginPath(); c.moveTo(4, 4); c.lineTo(52, 4); c.lineTo(52, 52); c.lineTo(4, 52); c.fill(); c.fillStyle = '#8C6A2E'; c.beginPath(); c.moveTo(52, 52); c.lineTo(34, 52); c.lineTo(52, 34); c.fill(); c.fillStyle = '#E2C36A'; c.beginPath(); c.arc(11, 11, 4, 0, TAU); c.fill(); c.strokeStyle = ink; c.lineWidth = 1; c.stroke(); }
      else if (k === 'rinse') { c.fillStyle = '#9A5B36'; c.beginPath(); c.ellipse(28, 38, 24, 14, 0, 0, TAU); c.fill(); c.fillStyle = '#5E7480'; c.beginPath(); c.ellipse(28, 37, 18, 9, 0, 0, TAU); c.fill(); block(28, 22, 18, -0.3); }
      else if (k === 'wet') { c.fillStyle = '#E3D3A0'; c.fillRect(4, 4, 48, 48); c.fillStyle = '#3A2E26'; c.beginPath(); c.arc(24, 28, 13, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,248,232,.55)'; c.beginPath(); c.ellipse(20, 23, 6, 3, -0.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(160,120,100,.6)'; c.beginPath(); c.arc(34, 32, 13, 0, TAU); c.fill(); }
      else if (k === 'sawdust') { c.fillStyle = '#7A5A2E'; c.beginPath(); c.ellipse(28, 40, 22, 12, 0, 0, TAU); c.fill(); c.fillStyle = '#C9A76E'; c.beginPath(); c.ellipse(28, 38, 17, 8, 0, 0, TAU); c.fill(); c.fillStyle = '#B8955F'; const q = U.rng(5); for (let i = 0; i < 30; i++) c.fillRect(10 + q() * 36, 6 + q() * 24, 2, 1.4); }
      else if (k === 'fire') { c.fillStyle = '#6B4226'; c.fillRect(8, 44, 40, 6); c.fillStyle = '#C8642E'; c.beginPath(); c.moveTo(16, 44); c.quadraticCurveTo(14, 26, 28, 10); c.quadraticCurveTo(42, 26, 40, 44); c.fill(); c.fillStyle = '#F2C14E'; c.beginPath(); c.moveTo(22, 44); c.quadraticCurveTo(22, 32, 28, 24); c.quadraticCurveTo(34, 32, 34, 44); c.fill(); c.fillStyle = wood; c.save(); c.translate(42, 38); c.rotate(-0.5); c.fillRect(-12, -2.5, 24, 5); c.restore(); }
      else if (k === 'breathe') { c.fillStyle = '#A3B47A'; c.fillRect(6, 6, 20, 44); c.fillStyle = '#7E9CB8'; c.fillRect(30, 6, 20, 44); c.strokeStyle = ink; c.beginPath(); c.moveTo(22, 28); c.lineTo(34, 28); c.moveTo(30, 24); c.lineTo(34, 28); c.lineTo(30, 32); c.stroke(); }
      else if (k === 'sun') { c.fillStyle = '#F2C14E'; c.beginPath(); c.arc(16, 16, 9, 0, TAU); c.fill(); c.fillStyle = '#7E9CB8'; c.fillRect(8, 30, 40, 20); c.fillStyle = '#5E7480'; c.beginPath(); c.moveTo(44, 8); c.lineTo(52, 22); c.lineTo(36, 22); c.fill(); c.fillStyle = 'rgba(220,235,245,.9)'; for (const [x, y] of [[38, 26], [42, 28], [46, 26]]) { c.beginPath(); c.arc(x, y, 1.5, 0, TAU); c.fill(); } }
      return cv;
    },
  };
})();
