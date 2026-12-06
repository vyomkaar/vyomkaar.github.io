/* Chhaap · DOM interface: paper slips, seals, buttons, the workshop HUD and the compare screen. */
(function () {
  'use strict';
  const { U, App } = CH, sfx = CH.sfx;
  const T = () => window.CH_SCRIPT;
  const $ = (sel, root = document) => root.querySelector(sel);
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : '');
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
          // the target as it should look now, before any fire or vat; a tap shows it finished, a long press lays it over the cloth
          const later = order.target && (order.target.boil || (order.target.dips && order.target.dips.length)), tg = CH.Score.targetCloth(order);
          const now = CH.Score.targetCloth(order); now.boil = 0; now.dips = []; now.washDone = false;
          let after = false; const box = el('div', 'thumbbox'); box.appendChild(clothThumb(now, 54)); tw.appendChild(box);
          const cap = el('small', null, T().hudText.target); tw.appendChild(cap);
          if (later) {
            const lab = order.target.boil ? T().hudText.afterFire : T().hudText.afterVat;
            tw.classList.add('toggle');
            tw.addEventListener('click', e => { e.stopPropagation(); if (tw._held) { tw._held = false; return; } after = !after; box.replaceChildren(clothThumb(after ? tg : now, 54)); cap.textContent = after ? lab : T().hudText.target; sfx('ui', 'paper'); });
          }
          let ht = null;
          tw.addEventListener('pointerdown', () => { ht = setTimeout(() => { ws.showTarget = true; tw._held = true; }, 350); });
          for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) tw.addEventListener(ev, () => { clearTimeout(ht); ws.showTarget = false; });
        }
        const info = el('div', 'info');
        info.appendChild(el('div', 'kicker', order.kicker || 'Order ' + order.n)); info.appendChild(el('div', 'ttl', order.title));
        this.steps = el('div', 'steps'); info.appendChild(this.steps); this.stepList = this.makeSteps(order, ws);
        this.stats = el('div', 'stats'); info.appendChild(this.stats); this.noteEl = el('div', 'note'); info.appendChild(this.noteEl);
        top.appendChild(info); top.appendChild(tw); h.appendChild(top);
        const bar = el('div', 'btnbar');
        this.menu = button('⋯', 'icon', () => UI.menu(true)); this.menu.title = T().ui.menuTitle;
        this.doneB = button(T().process.done, 'primary', () => ws.done());
        this.undoB = button('↶', 'icon undo', () => ws.undo()); this.undoB.title = T().ui.undoTitle; this.undoB.setAttribute('aria-label', T().ui.undoTitle);
        bar.appendChild(this.menu); bar.appendChild(this.undoB);
        if (order.rotate) { const r = button(T().process.rotate, 'icon', () => ws.rotate(1)); r.title = T().ui.turnTitle; bar.appendChild(r); }
        if (order.overdye) { this.overB = button(T().process.overdye, 'ghost', () => ws.overdye()); bar.appendChild(this.overB); }
        bar.appendChild(this.doneB); h.appendChild(bar);
        this.update();
      },
      /** The work of this order in its order: one step per paste at the table, then what the cloth goes through. */
      makeSteps(order, ws) {
        const list = [], byPaste = new Map(), P = CH.PASTE_NAME, H = T().hudText;
        for (const b of ws.blocks) {
          const paste = order.trays[b.def.tray]; if (!byPaste.has(paste)) byPaste.set(paste, []);
          const nm = (b.def.part === 'solid' ? b.def.name : b.def.part).toLowerCase(); if (!byPaste.get(paste).includes(nm)) byPaste.get(paste).push(nm);
        }
        for (const [paste, names] of byPaste) list.push({ label: P[paste][0].toUpperCase() + P[paste].slice(1) + ': ' + names.join(', '), paste });
        const rest = CH.Flow.cur ? CH.Flow.cur.procs.slice(CH.Flow.cur.pi) : order.process;
        for (const p of rest) { if (p === 'print2' || p === 'sun') break; if (H.proc[p]) list.push({ label: H.proc[p], proc: p }); }
        return list;
      },
      setProcess(label) { this.doneB.textContent = label; if (this.undoB) this.undoB.style.display = 'none'; },
      note(text) { if (this.noteEl) this.noteEl.textContent = text; },
      update() {
        const ws = this.ws; if (!ws || !this.stats) return;
        const o = ws.order, n = ws.stats.stamps, cl = ws.stats.cloths || 1, H = T().hudText;
        this.stats.textContent = (o.free ? H.prints.replace('{n}', n) : H.printsOf.replace('{n}', n).replace('{par}', o.par)) + (o.free || o.rescue ? '' : '  ·  ' + H.cloth.replace('{n}', cl));
        this.stats.classList.toggle('spoiled', cl > 1);
        if (this.undoB) { const u = ws.undoLeft || 0; this.undoB.disabled = !ws.canUndo(); this.undoB.dataset.n = u > 0 ? u : ''; }
        const mine = ws.mine(), need = ws.need, have = mine.length;
        this.doneB.classList.toggle('ready', o.free ? have > 0 : have >= need);
        if (this.steps && this.stepList) { // a paste step is done when every print of it on this round is down
          let cur = -1; const want = o.slots.filter(s => (s.round || 1) === ws.round && !(o.pre || []).includes(s));
          this.stepList.forEach((st, i) => {
            if (st.paste) { const tot = want.filter(s => s.paste === st.paste).length, got = mine.filter(p => p.paste === st.paste).length; st.done = !o.free && tot > 0 && got >= tot; }
            if (!st.done && cur < 0) cur = i;
          });
          this.steps.replaceChildren(...this.stepList.map((st, i) => el('span', 'step' + (st.done ? ' done' : '') + (i === cur ? ' now' : ''), (st.done ? '✓ ' : (i + 1) + ' ') + st.label)));
        }
      },
      hide() { $('#hud').className = ''; this.ws = null; this.stats = null; this.steps = null; },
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
      const sv = CH.save.data, pos = Math.min(sv.pos, window.CH_STORY.length - 1), played = sv.reached > 0;
      this.panel.appendChild(button(played ? s.cont : s.begin, 'primary big', () => CH.Flow.go(played ? pos : 0)));
      if (played) this.panel.appendChild(el('p', 'where', this.whereAt(pos)));
      const row = el('div', 'row');
      row.appendChild(button(T().ui.orders, 'ghost', () => this.orders())); row.appendChild(button(T().ui.settings, 'ghost', () => this.menu(false)));
      this.panel.appendChild(row);
      if (played) this.panel.appendChild(button(s.over, 'quiet', () => this.startOver()));
      const foot = el('p', 'foot', s.foot + ' · '), about = el('a', null, s.about); about.href = 'about/'; foot.appendChild(about); this.panel.appendChild(foot);
    },
    /** Where Continue picks up: the day and the next order from there. */
    whereAt(pos) {
      const S = window.CH_STORY, st = S.slice(pos).find(x => x.t === 'order'), o = st && window.CH_ORDERS[st.n];
      return o ? fill(T().title.where, { d: o.day, title: o.title }) : T().days[4].title;
    },
    /** Back to Day 1, asked first. The cloths, seals and carved block stay; only the place in the story goes back. */
    startOver() {
      const s = T().title, m = $('#menu'), box = el('div', 'slip order'), close = () => { m.className = ''; };
      m.replaceChildren(); m.className = 'show';
      box.appendChild(el('h2', null, s.overAsk)); box.appendChild(el('p', null, s.overNote));
      box.appendChild(button(s.overYes, 'primary', () => { close(); CH.save.data.pos = 0; CH.save.write(); CH.Flow.go(0); }));
      box.appendChild(button(s.overNo, 'ghost', close)); m.appendChild(box);
    },
    dialog(lines, done) {
      let i = 0; this.clear(); this.panel.className = 'dialog';
      const box = el('div', 'slip talk'); this.panel.appendChild(box);
      const show = () => {
        const L = lines[i]; box.replaceChildren(); sfx('ui', 'paper');
        let tx = box; // the button sits under the words it answers, inside the slip
        if (L.who) { box.appendChild(portrait(L.who, 92)); tx = el('div', 'tx'); tx.appendChild(el('b', null, T().names[L.who])); tx.appendChild(el('p', null, L.text)); box.appendChild(tx); }
        else box.appendChild(el('p', 'narr', L.text));
        if (L.button) tx.appendChild(button(L.button, 'primary', () => done()));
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
    compare(res, onAgain, onNext, order, cloth, stats) {
      this.clear(); this.panel.className = 'compare'; const C = T().compare;
      const fb = !res.rescue && CH.Feedback && cloth ? CH.Feedback.read(order, cloth, stats || {}, res) : null; CH.Compare.mark = fb && fb.mark;
      this.panel.appendChild(el('h2', 'hdr', C.header));
      const row = el('div', 'seals'), vals = [Math.round(res.match * 100) + '%', Math.round(res.craft * 100) + '%', res.used + ' / ' + res.par];
      [C.match, C.craft, C.thrift].forEach((name, i) => { const s = el('div', 'seal'); s.appendChild(el('div', 'stamp', name)); s.appendChild(el('small', null, vals[i])); if (fb) s.appendChild(el('span', 'why', fb.why[i])); row.appendChild(s); });
      this.panel.appendChild(row);
      const say = el('div', 'slip say'); say.appendChild(portrait('dadosa', 64)); const key = res.rescue && res.count >= 2 ? 'rescue' : 'seals' + res.count;
      const tx = el('div', 'tx'); tx.appendChild(el('b', null, 'Dadosa')); const said = fb ? fb.say : U.pick(T().reactions[key]); tx.appendChild(el('p', said.length > 70 ? 'long' : null, said)); say.appendChild(tx); say.style.opacity = 0;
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
      slider('Sound', 'sfx'); slider('Music', 'music'); toggle(T().ui.reduced, 'reduced', () => document.body.classList.toggle('reduced', st.reduced)); toggle(T().ui.left, 'left', () => App.resize());
      const close = () => { m.className = ''; };
      if (inGame) {
        const ws = CH.Workshop, atTable = App.scene === ws, o = CH.Flow.order;
        if (atTable && o && !o.free) {
          if (o.rescue) s.appendChild(el('p', 'menunote', T().ui.onlyOne));
          else {
            const fb = button(T().ui.fresh, 'ghost', () => { if (!fb.dataset.sure) { fb.dataset.sure = '1'; fb.textContent = T().ui.freshSure; fb.classList.add('warn'); return; } close(); ws.freshCloth(); });
            s.appendChild(fb); s.appendChild(el('p', 'menunote', T().ui.freshNote));
          }
        }
        if (CH.Teach) s.appendChild(button(T().ui.tools, 'ghost', () => { close(); CH.Teach.list(); }));
        s.appendChild(button(T().ui.home, 'ghost', () => { close(); CH.Flow.leaveOrder(); CH.Flow.home(); }));
      }
      if (!inGame && CH.save.data.reached > 0 && !(CH.Creator && CH.Creator.on)) { // a first visit again, after a second tap
        const eb = button(T().ui.erase, 'ghost', () => { if (!eb.dataset.sure) { eb.dataset.sure = '1'; eb.textContent = T().ui.eraseSure; eb.classList.add('warn'); return; } CH.save.erase(); close(); CH.Flow.home(); });
        s.appendChild(eb); s.appendChild(el('p', 'menunote', T().ui.eraseNote));
      }
      s.appendChild(button(inGame ? T().ui.close : 'Done', 'primary', close)); m.appendChild(s);
    },
  };

  // ---------------- canvas scenes for the paper screens
  CH.Backdrop = {
    enter(o) { this.dim = (o && o.dim) || 0; this.time = (o && o.time) || 'morning'; this.place = (o && o.place) || null; },
    draw(ctx, GW, H) {
      const S = CH.scenes(), B = this.place === 'bhatti' && S && S.bhatti && S.bhatti.back;
      if (B && CH.tryDraw(() => S.bhatti.back(ctx, GW, H, App.t, { fire: 1, steam: 0.5, boil: 0.3, dawn: 0.85 }))) { /* drawn */ }
      else if (!(S && S.courtyard && CH.tryDraw(() => S.courtyard(ctx, GW, H, App.t, { time: this.time, line: CH.Line && this.time === 'morning' ? CH.Line.hang() : null })))) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3dfb4'); g.addColorStop(0.55, '#e7d2a8'); g.addColorStop(1, '#a9825a'); ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H); }
      if (this.dim) { ctx.fillStyle = 'rgba(29,21,17,' + this.dim + ')'; ctx.fillRect(0, 0, GW, H); }
    },
  };
  CH.Compare = {
    enter(o) { this.cur = o.cur; this.t0 = App.t; this.mark = null; CH.sfx('music', 'compare'); CH.sfx('ambience', 'courtyard'); },
    draw(ctx, GW, H) {
      CH.Backdrop.dim = 0.55; CH.Backdrop.draw(ctx, GW, H);
      const sr = document.querySelector('#panel.compare .seals'), room = sr ? sr.getBoundingClientRect().top / App.k - 70 - 14 : H * 0.42; // the cloth fits above the seals
      const c = this.cur.cloth, maxW = GW * 0.8, maxH = U.clamp(room, H * 0.2, H * 0.42); let w = maxW, h = w / c.aspect; if (h > maxH) { h = maxH; w = h * c.aspect; }
      const x = GW / 2 - w / 2, y = 70 + (maxH - h) / 2, k = U.ease.out(U.clamp((App.t - this.t0) / 0.8));
      const g = ctx.createRadialGradient(GW / 2, y + h / 2, 10, GW / 2, y + h / 2, Math.max(w, h)); g.addColorStop(0, 'rgba(255,236,190,0.55)'); g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, GW, H);
      const still = CH.save.settings.reduced; ctx.save(); ctx.translate(GW / 2, y + (still ? 0 : (1 - k) * 40)); if (!still) ctx.rotate(Math.sin(App.t * 0.9) * 0.008); ctx.globalAlpha = k;
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; ctx.fillStyle = '#000'; ctx.fillRect(-w / 2, 0, w, h); ctx.shadowColor = 'transparent';
      c.draw(ctx, -w / 2, 0, w, h);
      const m = this.mark, mt = App.t - this.t0 - 2.9; // the print he means, ringed in chalk once he speaks
      if (m && mt > 0) {
        const s = w / 1000, e = still ? 1 : U.ease.out(U.clamp(mt / 0.6)), r = Math.max(14, m.r * s);
        ctx.save(); ctx.translate(-w / 2 + m.x * s, m.y * s); ctx.rotate(-0.2);
        ctx.strokeStyle = 'rgba(246,239,224,0.92)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.12, r * 0.92, 0, -0.4, -0.4 + e * Math.PI * 2.1); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
    },
  };
  UI.el = el; UI.button = button; UI.portrait = portrait; UI.clothThumb = clothThumb;
})();
