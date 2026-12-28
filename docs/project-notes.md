# Project notes: rahulll.com

What earlier Claude threads learned that the code and `CLAUDE.md` do not say. Read it before starting work; add to it when you learn a lasting fact (a decision Rahul made, a trap, a measuring method). One short bullet per fact, dated, newest at the bottom of its section. Keep it under about 12 KB: move old detail into `docs/solutions/` notes instead.

This file replaces the project memory the work had in the Claude app. Since 25th Dec 2026, Rahul develops in T3 Code (Claude Code on his own computer); see `docs/handoff/t3-code.md`.

## Links Claude needs

- Live site: https://rahulllcom-v2.vercel.app (the rahulll.com domain is deferred by Rahul's choice; if it moves, update the GitHub OAuth app's two addresses too).
- Bug and feedback tracker (Claude Doc, pinned by Rahul): https://claude.ai/artifact/KwDVECNhoHBfrKq3VZ3JaR
- Design system (Claude Doc, what Rahul reads; `docs/design-system.md` is what Claude reads): https://claude.ai/artifact/5YqBNXspb4y2adDMXKdqMS
- Finish-off plan (seven steps): https://claude.ai/artifact/HSG6E5hJi6T8tY34vCjw4v
- Content review (2026-10-31): https://claude.ai/artifact/3bEruJcLNwNEvc5CBckq5L
- Resume update draft (approved, built in PR #39): https://claude.ai/artifact/AP9uEyL11Wyt5pTA7fuy92
- Chosen desk direction (mockup, v16): https://claude.ai/artifact/XnEaQfCCDmAvqNpVYd6d9m

## Bug tracker rules

- Three tables. "Rahul's findings" (Type: Bug or Feature request) is Rahul's own: Claude never adds rows there, and when Claude fixes one, it moves it straight to "Fixed", struck through, so his table holds only open items.
- "Open, from Claude's checks" is where Claude adds findings. "Fixed" has Item, Where, Found, Fixed, and How it was fixed.
- Never delete a row otherwise. A full check-up writes `Last full check-up: YYYY-MM-DD` at the top of the doc.
- If the Claude Docs tools are not available in a session, say so and give Rahul the exact rows to paste.

## Trilium pages (sync after a merged change to the build or the design)

Under "Vibe Coding Projects" (GkKKycAIkwq9), project note "rahulll.com (Desk portfolio)" R0eWecilrwbq.

- Build map: render 99WmKPj00FDY, HTML note 35MTQvMz0Zm2, text copy UqtA7sJGlXLr (last rewritten in full after PR 34, with a dated section at its end for each sync since).
- Design system: render ILHEBA4UeF6x, HTML note dibo7Xx9ysJn, text copy 8mn5BffaXBBd.
- All four were last synced on 2026-12-28, after PR 51 (design system 2.5). Change this line with each sync.
- Shared viewer PageViewer Qm19610ZyYi0 is already attached to both renders; no manual step needed.
- Edit HTML notes with exact snippets (`edit_note_content`), using `get_note_content` as the base, since local copies go stale.

## Decisions Rahul made (newest last)

- 2026-10-30: Noctalia desk direction; workspace switcher with icons, names, and a colour each; dock shows only the current workspace's icons; smaller UI scale for a bigger-screen feel.
- 2026-10-30: photos live on a separate site, The Aperture (link out). Dotfiles section dropped. Smart home was "Home".
- 2026-10-31: three workspaces; Shipped moved into Off the clock; Test and Make projects merged; Work highlight removed.
- 2026-10-31: phone top bar became a draggable right-edge thumb rail with grip dots (option A); dock stays at the bottom; clock hidden on phones.
- 2026-11-01: the wallpaper keeps moving during the boot intro (he prefers it).
- 2026-11-02: nothing derivable is hardcoded: fields `short`, `start_open`, `heading`, `cad` exist for that.
- 2026-11-07: only docs, not content Markdown, skip Vercel previews.
- 2026-11-20: `npm test` (the content check) is the project's test. 2026-12-28: it stays that; the browser smoke test has its own command.
- 2026-11-23: editor is Sveltia CMS at `/admin` (option A). Editor saves commit straight to `main`, which is not a protected branch, and never need a version bump.
- 2026-11-23: Everforest light mode uses option A colours (`--on-a #1e2326`, `--mute #5f6d63`, inks `#8a6200 #2a6f95 #5f6d00 #c03532`).
- 2026-11-26: the version shows in About as a drawing revision block (option B).
- 2026-12-01: in the resume, software work dates from July 2026; no certifications or awards to add; resume.md stays condensed and links to site windows.
- 2026-12-01: roadmap "Now" stays content jobs first, ahead of phone fixes.
- 2026-12-05: safe stack updates only; js-yaml stays on 4.
- 2026-12-25: rahulsharma@outlook.sg is public on the site; "Open to" names new roles, freelance CAD and CAM work, and a chat; the Aquifer Labs entry is the internship line.
- 2026-12-28: no Back and Forward buttons in site windows, since they could never work. A plan of seven pull requests clears the bug tracker; the smoke test is the first.
- 2026-12-28: Reset to default in Appearance resets everything, light or dark included; a preset still keeps mode, labels, intro, dock groups, scale, and clock. An uploaded picture is left in the browser, unused.

## Traps and how-tos

- Rahul merges quickly. Before pushing more to a branch, check its pull request is still open; if it merged, branch again from `main`. Bring `main` in by merging, never by rebasing (force-push is blocked).
- js-yaml 5 breaks the editor config: its `load()` drops YAML merge keys, so `<<` anchors in `admin/config.yml` become literal fields. If ever upgrading: `schema: CORE_SCHEMA.withTags(mergeTag)`, and note `load('')` throws in v5.
- Sveltia CMS jumped from 0.273 to 5.x on 2026-11-26 (same publisher); 5.x is the stable line. After an upgrade, sign in at `/admin` on the preview once.
- Testing the editor without signing in: Sveltia's local mode works in headless Chromium by stubbing `showDirectoryPicker` with an OPFS folder holding `content/` and a `.git` folder.
- Raising the version: change `"version"` in `package.json`, then run `npm install --package-lock-only` so `package-lock.json` matches.
- Vercel's free plan allows 100 deploys a day; on 2026-11-26 that was hit and deploys were rate-limited.
- Lighthouse baseline (2026-10-31, after PR #22, local `dist/` served with the `vercel.json` headers and gzip): mobile 85, desktop 98, accessibility 100, 752 KiB. Compare only against the same method. Lighthouse 12.8.2 worked; use `--preset=desktop` for desktop.
- Phone performance: the boot intro is measured with Playwright at 390 x 844, device scale 3, CPU slowed 4x, logging gaps between animation frames. Clips sit low in a scrolling window body, so test them with `scrollIntoView`, not by switching workspace alone.
- Project clips load only when on screen (`watchClips` in `site/render.js`; `data-src` and `preload="none"`). Adding autoplay clips without that once dropped mobile Lighthouse from 85 to 52.
- 2026-12-25: the editor's sign-in asks GitHub for `public_repo` only (`SCOPE` in `api/auth.js`; was `repo,user`). Sveltia's own `scope=repo,user` in the address is ignored on purpose. If this repository turns private, sign-in needs `repo` again. An old grant keeps its wide access until it is revoked at https://github.com/settings/applications.
- 2026-12-25: `overrides` in `package.json` moves svgo 4.1.0 (under Sveltia) to css-select 7, css-what 8.1, and domutils 4.1, which clears 5 `npm audit` findings without the downgrade `npm audit fix --force` offers. It is the same bump as svgo's open pull request https://github.com/svg/svgo/pull/2357, and applies to svgo 4.1.0 only: delete it once svgo moves on. It does not change the editor: `sveltia-cms.js` is a ready-made file that would fetch its own svgo from unpkg, but only for SVG optimising, which `admin/config.yml` leaves off and the `/admin` security header blocks. Look again before turning on `transformations` or letting unpkg into `script-src`.
- 2026-12-28: never measure something while it animates. The phone rail read its own `bottom` part-way through its slide, and its height while its buttons grew (`.ib` had a `transition-duration` with no property, so every change on it animated, size included; since 1.2.7 it names its properties, and new rules must too). Read the resting place from `scroll-margin-bottom`, which carries `--rail-rest` and never animates, and let the `ResizeObserver` in `desk.js` place the rail again when its height changes.
- 2026-12-28: a part dragged by touch needs `touch-action: none` in the CSS, or the browser takes an up or down drag for a scroll and cancels it, and its code must also stop on `pointercancel`. Test it with real touch input (CDP `Input.dispatchTouchEvent`): made-up pointer events skip `touch-action`, so the bug does not show. Wait for animations to end, not for a fixed time, before reading positions.
- 2026-12-28: since 1.2.8 a fullscreen window never leaves its strip, because moving a window in the page restarts a live site and resets its scroll: read `docs/solutions/2026-12-28-moving-a-window-restarts-it.md` before changing fullscreen or the order of windows. In `site/engine.js`, `kc` is the window in fullscreen, and `out` is the same one until it has shrunk back. Any code that moves a window elsewhere calls `unfull(c)` first. Opening a floating window ends fullscreen and the overview, which both hide it, unless it opens by itself (`behind: true`, the Guide after the intro).
- 2026-12-28: put a window into a workspace with `seat(ws)`, never `appendChild`: it keeps the page, and so Tab and screen readers, in screen order.
- 2026-12-28: `update()` gives the keyboard to the window in use; `update(true)`, which is what `wm.update()` and `wm.setGap()` run, only redraws and leaves it on a bar button. Use the second for anything that opens or switches nothing.
- 2026-12-28: a window that usually floats can be tiled too, so find one with `wm.get(key)`, never by searching `wm.floats()`, and ask `wm.onScreen(c)` whether the visitor can see it.
- 2026-12-28: headless Chromium here draws only about 15 frames a second at 1440 x 900, so judge an animation by its path, not by its number of frames. Playwright is in the repo since 2026-12-28, for `npm run smoke`.
- 2026-12-28: `F()` is only the focused *tiled* window. Anything that acts on "the window" must use `active()`, which is the floating window in use (`hot`) or `F()`, or be given the window, as `close(c)` is. `document.activeElement` cannot answer this alone, because Appearance redraws itself after each choice and drops the focus. The Guide has `aside: true`, so opening it never takes the keys from the window it describes; clicking it does.
- 2026-12-28: `document.activeElement` can be a button in a panel that has already closed, so ask `held()` in `engine.js` what really has the keyboard. A click inside a frame never reaches this page either: `update()` looks for a focused `IFRAME` instead.
- 2026-12-28: the smoke test (`build/smoke.js`) serves `dist/` with the headers in `vercel.json` and blocks every other address, so a policy mistake or a new outside request fails it. Wait with its `settled()`, never a fixed time. Only a tiled window gets the `focused` class; a floating one, such as the guide, never does. `wm`, `PROJECTS`, and the other top-level names can be used inside `page.evaluate`. `#desk` always measures 48 px too wide, because of `overflow-clip-margin` for window shadows, so measure the page and each `.wb` instead.
- 2026-12-28: `playwright` has no install script, so `npm ci` and Vercel's build never download a browser; only `npx playwright install` does. After raising its version, run that once on this computer too, since each version wants its own Chromium.
- 2026-12-28: scripts and stylesheets carry `?v=<hash of the file>`, not the version, because a save from `/admin` changes `content.js` without raising the version. `vercel.json` caches them for a year only when `?v=` is there.
- 2026-12-28: framed sites run in a sandbox, and `frame_needs` in `content/sites/` adds what one breaks without. The Aperture needs `storage` (`allow-same-origin`): the browser otherwise gives it no address of its own (origin `null`), and its photos are refused. aanchalll.com needs `downloads`: its CV is a PDF, which phones and headless Chromium download instead of showing. Before framing a new site, press its buttons in the preview, not only look at it.
- 2026-12-28: `reach()` in `engine.js` is the one place that marks what is off screen as `inert`, and `update()` runs it. An inert window ignores clicks as well as keys, so in the Overview only the windows' contents are inert, never the windows. A text box that goes out of sight is remembered (`kept`) and gets the keyboard back with its window.
- 2026-12-28: a pop-up that covers the desk must register with `wm.popup(el, first)`; the keydown handler asks `popped()` before running any shortcut. Never give a pop-up its own Esc handler on an input: it stops working once the keyboard leaves that input.
- 2026-12-28: a slider and a tick box are `<input>` too, so `isTyping()` means text boxes only, and `needsKey()` lists the keys a control keeps. A panel that redraws itself, such as Appearance, must put the keyboard back on the new copy of the button.
- 2026-12-28: no window takes the keyboard until the first key or click (`idle` in `engine.js`); otherwise the first Tab would start inside About and miss the skip link.
- 2026-12-28: a 2 px ring measures about 1.2 px at the 85 percent scale, because the browser rounds it to whole screen pixels. That is not a bug.
- 2026-12-28: `layout()` in `engine.js` must switch the `phone` class on or off before it reads the height, because the phone layout moves the bar and dock. A `ResizeObserver` on the viewport lays out again when the space changes without the browser window changing, such as while the bar slides. To test a rotation, compare every window with a page freshly opened at that size, not with fixed numbers.
- 2026-12-28: a floating window's `c.float.x`, `y`, `w`, and `h` are worked out afresh at each layout, so writing to them does nothing. What the visitor chose goes in `c.float.set`; everything else comes from `spec.float`, which can be a function when it depends on the screen (Guide, Appearance, the picture viewer).
- 2026-12-28: anything on phones that must keep clear of the rail uses `--rail-w` in CSS or `railRoom()` (`site/data.js`) in scripts, never a fixed 64 px: the rail is 114 px wide on screens up to 420 px tall.
- 2026-12-28: a swipe or drag moves the strip by hand through `slide()`, and `letGo()` must be followed by `update()`, or the window stays off-centre.
- 2026-12-28: every Appearance choice lives in `CHOICES` or `SLIDERS` in `site/rice.js`; the window draws its buttons from them, and `known()` drops any saved word that is not there. To rename a choice, add the old word to `RENAMED`, or visitors who picked it lose it. Code outside Appearance that calls `set()`, such as the dock menu, must use the words in `CHOICES`: a wrong one shows no error.
- 2026-12-28: when the browser's storage is full, a failed `setItem` keeps the old value, so remove it if it would be wrong to bring it back.
- 2026-12-28: headless Chromium hides scroll bars, so a stray one goes unseen (the icons-only dock had one up to 1.2.9). Compare `scrollWidth` with `clientWidth`, or launch with `ignoreDefaultArgs: ["--hide-scrollbars"]`.
- 2026-12-28: the dock's `overflow-x: auto` cuts off anything above or beside it, so what must show outside it goes on `#desk`, as the name label `.dk-float` does (`site/desk.js`). The `.dk-tip` inside each button only holds the words.
- 2026-12-28: Chrome scrolls a button reached with Tab into view only when it is wholly out of sight; one showing even 2 px stays cut off. The dock's `focusin` handler in `site/desk.js` does the rest.
- 2026-12-28: `dims(src)` (`site/data.js`) gives a picture its `width` and `height` from `SIZES`, which the build writes. Those two act as CSS, so a rule that sets only the width also needs `height: auto`, or the picture stretches.
- 2026-12-28: pointer positions are screen pixels, but `#desk` is zoomed: divide by the zoom before moving anything inside it, as `slide(dx / tz)` does.
- 2026-12-28: nothing is laid over the windows to catch the mouse above a hidden dock, since it would take their clicks. A `pointermove` listener in `site/desk.js` adds `.peek`, for a mouse only.
- 2026-12-28: `ME.line` is HTML, so anything that is not a web page, such as the PDF, needs `plain()` from `build/plain.js` first.
- 2026-12-28: five clips were made smaller once, with ffmpeg's two-pass x264. The originals are in git at `35e0373`: always start from those, never from the smaller copies. Graphs and thin lines need `no-dct-decimate` and `no-fast-pskip`, or ghosts of old numbers stay behind.
- 2026-12-28: T3 Code gives Antigravity its own settings folder, so Cartographer's guard reaches it only through `.agents/hooks.json`. That file is made by the plugin's `hooks/antigravity_setup.py --project <folder>`, never by hand, and Antigravity needs a new session to pick it up.

## Open items worth knowing

- Waiting on Rahul's wording: a year for From CAD to the machine; a year and a result for the desk mount and the thermometer.
- From the 2026-12-04 check-up, Medium: `docs/design-system.md` and its Claude Doc are behind PRs #34 and #39.
- Unverified from that check-up: the phone thumb rail covers about 45 px of window text at 390 px; the Steam Deck drawing on the Gaming tile overflows; the Off the clock phone dock hides Style; the Guide body on phones does not scroll by keyboard.
- Sign-in checks for Rahul after the 2026-12-25 scope change: revoke the old grant, sign in at `/admin`, see that GitHub's page asks for public repositories only, then save one small edit. Until the old grant is revoked, tokens from before keep `repo,user`.
- Left over by choice: `public_repo` still reaches every public repository Rahul can write to, since a GitHub OAuth app cannot be held to one repository (a GitHub App could, as a bigger change). Sveltia 5.14 to 5.19 fix security bugs in features this site does not use (Editorial Workflow, private config file); take them in the next monthly update.
- Open choices: a shared cache for the weather function; light mode following the visitor's system or staying dark.
- Cirrus Jet: more material is still unused (FEA mesh and load images, colourised mechanism renders, two assembly clips). The source slide decks are with Rahul; ask him for them rather than inventing detail.
