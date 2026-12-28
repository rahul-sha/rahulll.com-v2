/* ---------- Desk extras for mockup A: guide, music player, control centre, night light, and the boot intro ---------- */
ICON.sun = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
ICON.bell = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
ICON.power = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v8M7 6.3a7 7 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
document.querySelectorAll("#media button, #b-cc").forEach((b) => (b.innerHTML = b.innerHTML.replace(/\$\{ICON\.(\w+)\}/g, (_, k) => ICON[k])));
const desk = wm.root;
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let D = { guide: true, night: false, dnd: false, vol: 70 };
try { D = { ...D, ...JSON.parse(localStorage.getItem("desk-a") || "{}") }; } catch (_) {}
const saveD = () => { try { localStorage.setItem("desk-a", JSON.stringify(D)); } catch (_) {} };

/* ---------- Guide: a sticky floating window that explains whatever has focus ---------- */
const HINTS = {
  about: ["About", `Who I am in three lines. The ${inWords(Object.keys(CATS).length)} coloured buttons jump to projects at that stage. Press <kbd>L</kbd> for Skills.`],
  skills: ["Skills", "Every skill names the work that proves it. Click a project name to open it beside this window."],
  resume: ["Resume", "Jobs, projects, and study in one column. Each project opens its own window, and the PDF button downloads the same thing for printing."],
  projects: ["Projects", `Start with the ${inWords(FLAGSHIPS.length)} tiles under <b>Start here</b>. Each project opens as its own window, right next to this one.`],
  sites: ["Off the clock", `Everything outside work on one board: ${inWords(SITES.length)} things built with Claude, the smart home, the homelab, 3D prints, and gaming. Click a tile to open its window beside this one.`],
  home: ["Smart home", "Screenshots of the real Home Assistant dashboards. Pick a tile to switch, or click the picture to see it full size."],
  homelab: ["Homelab", "The services behind the sites, all on one NAS at home."],
  prints: ["3D prints", `Parts printed at home on a ${esc(PRINTER)}. Click a card for the full story; the MakerWorld link opens the shared model.`],
  gaming: ["Gaming", "What I play and what I play it on. Half the Linux notes exist because of this."],
  contact: ["Contact", ME.email ? "Copy my email with one click. I reply within a day or two." : "Every way to reach me, in one place. I reply within a day or two."],
  settings: ["Appearance", "Change colours, wallpaper, blur, corners, and motion. Press <kbd>P</kbd> to try the presets one by one."],
  terminal: ["Terminal", "Type <b>help</b> for the list of commands. <b>neofetch</b> and <b>cat about</b> are good first tries."],
  site: ["Browser window", "A live project. <kbd>Shift</kbd> <kbd>F</kbd> goes fullscreen with a thin border, and <kbd>Esc</kbd> brings it back."],
  project: ["Project", "One project in detail: the problem, what I did, and the result. <kbd>Q</kbd> closes it, <kbd>H</kbd> goes back to the list."],
  print: ["Print", "One print in detail: why it exists, the design notes, and the print settings. <kbd>Q</kbd> closes it, <kbd>H</kbd> goes back to the list."],
};
const TIPS = [
  "<kbd>H</kbd> and <kbd>L</kbd> scroll between windows, like niri. The arrow keys work too.",
  "Scroll or swipe past the last window and you move on to the next workspace. Scroll back past the first to return.",
  "With a mouse, drag the desktop or a title bar to slide between windows. Inside a window, press and hold for a moment, then drag.",
  "Rest the mouse near the left or right edge and the windows that way keep sliding into focus until you move it back.",
  "<kbd>J</kbd> and <kbd>K</kbd> move between workspaces. The icons in the top bar show where you are.",
  "<kbd>O</kbd> zooms out to show every workspace. Click one to jump in.",
  "<kbd>V</kbd> floats the focused window above the others. Drag it by its title bar, resize it from the corner.",
  "The pin on a floating window keeps it on every workspace, like this guide.",
  "<kbd>D</kbd> opens the launcher. Type a few letters of a project to find it.",
  "<kbd>M</kbd> plays some music made in your browser. <kbd>Shift</kbd> <kbd>M</kbd> skips a track.",
  "<kbd>N</kbd> or the clock opens the control centre: night light, Do not disturb, and a calendar.",
  `Short on time? Resume is in the ${(WORKSPACES.find((w) => w.open.includes("resume")) || WORKSPACES[0]).name} group of the dock, and the ${inWords(FLAGSHIPS.length)} <b>Start here</b> tiles in Projects are the best of the work.`,
  "<kbd>?</kbd> lists every shortcut. There are a few secrets too.",
];
let tipI = 0, gBody = null;
function hintFor(c) {
  if (!c) return ["Empty workspace", "Nothing is open here. Pick something from the dock at the bottom, or press <kbd>D</kbd>."];
  return HINTS[c.spec.kind] && !HINTS[c.key] ? HINTS[c.spec.kind] : HINTS[c.key] || (c.key.startsWith("proj-") ? HINTS.project : [c.spec.title, "Press <kbd>Q</kbd> to close this window, or <kbd>R</kbd> to change its width."]);
}
function renderGuide(b) {
  gBody = b;
  b.innerHTML = `<div class="gd"><p class="kicker">You are looking at</p><b class="gd-t"></b><p class="gd-h"></p>
    <div class="gd-tip"><p class="gd-n"></p><p class="gd-x"></p><button type="button" class="gd-next">Next tip</button></div>
    <p class="gd-f"><kbd>G</kbd> hides the guide. The pin keeps it on every workspace.</p></div>`;
  b.querySelector(".gd-next").onclick = () => { tipI = (tipI + 1) % TIPS.length; syncGuide(); };
  syncGuide();
}
function syncGuide() {
  if (!gBody || !gBody.isConnected) return;
  const [t, h] = hintFor(wm.focused());
  gBody.querySelector(".gd-t").textContent = t;
  gBody.querySelector(".gd-h").innerHTML = h;
  gBody.querySelector(".gd-n").textContent = `Tip ${tipI + 1} of ${TIPS.length}`;
  gBody.querySelector(".gd-x").innerHTML = TIPS[tipI];
}
const guideSpec = { key: "guide", title: "Guide", icon: ICON.guide, accent: "a3", floating: true, aside: true, render: renderGuide,
  /* on phones it stops 6 px short of the rail, so the corner that resizes it stays in reach: 16 px on its left, 2 px of border, and that gap make 24 */
  float: () => (wm.S.phone ? { w: wm.S.W - railRoom() - 24, h: 150, x: "left", sticky: true } : { w: 300, h: 340, sticky: true }),
  onClose: () => { D.guide = false; saveD(); syncCC(); } };
