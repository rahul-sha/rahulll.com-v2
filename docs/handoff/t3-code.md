# Moving rahulll.com development to T3 Code

Written 25th Dec 2026. T3 Code (https://t3.codes) is a desktop, web, and phone app that drives the coding agents installed on your own computer. With Claude selected, it runs Claude Code, so it reads the same `CLAUDE.md`, rules, skills, and plugins this repository already has ([T3 Code's Claude guide](https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md)).

## What comes with you, and what stays behind

| Comes with you | How |
| --- | --- |
| Project rules | `CLAUDE.md` and `.claude/rules/project-rules.md` are in the repository; Claude Code loads them on its own. |
| Cartographer plugin | `.claude/settings.json` switches it on; Claude Code asks once to install it from GitHub. |
| Skills saved to your claude.ai account (such as `rahulll-design-rules`) | Claude Code downloads them when you sign in with the same claude.ai account ([Claude Code skills docs](https://code.claude.com/docs/en/skills)). |
| Connectors added on claude.ai (Trilium, Vercel, and others) | Claude Code fetches them when signed in with the same account ([Claude Code MCP docs](https://code.claude.com/docs/en/mcp)). Check with `/mcp` in a thread. |
| What earlier threads learned | Now in `docs/project-notes.md` in the repository. |
| Roadmap, design system, solution notes | `docs/roadmap.md`, `docs/design-system.md`, and `docs/solutions/` (made with the first note). |

| Stays behind | What to do |
| --- | --- |
| The Claude app's project memory | Already copied into `docs/project-notes.md`. Claude adds new facts there now. |
| The project chat and its threads | Each T3 Code thread starts fresh; paste the starter prompt below. |
| Files in the Claude project (mockups, the Cirrus Jet slide decks, F-drones zips) | Download any you want to keep from the project's Library in the Claude app before you stop using it. |
| Claude Docs (the bug tracker, design system doc) | They stay on claude.ai. The Claude Docs tools were available in a T3 Code thread on 25th Dec 2026; if a thread lacks them, Claude gives you the rows to paste and you open the doc in your browser. |
| Decision and Merge cards | T3 Code shows Claude's questions as its own choice cards. Merge stays your call: Claude asks, you answer. |

## One-time setup (about 20 minutes)

1. Install the tools T3 Code and the site need. On Linux, open a terminal and check each one prints a version:
   ```
   git --version
   node --version
   gh --version
   ```
   Node must be version 26 (the build and Vercel both use it). If one is missing, ask Claude in your first T3 Code thread for the install command for your distribution.
2. Install T3 Code from https://t3.codes/download (on Arch Linux: `yay -S t3code-bin`).
3. Open T3 Code. On the Welcome page, click **Set up** next to Claude Code. Choose **Claude subscription** and sign in with the same claude.ai account you use here, so your skills and connectors come too.
4. Sign GitHub in for pushing and pull requests:
   ```
   gh auth login
   ```
   Pick GitHub.com, HTTPS, and "Login with a web browser".
5. Get the code onto your computer:
   ```
   git clone https://github.com/rahul-sha/rahulll.com-v2.git
   cd rahulll.com-v2
   npm install
   npm run build
   ```
6. In T3 Code, add the `rahulll.com-v2` folder as a project.
7. So Claude can check pages in a browser, install Playwright's browser once (inside the project folder):
   ```
   npx playwright install --only-shell chromium
   ```
8. Start a thread, paste the starter prompt below, and let Claude check the setup.

Nothing secret needs moving: the editor's two GitHub values stay in Vercel's settings, and the repository has no secrets.

## Starter prompt

Paste this as the first message of a new T3 Code thread (it is also in `docs/handoff/starter-prompt.md`):

```
You are picking up development of my portfolio site, rahulll.com (repo rahul-sha/rahulll.com-v2), which I used to build with Claude in the Claude app. Before doing anything else:

1. Read CLAUDE.md, .claude/rules/project-rules.md, docs/project-notes.md, docs/roadmap.md, and docs/handoff/t3-code.md.
2. Check the setup and tell me plainly what works and what is missing: node is version 26, `npm test` and `npm run build` pass, `gh auth status` shows me signed in, the Cartographer plugin and the rahulll-design-rules skill are loaded, and which connectors you can reach (Trilium, Vercel, Claude Docs for the bug tracker).
3. List any open pull requests on the repo.
4. Then summarise in five lines what is in "Now" on the roadmap and what is waiting on me, and stop for my go-ahead.

From now on, when you learn a lasting fact or I make a decision, add one dated line to docs/project-notes.md in the same pull request. Ask me questions as choice cards. Never push to main; merge only after I say so.
```

## How work changes day to day

- Pull requests: Claude works on a branch, as before. T3 Code can give each thread its own worktree and has buttons to commit, push, and open a pull request. Vercel still makes a preview link for each one.
- Merging: Claude asks on a card; say yes only after you have looked at the preview. Merging to `main` is live within minutes, as before.
- Project memory: tell Claude "add that to the project notes" for anything a later thread should know.
- Your phone: the T3 Code app can approve Claude's next step while your computer does the work (see T3 Code's remote access guide).
- Switching agents mid-thread (for example to Codex) is possible in T3 Code; `AGENTS.md` points other agents at `CLAUDE.md`.
