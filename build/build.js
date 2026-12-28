/* Builds rahulll.com into dist/.
   Reads the content/ folders (Markdown with a YAML header), writes site/content.js, resizes images to WebP,
   typesets the resume PDF, and copies the shell. Run with `npm run build`; Vercel runs the same command. */
const fs = require("fs"), path = require("path");
const yaml = require("js-yaml"), { marked } = require("marked"), sharp = require("sharp"), PDFDocument = require("pdfkit");
const { plain } = require("./plain.js");

const ROOT = path.resolve(__dirname, ".."), CONTENT = path.join(ROOT, "content"), DIST = path.join(ROOT, "dist");
const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);

/* ---------- reading ---------- */
function readMd(file) {
  const raw = fs.readFileSync(file, "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) { fail(rel(file), "no YAML header between --- lines"); return { fm: {}, body: "" }; }
  let fm = {};
  try { fm = yaml.load(m[1]) || {}; } catch (e) { fail(rel(file), "YAML header: " + e.message.split("\n")[0]); }
  return { fm: clean(fm, rel(file)), body: strip(m[2].trim(), rel(file) + " text") };
}
/* ---------- placeholders ---------- */
/* Facts still to come are written in square brackets, such as "[h m]". Visitors never see them: a bracketed note is
   taken out here, an empty field prints nothing, and a list row that was only a note is dropped. `npm test` lists them. */
const todo = [];
const NOTE = /(^|\s)\[[^\]\n]*\](?!\()/g;
function strip(s, where) {
  const found = typeof s === "string" && s.match(NOTE);
  if (!found) return s;
  found.forEach((f) => todo.push(`${where}: ${f.trim()}`));
  return s.replace(NOTE, "$1").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+([.,;])/g, "$1").trim();
}
function clean(v, where) {
  if (typeof v === "string") return strip(v, where);
  if (Array.isArray(v)) return v.map((x) => clean(x, where)).filter((x) => x !== "" && !(x && x.__held && x.__held.has("name")));
  if (!v || typeof v !== "object" || v instanceof Date) return v;
  const o = {}, held = new Set();
  for (const k of Object.keys(v)) { o[k] = clean(v[k], `${where} ${k}`); if (typeof v[k] === "string" && v[k] && o[k] === "") held.add(k); }
  /* fields that hold only a note still count as filled in for the required-field check */
  return Object.defineProperty(o, "__held", { value: held });
}
const rel = (f) => path.relative(ROOT, f);
const html = (md) => (md ? marked.parse(md, { mangle: false, headerIds: false }).trim() : "");
const inline = (md) => (md ? marked.parseInline(String(md)).trim() : "");
const paras = (md) => (md ? md.split(/\n\s*\n/).map((p) => inline(p.trim())).filter(Boolean) : []);
const need = (fm, keys, where) => keys.forEach((k) => { if ((fm[k] == null || fm[k] === "") && !(fm.__held && fm.__held.has(k))) fail(where, `missing "${k}"`); });
const listItems = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => !n.startsWith("_") && !n.startsWith(".")) : [];

