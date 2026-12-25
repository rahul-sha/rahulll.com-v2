/* Tests for the editor's sign-in link (run with `node --test build/`): it must ask GitHub for as little as it can. */
const test = require("node:test"), assert = require("node:assert");
const auth = require("../api/auth.js");

/* runs the function with made-up settings and returns the address it sends the visitor to, and its cookie */
function visit(query = {}, env = { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "test-only" }) {
  const names = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"], old = names.map((n) => process.env[n]);
  names.forEach((n) => { if (env[n]) process.env[n] = env[n]; else delete process.env[n]; });
  const out = { headers: {} };
  try {
    auth({ query, headers: { host: "example.test" } }, { setHeader: (k, v) => { out.headers[k] = v; }, redirect: (code, to) => { out.code = code; out.to = new URL(to, "https://example.test"); } });
  } finally { names.forEach((n, i) => { if (old[i] === undefined) delete process.env[n]; else process.env[n] = old[i]; }); }
  return out;
}

test("sign-in asks GitHub for public repositories only", () => {
  const { code, to } = visit();
  assert.equal(code, 302);
  assert.equal(to.origin + to.pathname, "https://github.com/login/oauth/authorize");
  assert.equal(to.searchParams.get("scope"), "public_repo");
});

test("a wider scope in the address is ignored", () => {
  /* Sveltia CMS adds scope=repo,user to the address it opens */
  assert.deepEqual(visit({ provider: "github", scope: "repo,user" }).to.searchParams.getAll("scope"), ["public_repo"]);
});

test("the one-time value matches its cookie", () => {
  const { to, headers } = visit();
  assert.match(to.searchParams.get("state"), /^[a-f0-9]{32}$/);
  assert.ok(headers["Set-Cookie"].startsWith(`cms_state=${to.searchParams.get("state")}; HttpOnly; Secure; SameSite=Lax`));
});

test("missing settings send the visitor back with a message, not to GitHub", () => {
  const { to } = visit({}, {});
  assert.equal(to.pathname, "/admin/done");
  assert.match(to.hash, /not\+set\+up/);
});
