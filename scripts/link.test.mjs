// Runs the real link.ps1 against a temporary home folder. Windows only, like the script.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { after, test } from 'node:test';

const REPO = join(import.meta.dirname, '..');
const SKILLS = readdirSync(join(REPO, 'skills'));
const RULES = `${REPO.replaceAll('\\', '/')}/skills/brainzap-rules/SKILL.md`;
const SKILLS_PATH = `${REPO.replaceAll('\\', '/')}/skills`;
const options = { skip: process.platform !== 'win32' };
const homes = [];
after(() => homes.forEach((home) => rmSync(home, { recursive: true, force: true })));

function newHome(files = {}) {
    const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'link-')));
    homes.push(home);
    for (const folder of ['.claude', '.codex', '.gemini']) mkdirSync(join(home, folder));
    for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(home, name)), { recursive: true });
        writeFileSync(join(home, name), text);
    }
    return home;
}

function link(home) {
    const { root } = parse(home);
    const env = { ...process.env, USERPROFILE: home, HOMEDRIVE: root.slice(0, 2), HOMEPATH: home.slice(2) };
    const run = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(REPO, 'link.ps1')], { encoding: 'utf8', env });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
}
const read = (home, name) => readFileSync(join(home, name), 'utf8');

test('sets up Claude, Codex and Antigravity, and a second run changes nothing', options, () => {
    const home = newHome();
    link(home);
    const files = ['.claude/CLAUDE.md', '.codex/AGENTS.md', '.gemini/AGENTS.md', '.gemini/config/skills.json'];
    const first = files.map((f) => read(home, f));
    assert.match(first[0], /^@.*\/CLAUDE\.md\n$/);
    assert.ok(first[1].includes(RULES) && first[2].includes(RULES));
    assert.deepEqual(JSON.parse(first[3]), { entries: [{ path: SKILLS_PATH }] });
    for (const name of SKILLS) assert.equal(realpathSync.native(join(home, '.agents/skills', name)), join(REPO, 'skills', name));

    assert.doesNotMatch(link(home), /added|removed/);
    assert.deepEqual(files.map((f) => read(home, f)), first);
});

test('keeps existing instructions, and replaces the import Codex cannot follow', options, () => {
    const home = newHome({ '.codex/AGENTS.md': `Mine: café\n@${REPO.replaceAll('\\', '/')}/AGENTS.md`, '.gemini/AGENTS.md': 'Mine too' });
    link(home);
    assert.match(read(home, '.codex/AGENTS.md'), /^Mine: café\nBefore starting/);
    assert.match(read(home, '.gemini/AGENTS.md'), /^Mine too\nBefore starting/);
});

test("keeps the rest of Antigravity's skill list", options, () => {
    const mine = { entries: [{ path: '~/mine', exclude: ['a'] }], exclude: ['old'] };
    const home = newHome({ '.gemini/config/skills.json': JSON.stringify(mine) });
    link(home);
    assert.deepEqual(JSON.parse(read(home, '.gemini/config/skills.json')), { entries: [...mine.entries, { path: SKILLS_PATH }], exclude: ['old'] });
});

test('does not change the bytes of existing text', options, () => {
    const mine = Buffer.from('Mine: caf\xe9\r\nsecond\r\n', 'latin1'); // ANSI, as PowerShell 5.1 can write it
    const home = newHome({ '.codex/AGENTS.md': mine });
    link(home);
    assert.deepEqual(readFileSync(join(home, '.codex/AGENTS.md')).subarray(0, mine.length), mine);
});

test('works with an empty Antigravity skill list', options, () => {
    const home = newHome({ '.gemini/config/skills.json': '' });
    link(home);
    assert.deepEqual(JSON.parse(read(home, '.gemini/config/skills.json')).entries, [{ path: SKILLS_PATH }]);
});

test('repairs everything after the clone has moved', options, () => {
    const old = 'C:/gone/brainzap-studio';
    const rules = `Before starting any work, read \`${old}/skills/brainzap-rules/SKILL.md\` and follow it. These are the studio rules for every project.\n`;
    const home = newHome({
        '.claude/CLAUDE.md': `@${old}/CLAUDE.md\nMine\n`,
        '.codex/AGENTS.md': rules,
        '.gemini/AGENTS.md': rules,
        '.gemini/config/skills.json': JSON.stringify({ entries: [{ path: `${old}/skills` }] }),
        '.agents/skills/keep/SKILL.md': 'x',
    });
    symlinkSync('C:\\gone\\brainzap-studio\\skills\\finish-task', join(home, '.agents/skills/finish-task'), 'junction');
    link(home);
    for (const f of ['.claude/CLAUDE.md', '.codex/AGENTS.md', '.gemini/AGENTS.md', '.gemini/config/skills.json']) assert.ok(!read(home, f).includes(old), f);
    assert.match(read(home, '.claude/CLAUDE.md'), /^Mine$/m);
    assert.equal(realpathSync.native(join(home, '.agents/skills/finish-task')), join(REPO, 'skills', 'finish-task'));
});

test('skips a tool that is not installed', options, () => {
    const home = newHome();
    rmSync(join(home, '.gemini'), { recursive: true });
    link(home);
    assert.ok(!existsSync(join(home, '.gemini')));
});

test('removes links to deleted studio skills and leaves everything else alone', options, () => {
    const home = newHome({ '.agents/skills/finish-task/SKILL.md': 'my own copy', 'other/SKILL.md': 'x' });
    const skills = join(home, '.agents/skills');
    symlinkSync(join(REPO, 'skills', 'deleted-skill'), join(skills, 'deleted-skill'), 'junction');
    symlinkSync(join(home, 'other'), join(skills, 'other'), 'junction');
    const output = link(home);
    assert.ok(!readdirSync(skills).includes('deleted-skill'));
    assert.equal(read(home, '.agents/skills/other/SKILL.md'), 'x');
    assert.equal(read(home, '.agents/skills/finish-task/SKILL.md'), 'my own copy');
    assert.match(output, /skipped\s+finish-task/);
});