/* ---------- images ---------- */
const imageJobs = [];
function image(kind, id, file, where, opts = {}) {
  if (!file) return "";
  const src = path.join(CONTENT, kind, id, file), seg = [kind, id].filter(Boolean).join("/");
  if (!fs.existsSync(src)) { fail(where, `image "${file}" not found in ${rel(path.dirname(src))}/`); return ""; }
  const ext = path.extname(file).toLowerCase();
  if ([".webm", ".mp4"].includes(ext)) { const out = `site/media/${seg}/${file}`; imageJobs.push({ copy: src, out }); return out; }
  const out = `site/img/${seg}/${path.basename(file, ext)}.webp`;
  imageJobs.push({ src, out, max: opts.max || 1200, quality: opts.quality || 82 });
  return out;
}
/* the same image again at another size, named with an ending such as "-sm" */
function copyOf(out, ending, max, quality) {
  const j = imageJobs.find((x) => x.out === out && x.src);
  if (!j) return out;
  const other = out.replace(/\.webp$/, `${ending}.webp`);
  imageJobs.push({ src: j.src, out: other, max, quality });
  return other;
}
/* a smaller copy for tiles and cards, which show the image at a few hundred pixels */
const thumb = (out) => copyOf(out, "-sm", 560, 78);
/* for a screenshot shown across a window: a phone's sharp screen, or a normal screen, needs about this much */
const midCopy = (out) => copyOf(out, "-md", 1200, 82);
/* the untouched-size copy a screenshot opens to in a new tab */
const fullCopy = (out) => copyOf(out, "-full", 2400, 86);
/* width and height of every converted image, by its path, so the page can hold its space before it loads */
async function sizes() {
  const all = {};
  for (const j of imageJobs) if (j.src) all[j.out] = await size(j);
  return all;
}
async function size(j) {
  const m = await sharp(j.src).metadata(), turned = (m.orientation || 1) >= 5;
  const w = turned ? m.height : m.width, h = turned ? m.width : m.height, k = Math.min(1, j.max / Math.max(w, h));
  return [Math.round(w * k), Math.round(h * k)];
}
async function runImages() {
  for (const j of imageJobs) {
    const dest = path.join(DIST, j.out);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (j.copy) { fs.copyFileSync(j.copy, dest); continue; }
    await sharp(j.src).rotate().resize({ width: j.max, height: j.max, fit: "inside", withoutEnlargement: true }).webp({ quality: j.quality }).toFile(dest);
  }
}

/* ---------- kinds ---------- */
const STAGE = { design: "design", simulate: "rnd", make: "mnfg", test: "test" };
/* the four accent colours; each stage, site, print, and service takes one */
const ACCENT = (fm, where) => { if (fm.accent && !/^a[1-4]$/.test(fm.accent)) fail(where, `accent must be a1, a2, a3, or a4 (got "${fm.accent}")`); };
function projects() {
  const out = [];
  for (const id of listItems(path.join(CONTENT, "projects"))) {
    const file = path.join(CONTENT, "projects", id, "index.md"), where = rel(file);
    if (!fs.existsSync(file)) { fail(`content/projects/${id}`, "folder has no index.md"); continue; }
    const { fm, body } = readMd(file);
    need(fm, ["title", "stage", "image"], where);
    if (fm.stage && !STAGE[fm.stage]) fail(where, `stage must be design, simulate, make, or test (got "${fm.stage}")`);
    out.push({
      id, cat: STAGE[fm.stage] || "design", title: fm.title || id, img: image("projects", id, fm.image, where), thumb: "", sum: html(body) || "",
      steps: fm.steps || [], outcome: fm.outcome || "", caption: fm.caption || "", year: String(fm.year || ""), role: fm.role || "", team: fm.team || "", result: fm.result || "",
      flagship: !!fm.flagship, startOpen: !!fm.start_open, order: fm.order || 99, tools: fm.tools || [], short: fm.short || "",
      media: (fm.media || []).map((m) => ({ kind: m.kind === "video" ? "video" : "section", label: m.label || "", file: image("projects", id, m.file, where) })),
    });
  }
  return out.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}
function prints() {
  const out = [];
  for (const id of listItems(path.join(CONTENT, "prints"))) {
    const file = path.join(CONTENT, "prints", id, "index.md"), where = rel(file);
    if (!fs.existsSync(file)) { fail(`content/prints/${id}`, "folder has no index.md"); continue; }
    const { fm, body } = readMd(file);
    need(fm, ["title", "printer", "material", "why"], where); ACCENT(fm, where);
    out.push({
      id, title: fm.title || id, short: fm.short || "", img: image("prints", id, fm.image, where), thumb: "", caption: fm.caption || "", printer: fm.printer || "", material: fm.material || "",
      why: inline(fm.why), hue: fm.accent || "a1", url: fm.makerworld || "", private: !fm.makerworld, story: html(body), notes: fm.notes || [],
      settings: { layer: fm.layer || "", infill: fm.infill || "", supports: fm.supports || "", time: fm.time || "" },
      photos: (fm.photos || []).map((f) => image("prints", id, f, where)).filter(Boolean), order: fm.order || 99,
    });
  }
  return out.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}