/* it can be tiled as well as floating */
const guideOpen = () => !!wm.get("guide");
function toggleGuide(v, o) {
  /* a guide the visitor cannot see, behind a fullscreen window or on another workspace, counts as not showing, so G brings it out instead of closing it unseen */
  const c = wm.get("guide"), on = v ?? !wm.onScreen(c);
  if (on && (!c || v == null)) { wm.open(guideSpec, o); D.guide = true; saveD(); }
  else if (!on && c) wm.close(c);
  syncCC();
}
wm.onChange(syncGuide);
setInterval(() => { if (guideOpen()) { tipI = (tipI + 1) % TIPS.length; syncGuide(); } }, 15000);

/* ---------- Music: four short tracks synthesised live with WebAudio, so nothing is downloaded ---------- */
const NOTE = (m) => 440 * 2 ** ((m - 69) / 12);
const SC = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11] };
const TRACKS = [
  { t: "Spindle warm-up", bpm: 96, root: 57, sc: "minor", prog: [0, 5, 3, 4], wave: "triangle", kick: true, hat: true, ac: "a1" },
  { t: "Coolant drift", bpm: 74, root: 50, sc: "dorian", prog: [0, 3, 6, 4], wave: "sine", kick: false, hat: true, ac: "a3" },
  { t: "Five-axis lullaby", bpm: 66, root: 53, sc: "lydian", prog: [0, 1, 4, 5], wave: "sine", kick: false, hat: false, ac: "a2" },
  { t: "Marina Bay after rain", bpm: 86, root: 55, sc: "minor", prog: [0, 6, 5, 4], wave: "square", kick: true, hat: true, ac: "a4" },
];
const LEN = 96;
const player = (() => {
  let ctx, master, an, bus, noise, timer, step = 0, next = 0, start = 0, playing = false, ti = 0;
  const subs = [];
  const emit = () => { subs.forEach((f) => f()); if (!playing) draw(); };
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = D.vol / 100 * .8;
    const comp = ctx.createDynamicsCompressor();
    an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .72;
    master.connect(comp); comp.connect(an); an.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function newBus() {
    if (bus) { const old = bus; old.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => old.disconnect(), 600); }
    bus = ctx.createGain(); bus.connect(master);
    const dl = ctx.createDelay(); dl.delayTime.value = 60 / TRACKS[ti].bpm * .75;
    const fb = ctx.createGain(); fb.gain.value = .32;
    dl.connect(fb); fb.connect(dl); dl.connect(bus);
    bus.delay = dl;
  }
  function tone(f, t, dur, { type = "sine", g = .08, a = .01, cut = 3000, to = bus } = {}) {
    const o = ctx.createOscillator(), e = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.frequency.value = cut;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(lp); lp.connect(e); e.connect(to); o.start(t); o.stop(t + dur + .05);
    return e;
  }
  function tick() {
    const tr = TRACKS[ti], sp = 60 / tr.bpm / 4, s = SC[tr.sc];
    const deg = (n) => tr.root + s[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
    while (next < ctx.currentTime + .15) {
      const bar = Math.floor(step / 16), st = step % 16, ch = tr.prog[bar % tr.prog.length], t = next;
      if (st === 0) [0, 2, 4].forEach((k) => tone(NOTE(deg(ch + k)), t, sp * 16, { type: "triangle", g: .035, a: .5, cut: 1400 }));
      if (st === 0 || st === 10) tone(NOTE(deg(ch) - 12), t, sp * 5, { g: .14, a: .02, cut: 600 });
      if (st % 2 === 0) { const pat = [0, 2, 4, 7, 4, 2, 7, 9]; const e = tone(NOTE(deg(ch + pat[(st / 2 + bar) % 8]) + 12), t, sp * 1.6, { type: tr.wave, g: tr.wave === "square" ? .018 : .045, cut: 2400 }); e.connect(bus.delay); }
      if (tr.kick && (st === 0 || st === 8)) {
        const o = ctx.createOscillator(), e = ctx.createGain();
        o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .16);
        e.gain.setValueAtTime(.32, t); e.gain.exponentialRampToValueAtTime(.001, t + .3);
        o.connect(e); e.connect(bus); o.start(t); o.stop(t + .32);
      }
      if (tr.hat && st % 4 === 2) {
        const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), e = ctx.createGain();
        n.buffer = noise; hp.type = "highpass"; hp.frequency.value = 7000;
        e.gain.setValueAtTime(.05, t); e.gain.exponentialRampToValueAtTime(.001, t + .06);
        n.connect(hp); hp.connect(e); e.connect(bus); n.start(t); n.stop(t + .08);
      }
      next += sp; step++;
    }
    if (ctx.currentTime - start >= LEN) load(ti + 1, true);
  }
  function load(i, keep) {
    ti = (i + TRACKS.length) % TRACKS.length;
    if (ctx) { newBus(); step = 0; next = ctx.currentTime + .05; start = ctx.currentTime; }
    if (!keep) emit(); else emit();
  }
  function play() {
    if (!ctx) { init(); load(ti); }
    ctx.resume(); playing = true;
    clearInterval(timer); timer = setInterval(tick, 25);
    emit(); loop();
  }
  function pause() { if (!ctx) return; ctx.suspend(); playing = false; clearInterval(timer); emit(); }
  /* visualiser: cava-style bars on every registered canvas. Bars are spread on a log scale from bass to hi-hat,
     drawn at the screen's pixel density, and rest in a low wave when paused, so they never look like a dashed line */
  const cans = new Set();
  const buf = new Uint8Array(1024);
  const LO = 45, HI = 9000;
  let raf = 0;
  function level(i, n) {
    const ny = (ctx ? ctx.sampleRate : 48000) / 2, bins = buf.length;
    const f0 = LO * (HI / LO) ** (i / n), f1 = LO * (HI / LO) ** ((i + 1) / n);
    const b0 = Math.max(1, Math.floor(f0 / ny * bins)), b1 = Math.max(b0 + 1, Math.ceil(f1 / ny * bins));
    let m = 0; for (let b = b0; b < b1 && b < bins; b++) m = Math.max(m, buf[b]);
    return Math.min(1, (m / 255) * (1 + i / n * .9));
  }
  function draw() {
    const live = an && playing;
    if (live) an.getByteFrequencyData(buf);
    const cs = getComputedStyle(document.documentElement), dpr = Math.min(3, devicePixelRatio || 1);
    cans.forEach((c) => {
      /* a canvas may be registered before its window is on the page; forget it only once it has been shown and removed */
      if (!c.isConnected) { if (c.dataset.seen) cans.delete(c); return; }
      c.dataset.seen = 1;
      const cw = c.clientWidth, ch = c.clientHeight;
      if (!cw || !ch) return;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const x = c.getContext("2d"), n = +c.dataset.bars || 24, w = c.width, h = c.height, gap = Math.max(dpr, w / n * .3), bw = (w - gap * (n - 1)) / n, r = Math.min(bw / 2, 3 * dpr);
      x.clearRect(0, 0, w, h);
      x.fillStyle = cs.getPropertyValue("--" + (c.dataset.ac || TRACKS[ti].ac)).trim() || "#fff";
      x.globalAlpha = live ? 1 : .55;
      for (let i = 0; i < n; i++) {
        const v = live ? level(i, n) ** 1.4 : .22 + .3 * Math.sin((i / Math.max(1, n - 1)) * Math.PI) + .08 * Math.sin(i * 1.7);
        const bh = Math.max(Math.min(bw, h * .15), Math.min(1, v) * h), y = live ? h - bh : (h - bh) / 2;
        x.beginPath(); x.roundRect ? x.roundRect(i * (bw + gap), y, bw, bh, r) : x.rect(i * (bw + gap), y, bw, bh); x.fill();
      }
    });
  }
  function loop() { cancelAnimationFrame(raf); const f = () => { draw(); if (playing) raf = requestAnimationFrame(f); }; f(); }
  return {
    get playing() { return playing; }, get i() { return ti; }, get track() { return TRACKS[ti]; },
    pos: () => (ctx && start ? Math.min(LEN, ctx.currentTime - start) : 0),
    toggle: () => (playing ? pause() : play()), play, pause,
    next: () => { load(ti + 1); if (!playing) play(); }, prev: () => { load(ti - 1); if (!playing) play(); },
    pick: (i) => { load(i); if (!playing) play(); },
    vol: (v) => { D.vol = v; saveD(); if (master) master.gain.setTargetAtTime(v / 100 * .8, ctx.currentTime, .05); },
    canvas: (c) => { if (!c) return; cans.add(c); if (window.ResizeObserver) new ResizeObserver(() => { if (!playing) draw(); }).observe(c); draw(); },
    redraw: () => { if (!playing) draw(); },
    on: (f) => subs.push(f),
  };
})();
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function renderMusic(b) {
  b.innerHTML = `<div class="mu">
    <div class="mu-top"><span class="mu-disc"><i></i></span><div class="mu-meta"><p class="kicker">Now playing</p><b class="mu-t"></b><span class="mu-a">Made live in your browser</span></div></div>
    <canvas class="mu-viz" data-bars="32" aria-hidden="true"></canvas>
    <div class="mu-prog"><i></i></div><div class="mu-time"><span class="mu-p">0:00</span><span>${fmt(LEN)}</span></div>
    <div class="mu-ctl"><button type="button" class="mu-b" data-m="prev" aria-label="Previous track">${ICON.prev}</button><button type="button" class="mu-b mu-play" data-m="toggle" aria-label="Play or pause (M)"></button><button type="button" class="mu-b" data-m="next" aria-label="Next track (Shift M)">${ICON.next}</button>
      <label class="mu-vol"><span class="sr">Volume</span><input type="range" min="0" max="100" value="${D.vol}" aria-label="Volume"></label></div>
    <ol class="mu-list">${TRACKS.map((t, i) => `<li><button type="button" data-i="${i}" style="--accent:var(--${t.ac});--accent-ink:var(--${t.ac}-ink)"><span>${String(i + 1).padStart(2, "0")}</span>${t.t}</button></li>`).join("")}</ol>
  </div>`;
  b.querySelector(".mu-ctl").addEventListener("click", (e) => { const m = e.target.closest("[data-m]"); if (m) player[m.dataset.m](); });
  b.querySelector(".mu-list").addEventListener("click", (e) => { const t = e.target.closest("[data-i]"); if (t) player.pick(+t.dataset.i); });
  b.querySelector(".mu-vol input").addEventListener("input", (e) => player.vol(+e.target.value));
  player.canvas(b.querySelector(".mu-viz"));
  syncMusic(b.querySelector(".mu"));
}
const musicSpec = { key: "music", title: "Music", icon: ICON.music, accent: "a2", floating: true, float: { w: 320, h: 400, x: "left", sticky: true }, render: renderMusic };
const musicOpen = () => !!wm.get("music");
function toggleMusic(v) {
  const c = wm.get("music"), on = v ?? !c;
  if (on) wm.open(musicSpec); else if (c) wm.close(c);
  syncCC();
}
function syncMusic(extra) {
  const tr = player.track, p = player.playing;
  [...document.querySelectorAll(".mu, .media, .cc-media")].concat(extra ? [extra] : []).forEach((m) => {
    m.style.setProperty("--accent", `var(--${tr.ac})`); m.style.setProperty("--accent-ink", `var(--${tr.ac}-ink)`);
    m.classList.toggle("is-playing", p);
    m.querySelectorAll(".mu-t, .m-t, .ccm-t").forEach((t) => (t.textContent = m.classList.contains("media") && !p ? "Music" : tr.t));
    m.querySelectorAll(".mu-play, .m-pp, .ccm-pp").forEach((b) => { b.innerHTML = p ? ICON.pause : ICON.play; b.setAttribute("aria-label", (p ? "Pause" : "Play") + " music (M)"); });
    m.querySelectorAll(".mu-list button").forEach((b) => b.classList.toggle("on", +b.dataset.i === player.i));
    showTime(m);
  });
}
/* how far into the track it is */
function showTime(root) {
  const s = player.pos();
  root.querySelectorAll(".mu-prog i, .ccm-prog i").forEach((i) => (i.style.width = (s / LEN) * 100 + "%"));
  root.querySelectorAll(".mu-p").forEach((p) => (p.textContent = fmt(s)));
}
/* it moves only while music plays; a player opened while paused gets its time from syncMusic() */
let timeT = 0;
player.on(() => {
  syncMusic();
  clearInterval(timeT);
  if (player.playing) timeT = setInterval(showTime, 500, document);
});
player.canvas(document.querySelector("#media canvas"));
document.getElementById("m-pp").onclick = () => player.toggle();
document.getElementById("m-open").onclick = () => toggleMusic(true);
syncMusic();

