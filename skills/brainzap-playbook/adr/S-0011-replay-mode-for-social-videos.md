# S-0011: Every game ships a replay mode, a level catalog and a look version for social videos

Status: Proposed
Date: 2026-12-14
Origin: vine-trail ADR-0056, brainzap-social ADR-0006

## Context
The studio's social posts are scripted solves: the game draws a level's stored solution by itself while it is recorded, and nobody plays. Vine Trail built this first as a replay mode behind its dev tools (vine-trail ADR-0056). The social pipeline now records clips unattended in a cloud browser and picks levels by code (brainzap-social ADR-0006). To do that for any game, it needs the same three things from each one: a way to play a level by itself, a list of levels with the facts picking needs, and a signal for when the game's look has changed enough that old clips must be recorded again. Without a studio rule, each new game would arrive without them, and the pipeline would wait on game work every time.

## Decision
Every game provides three things on its staging site, all behind dev tools, so none of them reaches the live or portal builds.

**Replay mode**
- `?replay=<level id>`, with optional `&theme=<theme id>` and `&delay=<seconds>`, plays that level's stored solution at a person's pace with seeded pauses, so a retake looks the same. It ends on the normal win screen.
- It plays the level whether or not it is locked in this browser's save, so a fresh browser profile can record any level.
- It refuses today's daily sources and unknown levels, with one plain line on screen.
- It writes no save and sends no analytics or ads, and shows no dev overlay (FPS meter, cheats).
- It makes the game's normal sounds, and needs no tap to start them when the browser allows autoplay.
- Pace lives in the game's config, the plan in its pure core (S-0001).

**Level catalog**
- `/replay-catalog.json`, built from the game's own level data at build time, so it can't drift from the levels.
- One entry per level: `id`, `name`, `pack`, `timed`, a size measure the game defines (Vine Trail: fruit, tiles, walls), `replayMs` (the solve's length at replay pace, without the start delay), and the dates in the next 30 days on which the level is a daily source.
- It lists facts, never solutions. Any new field is additive (S-0003's rule, applied to this file).

**Look version**
- `look`, an integer in the game's existing `/version.json`, next to its commit.
- The game raises it in the same commit as any change a viewer would see in a recorded solve: UI, art, theme colours, animation, sound or rules. Copy-only fixes, performance, analytics and back-end changes leave it alone.
- The social pipeline records each clip's `look` and re-records unposted clips when it rises (brainzap-social ADR-0006).

**Viewport**
- The game lays out correctly in a phone-shaped browser at 540 × 810 CSS pixels and 2× density, with touch and mobile flags on. That is how the cloud recorder emulates a phone. S-0007's fluid layout already covers it, so this needs no new work, only a check.

## Alternatives considered
- **Record on a real phone (Vine Trail's first path):** needs a person's PC and phone for every library batch. The social pipeline moved to a cloud browser (brainzap-social ADR-0006).
- **The pipeline reads each game's source for level data:** ties the pipeline to every game's code layout, and needs access to every game repo.
- **Use the commit as the look version:** almost every commit would make a week of unposted clips stale.
- **A per-game recording script instead of one contract:** each new game would need new pipeline code before it could post.

## Consequences
- A new game can join the daily social batch by adding a game profile in brainzap-social, with no new recording code.
- Each game carries a little dev-only code, and the duty to raise `look`. Forgetting it means clips with the old look get posted, and the reviewers may or may not catch it.
- Vine Trail already has replay mode. It still needs the catalog, the `look` field and the autoplay check, which is a vine-trail ticket that brainzap-social's M5 waits on.
- Games without stored solutions (non-puzzle games) need a different replay source. Revisit when the first such game exists.