function sites() {
  const out = [];
  for (const name of listItems(path.join(CONTENT, "sites"))) {
    if (!name.endsWith(".md")) continue;
    const file = path.join(CONTENT, "sites", name), where = rel(file), { fm, body } = readMd(file);
    need(fm, ["title", "host", "accent"], where); ACCENT(fm, where);
    for (const n of [].concat(fm.frame_needs || [])) if (!["storage", "downloads"].includes(n)) fail(where, `frame_needs can hold storage and downloads (got "${n}")`);
    const id = path.basename(name, ".md"), shot = image("sites", id, fm.shot, where, { max: 1600, quality: 84 });
    if (!fm.private && fm.embed !== false && fm.host && !frameHosts().includes("https://" + fm.host)) fail(where, `add https://${fm.host} (and its www. address if it redirects there) to frame-src in vercel.json, or set embed: false`);
    out.push({ id, shot, thumb: shot ? thumb(shot) : "", video: image("sites", id, fm.video, where), title: fm.title, short: fm.short || "", host: fm.host, tag: fm.tag || "", accent: fm.accent || "a1", blurb: inline(body), stats: fm.stats || "", stack: fm.stack || "", private: !!fm.private, embed: fm.embed !== false, needs: [].concat(fm.frame_needs || []), under: fm.under || "", width: { "1/3": 0, "1/2": 1, "2/3": 2 }[fm.width] ?? 2, order: fm.order || 99 });
  }
  return out.sort((a, b) => a.order - b.order);
}
/* the sites the security policy lets a Shipped window load, from frame-src in vercel.json */
function frameHosts() {
  const csp = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy");
  return ((csp && csp.value.match(/frame-src ([^;]*)/)) || ["", ""])[1].split(/\s+/);
}
function single(name) { const f = path.join(CONTENT, name); if (!fs.existsSync(f)) { fail("content", `${name} is missing`); return { fm: {}, body: "" }; } return readMd(f); }

/* ---------- link preview image (1200 x 630) ---------- */
async function ogImage(about, portrait, dest) {
  const x = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs><radialGradient id="g1" cx=".85" cy=".1" r=".7"><stop offset="0" stop-color="#a9aefe" stop-opacity=".45"/><stop offset="1" stop-color="#070722" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx=".1" cy="1" r=".6"><stop offset="0" stop-color="#9bfece" stop-opacity=".3"/><stop offset="1" stop-color="#070722" stop-opacity="0"/></radialGradient></defs>
    <rect width="1200" height="630" fill="#070722"/><rect width="1200" height="630" fill="url(#g1)"/><rect width="1200" height="630" fill="url(#g2)"/>
    <rect x="96" y="150" width="330" height="330" rx="64" fill="none" stroke="#fff59b" stroke-width="10"/>
    <text x="490" y="250" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#a9aefe" letter-spacing="3">${x((about.role || "").toUpperCase())}</text>
    <text x="490" y="340" font-family="DejaVu Sans, Arial, sans-serif" font-size="76" font-weight="800" fill="#f3edf7">${x(about.name || "")}</text>
    <text x="490" y="410" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" fill="#c9c6e4">CAD, simulation, machining, and testing</text>
    <rect x="490" y="450" width="70" height="10" rx="5" fill="#fff59b"/><rect x="568" y="450" width="70" height="10" rx="5" fill="#a9aefe"/><rect x="646" y="450" width="70" height="10" rx="5" fill="#9bfece"/><rect x="724" y="450" width="70" height="10" rx="5" fill="#ff8fa3"/>
  </svg>`;
  const layers = [];
  if (fs.existsSync(portrait) && fs.statSync(portrait).isFile()) {
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" rx="52" fill="#fff"/></svg>`);
    const face = await sharp(portrait).rotate().resize(300, 300, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    layers.push({ input: face, left: 111, top: 165 });
  }
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 86 }).toFile(dest);
}