/* ---------- Night light and Do not disturb ---------- */
function setNight(v) { D.night = v; saveD(); desk.classList.toggle("night-on", v); syncCC(); }
function setDnd(v) { D.dnd = v; saveD(); desk.classList.toggle("dnd", v); syncCC(); wm.toast(v ? "Do not disturb is on" : "Do not disturb is off", v ? "Pop-up notes stay quiet until you turn this off." : "Pop-up notes are back.", 2200, true); }
desk.classList.toggle("night-on", D.night);
desk.classList.toggle("dnd", D.dnd);

/* ---------- Weather where the visitor is: /api/weather reads their approximate place on Vercel, so there is no permission pop-up ---------- */
let WX = null;
const wxTemp = (w) => `${Math.round(w.temp)}${w.unit}`;
function weatherCard() {
  if (!WX) return `<div class="cc-sen"><span>Weather</span><b>--</b><small>${WX === false ? "Not available right now" : "Checking the sky"}</small></div>`;
  const n = WX.next.length ? WX.next : [WX.temp], lo = Math.min(...n), hi = Math.max(...n), span = hi - lo || 1;
  const pts = n.map((t, i) => `${(i / Math.max(1, n.length - 1) * 100).toFixed(1)},${(30 - (t - lo) / span * 26).toFixed(1)}`).join(" ");
  return `<div class="cc-sen"><span>${esc(WX.city || "Where you are")}</span><b>${wxTemp(WX)}</b><svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><small>${esc(WX.sky)}, next 12 hours</small></div>`;
}
function syncWeather() {
  const chip = document.getElementById("wx");
  if (chip) {
    chip.querySelector(".wx-c").textContent = WX ? WX.city || WX.sky : "Weather";
    chip.querySelector("b").textContent = WX ? wxTemp(WX) : "--";
    chip.title = WX ? `${WX.sky} in ${WX.city || "your area"}` : "Weather is not available right now";
  }
  const sen = CC && !CC.hidden && CC.querySelector(".cc-sen");
  if (sen) sen.outerHTML = weatherCard();
}
async function loadWeather() {
  try {
    const r = await fetch("/api/weather", { headers: { accept: "application/json" } });
    const d = r.status === 200 ? await r.json() : null;
    WX = d && Number.isFinite(d.temp) ? d : false;
  } catch (_) { WX = false; }
  syncWeather();
}
loadWeather(); setInterval(loadWeather, 20 * 60000);

