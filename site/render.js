/* ---------- Mockup A content, following the content plan: one story from idea to part ---------- */
const hueStyle = (h) => `--accent:var(--${h});--accent-ink:var(--${h}-ink, var(--${h}))`;
const projById = (id) => PROJECTS.find((p) => p.id === id);
const stageOrder = Object.keys(CATS);

/* About: three lines, a photo, and a "Currently" line */
function renderAbout2(b, api) {
  b.innerHTML = `<div class="about">
    <img class="about-me" src="${IMG.ME}"${dims(IMG.ME)} alt="Portrait of ${esc(ME.name)}" fetchpriority="high">
    <p class="kicker">${esc(ME.role)}, ${esc(ME.place)}</p>
    <h1 class="about-h">${esc(ABOUT.headline)}</h1>
    <p class="lede">${ME.line}</p>
    <p>${ME.voice}</p>
    <p class="now"><b>Currently</b> ${esc(ME.role)} at ${esc(ABOUT.employer)}.${ABOUT.open_to ? ` <span>${esc(ABOUT.open_to)}</span>` : ""}</p>
    <div class="stages">${stageOrder.map((k) => `<button type="button" data-stage="${k}" style="${hueStyle(CATS[k].hue)}"><i></i>${CATS[k].verb}</button>`).join("")}</div>
    <p class="about-links">${ME.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}</p>
    <p class="about-rev" aria-label="Site version ${esc(VERSION.number)}, updated ${esc(VERSION.day)}"><span><small>Rev</small><b>${esc(VERSION.number)}</b></span><span><small>Updated</small><time datetime="${esc(VERSION.date)}">${esc(VERSION.day)}</time></span></p>
  </div>`;
  b.querySelector(".stages").addEventListener("click", (e) => { const t = e.target.closest("[data-stage]"); if (t) openProjects(api, t.dataset.stage); });
}
function openProjects(api, stage) { api.open("projects"); api.get("projects").el.querySelector(`.chip[data-c="${stage}"]`).click(); }

/* Skills: evidence, grouped by stage, each chip names the projects that prove it */
function renderSkills(b, api) {
  b.innerHTML = `<div class="skills"><p class="kicker">Skills</p><h2>What I use at each stage, and the work that proves it</h2>
    <div class="sk-grid">${stageOrder.map((k) => `<section class="sk" style="${hueStyle(CATS[k].hue)}"><h3><i></i>${CATS[k].verb}</h3>
      <ul class="sk-tools">${SKILLS[k].tools.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <p class="sk-p">Proof</p><ul class="sk-proof">${SKILLS[k].proof.map((id) => `<li><button type="button" data-p="${id}">${esc(projById(id).title)}</button></li>`).join("")}</ul></section>`).join("")}</div>
    <h3 class="sk-h">Beyond engineering</h3>
    <ul class="sk-beyond">${BEYOND.map(([n, d, app]) => `<li><button type="button" data-app="${esc(app)}"><b>${esc(n)}</b><span>${esc(d)}</span></button></li>`).join("")}</ul>
    <h3 class="sk-h">Ways of working</h3>
    ${SKILLS_NOTE}</div>`;
  b.addEventListener("click", (e) => {
    const p = e.target.closest("[data-p]"), a = e.target.closest("[data-app]");
    if (p) api.open(projSpec(projById(p.dataset.p)));
    if (a) api.open(a.dataset.app);
  });
}

/* Projects: flagships first, then everything by stage */
function renderProjects2(b, api) {
  const chips = `<button type="button" class="chip on" data-c="all">Everything</button>` + stageOrder.map((k) => `<button type="button" class="chip" data-c="${k}" style="${hueStyle(CATS[k].hue)}">${CATS[k].label}</button>`).join("");
  const tile = (p, cls = "") => `<li class="${cls}"><button type="button" class="p-tile" data-id="${p.id}" style="${hueStyle(CATS[p.cat].hue)}"><img src="${p.thumb || p.img}"${dims(p.thumb || p.img)} alt="" loading="lazy" decoding="async"><span class="p-cat">${CATS[p.cat].label}</span><span class="p-t">${esc(p.title)}</span></button></li>`;
  b.innerHTML = `<div class="projects"><p class="kicker">Engineering</p><h2>Things I have designed, simulated, made, and tested</h2>
    <div class="chips">${chips}</div>
    <h3 class="p-h">Start here</h3>
    <ul class="p-grid p-lead">${FLAGSHIPS.map((id) => tile(projById(id), "p-flag")).join("")}</ul>
    <h3 class="p-h">Everything, by stage</h3>
    <ul class="p-grid">${stageOrder.flatMap((k) => PROJECTS.filter((p) => p.cat === k)).map((p) => tile(p)).join("")}</ul>
    <p class="hint">Each project opens as its own window to the right. Scroll along to read them side by side.</p></div>`;
  b.querySelector(".chips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip"); if (!c) return;
    b.querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x === c));
    b.querySelectorAll(".p-grid:not(.p-lead) .p-tile").forEach((t) => (t.parentElement.hidden = c.dataset.c !== "all" && projById(t.dataset.id).cat !== c.dataset.c));
  });
  b.addEventListener("click", (e) => {
    const t = e.target.closest(".p-tile"); if (!t) return;
    api.open(projSpec(projById(t.dataset.id)));
  });
}