/* ---------- resume PDF ---------- */
function resumePdf(resume, about, dest) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 56, bottom: 56, left: 56, right: 56 }, info: { Title: `${about.name} resume`, Author: about.name } });
    const s = fs.createWriteStream(dest); doc.pipe(s);
    const ink = "#1b1a33", mute = "#5e5f8c", accent = "#4048c9";
    doc.font("Helvetica-Bold").fontSize(22).fillColor(ink).text(about.name);
    doc.font("Helvetica").fontSize(11).fillColor(mute).text(`${about.role}, ${about.place}`);
    doc.moveDown(0.3).fontSize(10).fillColor(ink).text([about.email, ...about.links.map(([n, u]) => u)].filter((x) => x && !x.startsWith("[")).join("  ·  "));
    const section = (t) => { doc.moveDown(1).font("Helvetica-Bold").fontSize(9).fillColor(accent).text(t.toUpperCase(), { characterSpacing: 1 }); doc.moveDown(0.3); };
    const rows = (list) => list.forEach(([d, t, o, x]) => {
      doc.font("Helvetica-Bold").fontSize(11).fillColor(ink).text(t, { continued: true }).font("Helvetica").fillColor(mute).text(`   ${d}`);
      doc.font("Helvetica").fontSize(10).fillColor(mute).text(o);
      if (x && !x.startsWith("[")) doc.fillColor(ink).text(x);
      doc.moveDown(0.5);
    });
    doc.moveDown(0.6).font("Helvetica").fontSize(10.5).fillColor(ink).text(about.line);
    section("Experience"); rows(resume.jobs);
    if (resume.projects.length) {
      section("Projects");
      if (resume.projectsNote) doc.font("Helvetica").fontSize(10).fillColor(mute).text(resume.projectsNote).moveDown(0.4);
      resume.projects.forEach(([n, l, host]) => {
        doc.font("Helvetica-Bold").fontSize(11).fillColor(ink).text(n, { continued: !!host }); if (host) doc.font("Helvetica").fillColor(mute).text(`   ${host}`);
        doc.font("Helvetica").fontSize(10).fillColor(ink).text(l).moveDown(0.4);
      });
    }
    section("Education"); rows(resume.study);
    if (resume.tools.length) { section("Tools"); doc.font("Helvetica").fontSize(10).fillColor(ink).text(resume.tools.join("  ·  ")); }
    doc.end(); s.on("finish", resolve); s.on("error", reject);
  });
}

