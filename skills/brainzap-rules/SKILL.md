---
name: brainzap-rules
description: BrainZap Studio's standing rules for every game repo - git flow (develop is home, milestone branches and PRs), commit messages, milestone spec issues, the Bug burndown milestone, ADRs, NOTES.md assumptions, how Matt Pocock's /grill-with-docs, /to-spec, /to-tickets and /implement fit in, and game code structure (pure core, config, tests, browser compatibility). Load before any git, GitHub, planning, ADR or code task in a BrainZap project, and whenever creating milestones, issues, branches, commits or pull requests.
---

# BrainZap Studio – rules for every project

A project's own agent instructions (`AGENTS.md` or `CLAUDE.md`) or docs win where they conflict; the owner in chat wins over both, and the docs are updated afterwards.

**The owner** is the person who runs the studio and is giving you instructions. They set the idea, approve plans, playtest, accept ADRs and merge. Public files say "the owner", never a personal name.

## Engineering standards
Follow the `brainzap-architecture-standards` skill (SOLID checks before refactors, surgical changes, incremental migrations, workflow conventions, transferable lessons).

## How work flows
The owner starts and approves the plan, and merges the pull request. Agents do everything between, following `run-milestone`: once the owner approves the grilling result, write the spec and run every task without waiting for another command. Stop only for the reasons listed in `run-milestone`. An agent can't start Matt Pocock's `/grill-with-docs`, `/to-spec` or `/implement` itself. When the owner brings a new feature or idea, name the grilling command for the owner to run. The steps below also work when the owner runs them by hand.
1. `/grill-with-docs` (or `/grill-me`): settle the decisions. ADRs it writes follow `brainzap-playbook`'s references/writing-adrs.md.
2. `/to-spec`, `/to-tickets`: the result is one milestone, created as `start-milestone` describes. The tickets become the spec issue's `Mn.x` checklist, not separate issues.
3. `/implement`: one `Mn.x` task at a time, on the milestone branch. Its `code-review` step is the task's review. When it reaches its commit, follow `finish-task` from its step 3 (findings to Bug burndown, GDD and issue ticks, ADRs, dev-costs, `Mn:` message, push), so the task stays one commit.
- Too big or unclear for one milestone: `/wayfinder` first; each settled part becomes a milestone. A bug: its Bug burndown issue, then `/implement` on it (`/diagnosing-bugs` first if the cause is unknown).
- Each task runs in a fresh session, so anything a later task needs goes in the spec issue, `NOTES.md` or an ADR, never only in chat.
- Matt Pocock's skills come from the `mattpocock` plugin on the owner's PC and from the owner's claude.ai account in cloud sessions. If one is missing, use `start-milestone` and `finish-task` directly.

## Git and GitHub
- **`develop` is home.** Each milestone gets one branch off `develop` and one PR into `develop`. `develop` merges into `master` only after thorough testing, because `master` deploys to production. Never target `master` from a milestone branch, and never push to `develop` directly; the owner merges.
- Push every commit for a milestone (tasks, review fixes, bug-burndown fixes) to that milestone's branch, even when the session started on another branch.
- `Closes #N` only auto-closes issues on merges into the default branch. Don't write that an issue closes "when merged into master"; list the issues in the milestone PR and close them by hand if needed.
- One task per commit, message `Mn: <task>` (or `#N: <fix>` for a standalone issue).
- **Milestones:** named `Mn - Name` with the next free number, each with ONE spec issue titled `Mn: Name` in PRD form (Problem Statement, Solution, User Stories, Implementation Decisions with an `Mn.1…` task checklist and blockers in brackets, Testing Decisions, Out of Scope, Further Notes). Never one issue per task; this overrides `/to-tickets`'s one-issue-per-slice default. The tasks also go in the project's GDD milestone section.
- **Bug burndown:** a review finding not fixed in the same task becomes its own issue in the "Bug burndown" milestone (create it if missing), labelled bug, enhancement or question, linking its source commit or issue. Never leave findings only in chat. How: `finish-task`'s references/filing-findings.md.

## Agent instructions and skills
- **One copy of the instructions.** A project's instructions live in `AGENTS.md`, which Codex and Antigravity read. If the project has a `CLAUDE.md`, it is the line `@AGENTS.md` plus anything only Claude needs. Never copy text between them. An older repo with only a `CLAUDE.md` moves its text to `AGENTS.md` the next time its instructions change.
- **A project's own skills** live in `.agents/skills/`, committed. Claude reads them through `.claude/skills`, a local junction that Git ignores. Studio skills are never copied into a project.
- Name the skill to load in the instructions. Codex may list skills by name only, without their descriptions.

## Decisions and docs
- **ADRs** in `docs/adr/`, numbered `NNNN-short-title.md`, from the repo's `0000-template.md` (Context, Decision, Alternatives considered, Consequences). Any change to architecture, data formats or a GDD decision needs one in the same commit. Claude writes them as Proposed; the owner marks them Accepted. Never edit an accepted ADR: write a new one and mark the old "Superseded by ADR-NNNN". How, and when a studio ADR already covers it: `brainzap-playbook`'s references/writing-adrs.md.
- **Ambiguity:** choose the simplest reading, log it under Assumptions in `NOTES.md` (newest first), and continue. Don't stall. `NOTES.md` holds assumptions and deferred items only; decisions go in ADRs.
- After finishing a milestone, tick its checkboxes in the GDD and list anything deferred.

## Game code
- Game rules live in a pure core module (`src/core/` or the engine's equivalent) with no engine imports. The view layer only renders and reads input.
- Unit-test every core module before wiring it to a scene.
- No tuning values in scenes or views; they go in config (`src/config/`).
- Web games must work on iOS Safari, Android Chrome and desktop Chrome, Edge, Firefox and Safari unless the project says otherwise.
