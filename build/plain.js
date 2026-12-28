/* Turns the HTML that marked makes from a line of Markdown back into plain text, for places that cannot show HTML, such as the resume PDF. */
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
/* tags go first, and then every code is read once, so "&amp;lt;" becomes "&lt;" as typed and not "<" */
const plain = (html) => String(html).replace(/<br\s*\/?>/gi, " ").replace(/<\/?[a-z][^>]*>/gi, "")
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => dec || hex ? String.fromCodePoint(dec ? +dec : parseInt(hex, 16)) : NAMED[name] ?? all);
module.exports = { plain };
