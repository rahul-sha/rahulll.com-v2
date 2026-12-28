# rahulll.com

Rahul Sharma's portfolio, built as a small desktop: a Noctalia-style shell on a niri-like scrolling window manager. Every page is a window, every section is a workspace, and the whole thing is plain HTML, CSS, and JavaScript with one small build step that turns Markdown content into the data the site reads.

Live site: https://rahulllcom-v2.vercel.app
First design mockup (30 October 2026, kept for history; the live site has moved on): https://claude.ai/artifact/XnEaQfCCDmAvqNpVYd6d9m
Design system: https://claude.ai/artifact/5YqBNXspb4y2adDMXKdqMS

## What it does

- Three workspaces, Hello, Engineering, and Off the clock, that you scroll, drag, or key between like a tiling desktop.
- Each project and 3D print is a window, drawn from a Markdown file in `content/`.
- Off the clock opens on a hub of tiles, with a window for each of five things built with Claude. Each shows a picture first: aanchalll.com and The Aperture load live after a click (in a sandbox that limits what they can do), Grid Walk opens in a new tab, and Chop Shop and Cartographer are private, so they stay as pictures.
- Appearance changes the whole look: presets, light and dark, wallpaper, corner radius, and interface scale. Reset to default puts all of it back.
- The top bar shows live weather for the visitor's town, with no key and no location prompt.
- The Resume window has a Projects list whose lines open the matching windows.
- An editor at `/admin` saves content changes to GitHub.
- About shows the site's version and the date of the last change.
- The build makes the resume PDF. The link preview image is redrawn with `npm run og`.

## Tech stack

<table>
  <tr>
    <th width="130">Back-end</th>
    <th width="150">Front-end</th>
    <th width="130">Data</th>
    <th width="130">Hosting</th>
    <th width="130">Other</th>
  </tr>
  <tr>
    <td align="center">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/nodejs/nodejs-original.svg" height="36" alt="Node.js" title="Node.js">
    </td>
    <td align="center">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/html5/html5-original.svg" height="36" alt="HTML" title="HTML">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/css3/css3-original.svg" height="36" alt="CSS" title="CSS">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/javascript/javascript-original.svg" height="36" alt="JavaScript" title="JavaScript">
    </td>
    <td align="center">
      <img src="https://cdn.simpleicons.org/markdown/000/fff" height="36" alt="Markdown" title="Markdown">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/yaml/yaml-original.svg" height="36" alt="YAML" title="YAML">
    </td>
    <td align="center">
      <img src="https://cdn.simpleicons.org/vercel/000/fff" height="36" alt="Vercel" title="Vercel">
    </td>
    <td align="center">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/githubactions/githubactions-original.svg" height="36" alt="GitHub Actions" title="GitHub Actions">
      <img src="https://cdn.simpleicons.org/sharp" height="36" alt="sharp" title="sharp">
    </td>
  </tr>
  <tr>
    <td align="center" valign="top"><sub>Node.js 26<br>Build script<br>Weather and sign-in functions</sub></td>
    <td align="center" valign="top"><sub>HTML<br>Hand-written CSS<br>Plain JavaScript<br>No framework<br>Self-hosted fonts</sub></td>
    <td align="center" valign="top"><sub>Markdown content<br>YAML headers<br>(marked, js-yaml)</sub></td>
    <td align="center" valign="top"><sub>Vercel<br>Static site + three functions</sub></td>
    <td align="center" valign="top"><sub>GitHub Actions build check<br>sharp (WebP images)<br>PDFKit (resume PDF)<br>Playwright (smoke test)<br>Sveltia CMS (editor)<br>Open-Meteo weather</sub></td>
  </tr>
</table>

## How the repo is laid out

