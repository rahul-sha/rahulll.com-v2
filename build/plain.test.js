const test = require("node:test"), assert = require("node:assert/strict");
const { marked } = require("marked"), { plain } = require("./plain.js");
const line = (md) => plain(marked.parseInline(md));

test("Markdown comes out as the words alone", () => {
  assert.equal(line("Parts from **CAD** to the *shop* `floor`, see [my site](https://example.com/?a=1&b=2)"), "Parts from CAD to the shop floor, see my site");
});
test("symbols come out as typed", () => {
  assert.equal(line(`R&D, "5-axis" & Rahul's 3 < 4 > 2`), `R&D, "5-axis" & Rahul's 3 < 4 > 2`);
  assert.equal(plain("&amp;lt; &#39; &#x27; &nope;"), "&lt; ' ' &nope;");
});
