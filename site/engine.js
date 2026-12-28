/* A tiny niri-like scrolling window manager for the browser.
   Columns sit on an endless horizontal strip per workspace; workspaces stack vertically. */
function Niri(opts) {
  const root = document.querySelector(opts.root || "#desk");
  const vp = root.querySelector(".viewport");
  const stack = document.createElement("div");
  stack.className = "wsstack";
  vp.appendChild(stack);
  const WIDTHS = opts.widths || [1 / 3, 1 / 2, 2 / 3];
  const WLABEL = ["1/3", "1/2", "2/3"];
  const S = { ws: [], cur: 0, overview: false, W: 0, H: 0, gap: 16, phone: false };
  const listeners = [];
  const api = {};

  /* ---------- workspaces ---------- */
  opts.workspaces.forEach((w, i) => {
    const el = document.createElement("section");
    el.className = "ws";
    el.innerHTML = `<div class="ws-label">${esc(w.name)}</div><div class="ws-empty"><p>Nothing open here. Press <kbd>D</kbd> for the launcher or pick something from the dock.</p></div><div class="strip"></div>`;
    el.addEventListener("click", (e) => {
      if (S.overview && !e.target.closest(".win")) { S.cur = i; toggleOverview(false); }
    });
    stack.appendChild(el);
    S.ws.push({ name: w.name, el, strip: el.querySelector(".strip"), cols: [], focus: 0, cam: 0, centred: false });
  });

  /* ---------- windows ---------- */
  function specOf(x) {
    if (typeof x === "string") return Object.assign({ key: x }, opts.apps[x]);
    return x;
  }
  function makeCol(spec) {
    const el = document.createElement("article");
    el.className = "win opening";
    el.tabIndex = -1;
    el.dataset.key = spec.key;
    if (spec.kind) el.dataset.kind = spec.kind;
    setAccent(el, spec.accent);
    el.innerHTML = `<header class="tb"><span class="tb-ic">${spec.icon || ""}</span><span class="tb-t">${esc(spec.title)}</span>
      <span class="tb-b"><button type="button" data-act="width" title="Cycle width (R)" aria-label="Cycle width, now 1/2"><span class="wl">1/2</span></button><button type="button" data-act="max" title="Maximise column (F)" aria-label="Maximise column">${ICON.max}</button><button type="button" data-act="full" title="Fullscreen (Shift F)" aria-label="Fullscreen">${ICON.full}</button><button type="button" data-act="pin" title="Pin to every workspace" aria-label="Pin to every workspace">${ICON.pin}</button><button type="button" data-act="float" title="Float or tile (V)" aria-label="Float or tile">${ICON.float}</button><button type="button" data-act="close" title="Close (Q)" aria-label="Close">${ICON.close}</button></span></header>
      <div class="wb"></div><span class="rz" aria-hidden="true"></span>`;
    const col = { key: spec.key, spec, el, w: spec.width ?? 1, full: false, x: 0, px: 0 };
    el.addEventListener("pointerdown", () => focusEl(col));
    el.querySelector(".tb-b").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      e.stopPropagation();
      if (col.float) return ({ float: () => toggleFloat(col), pin: () => togglePin(col), close: () => closeFloat(col) })[b.dataset.act]?.();
      focusEl(col);
      ({ width: cycleWidth, max: maximise, full: () => fullscreen(), float: () => toggleFloat(col), close: () => close(col) })[b.dataset.act]?.();
    });
    dragFloat(col);
    el.querySelector(".tb").addEventListener("dblclick", (e) => { if (!e.target.closest("button") && !col.float) { focusEl(col); fullscreen(); } });
    el.addEventListener("animationend", () => el.classList.remove("opening"), { once: true });
    spec.render(el.querySelector(".wb"), api, spec.arg, el);
    /* a window with nothing focusable inside still needs keyboard scrolling */
    const wb = el.querySelector(".wb");
    if (!wb.querySelector("a[href], button, input, select, textarea, video, [tabindex]")) wb.tabIndex = 0;
    return col;
  }
  function find(key) {
    for (let i = 0; i < S.ws.length; i++) {
      const j = S.ws[i].cols.findIndex((c) => c.key === key);
      if (j >= 0) return [i, j];
    }
    return null;
  }
  /* an open window by its id, floating or tiled, and whether the visitor can see it now */
  const get = (key) => S.floats.find((c) => c.key === key) || S.ws.flatMap((w) => w.cols).find((c) => c.key === key);
  const onScreen = (c) => !!c && !S.overview && !c.el.closest("[inert]");
  function open(x, o = {}) {
    const spec = specOf(x);
    /* a window opens once: a floating one that has been tiled is shown where it is */
    const fl = S.floats.find((c) => c.key === spec.key), hit = find(spec.key), floats = fl || (!hit && (spec.floating || o.floating));
    /* a floating window shows below a fullscreen window and not at all in the overview, so end those first, as opening a tiled window does; `behind` is for one that opens by itself */
    if (floats && !o.behind) { if (kc) fullscreen(false, true); if (S.overview) toggleOverview(false); }
    if (fl) { if (!fl.float.sticky) fl.float.ws = S.cur; front(fl); use(fl, o); update(); return fl; }
    if (floats) return openFloat(spec, null, o);
    hot = null;
    if (hit) { S.cur = hit[0]; S.ws[hit[0]].focus = hit[1]; if (S.overview) toggleOverview(false); return update(); }
    const wi = o.ws ?? S.cur;
    const ws = S.ws[wi];
    const col = makeCol(spec);
    const at = o.end || !ws.cols.length ? ws.cols.length : ws.focus + 1;
    ws.cols.splice(at, 0, col);
    seat(ws);
    ws.focus = at;
    if (!o.silent) { S.cur = wi; if (S.overview) toggleOverview(false); }
    update();
    return col;
  }
  function focusEl(col) {
    if (!col.float) hot = null;
    for (let i = 0; i < S.ws.length; i++) {
      const j = S.ws[i].cols.indexOf(col);
      if (j >= 0) {
        if (S.cur === i && S.ws[i].focus === j && !S.overview) return;
        S.cur = i; S.ws[i].focus = j;
        if (S.overview) toggleOverview(false);
        return update();
      }
    }
  }
  /* the window a column's lower half sits under, if it is stacked; phones and short screens keep one window per column */
  const upper = (ws, i) => { const c = ws.cols[i], p = ws.cols[i - 1]; return !S.phone && S.H >= 520 && c && p && c.spec.under && p.key === c.spec.under ? p : null; };
  const lead = (c) => { const ws = S.ws.find((w) => w.cols.includes(c)); return (ws && upper(ws, ws.cols.indexOf(c))) || c; };
  const W = () => S.ws[S.cur];
  const F = () => W().cols[W().focus];
  /* the floating window in use, if any. Opening or clicking one sets it; going to a tiled window clears it. The browser's own focus cannot say this alone, as Appearance redraws itself and loses it */
  let hot = null, seen = null;
  /* the window the keys act on: the floating one in use while it is on screen, or the focused tiled one */
  const active = () => (hot && !kc && !S.overview && S.floats.includes(hot) && (hot.float.sticky || hot.float.ws === S.cur) ? hot : F());
  /* what has the keyboard; a button in a panel that has just closed, or a text box in a window that is out of sight, does not count */
  const reachable = (el) => !!el && el.isConnected && el.getClientRects().length > 0 && !el.closest("[inert]");
  const held = () => { const a = document.activeElement; return reachable(a) ? a : document.body; };
  /* give the keyboard to `el` if it can still take it, or else to the window in use */
  function giveKeys(el) { (el !== document.body && reachable(el) ? el : active()?.el)?.focus({ preventScroll: true }); }
  /* until the visitor does something, no window takes the keyboard, so the first Tab starts at the top of the page, on the skip link */
  let idle = true;
  addEventListener("pointerdown", () => { idle = false; }, true);
  /* a floating window that has just opened is in use, unless it opened by itself, only gives hints (the Guide), or the visitor is typing or in the control centre */
  function use(c, o = {}) {
    const a = held();
    if (o.behind || c.spec.aside || isTyping(a) || a.closest("[data-keep-focus]")) return;
    if (!c.el.contains(a)) c.from = a;
    hot = c;
  }
  function focusCol(d) { const ws = W(); if (!ws.cols.length) return; hot = null; ws.focus = Math.max(0, Math.min(ws.cols.length - 1, ws.focus + d)); ws.centred = false; update(); }
  /* swipes and drags move a whole column, so they step over the other half of a stacked pair */
  function stepCol(d) { const x = F() && F().x; focusCol(d); if (F() && F().x === x && !atEdge(d)) focusCol(d); }
  function focusTo(i) { const ws = W(); if (!ws.cols.length) return; hot = null; ws.focus = i < 0 ? ws.cols.length - 1 : Math.min(i, ws.cols.length - 1); update(); }
  function moveCol(d) {
    const ws = W(), i = ws.focus, j = i + d;
    if (j < 0 || j >= ws.cols.length) return bump(d);
    [ws.cols[i], ws.cols[j]] = [ws.cols[j], ws.cols[i]];
    ws.focus = j; seat(ws); update();
  }
  /* Tab and screen readers follow the order of the page, so keep a workspace's windows there in the order they stand on screen.
     Moving a window in the page restarts a live site inside it and drops the keyboard, so the one that has either stays put and the others move around it. Only the window in use can hold a live site, so there is never a second one to protect */
  function seat(ws) {
    const { strip, cols } = ws, els = cols.map((c) => c.el);
    /* new here: straight into place, in front of the next window that is already in the strip */
    els.forEach((el, i) => { if (el.parentNode !== strip) strip.insertBefore(el, els.slice(i + 1).find((x) => x.parentNode === strip) || null); });
    const has = (f) => els.findIndex(f), live = has((el) => el.querySelector("iframe")), keys = has((el) => el.contains(document.activeElement));
    const stay = live >= 0 ? live : keys >= 0 ? keys : ws.focus, inOrder = (a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    for (let i = stay - 1; i >= 0; i--) if (!inOrder(els[i], els[i + 1])) shift(els[i], els[i + 1]);
    for (let i = stay + 1; i < els.length; i++) if (!inOrder(els[i - 1], els[i])) shift(els[i], els[i - 1].nextSibling);
  }
  /* the browser forgets how far a moved window was scrolled and where its slide had got to, so put both back */
  function shift(el, before) {
    const at = getComputedStyle(el).transform, a = document.activeElement, had = el.contains(a);
    const scrolled = [...el.querySelectorAll("*")].filter((x) => x.scrollTop || x.scrollLeft).map((x) => [x, x.scrollLeft, x.scrollTop]);
    el.parentNode.insertBefore(el, before);
    Object.assign(el.style, { transition: "none", transform: at });
    scrolled.forEach(([x, left, top]) => x.scrollTo({ left, top, behavior: "instant" }));
    if (had) a.focus({ preventScroll: true });
    void el.offsetWidth;
    el.style.transition = "";
  }
  function moveToWs(d) {
    const from = W(), c = F(), t = S.cur + d;
    if (!c || t < 0 || t >= S.ws.length) return;
    hot = null;
    unfull(c);
    from.cols.splice(from.focus, 1);
    from.focus = Math.max(0, Math.min(from.focus, from.cols.length - 1));
    const to = S.ws[t];
    to.cols.splice(to.cols.length ? to.focus + 1 : 0, 0, c);
    to.focus = to.cols.indexOf(c);
    seat(to);
    S.cur = t; update();
  }
  function cycleWidth() { const c = F() && lead(F()); if (!c) return; if (c.full) c.full = false; else c.w = (c.w + 1) % WIDTHS.length; update(); }
  function maximise() { const c = F() && lead(F()); if (!c) return; c.full = !c.full; update(); }
  function centre() { const ws = W(); if (!F()) return; ws.centred = true; update(); }
  function close(c = active()) {
    if (!c) return;
    if (c.float) return closeFloat(c);
    const ws = S.ws.find((w) => w.cols.includes(c)), i = ws.cols.indexOf(c);
    /* a window in fullscreen, or on its way back, goes at once: left to fade, it would sit there unseen and take clicks */
    const was = c === out;
    unfull(c);
    ws.cols.splice(i, 1);
    if (i < ws.focus) ws.focus--;
    ws.focus = Math.max(0, Math.min(ws.focus, ws.cols.length - 1));
    c.el.classList.add("closing");
    /* it fades for a moment, and must not hold on to the keyboard meanwhile */
    c.el.inert = true;
    if (was) c.el.remove(); else setTimeout(() => c.el.remove(), reduce() ? 0 : 260);
    if (c.spec.onClose) c.spec.onClose();
    update();
  }
  function ws(d) { gotoWs(S.cur + d); }
  function gotoWs(i) { if (i < 0 || i >= S.ws.length) return; S.cur = i; if (F()) hot = null; update(); }
/* past the first or last window: on to the neighbouring workspace, landing on its nearest window */
  const atEdge = (d) => { const w = W(); return !w.cols.length || (d > 0 ? w.focus >= w.cols.length - 1 : w.focus <= 0); };
  function spill(d) {
    const t = S.cur + d;
    /* nowhere to go. A swipe or drag may have moved the strip on the way here, so put it back as well */
    if (t < 0 || t >= S.ws.length) { update(); return bump(d); }
    const w = S.ws[t]; w.focus = d > 0 ? 0 : Math.max(0, w.cols.length - 1); gotoWs(t);
  }
  function bump(d) { const c = F(); if (!c || reduce()) return; c.el.animate([{ translate: "0" }, { translate: `${d * 14}px` }, { translate: "0" }], { duration: 260, easing: "ease-out" }); }
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- layout ---------- */
  function layout() {
    S.W = vp.clientWidth;
    /* the same breakpoint as @media (max-width: 700px) in desk.css, which turns the 85 percent zoom off */
    S.phone = S.W <= 700;
    /* the phone layout moves the bar and the dock, so switch it before measuring the height they leave */
    root.classList.toggle("phone", S.phone);
    S.H = vp.clientHeight;
    const g = (S.gap = S.phone ? Math.min(10, opts.gap ?? 16) : opts.gap ?? 16);
    /* workspaces sit a little apart, so window shadows can spill past the bottom edge without showing the next one */
    const st = (S.step = S.H + 64);
    S.ws.forEach((ws, wi) => {
      ws.el.style.height = S.H + "px";
      ws.el.style.top = wi * st + "px";
      let x = g;
      ws.cols.forEach((c, ci) => {
        /* a window can share its column with the one before it, stacked underneath; the top one sets the width */
        const top = upper(ws, ci), low = upper(ws, ci + 1), lead = top || c;
        const px = S.phone || lead.full ? S.W - 2 * g : Math.round(WIDTHS[lead.w] * (S.W - g) - g);
        if (top) x = top.x;
        const h = top || low ? Math.round((S.H - 3 * g) / 2) : S.H - 2 * g, y = top ? 2 * g + h : g;
        c.x = x; c.px = px; c.y = y; c.ph = h;
        const wl = c.el.querySelector(".wl"), wt = lead.full ? "full" : WLABEL[lead.w] || "";
        if (wl.textContent !== wt) { wl.textContent = wt; wl.parentElement.setAttribute("aria-label", "Cycle width, now " + wt); }
        if (c !== kc) put(c.el, x, y, px, h);
        c.el.classList.toggle("focused", wi === S.cur && ci === ws.focus);
        c.el.classList.toggle("active-in-ws", ci === ws.focus);
        if (!low) x += px + g;
      });
      ws.total = x;
      ws.el.classList.toggle("is-empty", !ws.cols.length);
      ws.el.classList.toggle("current", wi === S.cur);
      const c = ws.cols[ws.focus];
      if (c) {
        if (S.phone) ws.cam = c.x - g;
        else if (ws.centred || opts.alwaysCentre) ws.cam = c.x + c.px / 2 - S.W / 2;
        else {
          if (c.x - g < ws.cam) ws.cam = c.x - g;
          else if (c.x + c.px + g > ws.cam + S.W) ws.cam = c.x + c.px + g - S.W;
          ws.cam = Math.max(0, Math.min(ws.cam, Math.max(0, ws.total - S.W)));
          if (c.x - g < ws.cam) ws.cam = c.x - g;
        }
      } else ws.cam = 0;
      ws.strip.style.transform = `translateX(${-ws.cam}px)`;
    });
    if (S.overview) {
      /* sized so two and a half workspaces fit; the camera follows the current one and stops at the ends */
      const padF = 0.08, s = (1 - 2 * padF) / 2.5, n = S.ws.length, pad = S.H * padF;
      /* in the overview the workspaces pull closer together than their scrolling stride */
      const pull = 28, sto = st - pull;
      S.ws.forEach((ws, i) => (ws.el.style.translate = `0 ${-i * pull}px`));
      const tot = s * (n * sto - 64 + pull);
      let y = S.H / 2 - s * (S.cur * sto + S.H / 2);
      if (tot + 2 * pad <= S.H) y = (S.H - tot) / 2;
      else y = Math.max(S.H - tot - pad, Math.min(pad, y));
      stack.style.transform = `translate(${S.W / 2 - (s * S.W) / 2}px, ${y}px) scale(${s})`;
    } else { stack.style.transform = `translateY(${-S.cur * st}px)`; S.ws.forEach((ws) => (ws.el.style.translate = "")); }
    root.classList.toggle("overview", S.overview);
    if (kc) {
      /* the whole screen as the window's own strip sees it, with a border that is thinner on phones. The window's edge comes on top of its width and height, so leave it out of them */
      const v = vp.getBoundingClientRect(), r = root.getBoundingClientRect(), z = zoom(), w = r.width / z, h = r.height / z;
      const x = homeOf(kc).cam + (r.left - v.left) / z, y = (r.top - v.top) / z, b = S.phone ? 6 : opts.bezel ?? 12, edge = 2 * (b + parseFloat(getComputedStyle(kc.el).borderLeftWidth));
      put(kc.el, x + b, y + b, w - edge, h - edge);
      /* the shade reaches a screen further each way, as the strip may still be sliding into place */
      put(KL, x - w, y - h, 3 * w, 3 * h);
    }
  }
  const put = (el, x, y, w, h) => Object.assign(el.style, { width: w + "px", height: h + "px", transform: `translate(${x}px, ${y}px)` });
  const homeOf = (c) => S.ws.find((w) => w.cols.includes(c));
  /* only what is on screen can take the keyboard: `inert` leaves out the other workspaces, windows scrolled out of view, and everything behind a fullscreen window.
     The overview shows several workspaces as pictures to pick from, so there the windows stay clickable and only their contents are left out */
  function reach() {
    const off = (el, v) => { if (el && el.inert !== v) el.inert = v; };
    root.querySelectorAll(":scope > .skip, :scope > .bar").forEach((el) => off(el, !!kc));
    /* the overview hides the dock too */
    off(root.querySelector(":scope > .dock"), !!kc || S.overview);
    const inside = (c) => c.el.querySelectorAll(":scope > .wb, :scope > .tb > .tb-b").forEach((el) => off(el, S.overview));
    S.ws.forEach((ws, i) => {
      off(ws.el, !S.overview && i !== S.cur);
      ws.cols.forEach((c) => {
        /* a neighbour showing more than a sliver counts as on screen */
        const shown = c.x < ws.cam + S.W - 4 && c.x + c.px > ws.cam + 4;
        off(c.el, kc ? c !== kc : !S.overview && !shown);
        inside(c);
      });
    });
    S.floats.forEach((c) => { off(c.el, !!kc || S.overview || (!c.float.sticky && c.float.ws !== S.cur)); inside(c); });
  }

  /* ---------- fullscreen: the window grows out of its strip to fill the screen, inside a bezel ---------- */
  /* It never leaves its strip: moving it in the page would restart a live site and lose its place. Instead `lifted` raises the whole viewport over the bar and the dock and stops it cutting off its edges (engine.css), and the shade goes into the same strip, between this window and its neighbours */
  const KL = document.createElement("div");
  KL.className = "kiosk-layer";
  S.ws[0].strip.appendChild(KL);
  KL.addEventListener("click", () => fullscreen(false));
  /* `kc` is the window in fullscreen. `out` is that one too, and stays set while it shrinks back, until it lands */
  let kc = null, out = null, turn = 0;
  /* CSS zoom on the root scales the whole desk; pointer and rect values arrive in screen pixels, so divide by it */
  const zoom = () => parseFloat(getComputedStyle(root).zoom) || 1;
  /* the window is an ordinary tiled one again. `snap` puts it straight in its place, without the rest of its way back */
  function land(snap) {
    const { el } = out;
    turn++; out = null;
    if (snap) el.style.transition = "none";
    el.classList.remove("kiosk"); root.classList.remove("lifted");
    if (snap) { layout(); void el.offsetWidth; el.style.transition = ""; }
  }
  /* take a window out of fullscreen now, or finish its way back, before it moves somewhere else */
  function unfull(c) { if (kc === c) fullscreen(false, true); else if (out === c) land(true); }
  /* `instant` lands the window before returning and leaves the update() to the caller */
  function fullscreen(v, instant) {
    const on = v ?? !kc;
    if (on && !kc) {
      const c = F(); if (!c) return;
      if (S.overview) toggleOverview(false);
      hot = null;
      dropHold();
      if (out && out !== c) land(true);
      /* still on its way back: it turns round from where it is */
      turn++;
      const { strip } = homeOf(c);
      /* the shade starts clear in its new strip, so that it still fades in */
      if (KL.parentNode !== strip) { strip.appendChild(KL); void getComputedStyle(KL).backgroundColor; }
      kc = out = c;
      c.el.classList.add("kiosk"); root.classList.add("kiosk-on", "lifted");
      layout();
      reach();
      c.el.focus({ preventScroll: true });
      if (c.spec.onFullscreen) c.spec.onFullscreen(true, c);
      listeners.forEach((f) => f(api));
    } else if (!on && kc) {
      const c = kc; kc = null;
      root.classList.remove("kiosk-on");
      if (instant) land(true);
      else {
        layout();
        /* land once the browser has drawn the whole way back, not after a fixed time: a busy computer can still be at the start of it by then */
        const mine = ++turn, moves = c.el.getAnimations().filter((a) => a instanceof CSSTransition);
        Promise.allSettled(moves.map((a) => a.finished)).then(() => { if (mine === turn) { land(); update(true); } });
      }
      reach();
      if (c.spec.onFullscreen) c.spec.onFullscreen(false, c);
    }
  }

  /* ---------- floating windows: above the strip, draggable, optionally pinned to every workspace ---------- */
  const FL = document.createElement("div");
  FL.className = "float-layer";
  vp.appendChild(FL);
  S.floats = [];
  let lastFloat = null;
  /* raise with z-index, not by moving the element: re-appending it on pointerdown swallowed the click, so buttons in floats did nothing */
  let zTop = 1;
  function front(c) { if (c.el.parentNode !== FL) FL.appendChild(c.el); c.el.style.zIndex = ++zTop; lastFloat = c; S.floats.forEach((f) => f.el.classList.toggle("float-top", f === c)); }
  /* where a window opens: its size, and the side it keeps to. Give a function when that depends on the screen */
  const home = (spec) => (typeof spec.float === "function" ? spec.float() : spec.float) || {};
  /* `set` holds only what the visitor chose by dragging, and the rest comes from home(). x, y, w, and h are worked out from those every time and never kept, so a window squeezed by a small screen gets its size and place back on a bigger one */
  function fitFloat(c) {
    const f = c.float, o = home(c.spec), { w = o.w || 340, h = o.h || 220 } = f.set;
    f.w = Math.max(220, Math.min(w, S.W - 16)); f.h = Math.max(120, Math.min(h, S.H - 16));
    const { x = o.x === "left" ? 16 : o.x === "centre" ? (S.W - f.w) / 2 : S.W - f.w - 16, y = o.y === "top" ? 16 : o.y === "centre" ? (S.H - f.h) / 2 : S.H - f.h - 16 } = f.set;
    f.x = Math.max(8, Math.min(x, S.W - f.w - 8)); f.y = Math.max(8, Math.min(y, S.H - f.h - 8));
  }
  function openFloat(spec, rect, opt) {
    const c = makeCol(spec);
    c.float = { sticky: !!home(spec).sticky, ws: S.cur, set: rect ? { x: rect.left, y: rect.top, w: rect.width, h: rect.height } : {} };
    c.el.classList.add("floating");
    S.floats.push(c);
    front(c);
    use(c, opt);
    update();
    return c;
  }
  function closeFloat(c) {
    /* a double click on its close button asks twice */
    if (!S.floats.includes(c)) return;
    S.floats.splice(S.floats.indexOf(c), 1);
    /* give the keyboard back to where it was: another floating window, or the button that opened this one */
    const inside = c.el.contains(document.activeElement), back = colOf(c.from);
    if (inside) document.activeElement.blur();
    if (hot === c) hot = back && back.float ? back : null;
    c.el.classList.add("closing");
    c.el.inert = true;
    setTimeout(() => c.el.remove(), reduce() ? 0 : 260);
    if (c.spec.onClose) c.spec.onClose();
    update();
    if (inside && active()?.el.contains(c.from)) c.from.focus({ preventScroll: true });
  }
  function togglePin(c) { c.float.sticky = !c.float.sticky; c.float.ws = S.cur; update(); toast(c.float.sticky ? "Pinned" : "Unpinned", c.float.sticky ? `${esc(c.spec.title)} now follows you to every workspace.` : `${esc(c.spec.title)} stays on this workspace.`, 2200); }
  function toggleFloat(c) {
    c = c || active();
    if (!c) return;
    /* moving it drops the browser's focus: remember a text box, such as the Terminal's */
    const a = document.activeElement, typing = c.el.contains(a) && isTyping(a);
    if (c.float) {
      c.drop?.();
      S.floats.splice(S.floats.indexOf(c), 1);
      delete c.float;
      hot = null;
      c.el.classList.remove("floating", "away", "float-top");
      Object.assign(c.el.style, { width: "", height: "" });
      const ws = W(), at = ws.cols.length ? ws.focus + 1 : 0;
      ws.cols.splice(at, 0, c); ws.focus = at; seat(ws);
      update();
    } else {
      unfull(c);
      const ws = S.ws.find((w) => w.cols.includes(c));
      const r = { left: c.x - ws.cam + 30, top: S.gap + 30, width: Math.min(c.px, 460), height: Math.min(S.H - 2 * S.gap - 60, 420) };
      ws.cols.splice(ws.cols.indexOf(c), 1);
      ws.focus = Math.max(0, Math.min(ws.focus, ws.cols.length - 1));
      c.float = { sticky: false, ws: S.cur, set: { x: r.left, y: r.top, w: r.width, h: r.height } };
      c.el.classList.add("floating");
      c.el.classList.remove("focused");
      S.floats.push(c); front(c);
      seen = F(); hot = c;
      update();
    }
    if (typing) a.focus({ preventScroll: true });
  }
  function dragFloat(c) {
    const start = (e, mode) => {
      if (!c.float || e.button > 0 || c.el.classList.contains("dragging")) return;
      e.preventDefault();
      front(c);
      const sx = e.clientX, sy = e.clientY, f = { ...c.float }, z = zoom();
      let moved = false;
      c.el.classList.add("dragging");
      /* follow only the finger that started the drag */
      const mv = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z, set = c.float.set;
        /* a finger trembles during a tap, and that is not choosing a new place */
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        moved = true;
        const want = mode === "move" ? { x: f.x + dx, y: f.y + dy } : { x: f.x, y: f.y, w: f.w + dx, h: f.h + dy };
        Object.assign(set, want);
        layoutFloats();
        /* remember where it stopped, not how far past the edge the pointer went */
        for (const k in want) set[k] = c.float[k];
      };
      /* a phone can cancel a touch instead of finishing it, and that ends the drag too */
      const up = (ev) => { if (ev.pointerId === e.pointerId) c.drop(); };
      /* tiling the window half-way through ends it as well */
      c.drop = () => { c.drop = null; c.el.classList.remove("dragging"); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    };
    c.el.querySelector(".tb").addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) start(e, "move"); });
    c.el.querySelector(".rz").addEventListener("pointerdown", (e) => start(e, "size"));
    c.el.addEventListener("pointerdown", (e) => {
      if (!c.float) return;
      front(c);
      if (hot !== c && !c.el.contains(document.activeElement)) c.from = document.activeElement;
      hot = c;
      /* starting a drag stops the browser moving the keyboard here, so a slider or text box would keep it */
      if (e.target.closest(".tb, .rz") && !e.target.closest("button")) c.el.focus({ preventScroll: true });
    });
  }
  function layoutFloats() {
    S.floats.forEach((c) => {
      const f = c.float;
      fitFloat(c);
      Object.assign(c.el.style, { width: f.w + "px", height: f.h + "px", transform: `translate(${f.x}px, ${f.y}px)` });
      c.el.classList.toggle("away", !f.sticky && f.ws !== S.cur);
      c.el.classList.toggle("pinned", f.sticky);
      if (c.spec.onLayout) c.spec.onLayout(c);
    });
  }

  /* `calm` is for a redraw that opened and switched nothing, such as new colours or a new size: whatever has the keyboard keeps it, a button in the bar included */
  function update(calm) {
    if (kc && F() !== kc) fullscreen(false, true);
    /* a window still shrinking back stays with its workspace when the visitor moves on */
    else if (out && !W().cols.includes(out)) land(true);
    const before = document.activeElement;
    layout();
    layoutFloats();
    reach();
    const c = F();
    const a = held();
    /* the keyboard was in something that is now out of sight: let go of it, and remember a text box, such as the Terminal's, for when its window is back in use */
    if (a !== before && before.closest("[inert]")) { const w = colOf(before); if (w && isTyping(before)) w.kept = before; before.blur(); }
    /* a click inside a frame never reaches this page, so look for it here */
    if (a.tagName === "IFRAME" && FL.contains(a)) hot = colOf(a);
    /* the focused tiled window has changed, so that is the one in use now; an empty workspace has none to change to */
    if (c !== seen) { seen = c; if (c) hot = null; }
    const on = active();
    if (on && !idle && !popped() && !S.overview && !on.el.contains(a) && !a.closest("[data-keep-focus]") && !isTyping(a) && !(calm && a !== document.body)) { giveKeys(on.kept || on.el); on.kept = null; }
    if (c && c.spec.onFocus) c.spec.onFocus(c);
    syncDock();
    listeners.forEach((f) => f(api));
  }
  /* a fullscreen window would cover the overview, so it goes back to its place first */
  function toggleOverview(v) { const on = v ?? !S.overview; if (on && out) unfull(out); S.overview = on; update(); }
  addEventListener("resize", () => update(true));
  /* the space can also change size without the browser window doing so: the bar slides when it is attached or detached, and after a rotation. Follow it, so the windows always fill it */
  new ResizeObserver(() => { if (vp.clientWidth === S.W && vp.clientHeight === S.H) return; layout(); layoutFloats(); reach(); }).observe(vp);
  /* reaching a window with Tab counts as using it, and slides a partly visible one into view */
  root.addEventListener("focusin", (e) => { const c = colOf(e.target); if (!c || S.overview) return; hot = c.float ? c : null; if (!c.float) focusEl(c); });

  function setAccent(el, a) { if (!a) return; el.style.setProperty("--accent", `var(--${a})`); el.style.setProperty("--accent-ink", `var(--${a}-ink, var(--${a}))`); }
  /* ---------- dock ---------- */
  const dock = root.querySelector(".dock");
  if (dock && opts.dock) {
    /* the dock takes app ids, or groups of them: { name, ws, items } puts a labelled group per workspace */
    const btn = (id, wsI, a = opts.apps[id], extra = "") => {
      return `<button type="button" class="dk${extra}" data-app="${id}"${wsI != null ? ` data-ws="${wsI}"` : ""} style="--accent:var(--${a.accent || "a1"});--accent-ink:var(--${a.accent || "a1"}-ink, var(--${a.accent || "a1"}))" aria-label="${esc(a.dockLabel || a.title)}"><span class="dk-ic">${a.icon}</span><span class="dk-l">${esc(a.dockLabel || a.title)}</span><span class="dk-tip">${esc(a.dockLabel || a.title)}${a.hotkey ? ` <kbd>${a.hotkey}</kbd>` : ""}</span><span class="dk-run"></span></button>`;
    };
    dock.innerHTML = opts.dock.map((x) => typeof x === "string" ? btn(x) :
      `<div class="dk-g"${x.ws != null ? ` data-g="${x.ws}"` : ""} role="group" aria-label="${esc(x.name)}"><button type="button" class="dk-gl"${x.ws != null ? ` data-goto="${x.ws}" title="Go to workspace ${x.ws + 1}: ${esc(x.name)} (${x.ws + 1})"` : " disabled"}>${x.ws != null ? `<b>${x.ws + 1}</b>` : `<b>${ICON.grid}</b>`}<span>${esc(x.name)}</span></button>${x.items.map((id) => btn(id, x.ws)).join("")}</div>`).join("");
    dock.classList.toggle("grouped", opts.dock.some((x) => typeof x !== "string"));
    let dAcc = 0, dLast = 0;
    dock.addEventListener("wheel", (e) => {
      e.preventDefault();
      dAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const now = Date.now();
      if (Math.abs(dAcc) > 50 && now - dLast > 240) { focusCol(dAcc > 0 ? 1 : -1); dAcc = 0; dLast = now; }
    }, { passive: false });
    /* a hidden dock leaves a strip in view at the bottom edge, and its buttons reach into it. A tap there only brings the dock up: nobody means to press a button they cannot see */
    let tucked = false;
    dock.addEventListener("pointerdown", () => { const r = dock.getBoundingClientRect(); tucked = root.getBoundingClientRect().bottom - r.top < r.height / 2; }, true);
    /* `detail` is 0 when a key pressed the button, which already brought the dock up */
    dock.addEventListener("click", (e) => { if (tucked && e.detail) { e.preventDefault(); e.stopPropagation(); } tucked = false; }, true);
    dock.addEventListener("click", (e) => {
      const g = e.target.closest("[data-goto]");
      if (g) return gotoWs(+g.dataset.goto);
      const b = e.target.closest(".dk");
      if (b && b.classList.contains("dk-tmp")) { const h = find(b.dataset.app); if (h) { S.cur = h[0]; S.ws[h[0]].focus = h[1]; if (S.overview) S.overview = false; update(); } return; }
      if (b) open(b.dataset.app, b.dataset.ws != null ? { ws: +b.dataset.ws } : {});
    });
    /* windows opened from inside other windows (a project, a site) get a dock button in their workspace's group while they are open */
    dock.tmp = (ws, wi) => {
      const g = dock.querySelector(`.dk-g[data-g="${wi}"]`);
      if (!g) return;
      const keys = new Set(ws.cols.map((c) => c.key));
      g.querySelectorAll(".dk-tmp").forEach((b) => { if (!keys.has(b.dataset.app)) b.remove(); });
      ws.cols.forEach((c) => {
        if (g.querySelector(`.dk[data-app="${CSS.escape(c.key)}"]`)) return;
        g.insertAdjacentHTML("beforeend", btn(c.key, wi, c.spec, " dk-tmp"));
      });
    };
  }
  function syncDock() {
    if (!dock) return;
    if (dock.tmp) S.ws.forEach(dock.tmp);
    dock.querySelectorAll(".dk").forEach((b) => {
      const h = find(b.dataset.app), fl = S.floats.find((c) => c.key === b.dataset.app);
      b.classList.toggle("running", !!h || !!fl);
      b.classList.toggle("is-focused", !!h && h[0] === S.cur && W().focus === h[1]);
    });
    dock.querySelectorAll(".dk-g[data-g]").forEach((g) => g.classList.toggle("current", +g.dataset.g === S.cur));
  }

  /* ---------- pop-ups: the launcher, the shortcuts list, and the session menu cover the desk ---------- */
  /* while one is open it has the keyboard: Esc closes it, Tab stays inside it, and no desk shortcut runs (see the keydown handler). Closing it gives the keyboard back to where it was */
  const pops = [];
  const popped = () => pops.find((p) => !p.el.hidden);
  function popup(el, first) {
    const p = { el, from: null };
    /* `v` opens or closes it; nothing switches it. `to` is where the keyboard goes on closing, instead of back to where it was */
    p.show = (v, to) => {
      const on = v ?? el.hidden;
      if (on === !el.hidden) return;
      if (on) { p.from = held(); el.hidden = false; first().focus({ preventScroll: true }); }
      else { el.hidden = true; giveKeys(to || p.from); p.from = null; }
    };
    p.tab = (back) => {
      const all = [...el.querySelectorAll("a[href], button, input")].filter(reachable), i = all.indexOf(document.activeElement);
      if (all.length) all[(i < 0 ? (back ? all.length - 1 : 0) : i + (back ? -1 : 1) + all.length) % all.length].focus();
    };
    pops.push(p);
    return p;
  }

  /* ---------- launcher ---------- */
  const L = document.createElement("div");
  L.className = "launcher";
  L.hidden = true;
  L.innerHTML = `<div class="ln-box" role="dialog" aria-modal="true" aria-label="Launcher"><input id="ln-q" autocomplete="off" spellcheck="false" placeholder="Search apps, projects, and commands"><ul class="ln-list"></ul><p class="ln-foot"><kbd>Enter</kbd> open <kbd>Up</kbd><kbd>Down</kbd> choose <kbd>Esc</kbd> close</p></div>`;
  root.appendChild(L);
  const Lq = L.querySelector("input"), Ll = L.querySelector("ul");
  let Litems = [], Lsel = 0;
  function launcherItems() {
    const base = Object.keys(opts.apps).filter((k) => !opts.apps[k].hidden).map((k) => ({ label: opts.apps[k].title, hint: "App", icon: opts.apps[k].icon, run: () => open(k) }));
    return base.concat((opts.launcherExtras || (() => []))(api));
  }
  function renderL() {
    const q = Lq.value.trim().toLowerCase();
    Litems = launcherItems().filter((i) => !q || (i.label + " " + i.hint).toLowerCase().includes(q)).slice(0, 8);
    Lsel = Math.min(Lsel, Math.max(0, Litems.length - 1));
    Ll.innerHTML = Litems.length ? Litems.map((it, i) => `<li class="${i === Lsel ? "sel" : ""}" data-i="${i}"><span class="ln-ic">${it.icon || ""}</span><span class="ln-l">${esc(it.label)}</span><span class="ln-h">${esc(it.hint)}</span></li>`).join("") : `<li class="none">Nothing matches. Try "resume" or "5-axis".</li>`;
  }
  const lp = popup(L, () => Lq);
  function launcher(v) { if (L.hidden && v !== false) { Lq.value = ""; Lsel = 0; renderL(); } lp.show(v); }
  /* what was picked may open a window, so the keyboard goes to the desk first, not back to a text box that would hold on to it */
  function pick(it) { lp.show(false, active()?.el); if (it) it.run(); }
  Lq.addEventListener("input", () => { Lsel = 0; renderL(); });
  Lq.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { Lsel = (Lsel + 1) % Math.max(1, Litems.length); renderL(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { Lsel = (Lsel - 1 + Litems.length) % Math.max(1, Litems.length); renderL(); e.preventDefault(); }
    /* it closes the launcher, so stop here: the desk would take the same key for its own */
    else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); pick(Litems[Lsel]); }
  });
  Ll.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) pick(Litems[+li.dataset.i]); });
  L.addEventListener("click", (e) => { if (e.target === L) launcher(false); });

  /* ---------- hotkey overlay ---------- */
  const HK = document.createElement("div");
  HK.className = "hotkeys";
  HK.hidden = true;
  const keys = [
    ["H / Left", "Focus column to the left"], ["L / Right", "Focus column to the right"],
    ["Shift + H / L", "Move column left or right"], ["K / J, Up / Down", "Workspace up or down"],
    ["1 to " + S.ws.length, "Jump to a workspace"], ["Shift + J / K", "Move window to another workspace"],
    ["R", "Cycle width: 1/3, 1/2, 2/3"], ["F", "Maximise column"], ["Shift + F", "Fullscreen window"], ["V", "Float the window, or tile it again"], ["Shift + V", "Tile the last floating window"], ["C", "Centre column"],
    ["Q", "Close window"], ["O", "Overview"], ["D or Space", "Launcher"], ["T", "Terminal"], ["Esc", "Leave a text box, close overlays"],
  ].concat(opts.extraKeys || []);
  HK.innerHTML = `<div class="hk-box" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" tabindex="-1"><h2>Important hotkeys</h2><p class="hk-sub">Every key works on its own, or with <kbd>Alt</kbd> held (the Mod key). With <kbd>Alt</kbd> they work even while typing.</p><dl>${keys.map(([k, v]) => `<div><dt>${k.split(" ").map((p) => (/^[A-Za-z0-9]+$/.test(p) && p !== "or" && p !== "to" ? `<kbd>${p}</kbd>` : p)).join(" ")}</dt><dd>${v}</dd></div>`).join("")}</dl><p class="hk-sub">${opts.eggHint || "There are a few secrets. The terminal is a good place to start."}</p></div>`;
  root.appendChild(HK);
  const hp = popup(HK, () => HK.querySelector(".hk-box")), hotkeys = hp.show;
  HK.addEventListener("click", () => hotkeys(false));

  /* ---------- toasts ---------- */
  const T = document.createElement("div");
  T.className = "toasts";
  T.setAttribute("aria-live", "polite");
  root.appendChild(T);
  function toast(title, body, ms = 3600, force) {
    if (root.classList.contains("dnd") && !force) return;
    const n = document.createElement("div");
    n.className = "toast";
    n.innerHTML = `<strong>${esc(title)}</strong>${body ? `<span>${body}</span>` : ""}`;
    T.appendChild(n);
    setTimeout(() => { n.classList.add("out"); setTimeout(() => n.remove(), 300); }, ms);
  }

  /* ---------- input ---------- */
  /* a text box takes every letter; a slider or a tick box is an <input> too, but only needs the keys that work it */
  const isTyping = (el) => !!el && (el.matches?.("input:not([type=range], [type=checkbox], [type=radio], [type=file]), textarea") || el.isContentEditable);
  /* the keys a control uses itself, so the desk leaves them alone: Space and Enter press a button, and the arrow, Home, End, and Page keys move a slider or a clip. Alt gives the moving keys back to the desk */
  const needsKey = (el, k, alt) => {
    /* a text box only gets here with Alt held, and then every key is the desk's */
    if (!el.matches || isTyping(el)) return false;
    const slider = el.matches("input[type=range]"), clip = el.closest("video, audio");
    if (k === "Space" || k === "Enter") return !slider && !!(clip || el.closest("button, a, input"));
    return !alt && !!(slider || clip) && /^(Arrow|Home|End|Page)/.test(k);
  };
  const seq = [];
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (e.key !== "Tab") idle = false;
    const p = popped();
    if (p) {
      if (e.key === "Escape" || (e.code === "Slash" && p === hp)) { e.preventDefault(); p.show(false); }
      else if (e.key === "Tab") { e.preventDefault(); p.tab(e.shiftKey); }
      /* Alt and an arrow would leave the page, so only a text box keeps its Alt keys */
      else if (e.altKey && !isTyping(e.target)) e.preventDefault();
      return;
    }
    const typing = isTyping(e.target);
    if (typing && !e.altKey) { if (e.key === "Escape") { const c = active(); e.target.blur(); c?.el.focus({ preventScroll: true }); } return; }
    seq.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (seq.length > 12) seq.shift();
    for (const egg of opts.eggs || []) {
      const s = egg.seq;
      if (seq.slice(-s.length).join(",") === s.join(",")) { seq.length = 0; egg.run(api); }
    }
    const sh = e.shiftKey, k = e.code;
    const act = {
      ArrowLeft: () => (sh ? moveCol(-1) : focusCol(-1)), KeyH: () => (sh ? moveCol(-1) : focusCol(-1)),
      ArrowRight: () => (sh ? moveCol(1) : focusCol(1)), KeyL: () => (sh ? moveCol(1) : focusCol(1)),
      ArrowUp: () => (sh ? moveToWs(-1) : ws(-1)), KeyK: () => (sh ? moveToWs(-1) : ws(-1)),
      ArrowDown: () => (sh ? moveToWs(1) : ws(1)), KeyJ: () => (sh ? moveToWs(1) : ws(1)),
      Home: () => focusTo(0), End: () => focusTo(-1),
      KeyR: cycleWidth, KeyF: () => (sh ? fullscreen() : maximise()), KeyC: centre, KeyQ: () => close(),
      KeyO: () => toggleOverview(), KeyD: () => launcher(true), Space: () => launcher(true),
      KeyT: () => open("terminal"),
      KeyV: () => (sh ? lastFloat && S.floats.includes(lastFloat) && toggleFloat(lastFloat) : toggleFloat()),
      Slash: () => hotkeys(), Escape: () => { if (kc) fullscreen(false); else if (S.overview) toggleOverview(false); },
      Enter: () => S.overview && toggleOverview(false),
    }[k] || (/^Digit[1-9]$/.test(k) ? () => gotoWs(+k.slice(5) - 1) : null);
    const own = opts.keys && opts.keys[k];
    if (own) { e.preventDefault(); own(api, e); return; }
    if (act) {
      if (needsKey(e.target, k, e.altKey)) return;
      if (k === "ArrowUp" || k === "ArrowDown") { const wb = e.target.closest && e.target.closest(".wb"); if (wb && wb.scrollHeight > wb.clientHeight && !e.altKey) return; }
      e.preventDefault();
      act();
    }
  });
  let acc = 0, lastWheel = 0, lastEvt = 0, edge = 0, edgeT = 0, fresh = false;
  vp.addEventListener("click", (e) => { if (S.overview && !e.target.closest(".ws")) toggleOverview(false); });
  let oAcc = 0, oLast = 0;
  /* a fullscreen window has the screen to itself, so scrolling, swiping, and dragging in it never move the desk behind it (`kc` below) */
  vp.addEventListener("wheel", (e) => {
    if (kc) return;
    if (S.overview) {
      /* over a workspace: slide its windows along, like H and L; anywhere else: step between workspaces */
      e.preventDefault();
      oAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const now = Date.now();
      if (Math.abs(oAcc) <= 50 || now - oLast <= 260) return;
      const dir = oAcc > 0 ? 1 : -1; oAcc = 0; oLast = now;
      const wsEl = e.target.closest(".ws"), w = wsEl && S.ws.find((x) => x.el === wsEl);
      if (w) { const f = Math.max(0, Math.min(w.cols.length - 1, w.focus + dir)); if (f !== w.focus) { w.focus = f; update(); } }
      else gotoWs(S.cur + dir);
      return;
    }
    const inBody = e.target.closest(".wb");
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (inBody && !horiz && !e.shiftKey) return;
    e.preventDefault();
    const d = horiz ? e.deltaX : e.deltaY;
    const now = Date.now();
    /* a pause means a new gesture: start counting afresh so leftovers from the last one cannot push the wrong way */
    if (now - lastEvt > 180) { fresh = true; acc = 0; }
    lastEvt = now;
    acc += d;
    if (Math.abs(acc) > 60 && now - lastWheel > 280) {
      const dir = acc > 0 ? 1 : -1; acc = 0; lastWheel = now;
      if (!atEdge(dir)) { edge = 0; focusCol(dir); }
      /* at the end of the strip the first push only nudges; a second, separate push moves workspace, so a flick's momentum cannot skip ahead */
      else if (edge === dir && fresh && now - edgeT < 2000) { edge = 0; spill(dir); }
      else { edge = dir; edgeT = now; fresh = false; bump(dir); }
    }
  }, { passive: false });
  /* a swipe or a mouse drag holds the strip and moves it by hand. Letting go only gives it its smooth motion back, so always follow letGo() with something that runs update(), which puts the strip in its place */
  let strip = null;
  const letGo = () => { if (strip) strip.style.transition = ""; strip = null; };
  const slide = (dx) => {
    if (strip !== W().strip) { letGo(); strip = W().strip; strip.style.transition = "none"; }
    strip.style.transform = `translateX(${-W().cam + dx}px)`;
  };
  /* a touch that starts on a floating window or a slider belongs to it, so it never swipes the desk */
  let tx = 0, ty = 0, tz = 1, tid = null, lock = null;
  /* only the finger that started counts, until it lifts; a second one changes nothing */
  const finger = (list) => [...list].find((t) => t.identifier === tid);
  vp.addEventListener("touchstart", (e) => {
    /* phones reuse a finger's number once it has lifted, so one that lands with the old number is a new finger */
    if (kc || S.overview || (tid !== null && finger(e.touches) && !finger(e.changedTouches))) return;
    /* the last swipe never ended, because the page dropped what the finger was on */
    if (strip) { letGo(); update(); }
    const t = e.changedTouches[0]; tid = t.identifier; tx = t.clientX; ty = t.clientY; tz = zoom(); lock = t.target.closest(".float-layer, input[type=range]") ? "off" : null;
  }, { passive: true });
  vp.addEventListener("touchmove", (e) => {
    const t = finger(e.touches);
    if (S.overview || !t) return;
    const dx = t.clientX - tx, dy = t.clientY - ty;
    if (!lock && Math.abs(dx) + Math.abs(dy) > 10) lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
    /* the finger moves in screen pixels, the strip in the desk's own */
    if (lock === "x") slide(dx / tz);
  }, { passive: true });
  vp.addEventListener("touchend", (e) => {
    const t = finger(e.changedTouches);
    if (!t) return;
    const swiped = lock === "x", dx = t.clientX - tx;
    tid = lock = null;
    if (!swiped) return;
    letGo();
    if (Math.abs(dx) > 50) { const dir = dx < 0 ? 1 : -1; if (atEdge(dir)) spill(dir); else stepCol(dir); } else update();
  });
  vp.addEventListener("touchcancel", () => { const swiped = lock === "x"; tid = lock = null; if (swiped) { letGo(); update(); } });
  /* mouse: press and drag on the desktop or a tiled title bar to slide the strip, like a swipe.
     Inside a window, press and hold still for a moment first, so selecting text and clicking keep working. */
  /* resting the mouse in the outer 5 percent at the left or right, within the middle three fifths of the height, brings the next window that way into focus, and keeps stepping while it stays there */
  let hoverT = 0, hoverSide = 0;
  const glows = [-1, 1].map((d) => { const g = document.createElement("div"); g.className = "edge-glow " + (d < 0 ? "l" : "r"); g.setAttribute("aria-hidden", "true"); vp.append(g); return g; });
  const glow = (side, ms) => glows.forEach((g, j) => {
    const on = side === (j ? 1 : -1);
    g.classList.toggle("on", on);
    if (on) { g.classList.remove("fill"); void g.offsetWidth; g.style.setProperty("--fill", ms + "ms"); g.classList.add("fill"); }
  });
  const hoverOff = () => { clearTimeout(hoverT); hoverSide = 0; glow(0); };
  vp.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons || S.overview || S.phone || grab || kc) { if (hoverSide) hoverOff(); return; }
    const r = vp.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    /* only the middle three fifths of the screen height counts, and never a title bar, so reaching for a close button does not scroll the desk */
    const side = e.target.closest(".float-layer, .tb") || y < 0.2 || y > 0.8 ? 0 : x < 0.05 ? -1 : x > 0.95 ? 1 : 0;
    if (side === hoverSide) return;
    clearTimeout(hoverT); hoverSide = side;
    const wait = (ms) => { if (atEdge(side)) return glow(0); glow(side, ms); hoverT = setTimeout(tick, ms); };
    const tick = () => { if (hoverSide !== side) return; stepCol(side); wait(750); };
    if (side) wait(350); else glow(0);
  });
  vp.addEventListener("pointerleave", hoverOff);
  let grab = null, holdT = 0;
  const HOLD = 280;
  vp.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || kc || S.overview || !W().cols.length) return;
    if (e.target.closest("input, textarea, select, iframe, .rz, .float-layer, .tb button")) return;
    const inside = !!e.target.closest(".wb");
    grab = { x: e.clientX, y: e.clientY, on: false, ready: !inside, z: zoom() };
    clearTimeout(holdT);
    if (inside) holdT = setTimeout(() => {
      if (!grab || grab.on) return;
      grab.ready = grab.held = true; root.classList.add("grab-ready"); getSelection().removeAllRanges();
    }, HOLD);
  });
  addEventListener("pointermove", (e) => {
    if (!grab) return;
    const dx = (e.clientX - grab.x) / grab.z, dy = (e.clientY - grab.y) / grab.z;
    /* moving before the hold completes means the visitor is selecting or scrolling: let them */
    if (!grab.ready) { if (Math.abs(dx) > 6 || Math.abs(dy) > 6) { clearTimeout(holdT); grab = null; } return; }
    if (!grab.on) { if (Math.abs(dx) < 8) return; grab.on = true; root.classList.add("grabbing"); getSelection().removeAllRanges(); }
    e.preventDefault();
    slide(dx);
  });
  /* once a hold has started a grab, stop the browser selecting text or dragging pictures instead */
  addEventListener("selectstart", (e) => { if (grab && grab.ready) e.preventDefault(); });
  /* forget a swipe, a drag, or a resting mouse that is still going; follow it with something that lays the desk out */
  function dropHold() { hoverOff(); clearTimeout(holdT); tid = lock = grab = null; root.classList.remove("grab-ready", "grabbing"); letGo(); }
  addEventListener("pointercancel", () => { if (!grab) return; dropHold(); update(); });
  addEventListener("pointerup", (e) => {
    const g = grab; grab = null;
    clearTimeout(holdT); root.classList.remove("grab-ready");
    /* a long press that never moved is not a click either */
    if (g && g.held && !g.on) dragEnd = Date.now();
    if (!g || !g.on) return;
    root.classList.remove("grabbing");
    letGo();
    const dx = (e.clientX - g.x) / g.z, dir = dx < 0 ? 1 : -1, cw = F() ? F().el.offsetWidth : S.W / 2;
    /* one window per column-width dragged, at least one once past 60px; past either end it moves on to the next workspace */
    let n = Math.abs(dx) > 60 ? Math.max(1, Math.round(Math.abs(dx) / cw)) : 0;
    dragEnd = Date.now();
    if (!n) return update();
    while (n--) { if (atEdge(dir)) { spill(dir); break; } stepCol(dir); }
    dragEnd = Date.now();
  });
  /* the click that ends a drag should not also press whatever it lands on */
  let dragEnd = 0;
  addEventListener("click", (c) => { if (Date.now() - dragEnd < 60) { c.stopPropagation(); c.preventDefault(); } }, { capture: true });

  /* ---------- theme ---------- */
  root.querySelectorAll("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    const de = document.documentElement;
    const dark = de.dataset.theme ? de.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    de.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", de.dataset.theme); } catch (_) {}
    listeners.forEach((f) => f(api));
  }));

  /* the column (tiled or floating) that owns an element, and a way to make it the focused one */
  function colOf(el) { const w = el && el.closest && el.closest(".win"); if (!w) return null; for (const ws of S.ws) { const c = ws.cols.find((c) => c.el === w); if (c) return c; } return S.floats.find((c) => c.el === w) || null; }
  function select(c) { if (!c) return; const hit = find(c.key); if (hit) { S.cur = hit[0]; S.ws[hit[0]].focus = hit[1]; update(); } else if (S.floats.includes(c)) { front(c); update(); } }
  Object.assign(api, {
    S, open, close, focusCol, focusTo, moveCol, moveToWs, cycleWidth, maximise, centre, ws, gotoWs, find, get, onScreen, colOf, select, togglePin, widthLabel: (c) => WLABEL[c.w],
    fullscreen, isFullscreen: () => !!kc, openFloat, toggleFloat, closeFloat, floats: () => S.floats,
    setGap: (n) => { opts.gap = n; update(true); },
    overview: toggleOverview, launcher, hotkeys, popup, popped, giveKeys, toast, update: () => update(true),
    onChange: (f) => listeners.push(f), focused: F, current: W, root, vp,
  });
  opts.workspaces.forEach((w, i) => (w.open || []).forEach((id) => open(id, { ws: i, silent: true, end: true })));
  S.ws.forEach((w) => { w.focus = 0; w.cols.forEach((c) => c.el.classList.remove("opening")); });
  update();
  requestAnimationFrame(() => { update(); setTimeout(() => root.classList.add("ready"), 50); });
  return api;
}
try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch (_) {}