```
content/        Everything you edit. Markdown files with a short header, images beside them.
  projects/     One folder per project (index.md + hero image). Copy _template.md to start.
  prints/       One folder per 3D print (index.md + render + photos).
  sites/        One .md per site or tool, shown as tiles on the Off the clock hub.
  about/        index.md (name, role, headline, links) + portrait.
  resume.md     Jobs, projects, study, tools. The build also makes the PDF from it.
  skills.md, homelab.md, home/index.md, gaming.md (Steam link and showcase), prints.md (MakerWorld link and note)
site/           The desk itself: engine (windows, workspaces, overview), shell, styles.
build/build.js  Reads content/, resizes images to WebP, writes dist/.
build/plain.js  Turns build-made HTML back into plain words for the resume PDF (tests in plain.test.js).
build/ignore-build.sh  Tells Vercel to skip preview builds that change only docs.
build/smoke.js  Opens the built site in a real browser and fails if something is broken.
build/check-version.js  Fails a pull request that changes what visitors see without raising the version (tests in version.test.js).
api/weather.js  The visitor's town and weather, cached 15 minutes.
api/auth.js, api/callback.js  Sign-in for the editor: they pass you to GitHub and back.
admin/          The editor at /admin: its page and config.yml, which lists the forms and their fields.
vercel.json     Security headers, how long browsers keep files, and build settings for Vercel.
.npmrc          Makes npm wait 7 days before it installs a brand-new package release, for safety.
.agents/hooks.json  Runs Cartographer's safety guard for Antigravity (no secrets). A computer without the Cartographer plugin has every Antigravity action here refused until the plugin's antigravity_setup.py has been run there.
docs/           The roadmap, design system, project notes, and T3 Code handoff.
index.html      The page shell.
dist/           Build output (ignored by git). Vercel serves this.
```

## Adding or changing something

The quick way is the editor, at `/admin` on the live site (for example `https://rahulllcom-v2.vercel.app/admin`):

1. Open the address and press **Sign In with GitHub**. Only GitHub accounts that can write to this repository can save.
2. Pick **Projects**, **3D prints**, **Shipped sites**, or **Pages** (About and contact, Resume, Skills, Homelab, Smart home, Gaming, and the 3D prints page).
3. Open an entry, or press **New**. Fill in the form and drag pictures onto the image fields.
4. Press **Save**. The editor commits the change to `main`, and Vercel rebuilds the live site in about a minute.

Things to know:

- A save goes live. If a required field is missing, the build fails and the previous version of the site stays up; GitHub emails you about the failed check.
- Every save is a commit, so anything can be undone from the repository's history on GitHub.
- The editor is [Sveltia CMS](https://github.com/sveltia/sveltia-cms), pinned to an exact version in `package.json`. The forms come from `admin/config.yml`. A new field in the build needs a line there too, or the editor would drop it on the next save.
- Sign-in needs two settings in Vercel (Project, Settings, Environment Variables): `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, from a GitHub OAuth app whose callback address is `https://<the site's address>/api/callback`. They are never stored in this repository. When the site moves to another address, update the OAuth app's two addresses to match.
- The editor works on the production address only, since that is the address GitHub sends you back to.

By hand, without the editor:

1. Copy the `_template.md` in the kind you want (for a project or print, copy it into a new folder and name the file `index.md`).
2. Give the folder a short id in kebab-case, for example `prints/desk-hook/`.
3. Fill in the header fields and write the body in Markdown. Put the render or photo next to it and name it in the header.
4. Commit on a branch (never straight to `main`, which is live) and open a pull request. The build check on the pull request tells you if a field is missing, and Vercel posts a preview link. When you merge into `main`, Vercel builds and deploys it.

To update the resume, edit `content/resume.md`. The PDF on the site is generated from it on every build. Each line in its Projects list opens a window on the site: `opens` names it, such as `site-gridwalk` for a site in `content/sites/`, and the check fails if that window does not exist.

The picture shown when someone shares a link to the site is `content/about/og.jpg`. If you change your name, role, or portrait in `content/about/index.md`, run `npm run og` to redraw it, then commit the new image.

## Running it locally

You need Node 26 (the version Vercel uses; `package.json` says so under `engines`).

```
npm install
npm run build
npx serve dist
```

Then open the address `serve` prints. `npm run check` validates the content without building images, which is quicker when you only changed text.

## Checks and deploy

- `npm test` (the same as `npm run check`) lists every missing required field and fails if any is missing. Optional fields, such as a project's year and result, can be empty without a warning. It also lists the bracketed notes still to be filled in, such as `[h m]`. Those do not fail the check: the build leaves them out, so visitors see a shorter page, never a bracket. GitHub Actions runs it, then the full build, on every pull request and on every push to `main`.
- The site's version number is `"version"` in `package.json`, shown at the bottom of the About window with the date of the last commit. Raise it in every pull request that changes what visitors see: the last number for a fix (1.1.0 to 1.1.1), the middle for a feature (1.1.0 to 1.2.0), the first for a redesign (2.0.0). `npm run check:version` checks this; GitHub runs it on every pull request and fails it when `site/`, `content/`, `index.html`, or `favicon.svg` changed but the number did not go up. Saves from the editor go straight to `main`, so they never need a new number.
- `npm run smoke` builds the site and opens it in a real browser without a window (Chromium, driven by [Playwright](https://playwright.dev)). It tries four sizes (1440, 1024, 390 portrait, and 844 landscape) in light and dark, with motion on and reduced, and fails if the desk does not open, the browser reports an error, or something is wider than its space. It also checks a few things that broke before, such as `Q` closing the wrong window, that the keyboard works (pop-ups hold it, and `Tab` only reaches what is on screen), and that windows, the phone rail, and the hidden dock behave after swipes, drags, and rotations. It checks that the icons-only dock does not scroll and still names its buttons. It checks that Tab never leaves a dock button cut off, that a swiped window keeps up with the finger, that resting the mouse above a hidden dock raises it, that the browser bar and the wash behind the launcher follow the theme, that pictures name their size, and that the music timer stops when the music does. It right-clicks the dock, resets Appearance, fills the browser's storage, and searches the launcher. It loads a stand-in for the live sites to check that fullscreen and moving windows never restart one. GitHub runs it on every pull request and every push to `main`. Before the first run on a computer, get the browser with `npx playwright install --only-shell chromium`. It cannot tell whether the site looks good, so visual changes are still checked by eye.
- `npm run check:version` also runs the small tests in `build/version.test.js`, `build/auth.test.js`, and `build/plain.test.js`.
- Browsers keep scripts and stylesheets for a year. The build adds a stamp made from each file's contents to its address (`site/desk.js?v=1a2b3c4d5e`), so a changed file, including changed content, is always fetched fresh.
- A save from the editor at `/admin` is a push to `main`, so the same check and build run on it.
- Merging to `main` puts the change live within minutes. Each pull request gets its own preview link first.

## Where things are written down

- `CLAUDE.md`: how the project works, for Claude.
- `.claude/rules/project-rules.md`: rules for this site only, on top of the shared Cartographer rules.
- `docs/roadmap.md`: what is next.
- `docs/project-notes.md`: decisions, traps, and links from earlier threads (Claude adds to it).
- `docs/handoff/t3-code.md`: how to set up and work in T3 Code, with a starter prompt for a new thread.
- `docs/design-system.md`: the look, kept in step with the [design system doc](https://claude.ai/artifact/5YqBNXspb4y2adDMXKdqMS).
- Trilium, under Vibe Coding Projects: copies of the "Build map" and "Design system" pages, synced after a merged change to the build or the design.
- Bugs and feedback: the [tracker](https://claude.ai/artifact/KwDVECNhoHBfrKq3VZ3JaR).

## Keyboard

The desk has shortcuts: `?` shows them all. `1` to `3` jump between workspaces, `H` and `L` move between windows, `Space` opens the launcher, `S` opens Appearance.

`Tab` only reaches what is on screen, and reaching a window with it makes that window the one in use. The first `Tab` on the page shows a "Skip to the windows" link. While the launcher, the shortcuts list, or the session menu is open, the shortcuts behind it wait, `Tab` stays inside it, and `Esc` closes it.