/* ---------- build ---------- */
async function main() {
  const check = process.argv.includes("--check");
  const about = single("about/index.md"), resume = single("resume.md"), skills = single("skills.md"), lab = single("homelab.md"), home = single("home/index.md"), games = single("gaming.md"), printsPage = single("prints.md");
  need(about.fm, ["name", "role", "place"], "content/about/index.md");
  const ap = paras(about.body);
  const ME = { name: about.fm.name, role: about.fm.role, place: about.fm.place, line: ap[0] || "", voice: ap[1] || "", links: (about.fm.links || []).map((l) => [l.name, l.url]), email: about.fm.email || "" };
  const ABOUT = { headline: about.fm.headline || "", employer: about.fm.employer || "", open_to: about.fm.open_to || "", image: image("about", "", about.fm.image, "content/about/index.md", { max: 600 }) };
  const PROJECTS = projects(), PRINTS = prints(), SITES = sites();
  for (const p of PROJECTS.concat(PRINTS)) p.thumb = p.img ? thumb(p.img) : "";
  /* media slots show a small copy and keep the full size for the viewer */
  for (const p of PROJECTS) for (const m of p.media) if (m.file && m.kind !== "video") m.thumb = thumb(m.file);
  const tuple = (r) => [r.dates || "", r.title || "", r.place || "", r.line || ""];
  const JOBS = (resume.fm.jobs || []).map(tuple), STUDY = (resume.fm.study || []).map(tuple), TOOLS = (resume.fm.tools || []).map((t) => [t, 0]);
  /* the Projects list: one line each, and the window it opens (an app such as prints, or site-<name> for a site) */
  const APPS = ["about", "skills", "resume", "projects", "sites", "home", "homelab", "prints", "gaming", "contact"];
  const RESUME_PROJECTS = (resume.fm.projects || []).map((p, i) => {
    const where = `content/resume.md project ${i + 1}`; need(p, ["name", "line"], where);
    const site = p.opens && p.opens.startsWith("site-") ? SITES.find((s) => "site-" + s.id === p.opens) : null;
    if (p.opens && !site && !APPS.includes(p.opens)) fail(where, `opens "${p.opens}" is not a window; use site-<file name> for a site, or one of ${APPS.join(", ")}`);
    return [p.name || "", p.line || "", p.opens || "", site && !site.private && site.host !== p.name ? site.host : ""];
  });
  const RESUME = { note: resume.fm.projects_note || "", projects: RESUME_PROJECTS.map(([n, l, o]) => [n, l, o]) };
  const stages = skills.fm.stages || {};
  const SKILLS = Object.fromEntries(Object.entries(STAGE).map(([k, v]) => [v, { tools: (stages[k] || {}).tools || [], proof: ((stages[k] || {}).proof || []).filter((id) => { const ok = PROJECTS.some((p) => p.id === id); if (!ok) fail("content/skills.md", `proof "${id}" is not a project id`); return ok; }) }]));
  const BEYOND = (skills.fm.beyond || []).map((b) => [b.name, b.line, b.opens]);
  const LAB = (lab.fm.services || []).map((x) => [x.name, x.line, x.accent || "a2"]), DEVICES = (lab.fm.devices || []).map((x) => [x.name, x.line]);
  const HOME = (home.fm.dashboards || []).map((d, i) => { need(d, ["name"], `content/home/index.md dashboard ${i + 1}`); const img = image("home", "", d.image, "content/home/index.md", { max: 1600, quality: 84 }); return { name: d.name, line: d.line || "", img, thumb: img ? thumb(img) : "", mid: img ? midCopy(img) : "", full: img ? fullCopy(img) : "", alt: d.alt || `${d.name} dashboard` }; });
  const GAMES = { steam: games.fm.steam || "", library: games.fm.library || null, showcase: games.fm.showcase || [], now: games.fm.now || [], alltime: games.fm.alltime || [], kit: games.fm.kit || [] };
  const FLAGSHIPS = PROJECTS.filter((p) => p.flagship).map((p) => p.id), START_OPEN = PROJECTS.filter((p) => p.startOpen).map((p) => p.id);
  for (const p of PROJECTS) { delete p.flagship; delete p.startOpen; }
  (lab.fm.services || []).forEach((x, i) => ACCENT(x, `content/homelab.md service ${i + 1}`));

  if (problems.length) { console.error("Content problems:\n  " + problems.join("\n  ")); process.exit(1); }
  /* the preview image is drawn once with `npm run og` and kept in content/about/, since build servers lack the fonts */
  if (process.argv.includes("--og")) { await ogImage(about.fm, path.join(CONTENT, "about", about.fm.image || ""), path.join(CONTENT, "about", "og.jpg")); console.log("Wrote content/about/og.jpg"); return; }
  if (check) {
    console.log(`Content is fine: ${PROJECTS.length} projects, ${PRINTS.length} prints, ${SITES.length} sites.`);
    if (todo.length) console.log(`\n${todo.length} bracketed notes are hidden from visitors until the real words are in:\n  ` + todo.join("\n  "));
    return;
  }

  fs.rmSync(DIST, { recursive: true, force: true }); fs.mkdirSync(path.join(DIST, "site"), { recursive: true });
  /* the site version from package.json, and the date of the last commit (today when git is not there) */
  let day = new Date().toISOString().slice(0, 10);
  try { day = require("child_process").execSync("git log -1 --format=%cs", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || day; } catch (_) {}
  const VERSION = { number: require(path.join(ROOT, "package.json")).version, date: day, day: new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) };
  const out = Object.entries({ VERSION, ME, ABOUT, IMG: { ME: ABOUT.image }, SIZES: await sizes(), FLAGSHIPS, START_OPEN, SKILLS, SKILLS_NOTE: html(skills.body), BEYOND, PROJECTS, PRINTS, SITES, JOBS, STUDY, TOOLS, RESUME, LAB, LAB_PAGE: { heading: lab.fm.heading || "Homelab" }, LAB_NOTE: inline(lab.body), DEVICES, HOME, HOME_PAGE: { heading: home.fm.heading || "Smart home" }, HOME_NOTE: inline(home.body), GAMES, GAMES_NOTE: inline(games.body), PRINTS_PAGE: { makerworld: printsPage.fm.makerworld || "", cad: printsPage.fm.cad || "" }, PRINTS_NOTE: inline(printsPage.body) })
    .map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`).join("\n");
  fs.writeFileSync(path.join(DIST, "site/content.js"), `/* Generated by build/build.js from the content/ folders. Do not edit; edit the Markdown instead. */\n${out}\n`);
  for (const f of fs.readdirSync(path.join(ROOT, "site"))) fs.copyFileSync(path.join(ROOT, "site", f), path.join(DIST, "site", f));
  /* the address for link previews and search engines: Vercel's production domain when it builds there, rahulll.com otherwise */
  const x = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  /* each script and stylesheet is asked for by its contents (site/desk.js?v=<stamp>), so browsers can keep it for a year and still get a new one the moment it changes.
     It comes from the file and not from the version, since a save from /admin changes content.js without raising the version */
  const stamp = (f) => require("crypto").createHash("sha256").update(fs.readFileSync(path.join(DIST, f))).digest("hex").slice(0, 10);
  const SITE = "https://" + (process.env.SITE_HOST || process.env.VERCEL_PROJECT_PRODUCTION_URL || "rahulll.com");
  fs.writeFileSync(path.join(DIST, "index.html"), fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replaceAll("%SITE%", SITE).replaceAll("%PORTRAIT%", ABOUT.image).replaceAll("%NAME%", x(ME.name)).replaceAll("%ROLE%", x(ME.role)).replace(/(src|href)="(site\/[^"?]+\.(?:js|css))"/g, (_, a, f) => `${a}="${f}?v=${stamp(f)}"`));
  fs.copyFileSync(path.join(ROOT, "favicon.svg"), path.join(DIST, "favicon.svg"));
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`);
  const og = path.join(CONTENT, "about", "og.jpg");
  if (fs.existsSync(og)) fs.copyFileSync(og, path.join(DIST, "og.jpg"));
  /* the editor at /admin: its pages, the form settings with the site's address filled in (anchors written out in full, so any YAML reader copes), and Sveltia CMS itself from node_modules */
  const ADMIN = path.join(ROOT, "admin"), CMS = path.join(ROOT, "node_modules/@sveltia/cms/dist");
  fs.mkdirSync(path.join(DIST, "admin"), { recursive: true });
  for (const f of fs.readdirSync(ADMIN)) if (f !== "config.yml") fs.copyFileSync(path.join(ADMIN, f), path.join(DIST, "admin", f));
  fs.writeFileSync(path.join(DIST, "admin/config.yml"), yaml.dump(yaml.load(fs.readFileSync(path.join(ADMIN, "config.yml"), "utf8").replaceAll("%SITE%", SITE)), { noRefs: true, lineWidth: -1 }));
  fs.copyFileSync(path.join(CMS, "sveltia-cms.js"), path.join(DIST, "admin/sveltia-cms.js"));
  fs.cpSync(path.join(CMS, "chunks"), path.join(DIST, "admin/chunks"), { recursive: true, filter: (f) => !f.endsWith(".map") });
  fs.writeFileSync(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE}/sitemap.xml\n`);
  await runImages();
  await resumePdf({ jobs: JOBS, study: STUDY, tools: TOOLS.map(([t]) => t), projects: RESUME_PROJECTS.map(([n, l, , h]) => [n, l, h]), projectsNote: RESUME.note }, { ...ME, line: plain(ME.line) }, path.join(DIST, "site/resume.pdf"));
  console.log(`Built dist/: ${PROJECTS.length} projects, ${PRINTS.length} prints, ${SITES.length} sites, ${imageJobs.length} images, resume.pdf.${todo.length ? ` ${todo.length} bracketed notes hidden; run npm test to list them.` : ""}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