/* A small shell for the Terminal window. */
function Term(body, api, cmds, o = {}) {
  body.innerHTML = `<div class="term"><div class="t-out" role="log"></div><form class="t-row"><label for="${o.id || "t-in"}" class="t-ps">${o.ps || "rahul@portfolio ~ $"}</label><input id="${o.id || "t-in"}" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Terminal input"></form></div>`;
  const out = body.querySelector(".t-out"), inp = body.querySelector("input"), hist = [];
  let hi = 0;
  const print = (h, cls = "") => { const d = document.createElement("div"); d.className = "t-line " + cls; d.innerHTML = h; out.appendChild(d); body.scrollTop = body.scrollHeight; };
  const all = Object.assign({
    help: () => "Commands: " + Object.keys(all).filter((k) => !all[k].secret).sort().join(", ") + "<br><span class=dim>Press Esc to hand the keyboard back to the desktop.</span>",
    clear: () => { out.innerHTML = ""; return ""; },
    echo: (a) => esc(a.join(" ")),
    /* closes its own window, floating or tiled, even if another one is in use by then */
    exit: () => { setTimeout(() => { const c = api.colOf(body); if (c) api.close(c); }, 150); return "logout"; },
    history: () => hist.map((h, i) => `${i + 1}  ${esc(h)}`).join("<br>"),
  }, cmds);
  for (const k of ["sudo", "rm", "vim", "emacs", "exit"]) if (all[k]) all[k].secret = !["exit"].includes(k);
  body.closest(".win").addEventListener("click", (e) => { if (!e.target.closest("a,button")) inp.focus({ preventScroll: true }); });
  /* take the keyboard when the window opens, so typed letters reach the shell and not the desktop shortcuts */
  setTimeout(() => { if (body.closest(".win").classList.contains("focused")) inp.focus({ preventScroll: true }); }, 0);
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && !e.altKey) { if (hist.length) { hi = Math.max(0, hi - 1); inp.value = hist[hi]; } e.preventDefault(); }
    if (e.key === "ArrowDown" && !e.altKey) { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; e.preventDefault(); }
  });
  body.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const line = inp.value.trim();
    inp.value = "";
    print(`<span class="t-ps">${o.ps || "rahul@portfolio ~ $"}</span> ${esc(line)}`);
    if (!line) return;
    hist.push(line); hi = hist.length;
    const [c, ...a] = line.split(/\s+/);
    const f = all[c.toLowerCase()] || (o.fallback && o.fallback(line));
    const r = f ? (typeof f === "function" ? f(a, print, api, line) : f) : `${esc(c)}: command not found. Try <b>help</b>.`;
    if (r) print(r);
  });
  (o.banner || []).forEach((b) => print(b));
  return { print, focus: () => inp.focus({ preventScroll: true }) };
}