/* One anatomy for every project window */
/* a media slot: the file when the content folder has it, a labelled placeholder until then */
function mediaSlot(m) {
  /* a filled slot shows the picture or clip; clips play like GIFs, silent and on a loop, unless the visitor prefers less motion; a click on a picture opens it in a floating viewer window */
  if (m.file) return `<li class="pm-${m.kind} has-file">${m.kind === "video" ? `<video data-src="${m.file}" muted loop playsinline preload="none"${matchMedia("(prefers-reduced-motion: reduce)").matches ? " controls" : ""} aria-label="${esc(m.label)}"></video>` : `<button type="button" class="pm-open" data-view="${m.file}"${SIZES[m.file] ? ` data-w="${SIZES[m.file][0]}" data-h="${SIZES[m.file][1]}"` : ""} title="Open in a viewer window"><img src="${m.thumb || m.file}" alt="${esc(m.label)}"${dims(m.thumb || m.file)} loading="lazy" decoding="async"></button>`}<span class="pm-cap">${esc(m.label)}</span></li>`;
  return `<li class="pm-${m.kind}"><span class="pm-ic">${m.kind === "video" ? ICON.play : ICON.max}</span><span>${esc(m.label)}</span><small>[${m.kind === "video" ? "video" : "image"} to come]</small></li>`;
}
/* the viewer: a floating window in the site's own chrome, sized to the picture and centred, with the caption and a full-size link underneath */
const CHROME = { tb: 40, cap: 34 };
/* clips download and play only while their window is on screen, and pause when it leaves; the intro flies over every workspace, so look again once it settles */
const clips = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target;
  if (!e.isIntersecting) { if (v.src) v.pause(); return; }
  const d = document.getElementById("desk");
  if (d && (d.classList.contains("booting") || d.classList.contains("preboot"))) { clips.unobserve(v); return setTimeout(() => clips.observe(v), 1500); }
  if (!v.src) v.src = v.dataset.src;
  if (!v.controls) v.play().catch(() => {});
}), { rootMargin: "200px" }) : null;
function watchClips(root) { root.querySelectorAll("video[data-src]").forEach((v) => clips ? clips.observe(v) : (v.src = v.dataset.src, v.controls || v.play().catch(() => {}))); }
function openViewer(api, t, accent) {
  const img = t.querySelector("img"), file = t.dataset.view, label = img.alt;
  const nw = +t.dataset.w || img.naturalWidth || 1200, nh = +t.dataset.h || img.naturalHeight || 800, S = api.S;
  /* on a phone the window keeps clear of the right-hand rail, like the guide does */
  let extra = CHROME.tb + CHROME.cap;
  const float = () => {
    const maxW = S.W - (S.phone ? railRoom() + 24 : 96), maxH = S.H - (S.phone ? 16 : 96) - CHROME.tb - CHROME.cap, k = Math.min(maxW / nw, maxH / nh, 1);
    return { w: Math.max(240, Math.round(nw * k)), h: Math.round(nh * k) + extra, x: S.phone ? "left" : "centre", y: "centre" };
  };
  /* the title bar and the caption have other heights on a phone, so trim the window to the picture plus their real height each time it is laid out */
  const onLayout = (c) => { const v = c.el.querySelector(".tb").offsetHeight + c.el.querySelector("figcaption").offsetHeight; if (v !== extra) { extra = v; api.update(); } };
  api.open({ key: "view-" + file, title: label, icon: ICON.image, accent, kind: "viewer", floating: true, float, onLayout,
    render: (b) => { b.innerHTML = `<figure class="viewer"><img src="${file}"${dims(file)} alt="${esc(label)}" decoding="async"><figcaption><span>${esc(label)}</span><a href="${file}" target="_blank" rel="noopener">${ICON.ext} Full size</a></figcaption></figure>`; } });
}
const viewClick = (api, accent) => (e) => { const t = e.target.closest("[data-view]"); if (t) openViewer(api, t, accent); };
function renderProject2(b, api, p) {
  /* a field left empty in content/projects/<id>/index.md prints nothing, so a short project reads as brief rather than unfinished */
  const c = CATS[p.cat], related = PROJECTS.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 2);
  const skills = p.tools && p.tools.length ? p.tools : SKILLS[p.cat].tools.slice(0, 3);
  const facts = [["Year", p.year], ["Role", p.role], ["Team", p.team], ["Tools", skills.join(", ")]].filter(([, v]) => v);
  b.innerHTML = `<div class="project" style="${hueStyle(c.hue)}"><figure><img src="${p.img}" alt="${esc(p.title)}"${dims(p.img)} loading="lazy" decoding="async">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ""}</figure>
    <p class="kicker" style="color:var(--accent-ink)">${c.verb}${FLAGSHIPS.includes(p.id) ? " · Flagship" : ""}</p><h2>${esc(p.title)}</h2>${p.outcome ? `<p class="lede">${esc(p.outcome)}</p>` : ""}
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${p.sum ? `<h3>The problem</h3>${p.sum}` : ""}
    ${p.steps && p.steps.length ? `<h3>What I did</h3><ol class="steps">${p.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
    ${p.media && p.media.some((m) => m.file) ? `<h3>More views</h3><ul class="p-media">${p.media.filter((m) => m.file).map((m) => mediaSlot(m)).join("")}</ul>` : ""}
    ${p.result ? `<h3>Result</h3><p>${esc(p.result)}</p>` : ""}
    <h3>Related</h3><p class="rel"><span>Proves</span>${skills.map((s) => `<i>${esc(s)}</i>`).join("")}</p>
    ${related.length ? `<p class="rel"><span>See also</span>${related.map((r) => `<button type="button" data-p="${r.id}">${esc(r.title)}</button>`).join("")}</p>` : ""}</div>`;
  b.addEventListener("click", (e) => { const t = e.target.closest("[data-p]"); if (t) api.open(projSpec(projById(t.dataset.p))); });
  b.addEventListener("click", viewClick(api, c.hue)); watchClips(b);
}
/* the dock shows one word per window: `short` from the Markdown, or the first word of the title */
const dockWord = (p) => p.short || p.title.split(/[\s,:]+/)[0];
const projSpec = (p) => ({ key: "proj-" + p.id, title: p.title, icon: ICON.work, accent: CATS[p.cat].hue, width: 0, kind: "project", dockLabel: dockWord(p), render: renderProject2, arg: p });

/* Resume: one outcome line per job, and a download button in place of skill bars */
function renderResume2(b, api) {
  const tl = (rows) => rows.map(([d, t, o, x]) => `<li><span class="r-d">${esc(d)}</span><strong>${esc(t)}</strong><span class="r-o">${esc(o)}</span>${x ? `<span class="r-x">${esc(x)}</span>` : ""}</li>`).join("");
  b.innerHTML = `<div class="resume">
    <p class="kicker">Resume</p><h2>Engineer, designer, maker.</h2>
    <p class="r-dl"><a class="btn" href="site/resume.pdf" download="${esc(ME.name.replace(/\s+/g, "-"))}-resume.pdf">${ICON.resume} Download PDF</a><span>Built from resume.md</span></p>
    <h3>Experience</h3><ol class="r-tl">${tl(JOBS)}</ol>
    ${RESUME.projects.length ? `<h3>Projects</h3>${RESUME.note ? `<p class="r-pn">${esc(RESUME.note)}</p>` : ""}<ul class="sk-beyond r-proj">${RESUME.projects.map(([n, l, o]) => o ? `<li><button type="button" data-app="${esc(o)}"><b>${esc(n)}</b><span>${esc(l)}</span><i aria-hidden="true">Open ${ICON.fwd}</i></button></li>` : `<li><div><b>${esc(n)}</b><span>${esc(l)}</span></div></li>`).join("")}</ul>` : ""}
    <h3>Education</h3><ol class="r-tl">${tl(STUDY)}</ol>
    <h3>Tools</h3><p class="r-tools2">${TOOLS.map(([n]) => `<i>${esc(n)}</i>`).join("")}</p>
    <p class="hint">Skills are shown as proof in the Skills window, one click to the left.</p>
  </div>`;
  b.addEventListener("click", (e) => { const a = e.target.closest("[data-app]"); if (a && api) api.open(a.dataset.app); });
}

/* Off the clock */
/* the copies of a dashboard screenshot the browser may pick from, each with its width */
const homeSet = (d) => [d.thumb, d.mid, d.img].filter((f) => SIZES[f]).map((f) => `${f} ${SIZES[f][0]}w`).join(", ");
/* the Home Assistant dashboards as screenshots; the tabs are styled like Home Assistant tiles */
function renderSmartHome(b) {
  const ready = HOME.filter((d) => d.img);
  b.innerHTML = `<div class="hass"><p class="kicker">Smart home</p><h2>${esc(HOME_PAGE.heading)}</h2>
    <div class="ha-tabs" role="tablist" aria-label="Dashboards">${HOME.map((d, i) => d.img
      ? `<button type="button" class="ha-tab${d === ready[0] ? " on" : ""}" role="tab" aria-selected="${d === ready[0]}" aria-controls="ha-shot" data-i="${i}"><b>${esc(d.name)}</b><span>${esc(d.line)}</span></button>`
      : `<button type="button" class="ha-tab soon" role="tab" aria-selected="false" disabled aria-disabled="true"><b>${esc(d.name)}</b><span>${esc(d.line || "Coming soon")}</span></button>`).join("")}</div>
    ${ready.length ? `<div id="ha-shot" role="tabpanel"><a class="ha-shot" href="${ready[0].full}" target="_blank" rel="noopener" title="Open full size in a new tab"><img sizes="(max-width: 700px) calc(100vw - 52px), 50vw" srcset="${homeSet(ready[0])}" src="${ready[0].img}"${dims(ready[0].img)} alt="${esc(ready[0].alt)}" loading="lazy" decoding="async"><span class="ha-zoom">${ICON.ext} Full size</span></a></div>` : `<p class="ha-shot ha-empty">[Dashboard screenshots to come]</p>`}
    ${HOME_NOTE ? `<p class="hint">${HOME_NOTE}</p>` : ""}</div>`;
  const shot = b.querySelector("a.ha-shot");
  b.querySelector(".ha-tabs").addEventListener("click", (e) => {
    const t = e.target.closest(".ha-tab:not(.soon)"); if (!t || !shot) return;
    const d = HOME[+t.dataset.i];
    b.querySelectorAll(".ha-tab").forEach((x) => { const on = x === t; x.classList.toggle("on", on); if (!x.disabled) x.setAttribute("aria-selected", on); });
    shot.href = d.full; const img = shot.querySelector("img"); img.srcset = homeSet(d); img.src = d.img; img.alt = d.alt;
  });
  /* `sizes` tells the browser how wide the picture is shown. The first value is a good guess; after that follow the window, so a wider or fullscreen one gets a sharper copy */
  if (shot && window.ResizeObserver) new ResizeObserver(([e]) => { if (e.contentRect.width) shot.querySelector("img").sizes = Math.ceil(e.contentRect.width) + "px"; }).observe(shot);
}
function renderHomelab(b) {
  b.innerHTML = `<div class="lab2"><p class="kicker">Homelab</p><h2>${esc(LAB_PAGE.heading)}</h2>
    <p class="lede">${LAB_NOTE}</p>
    <ul class="svc">${LAB.map(([n, d, h]) => `<li style="${hueStyle(h)}"><i></i><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join("")}</ul>
    <h3>Hardware</h3><ul class="dev">${DEVICES.map(([n, d]) => `<li><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join("")}</ul></div>`;
}
function renderPrints(b, api) {
  b.innerHTML = `<div class="prints"><p class="kicker">3D prints</p><h2>Printed at home on a ${esc(PRINTER)}</h2>
    ${/^https:\/\//.test(PRINTS_PAGE.makerworld) ? `<p class="gm-steam"><a class="btn" href="${esc(PRINTS_PAGE.makerworld)}" target="_blank" rel="noopener">${ICON.ext} My MakerWorld profile</a></p>` : ""}
    <ul class="pr-grid">${PRINTS.map((p) => `<li style="${hueStyle(p.hue)}"><button type="button" class="pr-card" data-print="${p.id}"><span class="pr-img">${p.img ? `<img src="${p.thumb || p.img}"${dims(p.thumb || p.img)} alt="" loading="lazy" decoding="async">` : "<span>[photo]</span>"}</span><b>${esc(p.title)}</b><span class="pr-m">${esc([p.printer, p.material].filter(Boolean).join(" · "))}</span>${p.why ? `<span class="pr-w">${p.why}</span>` : ""}<span class="pr-more">Open ${ICON.fwd}</span></button>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">On MakerWorld ${ICON.ext}</a>` : p.private ? `<span class="pr-p">Private design</span>` : ""}</li>`).join("")}</ul>
    ${PRINTS_NOTE ? `<p class="hint">${PRINTS_NOTE}</p>` : ""}</div>`;
  b.addEventListener("click", (e) => { const t = e.target.closest("[data-print]"); if (t) api.open(printSpec(PRINTS.find((p) => p.id === t.dataset.print))); });
}
/* one print in detail: render, the story, design notes, print settings, and slots for photos in use */
function renderPrint(b, api, p) {
  /* a fact still to come in content/prints/<id>/index.md prints nothing, the same as in a project window */
  const others = PRINTS.filter((x) => x.id !== p.id).slice(0, 3), t = p.settings;
  const facts = [["Printer", p.printer], ["Material", p.material], ["Layer", t.layer], ["Infill", t.infill], ["Supports", t.supports], ["Print time", t.time]].filter(([, v]) => v);
  b.innerHTML = `<div class="project print" style="${hueStyle(p.hue)}"><figure>${p.img ? `<img src="${p.img}" alt="${esc(p.title)}"${dims(p.img)} loading="lazy" decoding="async">` : `<span class="pr-img"><span>[render]</span></span>`}<figcaption>${p.img ? esc(p.caption || (PRINTS_PAGE.cad ? "Render from " + PRINTS_PAGE.cad : "Render")) : "[Render to come]"}</figcaption></figure>
    <p class="kicker" style="color:var(--accent-ink)">3D print${p.private ? " · Private design" : " · On MakerWorld"}</p><h2>${esc(p.title)}</h2>${p.why ? `<p class="lede">${p.why}</p>` : ""}
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${p.story ? `<h3>Why it exists</h3>${p.story}` : ""}
    ${p.notes.length ? `<h3>Design notes</h3><ol class="steps">${p.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ol>` : ""}
    ${p.photos && p.photos.length ? `<h3>In use</h3><ul class="p-media">${p.photos.map((f, i) => mediaSlot({ kind: "image", label: i ? "Photo " + (i + 1) : "In use", file: f })).join("")}</ul>` : ""}
    ${p.url ? `<p class="r-dl"><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">${ICON.ext} Open on MakerWorld</a><span>Download the model there</span></p>` : ""}
    <h3>Related</h3><p class="rel"><span>More prints</span>${others.map((o) => `<button type="button" data-print="${o.id}">${esc(o.title)}</button>`).join("")}</p></div>`;
  b.addEventListener("click", (e) => { const t = e.target.closest("[data-print]"); if (t) api.open(printSpec(PRINTS.find((x) => x.id === t.dataset.print))); });
  b.addEventListener("click", viewClick(api, p.hue));
}
const printSpec = (p) => ({ key: "print-" + p.id, title: p.title, icon: ICON.work, accent: p.hue, width: 1, kind: "print", dockLabel: dockWord(p), render: renderPrint, arg: p });
function renderGaming(b) {
  b.innerHTML = `<div class="gaming"><p class="kicker">Gaming</p><h2>Off the clock, controller in hand</h2>
    ${/^https:\/\//.test(GAMES.steam) ? `<p class="gm-steam"><a class="btn" href="${esc(GAMES.steam)}" target="_blank" rel="noopener">${ICON.ext} My Steam profile</a></p>` : ""}
    ${GAMES.library ? `<dl class="gm-lib">${[["games", "Games"], ["dlc", "DLC"], ["reviews", "Reviews"], ["wishlist", "On wishlist"]].filter(([k]) => GAMES.library[k] != null).map(([k, n]) => `<div><dt>${n}</dt><dd>${esc(String(GAMES.library[k]))}</dd></div>`).join("")}</dl>` : ""}
    ${GAMES.showcase.length ? `<h3>On my Steam showcase</h3><ul class="gm-show">${GAMES.showcase.map((g, i) => `<li style="${hueStyle(ACCENTS[i % ACCENTS.length])}">${esc(g)}</li>`).join("")}</ul>` : ""}
    ${GAMES.now.length ? `<h3>Playing now</h3><ul class="gm">${GAMES.now.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
    ${GAMES.alltime.length ? `<h3>All-time favourites</h3><ol class="gm gm-top">${GAMES.alltime.map((g) => `<li>${esc(g)}</li>`).join("")}</ol>` : ""}
    ${GAMES.kit.length ? `<h3>The kit</h3><ul class="gm">${GAMES.kit.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
    ${GAMES_NOTE ? `<p class="hint">${GAMES_NOTE}</p>` : ""}</div>`;
}
