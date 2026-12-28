---
title: Moving a window in the page restarts what is inside it
date: 2026-12-28
area: window manager (site/engine.js, site/engine.css)
tags: [fullscreen, iframe, scroll, tab order, layering]
retire-when: every browser the site supports has `moveBefore()`, which moves an element without resetting it
---

# Moving a window in the page restarts what is inside it

## Problem
Going fullscreen reloaded a live site and sent every window back to the top. Separately, Tab visited windows in the order they were opened, and the obvious fix for that was to move windows in the page, which would have caused the same reload.

## Signs
- A framed site loads again after fullscreen, floating, tiling, or a move to another workspace.
- `scrollTop` is 0 after an `appendChild` or `insertBefore` on a window that was already in the page.
- A slide becomes a jump, because a moved element forgets where its transition had got to.

## What did not work
- Moving the window into a layer above everything, then putting its scroll back: the frame still reloads, both ways.
- The browser's own top layer (`popover`) lifts an element without moving it, but over everything: the launcher, control centre, messages, and night light would all end up behind the window. Ruled out by reading, not built.
- `reading-flow` in CSS and `moveBefore()` would settle the Tab order, but not every browser has them.

## What worked
- Fullscreen leaves the window in its strip. `layout()` works out the screen's edges as that strip sees them. The class `lifted` raises `.viewport` over the bar and the dock and stops it clipping, and `.kiosk-layer`, the shade, sits in the same strip between the window and its neighbours.
- `seat()` keeps the page in screen order by moving the other windows around the one that has the live site or the keyboard. `shift()` puts back the scroll and the slide of the ones that move.

## Why it works
A frame reloads only when its element leaves the page, even for an instant; size, place, and layering never touch it. Only the window in use can hold a live site, because the others unload when they lose it, so there is never a second one to protect.

## Prevention
- `build/smoke.js`: "fullscreen keeps a live site running, and your place in a window" and "Tab visits windows in the order they stand, and moving one restarts nothing".
- A fullscreen window is now inside `.viewport`, so any new wheel, touch, or drag handler there must check `kc` first.
- Floating, tiling, and moving to another workspace still move the window, so they still restart a live site (in the tracker).
