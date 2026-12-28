#!/usr/bin/env node
// Run a milestone's open tasks one by one, each in a fresh agent session.
// Usage: node run-milestone.mjs <spec issue number> [claude|codex] [--one]
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// npm installs CLIs as .cmd files on Windows, which only start through a shell. Keep these commands fixed text; the prompt goes in through stdin.
const AGENTS = {
    claude: (options) => spawnSync('claude -p --permission-mode auto --permission-prompts none', { ...options, shell: true }),
    codex: (options) => spawnSync('codex exec --approve-for-me -', { ...options, shell: true }),
};
const SKILL = join(import.meta.dirname, '..', 'skills', 'run-milestone', 'SKILL.md');

function stop(reason) {
    console.error(`STOPPED: ${reason}`);
    process.exit(1);
}

function output(name, run) {
    if (run.status !== 0) stop(`${name} failed: ${(run.stderr || run.error?.message || '').trim()}`);
    return run.stdout.trim();
}
const git = (...args) => output(`git ${args[0]}`, spawnSync('git', args, { encoding: 'utf8' }));
const gh = (...args) => output(`gh ${args[0]}`, spawnSync('gh', args, { encoding: 'utf8' }));

function readTasks(issue) {
    const body = gh('issue', 'view', issue, '--json', 'body', '-q', '.body');
    const tasks = [...body.matchAll(/^- \[([ xX])\] (M\d+\.\d+)\b(.*)$/gm)].map(([, mark, id, text]) => ({
        id,
        done: mark !== ' ',
        after: text.match(/\(after ([^)]*)\)/)?.[1].match(/M\d+\.\d+/g) ?? [],
    }));
    if (!tasks.length) stop(`issue #${issue} has no Mn.x checklist`);
    return tasks;
}

const args = process.argv.slice(2);
const one = args.includes('--one');
const [issue, agent = 'claude'] = args.filter((a) => a !== '--one');
if (!/^\d+$/.test(issue ?? '') || !Object.hasOwn(AGENTS, agent)) stop('usage: run-milestone.mjs <spec issue number> [claude|codex] [--one]');

const branch = git('branch', '--show-current');
if (!branch.startsWith(`${issue}-m`)) stop(`on "${branch}", not the milestone branch for issue #${issue}`);

for (;;) {
    const tasks = readTasks(issue);
    const open = tasks.filter((t) => !t.done);
    if (!open.length) {
        console.log(`DONE: every task is ticked. Pull request: ${gh('pr', 'view', '--json', 'url', '-q', '.url')}`);
        break;
    }
    const isDone = (id) => tasks.some((t) => t.id === id && t.done);
    const task = open.find((t) => t.after.every(isDone));
    if (!task) stop(`every open task waits for another: ${open.map((t) => t.id).join(', ')}`);
    if (git('status', '--porcelain')) stop('the working tree has uncommitted changes');

    const before = git('rev-parse', 'HEAD');
    const last = open.length === 1 ? ' It is the last task, so finish by opening the pull request.' : '';
    console.log(`\n=== ${task.id} with ${agent}`);
    const input = `Do task ${task.id} of issue #${issue} in this repo, and no other task.${last} First read ${SKILL} and follow its "One task" and "Stop and ask the owner" sections. The other studio skills are in the folders beside it.`;
    // shortcut: no time limit, so a hung agent waits for the owner; add one if that ever happens.
    const run = AGENTS[agent]({ input, stdio: ['pipe', 'inherit', 'inherit'] });

    // Check the result instead of trusting the agent's own report.
    if (run.status !== 0) stop(`${agent} failed on ${task.id} (${run.error?.message ?? `exit ${run.status}`})`);
    if (!readTasks(issue).find((t) => t.id === task.id)?.done) stop(`${task.id} is not ticked. Read the agent's message above and the comments on issue #${issue}`);
    if (git('branch', '--show-current') !== branch) stop(`${agent} left the milestone branch`);
    if (git('status', '--porcelain')) stop(`${task.id} left uncommitted changes`);
    if (git('rev-parse', 'HEAD') === before) stop(`${task.id} is ticked but has no commit`);
    if (git('ls-remote', 'origin', `refs/heads/${branch}`).split('\t')[0] !== git('rev-parse', 'HEAD')) stop(`${task.id} is not pushed`);
    if (one) break;
}
