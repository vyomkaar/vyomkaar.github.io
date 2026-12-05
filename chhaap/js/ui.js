/* Chhaap · DOM interface: paper slips, seals, buttons, the workshop HUD and the compare screen. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx;
  const T = () => window.CH_SCRIPT;
  const $ = (sel, root = document) => root.querySelector(sel);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function button(label, cls, fn) { const b = el('button', 'btn ' + (cls || ''), label); b.addEventListener('click', e => { e.stopPropagation(); sfx('ui', 'tap'); fn(); }); return b; }

  // ---------------- portraits (block-printed, cached)
  const pCache = {};
  function portrait(who, h) {
    const key = who + h, dpr = App.dpr; let src = pCache[key];
    if (!src) {
      src = U.canvas(h * 0.9 * dpr, h * dpr); const c = src.getContext('2d'); c.scale(dpr, dpr);
      const S = CH.scenes(), A = CH.art(), f = (S && S.portrait) || (A && A.portrait);
      if (!(f && CH.tryDraw(() => f(c, who, h * 0.45, 0, h, { base: '#F1E9D8', hands: false })))) { c.fillStyle = '#8E5235'; c.beginPath(); c.arc(h * 0.45, h * 0.4, h * 0.25, 0, 7); c.fill(); }
      pCache[key] = src;
    }
    const cv = el('canvas', 'portrait'); cv.width = src.width; cv.height = src.height; cv.style.width = (h * 0.9) + 'px'; cv.style.height = h + 'px';
    cv.getContext('2d').drawImage(src, 0, 0); return cv;
  }
  function clothThumb(cloth, w) {
    const cv = el('canvas', 'thumb'), h = w / cloth.aspect; cv.width = Math.round(w * App.dpr); cv.height = Math.round(h * App.dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.getContext('2d').drawImage(cloth.compose(cv.width, { final: true }), 0, 0, cv.width, cv.height); return cv;
  }

  const UI = CH.UI = {
    init() {
      document.body.classList.toggle('reduced', CH.save.settings.reduced);
      this.root = $('#ui'); this.panel = $('#panel'); this.toastEl = $('#toast'); this.promptEl = $('#prompt');
    },
    clear() { this.panel.replaceChildren(); this.panel.className = ''; this.panel.onclick = null; },
    // ----- reactions and hints
    toast(text, who, secs = 2.6) {
      const t = this.toastEl; t.replaceChildren(); t.className = 'show' + (who ? ' who' : '');
      if (who) { t.appendChild(portrait(who, 46)); const n = el('div', 'tx'); n.appendChild(el('b', null, T().names[who] || '')); n.appendChild(el('span', null, text)); t.appendChild(n); }
      else t.appendChild(el('span', 'tx', text));
      if (who) sfx('ui', 'paper');
      clearTimeout(this._tt); this._tt = setTimeout(() => { t.className = ''; }, secs * 1000);
    },
    prompt(step) {
      const p = this.promptEl; if (!step) { p.className = ''; return; }
      p.replaceChildren(); if (step[0]) p.appendChild(el('b', null, step[0])); p.appendChild(el('span', null, step[1])); p.className = 'show';
    },
    // ----- workshop HUD
    hud: {
      show(order, ws) {
        this.ws = ws; const h = $('#hud'); h.replaceChildren(); h.className = 'show';
        const top = el('div', 'slip mini');
        const tw = el('div', 'tgt');
        if (!order.free) {
          const thumb = clothThumb(CH.Score.targetCloth(order), 54); thumb.title = 'Hold to compare';
          tw.appendChild(thumb); tw.appendChild(el('small', null, 'Target'));
          const hold = on => e => { e.preventDefault(); ws.showTarget = on; };
          tw.addEventListener('pointerdown', hold(true)); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) tw.addEventListener(ev, hold(false));
        }
        const info = el('div', 'info');
        info.appendChild(el('div', 'kicker', order.kicker || 'Order ' + order.n)); info.appendChild(el('div', 'ttl', order.title));
        this.stats = el('div', 'stats'); info.appendChild(this.stats); this.noteEl = el('div', 'note'); info.appendChild(this.noteEl);
        top.appendChild(info); top.appendChild(tw); h.appendChild(top);
        const bar = el('div', 'btnbar');
        this.undo = button('↶', 'icon', () => ws.undo()); this.undo.title = 'Undo last print (Z)';
        this.menu = button('⋯', 'icon', () => UI.menu(true));
        this.doneB = button(T().process.done, 'primary', () => ws.done());
        bar.appendChild(this.undo); bar.appendChild(this.menu);
        if (order.rotate) { const r = button(T().process.rotate, 'icon', () => ws.rotate()); r.title = 'Turn the block (R)'; bar.appendChild(r); }
        if (order.overdye) { this.overB = button(T().process.overdye, 'ghost', () => ws.overdye()); bar.appendChild(this.overB); }
        bar.appendChild(this.doneB); h.appendChild(bar);
        this.update();
      },
      setProcess(label) { this.doneB.textContent = label; this.undo.style.visibility = 'hidden'; },
      note(text) { if (this.noteEl) this.noteEl.textContent = text; },
      update() {
        const ws = this.ws; if (!ws || !this.stats) return;
        const o = ws.order, n = ws.stats.stamps;
        this.stats.textContent = (o.free ? 'Prints ' + n : 'Prints ' + n + ' of ' + o.par) + '  ·  Inked ' + ws.stats.dabs + '×';
        const need = ws.need, have = ws.cloth.prints.filter(p => !p.pre && (p.round || 1) === ws.round).length;
        this.doneB.classList.toggle('ready', o.free ? have > 0 : have >= need);
        if (o.rule === 'datta-after-rekh' && ws.b.def.part === 'rekh' && ws.cloth.prints.filter(p => p.part === 'rekh').length >= o.slots.filter(s => s.part === 'rekh').length && !ws.hintOnce.datta) { ws.hintOnce.datta = true; UI.toast(T().hints.datta, null, 4); }
        if (o.rotate && !ws.hintOnce.rotate && n >= 2) { ws.hintOnce.rotate = true; UI.toast(T().hints.rotate, null, 3.5); }
      },
      hide() { $('#hud').className = ''; this.ws = null; this.stats = null; },
    },
    // ----- process banner
    process: {
      show(title, label, fn) {
        const p = $('#proc'); p.replaceChildren(); p.className = 'show';
        p.appendChild(el('div', 'ptitle', title)); this.noteEl = el('div', 'pnote', this._note || ''); p.appendChild(this.noteEl);
        if (label) { const b = button(label, 'primary', fn); b.classList.add('ready'); p.appendChild(b); }
      },
      note(t) { this._note = t; if (this.noteEl) this.noteEl.textContent = t; },
      hide() { $('#proc').className = ''; this._note = ''; },
    },

    // ----- screens
    title() {
      this.clear(); this.panel.className = 'title';
      const s = T().title, h = el('h1'); h.appendChild(el('span', 'latin', s.name)); h.appendChild(el('span', 'deva', s.deva));
      this.panel.appendChild(h); this.panel.appendChild(el('p', 'sub', s.sub));
      const reached = CH.save.data.reached;
      this.panel.appendChild(button(reached > 0 ? s.cont : s.begin, 'primary big', () => CH.Flow.go(reached > 0 ? Math.min(reached, window.CH_STORY.length - 1) : 0)));
      const row = el('div', 'row');
      row.appendChild(button(T().ui.orders, 'ghost', () => this.orders())); row.appendChild(button(T().ui.settings, 'ghost', () => this.menu(false)));
      this.panel.appendChild(row);
      const foot = el('p', 'foot', s.foot + ' · '), about = el('a', null, s.about); about.href = 'about/'; foot.appendChild(about); this.panel.appendChild(foot);
    },
    dialog(lines, done) {
      let i = 0; this.clear(); this.panel.className = 'dialog';
      const box = el('div', 'slip talk'); this.panel.appendChild(box);
      const show = () => {
        const L = lines[i]; box.replaceChildren(); sfx('ui', 'paper');
        if (L.who) { box.appendChild(portrait(L.who, 92)); const tx = el('div', 'tx'); tx.appendChild(el('b', null, T().names[L.who])); tx.appendChild(el('p', null, L.text)); box.appendChild(tx); }
        else box.appendChild(el('p', 'narr', L.text));
        if (L.button) box.appendChild(button(L.button, 'primary', () => done()));
        else box.appendChild(el('div', 'tapnext', 'Continue'));
      };
      this.panel.onclick = () => { if (lines[i].button) return; i++; if (i >= lines.length) done(); else show(); };
      show();
    },
    day(d, done) {
      this.clear(); this.panel.className = 'day'; const D = T().days[d];
      const card = el('div', 'daycard'); card.appendChild(el('h2', null, D.title)); card.appendChild(el('p', null, D.sub)); this.panel.appendChild(card);
      sfx('seal', 0, true); let gone = false; const go = () => { if (gone) return; gone = true; done(); };
      this.panel.onclick = go; setTimeout(go, 2600);
    },
    slip(order, done) {
      this.clear(); this.panel.className = 'slipwrap'; const O = order.text || T().orders[order.n];
      const s = el('div', 'slip order');
      s.appendChild(el('div', 'kicker', order.kicker || 'Order ' + order.n)); s.appendChild(el('h2', null, order.title)); s.appendChild(el('div', 'for', O.forWhom));
      s.appendChild(el('p', 'quote', '“' + O.note + '”'));
      if (!order.free) {
        const tg = el('div', 'tgtrow'); tg.appendChild(clothThumb(CH.Score.targetCloth(order), 96));
        const meta = el('div', 'meta'); meta.appendChild(el('div', null, 'Par: ' + order.par + ' prints')); if (order.dipPar) meta.appendChild(el('div', null, 'Dips: ' + order.dipPar));
        meta.appendChild(el('div', 'seals-need', 'Match · Craft · Thrift')); tg.appendChild(meta); s.appendChild(tg);
      }
      const tip = el('div', 'tip'); tip.appendChild(portrait(O.tipBy, 56)); tip.appendChild(el('p', null, O.tip)); s.appendChild(tip);
      s.appendChild(button('Start printing', 'primary', () => { this.clear(); done(); }));
      this.panel.appendChild(s); sfx('ui', 'paper');
    },
    compare(res, onAgain, onNext, order) {
      this.clear(); this.panel.className = 'compare'; const C = T().compare;
      this.panel.appendChild(el('h2', 'hdr', C.header));
      const row = el('div', 'seals'), vals = [Math.round(res.match * 100) + '%', Math.round(res.craft * 100) + '%', res.used + ' / ' + res.par];
      [C.match, C.craft, C.thrift].forEach((name, i) => { const s = el('div', 'seal'); s.appendChild(el('div', 'stamp', name)); s.appendChild(el('small', null, vals[i])); row.appendChild(s); });
      this.panel.appendChild(row);
      const say = el('div', 'slip say'); say.appendChild(portrait('dadosa', 64)); const key = res.rescue && res.count >= 2 ? 'rescue' : 'seals' + res.count;
      const tx = el('div', 'tx'); tx.appendChild(el('b', null, 'Dadosa')); tx.appendChild(el('p', null, U.pick(T().reactions[key]))); say.appendChild(tx); say.style.opacity = 0;
      this.panel.appendChild(say);
      const btns = el('div', 'row'); btns.appendChild(button(C.again, 'ghost', onAgain)); btns.appendChild(button(order && order.daily ? C.keep : C.next, 'primary', onNext)); btns.style.opacity = 0; this.panel.appendChild(btns);
      if (order && order.daily && CH.Daily) this.panel.appendChild(CH.Daily.shareRow(res));
      const seals = row.children;
      res.seals.forEach((ok, i) => setTimeout(() => { seals[i].classList.add(ok ? 'won' : 'lost'); sfx('seal', i, ok); }, 700 + i * 650));
      setTimeout(() => { sfx('cadence', res.count); say.style.opacity = 1; btns.style.opacity = 1; }, 700 + 3 * 650 + 200);
    },
    /** Free printing has no target: Kesar holds it up, Dadosa says one thing. */
    compareFree(order, onAgain, onNext) {
      this.clear(); this.panel.className = 'compare'; const C = T().compare, R = T().reactions.free;
      this.panel.appendChild(el('h2', 'hdr', order.carve ? C.freeHeader : order.title));
      for (const who of order.carve ? ['kesar', 'dadosa'] : ['dadosa']) {
        const say = el('div', 'slip say'); say.appendChild(portrait(who, 64));
        const tx = el('div', 'tx'); tx.appendChild(el('b', null, T().names[who])); tx.appendChild(el('p', null, U.pick(R[who]))); say.appendChild(tx); this.panel.appendChild(say);
      }
      const btns = el('div', 'row'); btns.appendChild(button(C.again, 'ghost', onAgain)); btns.appendChild(button(C.keep, 'primary', onNext)); this.panel.appendChild(btns);
    },
    endcard() {
      this.clear(); this.panel.className = 'slipwrap'; const E = T().endcard, s = el('div', 'slip order endcard');
      s.appendChild(el('h2', null, E.title)); for (const l of E.lines) s.appendChild(el('p', null, l));
      s.appendChild(el('p', 'open', E.open)); s.appendChild(button(E.go, 'primary', () => CH.Flow.home()));
      this.panel.appendChild(s);
    },
    orders() {
      this.clear(); this.panel.className = 'slipwrap'; const s = el('div', 'slip order');
      s.appendChild(el('h2', null, T().ui.orders));
      for (const n of Object.keys(window.CH_ORDERS)) {
        const o = window.CH_ORDERS[n], seals = CH.save.data.seals[o.key] || [false, false, false];
        const at = window.CH_STORY.findIndex(st => st.t === 'order' && st.n === +n), open = CH.save.data.finished || at <= CH.save.data.reached || !!(CH.Creator && CH.Creator.on);
        const b = button('', 'orderrow' + (open ? '' : ' locked'), () => { if (open) CH.Flow.goOrder(+n); });
        if (!open) b.disabled = true;
        b.appendChild(el('span', 'num', String(o.n))); b.appendChild(el('span', 'nm', open ? o.title : T().ui.locked)); b.appendChild(el('span', 'sl', o.free ? '' : seals.map(x => (x ? '◆' : '◇')).join('')));
        s.appendChild(b);
      }
      s.appendChild(button(T().ui.back, 'ghost', () => CH.Flow.home())); this.panel.appendChild(s);
    },
    menu(inGame) {
      const m = $('#menu'); m.replaceChildren(); m.className = 'show'; const st = CH.save.settings, s = el('div', 'slip order');
      s.appendChild(el('h2', null, inGame ? T().ui.pause : T().ui.settings));
      const slider = (label, key) => { const r = el('label', 'set'); r.appendChild(el('span', null, label)); const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = st[key]; i.oninput = () => { st[key] = +i.value; CH.sfx('setVolume', st.sfx, st.music); CH.save.write(); }; r.appendChild(i); s.appendChild(r); };
      const toggle = (label, key, after) => { const r = el('label', 'set'); r.appendChild(el('span', null, label)); const i = el('input'); i.type = 'checkbox'; i.checked = st[key]; i.onchange = () => { st[key] = i.checked; CH.save.write(); if (after) after(); }; r.appendChild(i); s.appendChild(r); };
      slider('Sound', 'sfx'); slider('Music', 'music'); toggle('Reduced motion', 'reduced', () => document.body.classList.toggle('reduced', st.reduced)); toggle('Assist (snap to chalk, orders 1–3)', 'assist'); toggle('Left-handed', 'left', () => App.resize());
      const close = () => { m.className = ''; };
      if (inGame) { s.appendChild(button(T().ui.restart, 'ghost', () => { close(); CH.Flow.restartOrder(); })); s.appendChild(button(T().ui.home, 'ghost', () => { close(); CH.Flow.home(); })); }
      s.appendChild(button(inGame ? T().ui.close : 'Done', 'primary', close)); m.appendChild(s);
    },
  };

  // ---------------- canvas scenes for the paper screens
  CH.Backdrop = {
    enter(o) { this.dim = (o && o.dim) || 0; this.time = (o && o.time) || 'morning'; this.place = (o && o.place) || null; },
    draw(ctx, GW, H) {
      const S = CH.scenes(), B = this.place === 'bhatti' && S && S.bhatti && S.bhatti.back;
      if (B && CH.tryDraw(() => S.bhatti.back(ctx, GW, H, App.t, { fire: 1, steam: 0.5, boil: 0.3, dawn: 0.85 }))) { /* drawn */ }
      else if (!(S && S.courtyard && CH.tryDraw(() => S.courtyard(ctx, GW, H, App.t, { time: this.time })))) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3dfb4'); g.addColorStop(0.55, '#e7d2a8'); g.addColorStop(1, '#a9825a'); ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); }
      if (this.dim) { ctx.fillStyle = 'rgba(29,21,17,' + this.dim + ')'; ctx.fillRect(0, 0, GW, H); }
    },
  };
  CH.Compare = {
    enter(o) { this.cur = o.cur; this.t0 = App.t; CH.sfx('music', 'compare'); CH.sfx('ambience', 'courtyard'); },
    draw(ctx, GW, H) {
      CH.Backdrop.dim = 0.55; CH.Backdrop.draw(ctx, GW, H);
      const c = this.cur.cloth, maxW = GW * 0.8, maxH = H * 0.42; let w = maxW, h = w / c.aspect; if (h > maxH) { h = maxH; w = h * c.aspect; }
      const x = GW / 2 - w / 2, y = 70 + (maxH - h) / 2, k = U.ease.out(U.clamp((App.t - this.t0) / 0.8));
      const g = ctx.createRadialGradient(GW / 2, y + h / 2, 10, GW / 2, y + h / 2, Math.max(w, h)); g.addColorStop(0, 'rgba(255,236,190,0.55)'); g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H);
      const still = CH.save.settings.reduced; ctx.save(); ctx.translate(GW / 2, y + (still ? 0 : (1 - k) * 40)); if (!still) ctx.rotate(Math.sin(App.t * 0.9) * 0.008); ctx.globalAlpha = k;
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; ctx.fillStyle = '#000'; ctx.fillRect(-w / 2, 0, w, h); ctx.shadowColor = 'transparent';
      c.draw(ctx, -w / 2, 0, w, h); ctx.restore();
    },
  };
  UI.el = el; UI.button = button; UI.portrait = portrait; UI.clothThumb = clothThumb;
})();
