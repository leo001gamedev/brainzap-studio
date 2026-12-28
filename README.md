# BrainZap Studio

Shared knowledge for every BrainZap game: the studio rules and the skills that Claude Code, Codex and Antigravity use in all projects. This repo is public and is the only place they are edited. Game repos never contain a copy.

## How it reaches each agent

| Where the agent runs | Skills | Always-on rules |
| --- | --- | --- |
| Claude Code on a PC | The plugin (see Plugin marketplace) | `link.ps1` imports `CLAUDE.md` into `~/.claude/CLAUDE.md` |
| Codex on a PC | `link.ps1` links each skill into `~/.agents/skills` | `link.ps1` adds a line to `~/.codex/AGENTS.md` |
| Antigravity on a PC | `link.ps1` adds this repo's `skills/` to `~/.gemini/config/skills.json`, because Antigravity ignores linked folders | `link.ps1` adds a line to `~/.gemini/AGENTS.md` |
| Claude cloud sessions (claude.ai/code, mobile, `--cloud`) | claude.ai account skills, loaded at session start | The game repo's instructions name `brainzap-rules` |
| Any other agent | Reads `skills/` in this public repo | Same |

Claude cloud sessions don't load plugins, which is why the skills are also published to the claude.ai account.

## Setting up a Windows PC

1. Clone this repo and run `powershell -ExecutionPolicy Bypass -File link.ps1`. It is safe to run again, and only needs it when a skill is added, renamed or removed.
2. For Claude Code, install the plugin once (see Plugin marketplace). If the claude.ai account skills ever appear on the PC too, turn the plugin off so Claude doesn't list each skill twice.
3. The workflow also uses Matt Pocock's skills, such as `code-review` and `tdd`. Install his `mattpocock` plugin in each tool that supports it.

The links point at this clone, so Codex and Antigravity use whatever branch it has checked out. Keep it on `master` when you aren't changing the studio.

## Layout

- `skills/<name>/SKILL.md` – one folder per skill. `brainzap-rules` holds the studio rules; `CLAUDE.md` imports it, so there is one source.
- `skills/run-milestone/` – takes an approved plan to an open pull request. `scripts/run-milestone.mjs` starts a fresh Claude or Codex session per task. Test it with `node --test scripts/run-milestone.test.mjs`.
- `.github/workflows/skills.yml`, `scripts/` – checks skills and publishes changed ones (see below).
- `package.ps1` – zips every skill into `dist/` (git-ignored) for upload, offline.
- `link.ps1` – sets up Claude Code, Codex and Antigravity on a Windows PC. Test it on Windows with `node --test scripts/link.test.mjs`.
- `.claude/plans/` – plans for changes to this repo.

## Publishing a change

1. Edit the skill here, commit and push to `master`.
2. The **Skills** workflow checks every skill against the upload rules, zips the changed ones into a GitHub Release, and opens an issue "Upload changed skills: …" with a download link per skill. Each zip is named `<skill>-<short sha>.zip`, so you can tell which commit you are uploading (`-dirty` from `package.ps1` means uncommitted changes).
3. Follow the issue: on claude.ai, Settings > Skills, replace each skill with its zip (upload a new one and turn it on; remove a deleted one). Close the issue.

Running sessions pick up an upload within about 10 minutes. An open upload issue means claude.ai is behind this repo. The upload stays manual because claude.ai has no API for personal account skills ([anthropics/claude-code#93163](https://github.com/anthropics/claude-code/issues/93163)); when one lands, `scripts/publish-skills.sh` can call it instead of opening an issue.

To publish every skill (say, after setting up a new account), run the workflow by hand: Actions > Skills > Run workflow. Offline, `package.ps1` builds the same zips into `dist/`.

Upload rules, checked by `node scripts/check-skills.mjs` in CI and by `package.ps1`: frontmatter may only use `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools`; `name` matches its folder, uses lowercase letters, digits and hyphens, and avoids "anthropic" and "claude"; the description stays under 1024 characters with no XML tags.

## Plugin marketplace (Claude Code and the desktop app)

The repo is public and is also a plugin marketplace (`.claude-plugin/marketplace.json`), like Matt Pocock's skills repo. The plugin `brainzap-studio` is the repo root, and its skills are `skills/`. Add it once per machine:

```
/plugin marketplace add https://github.com/leo001gamedev/brainzap-studio.git
/plugin install brainzap-studio@brainzap
```

No token is needed; the public repo is readable by any agent. Cloud sessions don't install plugins, so the account skills above stay their source for the owner's sessions.

## Starting a new game

```
scripts/new-game-project.sh "<Game Title>"
```

This makes a private repository from the template repo (`brainzap-game-template`, private, so only the owner's account can use it), clones it beside this repo, installs it and names it. `npm run dev` then shows a placeholder scene. It stops without changing anything if the folder or the repository already exists; `DRY_RUN=1` prints what it would do.

The template holds the toolchain, the workflows and a blank first scene, and is never a copy of a live game. The `new-game` skill writes the brief and the GDD into the same repo. A fix made to shared tooling in one game has to be copied to the template by hand.

## Each game repo

Its `AGENTS.md` carries a `## Studio rules` section, and its `CLAUDE.md` imports that file. The section is what makes the rules apply in cloud sessions. The `new-game` skill writes it for a new game. For an existing repo, copy it from `skills/new-game/references/kickoff-files.md` and paste it near the top, after the one-line description of the game.

Then add a short `## Project specifics` section for what the skills leave to each game: where milestone tasks live, the Bug burndown milestone's number, which spec issue to model new ones on, and the project's check commands. Don't copy studio rules into the repo; change them here instead.
