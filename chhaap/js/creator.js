/* Chhaap · creator mode, for recording clean footage. Off unless the address has ?creator or the backtick key
 * is pressed. Nothing is saved while it is on.
 *   H        hide or show the interface (three fingers at once on a phone)
 *   A        the hand plays the current order to the end, at a watchable pace
 *   1 2 3    time at full, half and quarter speed
 *   N        on to the next step of the story
 *   O        every order, open
 *   ?        these keys again
 * ?creator&order=8 starts at an order; ?creator&scene=carve|finale|title starts at that scene. */
(function () {
  'use strict';
  const { App, U } = CH, TAU = Math.PI * 2;
  const KEYS = 'Creator mode   H interface · A play · 1 2 3 speed · N next · O orders · ` off';

  // ---------- the hand: real pointer events on the canvas, real button clicks
  const SKILL = { careful: { pos: 3, hit: 0.08, name: 'careful' }, rough: { pos: 9, hit: 0.24, name: 'rough' }, sloppy: { pos: 18, hit: 0.36, name: 'sloppy' } };
  const Hand = {
    rnd: Math.random, acts: 0, slow: 1, stopped: false,
    sleep(ms) { return new Promise(r => setTimeout(r, (ms * this.slow) / (App.timeScale || 1))); },
    gauss() { let s = 0; for (let i = 0; i < 6; i++) s += this.rnd(); return s - 3; },
    fire(type, x, y) {
      if (this.stopped) throw new Error('stopped');
      App.cv.dispatchEvent(new PointerEvent(type, { clientX: App.gx + x * App.k, clientY: y * App.k, pointerId: 1, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true }));
    },
    async tap(x, y) { this.acts++; this.fire('pointerdown', x, y); await this.sleep(40); this.fire('pointerup', x, y); await this.sleep(60); },
    async drag(x0, y0, x1, y1, ms = 220, hold = 0) {
      this.acts++; this.fire('pointerdown', x0, y0); const n = Math.max(6, Math.round(ms / 16));
      for (let i = 1; i <= n; i++) { await this.sleep(16); const e = U.ease.inOut ? U.ease.inOut(i / n) : i / n; this.fire('pointermove', U.lerp(x0, x1, e), U.lerp(y0, y1, e)); }
      if (hold) await this.sleep(hold);
      this.fire('pointerup', x1, y1); await this.sleep(80);
    },
    async path(pts, ms = 16) { this.acts++; this.fire('pointerdown', pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) { await this.sleep(ms); this.fire('pointermove', x, y); } this.fire('pointerup', ...pts[pts.length - 1]); await this.sleep(60); },
    async click(sel, text) {
      const b = [...document.querySelectorAll(sel)].find(e => !text || e.textContent.trim() === text);
      if (!b) throw new Error('no button ' + sel + ' ' + (text || '')); this.acts++; b.click(); await this.sleep(120);
    },
    async until(fn, ms = 20000) { const t0 = performance.now(), lim = ms / (App.timeScale || 1); while (!fn()) { if (this.stopped) throw new Error('stopped'); if (performance.now() - t0 > lim) throw new Error('timed out'); await this.sleep(50); } },

    // ----- the workshop
    plan(o, round) {
      const want = o.slots.filter(s => (s.round || 1) === round && !(o.pre || []).includes(s));
      const pri = s => (s.motif === 'kono' ? 0 : s.part === 'rekh' ? 1 : s.part === 'datta' ? 3 : 2);
      return want.slice().sort((a, b) => pri(a) - pri(b) || a.y - b.y || a.x - b.x);
    },
    async toTray() { const ws = CH.Workshop, b = ws.b; if (b.state === 'cloth') { const h = ws.blockHome(b), t = ws.trays[b.tray]; await this.drag(h.x, h.y, t.x + t.w / 2, t.y + t.h / 2); } },
    async choose(i) { const ws = CH.Workshop; if (ws.active === i) return; await this.toTray(); const r = ws.slotRect(i); await this.tap(r.x + r.w / 2, r.y + r.h / 2); },
    async ink() {
      const ws = CH.Workshop, b = ws.b; await this.toTray();
      const t = ws.trays[b.tray]; let g = 0;
      while (b.load < 0.7 && g++ < 4) { await this.tap(t.x + t.w / 2 + this.gauss() * 4, t.y + t.h / 2 + this.gauss() * 4); await this.sleep(90); }
    },
    async turnTo(rot) {
      const ws = CH.Workshop, want = ((rot % TAU) + TAU) % TAU; let g = 0;
      while (Math.abs(((ws.b.rot - want) % TAU + TAU) % TAU) > 0.01 && g++ < 4) await this.click('#hud .btnbar button[title^="Turn"]');
    },
    async onBeat() { // the jajam is printed to the courtyard's beat
      const beat = CH.sfx('beat'); if (!beat) return;
      await this.sleep(Math.max(0, ((1 - beat.phase) % 1) * beat.period * 1000 - 20));
    },
    async printAt(s, skill) {
      const ws = CH.Workshop, i = ws.blocks.findIndex(b => b.def.motif === s.motif && b.def.part === s.part && Math.abs(b.def.size - s.size) < 1);
      await this.choose(i); if (ws.b.load < 0.7 || ws.b.paste !== s.paste) await this.ink(); await this.turnTo(s.rot || 0);
      const b = ws.b, h = ws.blockHome(b), tx = ws.cr.x + s.x * ws.k + this.gauss() * skill.pos, ty = ws.cr.y + s.y * ws.k + this.gauss() * skill.pos;
      await this.drag(h.x, h.y, tx, ty, 260);
      const bp = ws.bpxOf(b), c = ws.blockHome(b);
      for (let k = 0; k < 2; k++) { if (ws.order.rhythm && k === 0) await this.onBeat(); await this.tap(c.x + this.gauss() * skill.hit * bp, c.y + this.gauss() * skill.hit * bp); if (this.slow > 1) await this.sleep(110); }
    },
    async printRound(skill) {
      const ws = CH.Workshop, o = ws.order;
      if (o.free) { // the odhni: the carved block down the field
        for (const [x, y] of [[500, 450], [300, 800], [700, 800], [500, 1150]]) await this.printAt({ motif: ws.blocks[0].def.motif, part: 'solid', paste: 'syahi', size: ws.blocks[0].def.size, x, y }, skill);
      } else for (const s of this.plan(o, ws.round)) if (!ws.cloth.prints.some(p => !p.pre && p.motif === s.motif && p.part === s.part && Math.hypot(p.ax - s.x, p.ay - s.y) < s.size * 0.3)) await this.printAt(s, skill);
      await this.toTray();
    },
    async sawdust() {
      const ws = CH.Workshop, r = ws.cr; let g = 0;
      while (ws.cloth.prints.some(p => p.paste === 'dabu' && (p.sawdust || 0) < 0.85) && g++ < 12) {
        const pts = []; for (let y = r.y + 10; y < r.y + r.h; y += 18) { pts.push([r.x + 6, y]); pts.push([r.x + r.w - 6, y + 9]); }
        await this.path(pts, 22);
      }
    },

    // ----- the process scenes, through their own gestures
    async boil() {
      const B = CH.Process.boil; await this.sleep(300);
      await this.drag(B.cx + B.cw / 2, B.clothY() + B.ch / 2, B.cx + B.cw / 2, B.clothY() + B.ch / 2 + (B.yDown - B.yUp) * 0.8, 400);
      await this.until(() => B.phase === 'stir', 8000);
      const S = B.L.stir, pts = []; for (let a = 0; a < 7.5 * TAU; a += 0.25) pts.push([S.cx + Math.cos(a) * S.r * 0.7, S.cy + Math.sin(a) * S.r * 0.7]);
      await this.path(pts, 18);
      await this.until(() => B.phase === 'lift', 8000); await this.sleep(400);
      await this.drag(B.cx + B.cw / 2, B.clothY() + B.ch / 2, B.cx + B.cw / 2, B.clothY() - (B.yDown - B.yUp) * 0.6, 400);
      await this.until(() => B.phase === 'done', 20000); await this.sleep(300); await this.click('#proc button');
    },
    async vat(depths) { // one entry per dip: 1 = all the way under, 0.5 = the lower half
      const V = CH.Process.vat;
      for (const d of depths) {
        await this.until(() => !V.grab && V.drop < 2 && !V.oxRun, 8000);
        const x = V.cx + V.cw / 2, y = V.top + V.ch / 2, drop = d >= 1 ? V.maxDrop + 6 : V.L.surface - V.top - V.ch + d * V.ch;
        await this.drag(x, y, x, y + drop / 1.6, 300, 1750);
        await this.until(() => !V.counted && !V.oxRun && V.c.oxid >= 1, 9000);
      }
      await this.click('#proc button');
    },
    async wash() {
      const Wa = CH.Process.wash, r = Wa.r; let g = 0;
      while (!Wa.finished && g++ < 30) { const pts = []; for (let y = r.y; y < r.y + r.h; y += 14) { pts.push([r.x + 4, y]); pts.push([r.x + r.w - 4, y + 7]); } await this.path(pts, 14); }
      await this.click('#proc button');
    },
    async sun() { await this.until(() => CH.Process.sun.c.dryT >= 12, 16000); await this.click('#proc button'); },

    /** Play the order on the table from wherever it stands to the compare screen. */
    async play(skill = SKILL.careful, opts = {}) {
      this.stopped = false; let g = 0;
      while (g++ < 20) {
        const sc = App.scene, P = CH.Process, o = CH.Flow.order;
        if (sc === CH.Compare || !o) return;
        if (sc === CH.Workshop) {
          if (sc.mode === 'sawdust') { await this.sawdust(); await this.click('#hud .btnbar .primary'); continue; }
          if (opts.overdye && o.overdye) { await this.click('#hud .btnbar button', 'Overdye'); continue; }
          await this.printRound(skill); await this.click('#hud .btnbar .primary'); await this.sleep(200); continue;
        }
        if (sc === P.boil) await this.boil();
        else if (sc === P.vat) { const had = CH.Flow.cur.cloth.dips.length, want = (o.target && o.target.dips) || [1, 1], first = o.n === 9 && !had; await this.vat(first ? want.slice(0, 1) : want.slice(had).length ? want.slice(had) : [1]); }
        else if (sc === P.wash) await this.wash();
        else if (sc === P.sun) await this.sun();
        else return; // not an order scene: nothing for the hand to do
        await this.sleep(200);
      }
    },
  };

  // ---------- the mode
  const Creator = CH.Creator = {
    on: false, clean: false, Hand, SKILL, playing: false,
    enable() {
      if (this.on) return; this.on = true;
      CH.save.write = () => {}; // recording never touches the player's own save
      document.body.classList.add('creator'); this.say(KEYS, 5);
    },
    disable() { this.on = false; this.setClean(false); Hand.stopped = true; App.timeScale = 1; document.body.classList.remove('creator'); this.say('Creator mode off. Reload to save progress again.', 3); },
    setClean(v) { this.clean = v; document.body.classList.toggle('clean', v); },
    say(text, secs) {
      let n = document.getElementById('creatornote');
      if (!n) { n = document.createElement('div'); n.id = 'creatornote'; document.body.appendChild(n); }
      n.textContent = text; n.classList.add('show'); clearTimeout(this.sayT); this.sayT = setTimeout(() => n.classList.remove('show'), secs * 1000);
    },
    async autoplay() {
      if (this.playing) { Hand.stopped = true; return; }
      this.playing = true; Hand.slow = 1.8; Hand.rnd = U.rng(Date.now() % 1e6);
      try { await Hand.play(SKILL.careful); } catch (e) { if (e.message !== 'stopped') this.say('The hand stopped: ' + e.message, 3); }
      this.playing = false; Hand.slow = 1;
    },
    key(e) {
      if (e.key === '`') { e.preventDefault(); this.on ? this.disable() : this.enable(); return true; }
      if (!this.on || e.ctrlKey || e.metaKey || e.altKey) return false;
      const k = e.key.toLowerCase();
      if (k === 'h') this.setClean(!this.clean);
      else if (k === 'a') this.autoplay();
      else if (k === '1' || k === '2' || k === '3') { App.timeScale = { 1: 1, 2: 0.5, 3: 0.25 }[k]; if (!this.clean) this.say('Speed ' + { 1: '1×', 2: '½×', 3: '¼×' }[k], 1.2); }
      else if (k === 'n') { Hand.stopped = true; CH.Flow.next(); }
      else if (k === 'o') { Hand.stopped = true; CH.UI.orders(); App.setScene(CH.Backdrop, { dim: 0.3 }); }
      else if (k === '?') this.say(KEYS, 5);
      else return false;
      e.preventDefault(); e.stopImmediatePropagation(); return true;
    },
    /** Where a recording starts, from the address: ?creator&order=8, ?creator&scene=finale. */
    start() {
      const q = new URLSearchParams(location.search), n = +q.get('order'), sc = q.get('scene');
      if (n && window.CH_ORDERS[n]) { CH.Flow.goOrder(n); return true; }
      const at = { carve: 'carve', finale: 'finale', wedding: 'finale', end: 'endcard' }[sc];
      if (at) { CH.Flow.go(window.CH_STORY.findIndex(s => s.t === at)); return true; }
      return false;
    },
  };

  addEventListener('keydown', e => Creator.key(e), true);
  const touches = new Set(); // three fingers at once hide or show the interface
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touches.add(e.pointerId); if (Creator.on && touches.size === 3) Creator.setClean(!Creator.clean); }, true);
  const lift = e => touches.delete(e.pointerId); addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
  if (/[?&]creator\b/.test(location.search)) Creator.enable();
})();
