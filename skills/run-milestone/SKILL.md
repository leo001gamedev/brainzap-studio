---
name: run-milestone
description: Take an approved BrainZap plan to an open pull request without Leo starting each step - write the spec, then build, review, commit and push every Mn.x task, each in a fresh Claude or Codex session. Use as soon as Leo approves a grilling result, or when Leo says to run, continue or resume a milestone. Also holds the rules for one unattended task and the list of reasons to stop and ask Leo.
---

# Run a milestone

Leo approves the plan at the start and merges the pull request at the end. Everything between runs without Leo, unless a stop reason below applies.

## Start it

1. If the milestone has no spec issue, follow `start-milestone`. Leo's approval of the grilling result is the go-ahead, so don't ask again.
2. Commit or set aside every local change. The runner needs a clean working tree on the milestone branch.
3. From the project's root, run the script in this skill's folder in the background:

   ```bash
   node <this skill's folder>/scripts/run.mjs <spec issue number> [claude|codex]
   ```

   The second argument is the Writer, `claude` by default. Add `--one` to run a single task.
4. When it exits, report to Leo. If it finished, give the pull request link. If it stopped, give the task, the reason and your recommended answer. After Leo answers, record the answer in the spec issue and run the same command again. It continues from the first open task.

Each task gets a new session, which does what `/clear` does between tasks. The next session knows only what is in the spec issue, the repo and its Git history.

## One task

The runner sends each new session here. Nobody is watching it, so never wait for an answer.

1. Read the spec issue, the project's assumptions log (its NOTES file), the ADRs for the area and the last few commits.
2. Build only the named task. Use the `tdd` skill where the spec names a place to test.
3. Run the project's checks and fix what fails.
4. Get the review. If the project has a command that sends work to the other agent, use it. Otherwise use the `code-review` skill. Fix the findings and review again.
5. Follow `finish-task` from its step 3, without a second review. Tick the task in the spec issue only after its commit is pushed.
6. Write down anything a later task needs: assumptions in the project's assumptions log, decisions in an ADR. Anything left only in the chat is lost.

## Stop and ask Leo

Stop only when the task would:

1. contradict an Accepted ADR or something Leo approved in grilling;
2. break something already published, such as printed links, saved data or a public format;
3. delete data, cost money, or need a login or secret;
4. go past three failed reviews of the same page or file;
5. need the real world, such as a test with a child, a print check or a store upload.

To stop, leave the task unticked, comment on the spec issue with the question and your recommended answer, and end the session. For anything else, take the simplest option, add it to the assumptions log and continue. Never merge or deploy.
