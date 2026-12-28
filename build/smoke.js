/* Smoke test: opens the built site in a real browser (headless Chromium) and fails when something visitors would notice is broken.
   Run `npm run smoke` (it builds first); GitHub runs it on every pull request. It needs the browser once: `npx playwright install --only-shell chromium`.
   It serves dist/ with the headers from vercel.json, so the security policy is tested too, and it never lets a page reach the internet. */
const { describe, test, before, after } = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm", ".pdf": "application/pdf" };
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).headers;

/* ---------- a small stand-in for Vercel ---------- */
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"), name = decodeURIComponent(url.pathname);
  for (const r of RULES) {
    if (new RegExp(`^${r.source}$`).test(name) && (r.has || []).every((h) => h.type === "query" && url.searchParams.has(h.key))) r.headers.forEach((h) => res.setHeader(h.key, h.value));
  }
  /* what the real function answers when it cannot tell where the visitor is */
  if (name === "/api/weather") return res.writeHead(204).end();
  const file = path.join(DIST, name === "/" ? "index.html" : name);
  if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end("Not found");
  res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
let browser, home;
before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, "index.html")), "dist/ is missing: run npm run build first");
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  home = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { if (browser) await browser.close(); server.closeAllConnections(); server.close(); });

/* ---------- helpers ---------- */
/* Opens the desk and waits until it is ready. `saved` is what Appearance keeps in the browser, such as { mode: "light" }.
   Returns the page and its list of problems, which fills up as they happen. */
