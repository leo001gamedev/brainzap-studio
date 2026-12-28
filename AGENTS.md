# BrainZap Studio – instructions for coding agents

Before starting any work, read `skills/brainzap-rules/SKILL.md` in this repo and follow it. It is the only copy of the studio rules, shared with Claude through `CLAUDE.md`.

This repo is the one exception to "`CLAUDE.md` imports `AGENTS.md`". `link.ps1` imports this `CLAUDE.md` into every project on the PC, so it holds the rules and nothing about this repo.

Codex does not expand `@file` imports, so anything shared with it must say in words which file to read.

Checks: `node scripts/check-skills.mjs` and `node --test scripts/*.test.mjs`.
