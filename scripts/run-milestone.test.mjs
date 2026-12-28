// Runs the real script and real Git against stand-ins for gh, claude and codex.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const RUNNER = join(import.meta.dirname, '..', 'skills', 'run-milestone', 'scripts', 'run.mjs');

const STUB = `
import { execSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const name = process.argv[2];
const dir = process.env.STUB_DIR, issue = dir + '/issue.md';
{
    const prompt = readFileSync(0, 'utf8'), id = prompt.match(/M\\d+\\.\\d+/)[0], mode = process.env.MODE;
    appendFileSync(dir + '/calls.txt', name + ' ' + id + (prompt.includes('last task') ? ' last' : '') + '\\n');
    if (mode === 'crash') process.exit(3);
    if (mode !== 'no-commit') {
        writeFileSync(id + '.txt', id);
        if (mode !== 'dirty') execSync('git add . && git commit -qm x');
        else execSync('git commit -qm x --allow-empty');
        if (mode !== 'no-push') execSync('git push -q origin HEAD');
    }
    if (mode !== 'question') writeFileSync(issue, readFileSync(issue, 'utf8').replace('[ ] ' + id, '[x] ' + id));
}`;

// The runner starts gh without a shell, so on Windows its stand-in must be an .exe: a copy of Node that loads this file first.
const GH_STUB = `
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
if (/^gh(\\.exe)?$/i.test(basename(process.execPath))) {
    console.log(process.argv.join(' ').includes('--json url') ? 'https://example.com/pr/1' : readFileSync(process.env.STUB_DIR + '/issue.md', 'utf8'));
    process.exit(0);
}`;
const bin = mkdtempSync(join(tmpdir(), 'run-milestone-bin-'));
copyFileSync(process.execPath, join(bin, process.platform === 'win32' ? 'gh.exe' : 'gh'));
writeFileSync(join(bin, 'gh-stub.mjs'), GH_STUB);
writeFileSync(join(bin, 'stub.mjs'), STUB);
for (const name of ['claude', 'codex']) {
    writeFileSync(join(bin, `${name}.cmd`), `@node "%~dp0stub.mjs" ${name} %*\r\n`);
    writeFileSync(join(bin, name), `#!/bin/sh\nexec node "$(dirname "$0")/stub.mjs" ${name} "$@"\n`);
    chmodSync(join(bin, name), 0o755);
}
after(() => rmSync(bin, { recursive: true, force: true }));

function run(issue, { args = [], mode = '', branch = '6-m3-x', dirty = false } = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'run-milestone-'));
    const repo = join(dir, 'repo');
    mkdirSync(repo);
    writeFileSync(join(dir, 'issue.md'), issue);
    writeFileSync(join(dir, 'calls.txt'), '');
    const git = (...a) => assert.equal(spawnSync('git', a, { cwd: repo }).status, 0, a.join(' '));
    git('init', '-q', '-b', branch);
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.com');
    git('commit', '-q', '--allow-empty', '-m', 'init');
    git('init', '-q', '--bare', join(dir, 'origin.git'));
    git('remote', 'add', 'origin', join(dir, 'origin.git'));
    if (dirty) writeFileSync(join(repo, 'mine.txt'), 'mine');

    // Windows names it Path; two spellings in one environment would clash.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH'));
    const result = spawnSync(process.execPath, [RUNNER, '6', ...args], {
        cwd: repo,
        encoding: 'utf8',
        env: { ...env, PATH: bin + delimiter + process.env.PATH, STUB_DIR: dir, MODE: mode, NODE_OPTIONS: `--import ${pathToFileURL(join(bin, 'gh-stub.mjs'))}` },
    });
    return { ...result, calls: readFileSync(join(dir, 'calls.txt'), 'utf8').split('\n').filter(Boolean) };
}

const PLAN = '- [x] M3.1 Set up.\r\n- [ ] M3.2 Second (after M3.3).\r\n- [ ] M3.3 Third (after M3.1).\r\n';

test('runs open tasks in blocker order, one session each, then links the pull request', () => {
    const r = run(PLAN);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.calls, ['claude M3.3', 'claude M3.2 last']);
    assert.match(r.stdout, /DONE.*example\.com\/pr\/1/);
});

test('uses Codex when asked, and --one stops after one task', () => {
    const r = run(PLAN, { args: ['codex', '--one'] });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.calls, ['codex M3.3']);
});

for (const [mode, reason] of [
    ['question', /M3\.3 is not ticked/],
    ['crash', /claude failed on M3\.3/],
    ['no-commit', /has no commit/],
    ['no-push', /is not pushed/],
    ['dirty', /left uncommitted changes/],
]) {
    test(`stops after a task that ends in: ${mode}`, () => {
        const r = run(PLAN, { mode });
        assert.equal(r.status, 1);
        assert.match(r.stderr, reason);
        assert.equal(r.calls.length, 1);
    });
}

for (const [name, issue, options, reason] of [
    ['a dirty working tree', PLAN, { dirty: true }, /uncommitted changes/],
    ['the wrong branch', PLAN, { branch: 'develop' }, /not the milestone branch/],
    ['an unknown agent', PLAN, { args: ['gemini'] }, /usage/],
    ['no checklist', 'Just text', {}, /no Mn\.x checklist/],
    ['tasks that wait for each other', '- [ ] M3.1 A (after M3.2).\n- [ ] M3.2 B (after M3.1).\n', {}, /waits for another/],
]) {
    test(`starts no agent with ${name}`, () => {
        const r = run(issue, options);
        assert.equal(r.status, 1);
        assert.match(r.stderr, reason);
        assert.deepEqual(r.calls, []);
    });
}