async function desk(t, { width = 1440, height = 900, saved = {}, still = false, touch = false, prepare } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: still ? "reduce" : "no-preference", hasTouch: touch });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), problems = [];
  page.setDefaultTimeout(15000);
  page.on("console", (m) => m.type() === "error" && problems.push("console: " + m.text()));
  page.on("pageerror", (e) => problems.push("page error: " + e.message));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} for ${r.url()}`));
  await ctx.route((u) => !u.href.startsWith(home), (r) => { problems.push("asked another site for " + r.request().url()); return r.abort(); });
  await ctx.addInitScript((s) => { if (window === top) localStorage.setItem("rice-a", s); }, JSON.stringify(saved));
  if (prepare) await prepare(ctx);
  await page.goto(home);
  await page.waitForFunction(() => {
    const d = document.getElementById("desk");
    return d.classList.contains("ready") && !["preboot", "booting", "boot-wait", "boot-zoom"].some((c) => d.classList.contains(c)) && d.querySelector(".ws.current .win.focused h1");
  });
  await settled(page);
  return { page, problems, ctx };
}
/* waits until every animation that has an end is over, twice in a row, since one can start another */
const settled = (page) => page.evaluate(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  for (let calm = 0; calm < 2;) {
    await frame(); await frame();
    const going = document.getAnimations().filter((a) => a.playState === "running" && Number.isFinite(a.effect.getComputedTiming().endTime));
    calm = going.length ? 0 : calm + 1;
    await Promise.allSettled(going.map((a) => a.finished));
  }
});
const press = async (page, ...keys) => { for (const k of keys) await page.keyboard.press(k); await settled(page); };
const clean = (problems) => assert.deepEqual(problems, [], "the browser reported problems");
/* a window by its id, and what a visitor could tell about it */
const win = (page, key) => page.evaluate((k) => {
  const all = [...document.querySelectorAll(`.win[data-key="${k}"]:not(.closing)`)], el = all[0], r = el && el.getBoundingClientRect();
  return { count: all.length, floating: !!el && el.classList.contains("floating"), fullscreen: !!el && el.classList.contains("kiosk"), seen: !!r && r.width > 100 && r.height > 100 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight };
}, key);
const dimmed = (page) => page.evaluate(() => { const c = getComputedStyle(document.querySelector(".kiosk-layer")); return c.pointerEvents !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor); });

/* four pages at a time: most of each test is waiting for an animation */
describe("the desk", { concurrency: 4 }, () => {
/* ---------- how it looks: four sizes, light and dark ---------- */
/* dark runs with the intro and motion on, light with reduced motion, so every size gets both */
for (const [name, width, height] of [["desktop", 1440, 900], ["small laptop", 1024, 768], ["phone", 390, 844], ["phone on its side", 844, 390]]) {
  for (const mode of ["dark", "light"]) {
    test(`${name}, ${width} x ${height}, ${mode}: opens clean and fits`, async (t) => {
      const { page, problems } = await desk(t, { width, height, saved: { mode }, still: mode === "light", touch: width === 390 || height === 390 });
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), mode);
      for (const n of [1, 2, 3]) {
        await press(page, String(n));
        const { at, windows, wide } = await page.evaluate(() => {
          const over = (el, what) => el.scrollWidth > el.clientWidth + 1 ? [`${what}: ${el.scrollWidth} in ${el.clientWidth}`] : [];
          const bar = document.querySelector(".bar").getBoundingClientRect(), wins = [...document.querySelectorAll(".ws.current .win")];
          return {
            at: [...document.querySelectorAll(".ws")].findIndex((w) => w.classList.contains("current")) + 1, windows: wins.length,
            wide: [...over(document.documentElement, "page"), ...(bar.left < -1 || bar.right > innerWidth + 1 ? ["top bar leaves the screen"] : []),
              ...wins.flatMap((w) => over(w.querySelector(".wb"), "window " + w.dataset.key))],
          };
        });
        assert.equal(at, n, "the number key goes to its workspace");
        assert.ok(windows > 0, `workspace ${n} has windows`);
        assert.deepEqual(wide, [], `workspace ${n} is wider than its space`);
      }
      clean(problems);
    });
  }
}

/* ---------- how it behaves: mistakes that reached visitors once (pull requests 47 to 49) ---------- */
const QUICK = { intro: "off" };
test("floating a fullscreen window keeps it, and undims the screen", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  await press(page, "Shift+F");
  assert.equal((await win(page, "about")).fullscreen, true, "Shift+F fills the screen");
  assert.equal(await dimmed(page), true);
  await press(page, "v");
  assert.deepEqual(await win(page, "about"), { count: 1, floating: true, fullscreen: false, seen: true });
  assert.equal(await dimmed(page), false);
  clean(problems);
});

test("the screen never stays dimmed without a fullscreen window", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  /* in, out, and in again before the way out has finished */
  await press(page, "Shift+F", "Shift+F", "Shift+F");
  assert.equal((await win(page, "about")).fullscreen, true, "the third press leaves it in fullscreen");
  await press(page, "Escape");
  assert.equal(await dimmed(page), false, "Esc undims");
  /* moving it to the next workspace ends fullscreen */
  await press(page, "Shift+F", "Shift+J");
  assert.deepEqual(await win(page, "about"), { count: 1, floating: false, fullscreen: false, seen: true });
  assert.equal(await dimmed(page), false, "moving it undims");
  clean(problems);
});

test("Q closes the floating window in use, not the one behind it", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  await press(page, "s");
  assert.deepEqual(await win(page, "settings"), { count: 1, floating: true, fullscreen: false, seen: true });
  await press(page, "q");
  assert.equal((await win(page, "settings")).count, 0, "Appearance closes");
  assert.equal((await win(page, "about")).count, 1, "About stays");
  await press(page, "q");
  assert.equal((await win(page, "about")).count, 0, "with nothing floating in use, Q closes the tiled window");
  clean(problems);
});

test("dragging a slider by touch does not swipe the desk", async (t) => {
  const { page, problems, ctx } = await desk(t, { width: 390, height: 844, touch: true, saved: QUICK });
  const cdp = await ctx.newCDPSession(page);
  const place = () => page.evaluate(() => [document.querySelector(".ws.current .win.focused").dataset.key, document.querySelector(".ws.current .strip").style.transform]);
  /* real touch input: made-up pointer events skip the browser's own touch rules. Returns where the desk was part-way through */
  const drag = async (x, y, dx) => {
    const at = (type, i) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + (dx * i) / 8, y }] });
    await at("touchStart", 0);
    for (let i = 1; i <= 8; i++) await at("touchMove", i);
    const during = await place();
    await at("touchEnd");
    await settled(page);
    return during;
  };
  /* right to left the second time, since the first drag leaves the slider at its far end */
  const slide = async (what, right) => {
    const slider = page.locator("#rice-radius");
    await slider.scrollIntoViewIfNeeded(); await settled(page);
    const box = await slider.boundingBox(), before = await place(), value = await slider.inputValue();
    const during = await drag(right ? box.x + 10 : box.x + box.width - 10, box.y + box.height / 2, (box.width - 20) * (right ? 1 : -1));
    assert.notEqual(await page.locator("#rice-radius").inputValue(), value, `${what}: the slider moves`);
    assert.deepEqual([during, await place()], [before, before], `${what}: the desk stays put`);
  };
  /* the same finger on a window's text does swipe, so the checks below mean something */
  const was = await place();
  await drag(300, 300, -200);
  assert.notDeepEqual(await place(), was, "a swipe on a window moves the desk");
  await press(page, "s");
  await slide("floating Appearance", true);
  await press(page, "v");
  assert.equal((await win(page, "settings")).floating, false);
  await slide("tiled Appearance", false);
  clean(problems);
});

/* ---------- the keyboard: mistakes fixed in pull request 51 ---------- */
/* what has the keyboard, and which workspace and window are in use */
const keys = (page) => page.evaluate(() => {
  const el = document.activeElement, w = el.closest(".win");
  return { on: el.id || el.className || el.tagName, inside: el.closest(".launcher, .hotkeys, .session")?.classList[0] || (w ? w.dataset.key : ""), ws: [...document.querySelectorAll(".ws")].findIndex((x) => x.classList.contains("current")) + 1, using: document.querySelector(".ws.current .win.focused")?.dataset.key };
});

test("a pop-up holds the keyboard, and Esc closes it", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  const start = await keys(page);
  assert.equal(start.using, "about");
  for (const open of ["Space", "?", "e"]) {
    await press(page, open);
    const { inside } = await keys(page);
    assert.ok(inside && inside !== "about", `${open} opens a pop-up`);
    for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); assert.equal((await keys(page)).inside, inside, `${inside}: Tab stays inside`); }
    /* the launcher's box takes letters as typing, so only the other two can show a shortcut leaking through */
    if (open !== "Space") await press(page, "q", "2");
    await press(page, "Escape");
    const { inside: back, ws, using } = await keys(page);
    assert.deepEqual([back, ws, using], ["about", 1, "about"], `${inside}: Esc closes it, and nothing behind it moved`);
  }
  clean(problems);
});

test("Tab starts at the skip link and only reaches what is on screen", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  await press(page, "Tab");
  assert.equal((await keys(page)).on, "skip", "the first Tab shows the skip link");
  await press(page, "Enter");
  assert.equal((await keys(page)).inside, "about", "the link leads to the window in use");
  let stops = 0;
  for (; stops < 150; stops++) {
    await page.keyboard.press("Tab");
    const at = await page.evaluate(() => {
      const el = document.activeElement, w = el.closest(".win"), r = w && w.getBoundingClientRect();
      return { end: el === document.body, stop: `${w?.dataset.key}: ${el.textContent.trim().slice(0, 30)}`, hidden: !!w && (!w.closest(".ws.current") && !w.classList.contains("floating") || r.right <= 4 || r.left >= innerWidth - 4), other: !!w && !w.classList.contains("floating") && !w.classList.contains("focused") };
    });
    if (at.end) break;
    assert.equal(at.hidden, false, `${at.stop} is off screen`);
    assert.equal(at.other, false, `${at.stop} did not make its window the one in use`);
  }
  assert.ok(stops > 10 && stops < 150, `Tab walks through the page and out again (${stops} stops)`);
  clean(problems);
});

test("a hidden Terminal lets go of the keyboard, and a slider keeps only its own keys", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  await press(page, "t");
  assert.equal((await keys(page)).on, "t-in");
  await page.keyboard.type("open projects");
  await press(page, "Enter");
  assert.equal((await keys(page)).inside, "projects", "the window it opened has the keyboard");
  await press(page, "s");
  await page.locator("#rice-blur").focus();
  await press(page, "End");
  const end = await page.locator("#rice-blur").inputValue();
  await press(page, "ArrowLeft");
  assert.notEqual(await page.locator("#rice-blur").inputValue(), end, "an arrow key moves the slider");
  await press(page, "1");
  assert.equal((await keys(page)).ws, 1, "a number key still changes workspace");
  clean(problems);
});

test("the key that skips the intro does nothing else", async (t) => {
  const { page, problems } = await desk(t);
  await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(() => document.getElementById("desk")?.classList.contains("booting"));
  await page.keyboard.press("q");
  await page.waitForFunction(() => !["preboot", "booting", "boot-wait", "boot-zoom"].some((c) => document.getElementById("desk").classList.contains(c)));
  await settled(page);
  assert.equal((await win(page, "about")).count, 1, "Q skips the intro without closing About");
  await press(page, "q");
  assert.equal((await win(page, "about")).count, 0, "the next Q closes it as usual");
  clean(problems);
});

/* ---------- touch, rotation, and sizing: mistakes fixed in version 1.2.7 ---------- */
/* one finger or more, as [x, y] pairs; real touch input, for the reason above */
const fingers = async (page, ctx) => {
  const cdp = await ctx.newCDPSession(page);
  return (type, ...at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
};
/* how far the windows sit from where they belong, in px */
const adrift = (page) => page.evaluate(() => Math.round(new DOMMatrix(getComputedStyle(document.querySelector(".ws.current .strip")).transform).e + wm.current().cam));
/* where every window, the bar, and the dock are, in px */
const places = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".ws.current .win, .float-layer .win, .bar, .dock")].map((el) => {
  const r = el.getBoundingClientRect();
  return [el.dataset.key || el.className.split(" ")[0], [r.left, r.top, r.width, r.height].map(Math.round)];
})));
/* the border around the fullscreen window: left, top, right, and bottom, in the desk's own px */
const border = (page) => page.evaluate(() => {
  const r = document.querySelector(".win.kiosk").getBoundingClientRect(), z = parseFloat(getComputedStyle(document.getElementById("desk")).zoom) || 1;
  return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map((n) => Math.round(n / z));
});
const resize = async (page, width, height) => { await page.setViewportSize({ width, height }); await settled(page); };
const guide = '.win[data-key="guide"]';

test("a swipe with nowhere to go, or with a second finger, never leaves the window off-centre", async (t) => {
  const { page, problems, ctx } = await desk(t, { width: 390, height: 844, touch: true, saved: QUICK });
  const touch = await fingers(page, ctx);
  await touch("touchStart", [150, 250]);
  for (let i = 1; i <= 6; i++) await touch("touchMove", [150 + 25 * i, 250]);
  assert.ok(await adrift(page) > 100, "the window follows the finger");
  await touch("touchEnd"); await settled(page);
  assert.deepEqual([await adrift(page), (await keys(page)).using], [0, "about"], "a swipe right on the first window slides back");
  await touch("touchStart", [250, 250]);
  for (let i = 1; i <= 6; i++) await touch("touchMove", [250 - 15 * i, 250]);
  await touch("touchStart", [160, 250], [200, 400]);
  await touch("touchEnd"); await settled(page);
  assert.deepEqual([await adrift(page), (await keys(page)).using], [0, "skills"], "a second finger does not stop the first one's swipe");
  /* a swipe the page never sees the end of, because what the finger was on is gone; phones then give the next finger the same number */
  await touch("touchStart", [300, 250]);
  await touch("touchMove", [260, 250]); await touch("touchMove", [200, 250]);
  /* by name, not by what is under (300, 250): part-way through a drag that point can be the gap between two windows, and how far the drag has got varies */
  await page.evaluate(() => document.querySelectorAll('.ws.current .win[data-key="skills"] .wb > *').forEach((el) => el.remove()));
  await touch("touchEnd"); await settled(page);
  await touch("touchStart", [100, 600]); await touch("touchMove", [100, 590]); await touch("touchEnd"); await settled(page);
  assert.deepEqual([await adrift(page), (await keys(page)).using], [0, "skills"], "the next touch starts afresh");
  clean(problems);
});

test("after a rotation everything sits where it would have opened", async (t) => {
  const phone = { width: 390, height: 844, touch: true, still: true, saved: QUICK }, side = { ...phone, width: 844, height: 390 };
  const [{ page, problems }, { page: fresh }] = await Promise.all([desk(t, phone), desk(t, side)]);
  for (const p of [page, fresh]) { await p.locator(guide).waitFor(); await press(p, "s"); }
  const upright = await places(page), sideways = await places(fresh);
  assert.ok(upright.guide && upright.settings, "the Guide and Appearance are open");
  await resize(page, 844, 390);
  assert.deepEqual(await places(page), sideways, "sideways");
  await resize(page, 390, 844);
  assert.deepEqual(await places(page), upright, "and back upright");
  await press(page, "1", "Shift+F");
  assert.deepEqual(await border(page), [6, 6, 6, 6]);
  await resize(page, 844, 390);
  assert.deepEqual(await border(page), [12, 12, 12, 12], "a fullscreen window takes the wider border");
  clean(problems);
});

test("the phone rail fits, and leaves the Guide's corner free", async (t) => {
  for (const [width, height] of [[390, 844], [664, 390]]) {
    const { page, problems } = await desk(t, { width, height, touch: true, still: true, saved: QUICK });
    await page.locator(guide).waitFor();
    const { rail, corner } = await page.evaluate((g) => {
      const r = document.querySelector(g + " .rz").getBoundingClientRect(), b = document.querySelector(".bar").getBoundingClientRect();
      return { rail: b.top >= 0 && b.bottom <= document.querySelector(".dock").getBoundingClientRect().top, corner: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).className };
    }, guide);
    assert.equal(rail, true, `the whole rail shows at ${width} x ${height}`);
    assert.equal(corner, "rz", `nothing covers the corner at ${width} x ${height}`);
    clean(problems);
  }
});

test("the first tap on a hidden dock only brings it up", async (t) => {
  const { page, problems } = await desk(t, { width: 390, height: 844, touch: true, saved: { ...QUICK, dock: "autohide" } });
  await page.touchscreen.tap(185, 841); await settled(page);
  assert.equal((await keys(page)).using, "about", "nothing opens unseen");
  await page.locator('.dk[data-app="skills"]').tap(); await settled(page);
  assert.equal((await keys(page)).using, "skills", "the next tap presses a button");
  clean(problems);
});

test("a floating window keeps the place it was dragged to, and tiling it ends the drag", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  await page.locator(guide).waitFor();
  const hold = async () => { const b = await page.locator(guide + " .tb").boundingBox(); await page.mouse.move(b.x + 60, b.y + 12); await page.mouse.down(); return b; };
  let b = await hold();
  await page.mouse.move(b.x - 300, b.y - 200, { steps: 4 }); await page.mouse.up();
  const { guide: put } = await places(page);
  assert.ok(put[0] < b.x - 300, "it follows the mouse");
  await resize(page, 390, 844); await resize(page, 1440, 900);
  assert.deepEqual((await places(page)).guide, put, "it is back in the same place after a small screen");
  b = await hold();
  await page.mouse.move(b.x + 80, b.y + 30);
  await page.keyboard.press("Shift+V");
  await page.mouse.move(b.x + 200, b.y + 90, { steps: 4 }); await page.mouse.up(); await settled(page);
  assert.equal((await win(page, "guide")).floating, false);
  clean(problems);
});

/* ---------- fullscreen, the overview, and floating windows: mistakes fixed in version 1.2.8 ---------- */
/* answers for the real sites, and notes each time one is loaded */
const standIn = (asked) => (ctx) => ctx.route(/^https:\/\/(the-aperture\.app|aanchalll\.com)\//, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: "text/html", body: '<body style="height: 4000px"><h1>Stand-in</h1>' }); });
const aperture = '.win[data-key="site-aperture"]';
const goLive = async (page) => { await page.locator(aperture + " button.br-live").click(); await page.frameLocator(aperture + " iframe").getByText("Stand-in").waitFor(); };

test("fullscreen keeps a live site running, and your place in a window", async (t) => {
  const asked = [], { page, problems } = await desk(t, { saved: QUICK, prepare: standIn(asked) });
  await press(page, "3", "l");
  await goLive(page);
  const site = page.frames().find((f) => f.url().includes("the-aperture")), at = () => site.evaluate(() => scrollY);
  await site.evaluate(() => scrollTo(0, 900));
  await press(page, "Shift+F");
  assert.equal((await win(page, "site-aperture")).fullscreen, true);
  assert.deepEqual([asked.length, await at()], [1, 900], "going in");
  assert.deepEqual(await border(page), [12, 12, 12, 12], "the border is the same all round");
  await press(page, "Escape");
  assert.deepEqual([asked.length, await at()], [1, 900], "coming out");
  await press(page, "1", "l", "l");
  const resume = page.locator('.win[data-key="resume"] .wb'), top = () => resume.evaluate((el) => el.scrollTop);
  await resume.evaluate((el) => { el.scrollTop = 300; });
  await press(page, "Shift+F");
  assert.ok(await top() > 100, "Resume is still scrolled down");
  /* a fullscreen window has the screen to itself: scrolling over its title bar must not step to the next window behind it */
  await page.mouse.move(600, 28); await page.mouse.wheel(0, -200); await settled(page);
  assert.equal((await win(page, "resume")).fullscreen, true);
  await press(page, "Escape");
  assert.equal(await top(), 300, "and back where it was");
  clean(problems);
});

test("the overview and the intro end fullscreen, and Appearance ends the overview", async (t) => {
  const { page, problems } = await desk(t, { saved: QUICK });
  const state = () => page.evaluate(() => { const d = document.getElementById("desk"); return [d.classList.contains("overview"), document.querySelectorAll(".win.kiosk").length]; });
  await press(page, "Shift+F", "o");
  assert.deepEqual(await state(), [true, 0], "O shows the overview, with nothing on top");
  await press(page, "s");
  assert.deepEqual(await state(), [false, 0], "S leaves it");
  assert.equal((await win(page, "settings")).seen, true);
  await press(page, "q", "Shift+F", "n");
  await page.locator('.cc [data-t="intro"]').click();
  assert.deepEqual(await state(), [true, 0], "the intro starts in the overview");
  clean(problems);
});

test("Appearance, the Guide, and Music open once, floating or tiled", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  await page.locator(guide).waitFor();
  await press(page, "s", "v", "s");
  await page.locator("#m-open").click(); await press(page, "v");
  await page.locator("#m-open").click(); await settled(page);
  for (const k of ["settings", "music"]) { const { count, floating } = await win(page, k); assert.deepEqual([k, count, floating], [k, 1, false]); }
  await page.locator(guide + ' [data-act="float"]').click(); await settled(page);
  await press(page, "g");
  assert.equal((await win(page, "guide")).count, 0, "G hides a tiled Guide");
  await press(page, "g");
  assert.deepEqual(await win(page, "guide"), { count: 1, floating: true, fullscreen: false, seen: true }, "and brings it back");
  clean(problems);
});

test("Tab visits windows in the order they stand, and moving one restarts nothing", async (t) => {
  const asked = [], { page, problems } = await desk(t, { still: true, saved: QUICK, prepare: standIn(asked) });
  const walk = async () => {
    const seen = [];
    await page.locator("#b-launch").focus();
    for (let i = 0; i < 80; i++) { await page.keyboard.press("Tab"); const k = await page.evaluate(() => document.activeElement.closest(".ws .win")?.dataset.key); if (k && !seen.includes(k)) seen.push(k); }
    return seen;
  };
  await page.locator('.win[data-key="skills"] .wb').evaluate((el) => { el.scrollTop = 40; });
  await press(page, "Shift+L");
  assert.equal(await page.locator('.win[data-key="skills"] .wb').evaluate((el) => el.scrollTop), 40, "the window that made room keeps its place");
  assert.deepEqual(await walk(), ["skills", "about", "resume"]);
  await press(page, "3", "l");
  await goLive(page);
  await page.locator(aperture + " .tb-t").click();
  await press(page, "Shift+L", "Shift+H", "Shift+H");
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".ws.current .win")].map((w) => w.dataset.key).slice(0, 2)), ["site-aperture", "sites"]);
  assert.equal(asked.length, 1, "the live site carries on");
  assert.equal((await keys(page)).inside, "site-aperture", "and keeps the keyboard");
  clean(problems);
});

test("a floating window answers buttons elsewhere, stops when hidden, and light or dark leaves the keyboard alone", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK, prepare: standIn([]) });
  await press(page, "2", "v", "1");
  await page.locator('.stages [data-stage="design"]').click();
  assert.deepEqual(await page.locator('.win[data-key="projects"] .chip.on').allTextContents(), ["Design"], "About's stage button reaches it");
  await press(page, "3", "l", "v");
  await goLive(page);
  await press(page, "1");
  assert.equal(await page.locator("iframe").count(), 0, "a floating live site unloads with its workspace");
  const button = page.locator(".bar [data-theme-toggle]");
  await button.focus();
  await press(page, "Enter");
  assert.equal(await button.evaluate((el) => el === document.activeElement), true, "the light or dark button keeps the keyboard");
  clean(problems);
});

/* ---------- the dock menu, Appearance, and the launcher: mistakes fixed in version 1.2.9 ---------- */
/* the button marked as chosen in Appearance for each setting, and what the browser has saved */
const chosen = (page, ...ks) => page.evaluate((all) => all.map((k) => [...document.querySelectorAll(`.rice .seg .on[data-k="${k}"]`)].map((b) => b.dataset.v).join()), ks);
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rice-a")));
const dockMenu = async (page, button) => { await page.locator(button).click({ button: "right" }); await settled(page); return page.locator(".cmenu button, .cmenu .cm-h").evaluateAll((els) => els.map((el) => el.querySelector("span:nth-of-type(2)")?.textContent ?? el.textContent)); };

test("every dock button has a right-click menu, and its choices show in Appearance", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  const both = ["Hide dock labels", "Auto-hide the dock"];
  assert.deepEqual(await dockMenu(page, ".dk-over"), ["Overview", "Open", ...both]);
  await press(page, "Escape", "2");
  const project = ".dk-g.current .dk-tmp", key = await page.locator(project).first().getAttribute("data-app");
  assert.deepEqual((await dockMenu(page, `.dk[data-app="${key}"]`)).slice(1), ["Show window", "Close", ...both], "a project's button");
  await page.getByRole("menuitem", { name: "Close" }).click(); await settled(page);
  assert.equal((await win(page, key)).count, 0, "Close closes that project");
  await press(page, "s");
  await dockMenu(page, '.dk[data-app="projects"]');
  await page.getByRole("menuitem", { name: "Hide dock labels" }).click();
  await dockMenu(page, '.dk[data-app="projects"]');
  await page.getByRole("menuitem", { name: "Auto-hide the dock" }).click();
  assert.deepEqual(await chosen(page, "labels", "dock"), ["icons", "autohide"]);
  assert.equal(await page.locator("#desk").evaluate((el) => el.classList.contains("dock-hide")), true, "the dock hides");
  clean(problems);
});

test("saved settings the site does not know are mended", async (t) => {
  /* the first two are what the dock menu saved up to version 1.2.8 */
  const { page, problems } = await desk(t, { still: true, saved: { ...QUICK, dock: "auto", labels: "hidden", wall: "gone", motion: "gone", open: "constructor", ring: "a9", blur: "lots", scale: 75, clock: "24" } });
  await press(page, "s");
  assert.deepEqual(await chosen(page, "dock", "labels", "motion", "open", "scale", "clock"), ["autohide", "icons", "smooth", "unfold", "75", "24"], "old words are translated, unknown ones become the default, and the rest stay");
  const { wall, ring, blur } = await kept(page);
  assert.deepEqual([wall, ring, blur], ["aurora", "a2", 25]);
  clean(problems);
});

test("Reset puts every Appearance setting back, and a preset still keeps the visitor's own", async (t) => {
  const own = { mode: "light", scale: 75, clock: "24", labels: "icons", dockWs: "all", intro: "off" };
  const { page, problems } = await desk(t, { still: true, saved: { ...own, bar: "attached", dock: "autohide", wall: "dunes", gap: 30 } });
  await press(page, "s");
  await page.locator('.rice [data-preset="rose"]').click(); await settled(page);
  assert.deepEqual(await page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, R[k]])), Object.keys(own)), own, "a preset leaves these alone");
  await page.locator("#rice-reset").click(); await settled(page);
  assert.deepEqual(await kept(page), await page.evaluate(() => ({ ...BASE, preset: "rahul" })));
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  clean(problems);
});

test("an uploaded wallpaper that cannot be saved says so, and the next visit has the default", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: { ...QUICK, wall: "custom", scheme: "wallpaper" } });
  const { wall, scheme } = await kept(page);
  assert.deepEqual([wall, scheme], ["aurora", "everforest"], "a look whose picture is gone goes back to the default");
  await press(page, "s");
  const upload = async () => { await page.locator("#rice-file").setInputFiles(path.join(ROOT, "content/about/portrait.jpg")); return page.locator(".toast strong").last().textContent(); };
  assert.equal(await upload(), "Wallpaper set");
  assert.ok(await page.evaluate(() => localStorage.getItem("rice-a-img")), "with room, it is saved");
  await page.locator(".toast").waitFor({ state: "detached" });
  /* fill the storage to the last character, with the first picture still in it */
  await page.evaluate(() => { localStorage.setItem("rice-a-img", "x"); for (let n = 2 ** 22, i = 0; n >= 1; n = Math.floor(n / 2)) try { for (;;) localStorage.setItem("fill" + i++, "x".repeat(n)); } catch (_) {} });
  assert.match(await upload(), /for this visit only/);
  assert.equal(await page.evaluate(() => localStorage.getItem("rice-a-img")), null, "the picture before it does not come back instead");
  clean(problems);
});

test("the clock opens and closes the control centre on every tap, and still counts to five", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  const clock = page.locator("#clock"), open = () => page.locator("#cc").isVisible();
  await clock.click();
  assert.equal(await open(), true);
  await clock.click();
  assert.equal(await open(), false, "a quick second click closes it");
  for (let i = 0; i < 3; i++) await clock.click();
  await page.locator(".toast", { hasText: "Cycle time" }).waitFor();
  clean(problems);
});

test("the launcher finds Terminal and single prints", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: QUICK });
  const find = async (words) => { await press(page, "d"); await page.keyboard.type(words); await press(page, "Enter"); };
  await find("terminal");
  assert.equal((await keys(page)).on, "t-in", "Terminal opens with the keyboard in it");
  await press(page, "Escape");
  const { id, title } = await page.evaluate(() => PRINTS[0]);
  await find(title);
  assert.deepEqual(await win(page, "print-" + id), { count: 1, floating: false, fullscreen: false, seen: true });
  clean(problems);
});

/* ---------- the dock with icons only: mistakes fixed in version 1.2.10 ---------- */
/* headless Chromium hides scroll bars, so compare widths rather than look for one */
const dockWidths = (page) => page.evaluate(() => { const d = document.querySelector(".dock"); return { content: d.scrollWidth, space: d.clientWidth }; });
/* the dock button's name that is showing, and whether it can really be seen: whatever a scrolling box cuts off cannot be hit */
const shownName = (page) => page.evaluate(() => {
  const tip = [...document.querySelectorAll(".dk-tip")].find((t) => t.offsetWidth && getComputedStyle(t).opacity === "1");
  if (!tip) return null;
  tip.style.pointerEvents = "auto";
  const r = tip.getBoundingClientRect(), seen = [[r.left + 3, r.top + 3], [r.right - 3, r.bottom - 3]].every(([x, y]) => tip.contains(document.elementFromPoint(x, y)));
  tip.style.pointerEvents = "";
  return { text: tip.textContent.trim(), seen, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0, above: r.bottom <= document.querySelector(".dock").getBoundingClientRect().top };
});

test("an icons-only dock does not scroll when its buttons fit", async (t) => {
  for (const [width, height, scale] of [[1440, 900, 75], [1440, 900, 85], [1440, 900, 100], [1024, 768, 85]]) {
    const { page, problems } = await desk(t, { width, height, still: true, saved: { ...QUICK, labels: "icons", scale } });
    for (const n of [1, 2, 3]) {
      await press(page, String(n));
      const { content, space } = await dockWidths(page);
      assert.ok(content <= space, `${width} wide at ${scale}%, workspace ${n}: ${content} px of dock in ${space} px`);
    }
    clean(problems);
  }
});

test("an icons-only dock names a button on hover and on Tab", async (t) => {
  for (const dock of ["always", "autohide"]) {
    const { page, problems } = await desk(t, { saved: { ...QUICK, labels: "icons", dock } });
    const name = async (what, text) => assert.deepEqual(await shownName(page), { text, seen: true, inside: true, above: true }, `${dock} dock, ${what}`);
    /* the first and last buttons, whose names stick out furthest */
    for (const [button, text] of [[".dk-over", "Overview O"], [".dk-g:last-child .dk:last-of-type", "Style S"]]) {
      if (dock === "autohide") await page.mouse.move(720, 897);
      await settled(page);
      await page.locator(button).hover(); await settled(page);
      await name("hovering " + button, text);
    }
    await page.mouse.move(5, 300); await settled(page);
    assert.equal(await shownName(page), null, "the name goes when the mouse leaves");
    await page.locator(".dk-over").focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); await settled(page);
    await name("Tab", "Overview O");
    clean(problems);
  }
});

/* ---------- what is inside: content, live sites, and file names ---------- */
test("plain text from content shows as typed, and build-made HTML is not escaped twice", async (t) => {
  /* every plain field gets a tag and an ampersand; every HTML field gets a ready-made one */
  const ODD = ' <i class="leak">x</i> &amp; "y" & z', HTML = " <em class=\"kept\">Tom &amp; Jerry</em>";
  const { page, problems } = await desk(t, { still: true, saved: QUICK, prepare: (ctx) => ctx.route(/\/site\/content\.js/, async (route) => {
    const res = await route.fetch(), change = ([ODD, HTML]) => {
      const odd = (o, ...keys) => keys.forEach((k) => { o[k] = Array.isArray(o[k]) ? o[k].map((v) => v + ODD) : (o[k] || "") + ODD; });
      const html = (o, ...keys) => keys.forEach((k) => { o[k] = (o[k] || "") + HTML; });
      odd(ME, "role", "place"); html(ME, "line", "voice"); odd(ABOUT, "headline", "employer", "open_to"); ME.links.forEach((l) => { l[0] += ODD; l[1] += '?a=1&amp;b="2'; });
      PROJECTS.forEach((p) => { odd(p, "title", "outcome", "result", "year", "role", "team", "caption", "steps", "tools"); html(p, "sum"); p.media.forEach((m) => odd(m, "label")); });
      PRINTS.forEach((p) => { odd(p, "title", "printer", "material", "caption", "notes"); html(p, "why", "story"); p.url = (p.url || "https://example.com/") + '?a=1&amp;b="2'; });
      SITES.forEach((s) => { odd(s, "title", "tag", "stack", "stats"); s.blurb = "Tom &amp; Jerry <em class=\"kept\">here</em>. " + s.blurb; });
      Object.values(SKILLS).forEach((s) => odd(s, "tools")); BEYOND.forEach((b) => odd(b, "0", "1"));
      [JOBS, STUDY].forEach((l) => l.forEach((r) => odd(r, "0", "1", "2", "3"))); TOOLS.forEach((x) => odd(x, "0"));
      odd(RESUME, "note"); RESUME.projects.forEach((p) => odd(p, "0", "1")); LAB.concat(DEVICES).forEach((x) => odd(x, "0", "1")); odd(LAB_PAGE, "heading"); odd(HOME_PAGE, "heading");
      HOME.forEach((h) => odd(h, "name", "line", "alt")); odd(GAMES, "showcase", "now", "alltime", "kit");
    };
    await route.fulfill({ response: res, body: `${await res.text()}\n(${change})(${JSON.stringify([ODD, HTML])});` });
  }) });
  const seen = await page.evaluate(() => {
    ["home", "homelab", "contact"].forEach((k) => wm.open(k));
    PROJECTS.forEach((p) => wm.open(projSpec(p))); PRINTS.forEach((p) => wm.open(printSpec(p))); SITES.forEach((s) => wm.open(siteSpec(s)));
    const wins = [...document.querySelectorAll(".win:not([data-key=guide])")], text = (re) => wins.filter((w) => re.test(w.textContent)).map((w) => w.dataset.key);
    return {
      keys: wins.map((w) => w.dataset.key), leaks: [...document.querySelectorAll(".leak")].map((i) => i.closest(".win, .dock")?.dataset.key + ": " + i.parentElement.className),
      typed: text(/<i class="leak">x<\/i> &amp; "y" & z/), twice: text(/&lt;|&amp;amp;|Tom &amp;|class="kept"/), kept: document.querySelectorAll(".kept").length,
      links: [...document.querySelectorAll('.about-links a, .pr-grid a, .print .r-dl a')].filter((a) => !a.getAttribute("href").endsWith('?a=1&amp;b="2')).map((a) => a.getAttribute("href")),
    };
  });
  /* the Guide shows one hint at a time; the one for 3D prints names the printer */
  await page.evaluate(() => wm.open("prints"));
  const hint = page.locator(guide + " .gd-h");
  assert.match(await hint.textContent(), /<i class="leak">x<\/i> &amp; "y" & z/, "the Guide shows the printer as typed");
  assert.equal(await hint.locator(".leak").count(), 0);
  assert.deepEqual(seen.leaks, [], "tags typed into plain fields must show as text");
  assert.deepEqual(seen.twice, [], "text escaped twice shows codes such as &amp;");
  assert.deepEqual(seen.links, [], "link addresses keep every character");
  assert.deepEqual(seen.keys.filter((k) => !seen.typed.includes(k)), [], "every window shows the odd text exactly as typed");
  assert.ok(seen.kept > 10, "build-made HTML stays HTML");
  clean(problems);
});

test("a live site loads only after a click, and in a sandbox", async (t) => {
  const asked = [];
  const { page, problems } = await desk(t, { still: true, saved: QUICK, prepare: (ctx) => ctx.route(/^https:\/\/(the-aperture\.app|aanchalll\.com)\//, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: "text/html", body: "<h1>Stand-in</h1>" }); }) });
  await press(page, "3");
  assert.deepEqual(asked, [], "nothing is asked of the site before the click");
  await page.locator('.win[data-key="site-aperture"] button.br-live').click();
  await page.frameLocator('.win[data-key="site-aperture"] iframe').getByText("Stand-in").waitFor();
  const allowed = () => page.locator(".win.focused iframe").getAttribute("sandbox");
  /* each site gets only what its frame_needs in content/sites/ asks for */
  assert.equal(await allowed(), "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin");
  await page.evaluate(() => wm.open("site-aanchal"));
  await page.locator('.win[data-key="site-aanchal"] button.br-live').click();
  assert.equal(await allowed(), "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads");
  clean(problems);
});

/* ---------- speed, colours, and the dock: mistakes fixed in version 1.2.11 ---------- */
test("the music timer runs only while music plays", async (t) => {
  /* counts the half-second timers that are going */
  const count = (ctx) => ctx.addInitScript(() => {
    const on = window.halfSeconds = new Set(), start = window.setInterval, end = window.clearInterval;
    window.setInterval = (f, ms, ...a) => { const id = start(f, ms, ...a); if (ms === 500) on.add(id); return id; };
    window.clearInterval = (id) => { on.delete(id); end(id); };
  });
  const { page, problems } = await desk(t, { still: true, saved: QUICK, prepare: count });
  const going = () => page.evaluate(() => halfSeconds.size);
  assert.equal(await going(), 0, "nothing plays yet");
  /* a made-up time: the first track's own stays at 0:00 until another is picked, a separate mistake on the tracker */
  await page.evaluate(() => { toggleMusic(true); player.pos = () => 30; });
  await page.keyboard.press("m");
  assert.equal(await going(), 1);
  await page.waitForFunction(() => parseFloat(document.querySelector(".mu-prog i").style.width) > 0);
  await page.keyboard.press("m");
  assert.equal(await going(), 0, "paused");
  clean(problems);
});

test("every picture made by the build names its size, and a small window gets a small one", async (t) => {
  const { page, problems } = await desk(t, { width: 390, height: 844, still: true, saved: QUICK });
  await page.evaluate(() => { wm.open("home"); PROJECTS.forEach((p) => wm.open(projSpec(p))); PRINTS.forEach((p) => wm.open(printSpec(p))); SITES.forEach((s) => wm.open(siteSpec(s))); });
  const pictures = await page.evaluate(() => [...document.querySelectorAll('img[src^="site/img/"]')].map((i) => [i.getAttribute("src"), !!(i.getAttribute("width") && i.getAttribute("height"))]));
  assert.ok(pictures.length > 20, "the pictures were found");
  assert.deepEqual(pictures.filter(([, sized]) => !sized).map(([src]) => src), []);
  await page.evaluate(() => wm.open("home"));
  const shot = page.locator('.win[data-key="home"] img[srcset]').first();
  await shot.waitFor();
  await page.waitForFunction(() => document.querySelector('.win[data-key="home"] img[srcset]').currentSrc);
  assert.match(await shot.evaluate((i) => i.currentSrc), /-(sm|md)\./, "not the full-size one");
  clean(problems);
});

test("the browser bar and the wash behind the launcher follow the theme", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: { ...QUICK, mode: "dark" } });
  /* the page colour, the browser bar, and the wash, all as red, green, and blue */
  const colours = () => page.evaluate(() => {
    const rgb = (c) => { const x = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const wash = getComputedStyle(document.querySelector(".launcher")).backgroundColor.replace(/ \/ [\d.]+\)|, [\d.]+\)$/, ")").replace("rgba", "rgb");
    return { page: rgb(getComputedStyle(document.body).backgroundColor), bar: rgb(document.querySelector('meta[name="theme-color"]').content), wash: rgb(wash) };
  });
  const seen = [];
  for (const patch of [{}, { mode: "light" }, { scheme: "noctalia" }]) {
    await page.evaluate((p) => set(p), patch); await settled(page);
    const c = await colours(); seen.push(String(c.page));
    assert.deepEqual(c.bar, c.page, "browser bar"); assert.deepEqual(c.wash, c.page, "wash");
  }
  assert.equal(new Set(seen).size, 3, "three different themes were tried");
  clean(problems);
});

test("Tab never leaves a dock button cut off, and reduced motion stops the dock gliding", async (t) => {
  const { page, problems } = await desk(t, { width: 1024, height: 768, still: true, saved: { ...QUICK, dockWs: "all" } });
  await page.evaluate(() => { PROJECTS.forEach((p) => wm.open(projSpec(p), { ws: 1 })); PRINTS.forEach((p) => wm.open(printSpec(p), { ws: 2 })); });
  await settled(page);
  const dock = page.locator(".dock");
  assert.ok(await dock.evaluate((d) => d.scrollWidth > d.clientWidth + 100), "the dock overflows, or this proves nothing");
  const cut = [], buttons = await page.locator(".dock button:not(:disabled)").count();
  await page.locator(".dock button:not(:disabled)").first().focus();
  for (let i = 1; i < buttons; i++) {
    await page.keyboard.press("Tab");
    const over = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const b = document.activeElement.getBoundingClientRect(), d = document.querySelector(".dock").getBoundingClientRect();
      return Math.round(Math.max(d.left - b.left, b.right - d.right));
    });
    if (over > 0) cut.push(`button ${i + 1} by ${over} px`);
  }
  assert.deepEqual(cut, []);
  assert.equal(await dock.evaluate((d) => getComputedStyle(d).scrollBehavior), "auto");
  clean(problems);
});

test("a swiped window keeps up with the finger at every interface scale", async (t) => {
  for (const scale of [75, 85]) {
    const { page, problems, ctx } = await desk(t, { width: 1024, height: 768, touch: true, saved: { ...QUICK, scale, blur: 0, anim: false } });
    const touch = await fingers(page, ctx);
    const left = () => page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return document.querySelector(".ws.current .win").getBoundingClientRect().left; });
    const start = await left();
    await touch("touchStart", [200, 150]);
    for (let i = 1; i <= 5; i++) await touch("touchMove", [200 + 20 * i, 150]);
    const moved = (await left()) - start;
    await touch("touchEnd");
    assert.ok(Math.abs(moved - 100) < 3, `scale ${scale}: the finger moved 100 px, the window ${Math.round(moved)}`);
    clean(problems);
  }
});

test("resting the mouse just above a hidden dock raises it, and a click there still lands on the window", async (t) => {
  const { page, problems } = await desk(t, { still: true, saved: { ...QUICK, dock: "autohide" } });
  const up = () => page.evaluate(() => innerHeight - document.querySelector(".dock").getBoundingClientRect().top > 40);
  await page.mouse.move(720, 500);
  assert.equal(await up(), false);
  await page.mouse.move(720, 872); await page.waitForTimeout(100);
  assert.equal(await up(), false, "passing over is not enough");
  assert.ok(await page.evaluate(() => !document.elementFromPoint(720, 872).closest(".dock")), "nothing covers the window there");
  await page.waitForFunction(() => document.querySelector(".dock").classList.contains("peek"));
  await settled(page);
  assert.equal(await up(), true);
  await page.mouse.move(720, 500); await settled(page);
  assert.equal(await up(), false, "it hides again");
  clean(problems);
});

test("every script and stylesheet carries a stamp of its own contents", () => {
  const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const files = [...html.matchAll(/(?:src|href)="(site\/[^"?]+\.(?:js|css))(?:\?v=([^"]*))?"/g)];
  assert.ok(files.length >= 11, "index.html still names its scripts and stylesheets");
  for (const [, file, stamp] of files) assert.equal(stamp, crypto.createHash("sha256").update(fs.readFileSync(path.join(DIST, file))).digest("hex").slice(0, 10), file);
});
});
