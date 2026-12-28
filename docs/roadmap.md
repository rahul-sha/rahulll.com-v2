# Roadmap: rahulll.com

- **Updated:** 2026-12-28

Bugs and smaller fixes live in the [bug and feedback tracker](https://claude.ai/artifact/KwDVECNhoHBfrKq3VZ3JaR). This page holds the bigger pieces of work and the order they come in.

## Now
Being built this week or next. At most three items.
Name the work, not the state of its pull request ("awaiting merge", "this pull request"): the pull request that finishes an item moves it to Done recently, with the date.
- Years and results for the three projects still missing them: a year for From CAD to the machine, and a year and a result for the desk mount and the thermometer. Engineering is the heart of the site.

## Next
Agreed and waiting for a slot.
- Phone fixes from the tracker: the pinned Guide covers the lower third of About on first visit, and landscape phones (844 x 390) get the desktop layout.
- 3D prints content: print settings, stories and design notes, and photos of the private designs.
- Off the clock facts: games list and hours for Gaming, sensors for Smart home, and services for Homelab.
- Chop Shop: a short description, or a decision to keep it private.

## Later
Ideas worth keeping, not yet agreed.
- Hook up the rahulll.com domain (deferred by Rahul's choice; the `CNAME` file is unused until then).
- Faster mobile first load (Lighthouse 85 on mobile after PR #22; fonts are self-hosted since PR #27).
- Link preview and resume PDF colours follow the default preset, Rahul's rice.
- Tidy the old site's unused files in `assets/`.
- Question for Rahul: should light mode follow the visitor's system, or stay dark with Rahul's rice?

## Done recently
- 2026-12-28: dock, Appearance, and launcher: every dock button has a working menu, Reset puts everything back, saved settings the site does not know are mended, and the launcher finds Terminal and prints (fifth of seven pull requests to clear the tracker).
- 2026-12-28: fullscreen, the overview, and floating windows: a live site and your place in a window survive fullscreen, nothing opens unseen or twice, and Tab follows the order on screen (fourth of seven pull requests to clear the tracker).
- 2026-12-28: touch, rotation, and sizing: swipes always settle, windows and floating panels refit after a rotation or a change of scale, and the phone rail fits small phones held sideways (third of seven pull requests to clear the tracker).
- 2026-12-28: keyboard use: a skip link, Tab reaches only what is on screen, and pop-ups hold the keyboard while they are open. The smoke test guards it.
- 2026-12-28: a smoke test opens the built site in a real browser on every pull request, with small safety fixes from the tracker (first of seven pull requests to clear it).
- 2026-12-25: Cartographer updated to 0.53.0, and npm now waits 7 days before taking a brand-new package release.
- 2026-12-25: Hello and Resume facts: the email address and "Open to" line now show, and the internship line is reworded.
- 2026-12-25: handoff to T3 Code: project memory copied into `docs/project-notes.md`, a setup guide and starter prompt in `docs/handoff/`, and `AGENTS.md` for other agents.
- 2026-12-05: stack updates: Sveltia CMS 5.5.0, marked 18, PDFKit 0.21, sharp 0.35.6, GitHub Actions v7, and Node 26 for the build check to match Vercel. js-yaml stays on 4 (version 5 drops YAML merge keys, which `admin/config.yml` uses).
- 2026-12-04: Cartographer updated to 0.39.0: short thread replies, no repeated reports in the project chat, and look facts up before saying "I don't know".
- 2026-12-01: resume update and a Cartographer window in Off the clock (PR #39).
- 2026-12-01: Cartographer updated to 0.37.2 (PR #37).
- 2026-11-26: the site version shows in About as a drawing revision block, and `npm run check:version` fails a pull request that changes what visitors see without raising it (PR #36).
- 2026-11-26: Cartographer updated to 0.35.1 (PR #35).
- 2026-11-23: an editor at `/admin` (Sveltia CMS) with a form for every kind of content; a save commits to `main` and the site rebuilds.
- 2026-11-23: bracketed notes are hidden from visitors and listed by `npm test`, the first step of the finish-off plan (admin page next).
- 2026-11-23: full check-up; the docs-only preview skip now compares the whole push, and the design system file, README, and `CLAUDE.md` are brought up to date. Light mode in Rahul's rice reaches 4.5:1 contrast, and phone tap areas are at least 44 px tall.
- 2026-11-20: `npm test` runs the content check, on every pull request too (PR #31).
- 2026-11-20: Cartographer updated to 0.28.2 (PR #30).
- 2026-11-19: Cartographer updated to 0.16.0, and a tech stack panel in the README (PRs #28 and #29).
- 2026-11-16: Cartographer set up, and fonts self-hosted (PRs #26 and #27).
- 2026-11-07: `CLAUDE.md` rewritten in six sections, and Vercel previews skip docs-only pushes (PR #25).
- 2026-11-02: values written by hand in the code are now derived from content (PR #24).
- 2026-11-01: smoother boot intro on phones (PR #23).
- 2026-10-31: draggable phone rail, light-mode glass fix, and mobile Lighthouse 52 to 85 (PR #22).
- 2026-10-31: three workspaces, Hello, Engineering, and Off the clock (PR #18).

## Decisions
- 2026-10-30: the Noctalia desk direction, with every page a window and every section a workspace.
- 2026-10-30: desktop and content first, phone layout after.
- 2026-10-31: three workspaces, since four felt thin.
- 2026-11-07: only docs, not content Markdown, skip Vercel previews, so new projects and prints still get a preview.
- 2026-12-01: content jobs stay in Now ahead of the phone fixes, since they are what every visitor reads first.