/* ---------- Control centre: quick toggles, media, calendar, and a sensor, in the spirit of Noctalia and DankMaterialShell ---------- */
const CC = document.getElementById("cc"), ccBtn = document.getElementById("b-cc"), t0 = Date.now();
const ccOpen = () => !CC.hidden;
function calendar() {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: first }, () => "<i></i>").concat(Array.from({ length: days }, (_, i) => `<i class="${i + 1 === d.getDate() ? "today" : ""}">${i + 1}</i>`));
  return `<div class="cal"><p><b>${d.toLocaleDateString("en-GB", { month: "long" })}</b> ${y}</p><div class="cal-g">${["M", "T", "W", "T", "F", "S", "S"].map((w) => `<i class="w">${w}</i>`).join("")}${cells.join("")}</div></div>`;
}
const TOG = [
  ["night", ICON.sun, "Night light", "Warmer colours", () => D.night, () => setNight(!D.night)],
  ["dnd", ICON.bell, "Do not disturb", "Quiet pop-ups", () => D.dnd, () => setDnd(!D.dnd)],
  ["guide", ICON.guide, "Guide", "Floating hints", () => guideOpen(), () => toggleGuide(!guideOpen())],
  ["music", ICON.music, "Music", "Player window", () => musicOpen(), () => toggleMusic()],
  ["dark", ICON.moon, "Dark mode", "Light or dark", () => getComputedStyle(document.documentElement).colorScheme.includes("dark"), () => desk.querySelector("[data-theme-toggle]").click()],
  ["intro", ICON.grid, "Intro", "Replay it now", () => false, () => { cc(false); boot(true); }],
];
function renderCC() {
  const up = Math.max(1, Math.round((Date.now() - t0) / 60000));
  CC.innerHTML = `<div class="cc-head"><img src="${IMG.ME || ""}"${dims(IMG.ME)} alt=""><div><b>${SHELL_ID}</b><span>Up ${up} min · ${inWords(wm.S.ws.length)} workspaces</span></div>
      <button type="button" class="ib" data-cc="rice" aria-label="Appearance" title="Appearance">${ICON.sliders}</button><button type="button" class="ib" data-cc="power" aria-label="Session menu" title="Session menu (E)">${ICON.power}</button></div>
    <div class="cc-tg">${TOG.map(([k, ic, n, s, on]) => `<button type="button" data-t="${k}" class="${on() ? "on" : ""}" aria-pressed="${on()}">${ic}<b>${n}</b><span>${s}</span></button>`).join("")}</div>
    <div class="cc-media"><canvas data-bars="12" aria-hidden="true"></canvas><div class="ccm-m"><b class="ccm-t"></b><span>Made live in your browser</span><div class="ccm-prog"><i></i></div></div>
      <button type="button" class="ib ccm-pp" data-cc="pp"></button><button type="button" class="ib" data-cc="next" aria-label="Next track">${ICON.next}</button></div>
    <div class="cc-row">${calendar()}${weatherCard()}</div>`;
  player.canvas(CC.querySelector("canvas"));
  syncMusic();
}
function syncCC() { if (ccOpen()) CC.querySelectorAll(".cc-tg button").forEach((b) => { const on = TOG.find((t) => t[0] === b.dataset.t)[4](); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
function cc(v) {
  const on = v ?? CC.hidden;
  CC.hidden = !on; ccBtn.setAttribute("aria-expanded", on); ccBtn.classList.toggle("on", on);
  if (on) { renderCC(); CC.querySelector("button").focus({ preventScroll: true }); }
}
CC.addEventListener("click", (e) => {
  const t = e.target.closest("[data-t]"), c = e.target.closest("[data-cc]");
  if (t) { TOG.find((x) => x[0] === t.dataset.t)[5](); setTimeout(syncCC, 30); }
  if (c) ({ rice: () => { cc(false); wm.open("settings"); }, power: () => { cc(false); session(true); }, pp: () => player.toggle(), next: () => player.next() })[c.dataset.cc]();
});
ccBtn.onclick = () => cc();
document.addEventListener("pointerdown", (e) => { if (ccOpen() && !CC.contains(e.target) && !e.target.closest("#b-cc, #clock")) cc(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ccOpen() && !wm.popped()) { cc(false); e.stopImmediatePropagation(); wm.giveKeys(ccBtn); } }, true);
wm.onChange(() => ccOpen() && syncCC());

/* ---------- Boot: start zoomed out in the overview, then fly into the first workspace ---------- */
let booting = false;
/* Before the windows move, let the phone finish its first-load work: decode every picture in the overview
   (off the main thread), wait for the fonts, then wait until a few frames in a row run smoothly. Until then the title shows and the
   windows wait, painted but invisible, so the drop-in only has to move finished layers. Capped so a slow
   network never holds the intro back. */
function bootReady() {
  /* lazy pictures still waiting are below the fold of their window, out of sight, so they are left to load later */
  const pics = [...desk.querySelectorAll(".wsstack img")].filter((i) => i.getAttribute("src") && (i.complete || i.loading !== "lazy"));
  const work = Promise.allSettled([...pics.map((i) => i.decode()), document.fonts ? document.fonts.ready : 0]);
  /* then wait for four smooth frames in a row, so the drop-in starts once the phone has caught its breath */
  const calm = () => new Promise((r) => {
    let n = 0, last = 0;
    const end = performance.now() + 900;
    const tick = (t) => { n = last && t - last < 22 ? n + 1 : 0; last = t; if (n >= 4 || t > end) r(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  return Promise.race([work, new Promise((r) => setTimeout(r, 1200))]).then(calm);
}
function boot(force) {
  if (!force && (R.intro === "off" || reduceMotion())) return finishBoot(true);
  booting = true;
  const run = (boot.run = (boot.run || 0) + 1);
  desk.querySelectorAll(".wsstack .win").forEach((w, i) => w.style.setProperty("--i", i));
  desk.classList.add("booting", "boot-wait");
  wm.S.cur = 0; wm.S.ws[0].focus = 0;
  wm.overview(true);
  desk.classList.remove("preboot");
  clearTimeout(boot.t1); clearTimeout(boot.t2);
  bootReady().then(() => {
    if (run !== boot.run || !booting) return;
    desk.classList.remove("boot-wait");
    boot.t1 = setTimeout(() => {
      desk.classList.add("boot-zoom");
      wm.overview(false);
      boot.t2 = setTimeout(() => finishBoot(), 1300);
    }, 1900);
  });
}
function finishBoot(silent) {
  clearTimeout(boot.t1); clearTimeout(boot.t2);
  if (wm.S.overview && booting) wm.overview(false);
  booting = false;
  desk.classList.remove("preboot", "booting", "boot-wait", "boot-zoom");
  if (D.guide && !guideOpen()) setTimeout(() => toggleGuide(true, { behind: true }), silent ? 0 : 150);
  railHint();
}
const skipBoot = () => { const on = booting && desk.classList.contains("booting"); if (on) finishBoot(); return on; };
["pointerdown", "wheel"].forEach((ev) => addEventListener(ev, skipBoot, { capture: true, passive: true }));
/* the key that skips the intro does nothing else, even while it is held down. Shift and the like wait for the key they go with, and the browser keeps its own keys, such as Ctrl R and F5 */
let skipKey = "";
addEventListener("keydown", (e) => {
  if (/^(Shift|Control|Alt|AltGraph|Meta|CapsLock)$/.test(e.key)) return;
  if (skipBoot()) skipKey = e.code; else if (!e.repeat) skipKey = "";
  if (skipKey !== e.code || !skipKey || e.ctrlKey || e.metaKey || /^F\d/.test(e.key)) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);

/* ---------- Phone rail: drag the grip to park the rail at the bottom (default), the middle, or the top of the screen ---------- */
const rail = desk.querySelector(":scope > .bar"), grip = rail.querySelector(".grip");
const RAIL_STOPS = ["bottom", "middle", "top"];
if (!RAIL_STOPS.includes(D.rail)) D.rail = "bottom";
/* how far above its resting place the rail sits at each stop, in px; "bottom" is where the CSS puts it */
function railStops() {
  /* the resting place comes from scroll-margin-bottom (index.html), not the rail's own bottom, which is part-way through its slide just after a reload or a rotation */
  const H = desk.clientHeight, h = rail.offsetHeight, gap = parseFloat(getComputedStyle(rail).scrollMarginBottom) || 0;
  /* the top stop sits under the first window's title bar, so its close button stays reachable */
  const topInset = (parseFloat(getComputedStyle(desk).gridTemplateRows) || 8) + 52;
  return { bottom: 0, middle: Math.max(0, Math.round((H - h) / 2 - gap)), top: Math.max(0, Math.round(H - topInset - h - gap)) };
}
function setRail(stop, y) {
  if (!wm.S.phone) { desk.style.removeProperty("--rail-y"); desk.classList.remove("rail-away"); return; }
  const stops = railStops();
  if (stop) { D.rail = stop; saveD(); y = stops[stop]; }
  desk.style.setProperty("--rail-y", y + "px");
  desk.classList.toggle("rail-away", y > 0);
}
function railHint() {
  if (!wm.S.phone || D.railHint) return;
  D.railHint = true; saveD();
  rail.classList.add("nudge"); rail.addEventListener("animationend", () => rail.classList.remove("nudge"), { once: true });
}
grip.addEventListener("pointerdown", (e) => {
  if (!wm.S.phone) return;
  e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
  const stops = railStops(), startY = e.clientY, start = parseFloat(desk.style.getPropertyValue("--rail-y")) || 0;
  let y = start, lastY = e.clientY, lastT = e.timeStamp, vel = 0;
  rail.classList.add("dragging"); rail.classList.remove("nudge");
  const move = (ev) => { vel = (lastY - ev.clientY) / Math.max(1, ev.timeStamp - lastT); lastY = ev.clientY; lastT = ev.timeStamp; y = Math.max(0, Math.min(stops.top, start + startY - ev.clientY)); setRail(null, y); };
  const up = () => {
    grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up);
    rail.classList.remove("dragging");
    const target = y + Math.max(-90, Math.min(90, vel * 120)); /* a flick carries on a little */
    setRail(RAIL_STOPS.slice().sort((a, b) => Math.abs(stops[a] - target) - Math.abs(stops[b] - target))[0]);
  };
  grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
});
grip.addEventListener("dblclick", () => setRail("bottom"));
wm.onChange(() => setRail(D.rail));
addEventListener("resize", () => setRail(D.rail));
setRail(D.rail);
/* the middle and top stops depend on the rail's height, so place it again whenever that changes */
new ResizeObserver(() => { if (!rail.classList.contains("dragging")) setRail(null, railStops()[D.rail]); }).observe(rail);

function deskExtras() {
  return [
    { label: "Guide", hint: "Floating hints (G)", icon: ICON.guide, run: () => toggleGuide() },
    { label: "Music player", hint: "Floating (M plays)", icon: ICON.music, run: () => toggleMusic(true) },
    { label: "Control centre", hint: "Toggles and calendar (N)", icon: ICON.panel, run: () => cc(true) },
    { label: "Night light", hint: "Toggle", icon: ICON.sun, run: () => setNight(!D.night) },
    { label: "Do not disturb", hint: "Toggle", icon: ICON.bell, run: () => setDnd(!D.dnd) },
    { label: "Replay intro", hint: "Overview, then zoom in", icon: ICON.grid, run: () => boot(true) },
  ];
}
boot();

/* keep the current workspace's dock group in view when the dock scrolls on narrow screens */
wm.onChange(() => {
  const d = document.querySelector(".dock"), g = d && d.querySelector(".dk-g.current");
  if (g && d.scrollWidth > d.clientWidth) d.scrollTo({ left: g.offsetLeft - (d.clientWidth - g.offsetWidth) / 2 });
});
/* a button reached with Tab scrolls fully into view. Chrome does this only for one that is wholly out of sight, and leaves a button showing even 2 px where it is.
   Scrolling to where it already is stops a slide still under way from carrying the button off again */
document.querySelector(".dock").addEventListener("focusin", (e) => {
  if (!e.target.matches(":focus-visible")) return;
  const d = e.currentTarget, r = e.target.getBoundingClientRect(), v = d.getBoundingClientRect(), z = parseFloat(getComputedStyle(desk).zoom) || 1, room = 8 * z;
  const off = Math.min(0, r.left - room - v.left) || Math.max(0, r.right + room - v.right);
  d.scrollTo({ left: d.scrollLeft + off / z });
});

/* ---------- auto-hidden dock: its own edge brings it up at once (:hover in index.html), and so does resting the mouse in the 24 px above that ----------
   Nothing is laid over the windows for this, so a click there still lands, and a finger never sets it off */
{
  const dock = document.querySelector(".dock"), ABOVE = 24, EDGE = 8, REST = 250;
  let wait = 0;
  const near = (e) => {
    if (e.pointerType !== "mouse" || !desk.classList.contains("dock-hide") || wm.S.overview || wm.isFullscreen()) return false;
    /* offsetTop ignores `translate`, so this is about where the dock hides, not where it has got to */
    const d = dock.getBoundingClientRect(), z = parseFloat(getComputedStyle(desk).zoom) || 1, y = (e.clientY - desk.getBoundingClientRect().top) / z;
    return e.clientX >= d.left && e.clientX <= d.right && y >= dock.offsetTop + dock.offsetHeight - EDGE - ABOVE;
  };
  const stop = () => { clearTimeout(wait); wait = 0; };
  const down = () => { stop(); dock.classList.remove("peek"); };
  addEventListener("pointermove", (e) => {
    if (!near(e)) return down();
    /* not while dragging, in a floating window, or with a pop-up or the control centre over the desk */
    if (wait || e.buttons || dock.classList.contains("peek") || !(e.target === desk || e.target.closest?.(".viewport, .dock")) || e.target.closest?.(".float-layer")) return;
    wait = setTimeout(() => { wait = 0; dock.classList.add("peek"); }, REST);
  });
  /* pressing something there means it was not the dock the mouse was after */
  addEventListener("pointerdown", stop, true);
  document.documentElement.addEventListener("pointerleave", down);
}

/* ---------- right-click menu: one menu for the desktop, the windows, the dock, and the workspace pills ---------- */
const CM = document.createElement("div");
CM.className = "cmenu"; CM.hidden = true; CM.setAttribute("role", "menu");
desk.appendChild(CM);
const mi = (label, run, o = {}) => ({ label, run, ...o });
const SEP = { sep: true };
function menuFor(t) {
  const S = wm.S;
  const win = t.closest(".win"), c = wm.colOf(t);
  if (c && c.float) return [
    mi(c.spec.title, null, { head: true }),
    mi("Tile it again", () => wm.toggleFloat(c), { icon: ICON.float, kbd: "V" }),
    mi(c.float.sticky ? "Unpin from workspaces" : "Pin to every workspace", () => wm.togglePin(c), { icon: ICON.pin }),
    SEP,
    mi("Close", () => wm.closeFloat(c), { icon: ICON.close, kbd: "Q", danger: true }),
  ];
  if (c) {
    const others = S.ws.map((w, i) => [w, i]).filter(([w]) => !w.cols.includes(c));
    return [
      mi(c.spec.title, null, { head: true }),
      mi(`Width ${wm.widthLabel(c)}, cycle`, () => { wm.select(c); wm.cycleWidth(); }, { icon: ICON.max, kbd: "R" }),
      mi(c.full ? "Restore width" : "Maximise column", () => { wm.select(c); wm.maximise(); }, { icon: ICON.max, kbd: "F" }),
      mi("Fullscreen", () => { wm.select(c); wm.fullscreen(true); }, { icon: ICON.full, kbd: "⇧F" }),
      mi("Float", () => { wm.select(c); wm.toggleFloat(c); }, { icon: ICON.float, kbd: "V" }),
      mi("Centre", () => { wm.select(c); wm.centre(); }, { kbd: "C" }),
      SEP,
      mi("Move left", () => { wm.select(c); wm.moveCol(-1); }, { icon: ICON.back, kbd: "⇧H" }),
      mi("Move right", () => { wm.select(c); wm.moveCol(1); }, { icon: ICON.fwd, kbd: "⇧L" }),
      ...others.map(([w, i]) => mi(`Move to ${w.name}`, () => { wm.select(c); wm.moveToWs(i - S.cur); }, { icon: ICON.grid })),
      SEP,
      mi("Close", () => { wm.select(c); wm.close(c); }, { icon: ICON.close, kbd: "Q", danger: true }),
    ];
  }
  const dk = t.closest(".dk");
  if (dk) {
    /* a project or a print has a button only while its window is open, so its name comes from the window; Overview has no window at all */
    const id = dk.dataset.app, w = id && wm.get(id), a = w ? w.spec : apps[id];
    const own = a ? [
      mi(a.dockLabel || a.title, null, { head: true }),
      mi(w ? "Show window" : "Open", () => wm.open(w ? a : id, dk.dataset.ws != null ? { ws: +dk.dataset.ws } : {}), { icon: a.icon }),
      w ? mi("Close", () => { wm.select(w); wm.close(w); }, { icon: ICON.close, danger: true }) : null,
    ] : [
      mi("Overview", null, { head: true }),
      mi(S.overview ? "Leave overview" : "Open", () => wm.overview(), { icon: ICON.grid, kbd: "O" }),
    ];
    return own.concat(SEP,
      mi(R.labels === "shown" ? "Hide dock labels" : "Show dock labels", () => set({ labels: R.labels === "shown" ? "icons" : "shown" })),
      mi(R.dock === "always" ? "Auto-hide the dock" : "Always show the dock", () => set({ dock: R.dock === "always" ? "autohide" : "always" })),
    ).filter(Boolean);
  }
  const pill = t.closest(".pill, .ws-label, .dk-gl");
  if (pill) {
    const i = pill.dataset.i != null ? +pill.dataset.i : pill.dataset.goto != null ? +pill.dataset.goto : S.ws.findIndex((w) => w.el.contains(pill));
    if (i >= 0) return [mi(S.ws[i].name, null, { head: true }), mi(`Go to ${S.ws[i].name}`, () => { wm.gotoWs(i); if (S.overview) wm.overview(false); }, { icon: ICON.grid, kbd: String(i + 1) })];
  }
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  return [
    mi("Launcher", () => wm.launcher(true), { icon: ICON.search, kbd: "D" }),
    mi(S.overview ? "Leave overview" : "Overview", () => wm.overview(), { icon: ICON.grid, kbd: "O" }),
    SEP,
    mi("Next wallpaper", () => nextWall(), { icon: ICON.globe, kbd: "W" }),
    mi("Next theme preset", () => nextPreset(), { icon: ICON.sliders, kbd: "P" }),
    mi("Appearance", () => wm.open("settings"), { icon: ICON.sliders, kbd: "S" }),
    mi(dark ? "Light mode" : "Dark mode", () => desk.querySelector("[data-theme-toggle]").click(), { icon: ICON.moon }),
    SEP,
    mi("Control centre", () => cc(true), { icon: ICON.panel, kbd: "N" }),
    mi("Keyboard shortcuts", () => wm.hotkeys(true), { icon: ICON.keys, kbd: "?" }),
    mi(wm.onScreen(wm.get("guide")) ? "Hide the guide" : "Show the guide", () => toggleGuide(), { icon: ICON.guide, kbd: "G" }),
    SEP,
    mi("Session", () => session(true), { icon: ICON.lock, kbd: "E" }),
  ];
}
function showMenu(items, cx, cy) {
  CM.innerHTML = items.map((it) => it.sep ? `<hr>` : it.head ? `<div class="cm-h">${esc(it.label)}</div>`
    : `<button type="button" role="menuitem"${it.danger ? ' class="danger"' : ""}><span class="cm-ic">${it.icon || ""}</span><span>${esc(it.label)}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ""}</button>`).join("");
  const acts = items.filter((it) => !it.sep && !it.head);
  CM.querySelectorAll("button").forEach((b, i) => (b.onclick = () => { hideMenu(); acts[i].run && acts[i].run(); }));
  CM.hidden = false;
  const z = parseFloat(getComputedStyle(desk).zoom) || 1, r = desk.getBoundingClientRect();
  let x = (cx - r.left) / z, y = (cy - r.top) / z;
  const W = desk.clientWidth, H = desk.clientHeight;
  if (x + CM.offsetWidth + 8 > W) x = Math.max(8, W - CM.offsetWidth - 8);
  if (y + CM.offsetHeight + 8 > H) y = Math.max(8, H - CM.offsetHeight - 8);
  CM.style.left = x + "px"; CM.style.top = y + "px";
  CM.querySelector("button")?.focus({ preventScroll: true });
}
function hideMenu() { if (!CM.hidden) { CM.hidden = true; CM.innerHTML = ""; } }
desk.addEventListener("contextmenu", (e) => {
  if (e.target.closest("input, textarea, select, [contenteditable], a[href], iframe, .cmenu, .launcher, .hotkeys, .session, .kiosk, .kiosk-layer")) return;
  const items = menuFor(e.target);
  if (!items || !items.length) return;
  e.preventDefault();
  showMenu(items, e.clientX, e.clientY);
});
addEventListener("pointerdown", (e) => { if (!CM.contains(e.target)) hideMenu(); }, true);
addEventListener("wheel", hideMenu, { capture: true, passive: true });
addEventListener("resize", hideMenu);
CM.addEventListener("keydown", (e) => {
  const bs = [...CM.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
  if (e.key === "Escape") { hideMenu(); e.stopPropagation(); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); bs[(i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length]?.focus(); }
  else if (e.key === "Tab") hideMenu();
  else e.stopPropagation();
});

/* ---------- Overview pinned at the start of the dock: the same as Overview in the bar; desktop only ---------- */
const OVERVIEW_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>';
document.querySelector(".dock").insertAdjacentHTML("afterbegin", `<div class="dk-g dk-pin" role="group" aria-label="Overview"><button type="button" class="dk dk-over" style="--accent:var(--a2);--accent-ink:var(--a2-ink, var(--a2))" aria-label="Overview (O)" aria-pressed="false"><span class="dk-ic">${OVERVIEW_ICON}</span><span class="dk-l">Overview</span><span class="dk-tip">Overview <kbd>O</kbd></span><span class="dk-run"></span></button></div>`);
const dkOver = document.querySelector(".dk-over");
dkOver.addEventListener("click", (e) => { e.stopPropagation(); wm.overview(); });
wm.onChange(() => { dkOver.classList.toggle("on", wm.S.overview); dkOver.setAttribute("aria-pressed", wm.S.overview); });

/* ---------- the dock's name label: the button under the mouse, or else the one Tab reached. CSS hides it when the dock shows its labels, and on phones ---------- */
{
  const dock = document.querySelector(".dock"), tip = document.createElement("div");
  tip.className = "dk-tip dk-float"; tip.setAttribute("aria-hidden", "true");
  desk.appendChild(tip);
  let over = null;
  const place = () => {
    const at = document.activeElement, b = over?.isConnected ? over : dock.contains(at) && at.matches(".dk:focus-visible") ? at : null;
    const r = b?.getBoundingClientRect(), d = dock.getBoundingClientRect();
    /* no label for a button that is not there to point at: hidden with its group, scrolled right out of the dock, or under the overview */
    const on = !!r && !wm.S.overview && r.width > 0 && r.right > d.left && r.left < d.right;
    tip.classList.toggle("on", on);
    if (!on) return;
    const name = b.querySelector(".dk-tip").innerHTML;
    if (tip.innerHTML !== name) tip.innerHTML = name;
    const z = parseFloat(getComputedStyle(desk).zoom) || 1, half = tip.offsetWidth / 2 + 8;
    tip.style.left = Math.max(half, Math.min(desk.clientWidth - half, (Math.max(d.left, Math.min(d.right, r.left + r.width / 2)) - desk.getBoundingClientRect().left) / z)) + "px";
    /* offsetTop ignores `translate`, so this is where a hidden dock comes to rest, even while it is still on its way up */
    tip.style.top = dock.offsetTop - 6 + "px";
  };
  const point = (b) => { over = b; place(); };
  /* a finger has no hover: its tap would leave the label behind */
  dock.addEventListener("pointerover", (e) => e.pointerType !== "touch" && point(e.target.closest(".dk")));
  dock.addEventListener("pointerleave", () => point(null));
  dock.addEventListener("focusin", place);
  dock.addEventListener("focusout", () => queueMicrotask(place));
  dock.addEventListener("scroll", place, { passive: true });
  /* a right-click menu takes the label's place */
  dock.addEventListener("contextmenu", () => point(null));
  addEventListener("resize", place);
  wm.onChange(place);
}