const ICON = {
  max: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M5 5L2 8l3 3M11 5l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  full: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  pin: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2h4l-.5 4 2.5 2.5H4L6.5 6zM8 8.5V14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  float: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 5V3h8v8h-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  music: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16.5" cy="16" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  play: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg>`,
  pause: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>`,
  next: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l7 5-7 5zM11 3h2v10h-2z" fill="currentColor"/></svg>`,
  prev: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 3L6 8l7 5zM3 3h2v10H3z" fill="currentColor"/></svg>`,
  panel: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="14" width="7" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="14" width="7" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  guide: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.5M12 16.5h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.4-3.6-8.5s1-5.9 3.6-8.5z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  lock: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  back: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  fwd: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  reload: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 3v3h-3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  ext: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3h4v4M13 3L7 9M11 9.5V13H3V5h3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  image: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="10" r="1.8" fill="currentColor"/><path d="M4.5 17.5l5-5 3.5 3.5 3-3 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  resume: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 11h6M9 15h6M9 7h3" stroke="currentColor" stroke-width="1.8"/></svg>`,
  work: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 4v4M12 16v4M4 12h4M16 12h4" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`,
  term: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 10l3 2-3 2M12 15h5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  photo: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 6l1.5-2h5L16 6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 20v-5h4v5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  about: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  lab: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="14" width="16" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 7h.01M8 17h.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="5" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="10" y="5" width="5" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="17" y="5" width="4" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="1.8"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  keys: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
};
