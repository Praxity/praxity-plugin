import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { installation, archive, posix, quote, shell } from './installer-fixture.mjs';

const passed = result => assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

test('an upgrade refreshes installed host skills and leaves user skills and other hosts alone', t => {
  const setup = installation(t);
  passed(setup.install());
  assert.equal(existsSync(join(setup.home, '.claude')), false);
  assert.equal(existsSync(join(setup.home, '.praxity/toolkit-skills.json')), false);
  passed(shell(`${quote(posix(join(setup.home, '.praxity/bin/praxity')))} skills install --host claude --scope user`, { env: setup.env }));
  const skills = join(setup.home, '.claude/skills'), userSkill = join(skills, 'my-notes/SKILL.md');
  mkdirSync(dirname(userSkill)); writeFileSync(userSkill, 'USER SKILL');
  assert.equal(existsSync(join(skills, 'fixture-check')), false);
  const tool = setup.pack.tools.find(tool => tool.id === 'check'), payload = join(setup.root, 'fake check');
  for (const [file, bytes] of [[tool.entry, 'console.log("check");\n'], [tool.notices, 'Tool legal fixture\n'],
    [join(tool.skillPath, 'SKILL.md'), '---\nname: fixture-check\ndescription: Convert a course.\n---\nTool-owned skill.\n']]) {
    mkdirSync(dirname(join(payload, file)), { recursive: true }); writeFileSync(join(payload, file), bytes);
  }
  tool.archives['darwin-arm64'] = archive(payload, join(setup.root, 'check archive.tar.gz'));
  setup.pack.version = '0.2.0'; setup.save();
  const upgrade = setup.install(); passed(upgrade);
  assert.match(upgrade.stdout, /Refreshed claude skills at user scope/);
  assert.ok(existsSync(join(skills, 'fixture-check/SKILL.md')));
  assert.equal(readFileSync(userSkill, 'utf8'), 'USER SKILL');
  assert.equal(existsSync(join(setup.home, '.agents')), false);
});

test('an upgrade refreshes changed tool skills for both recorded adapters', t => {
  const setup = installation(t);
  passed(setup.install());
  for (const host of ['t3', 'codex']) {
    passed(shell(`${quote(posix(join(setup.home, '.praxity/bin/praxity')))} skills install --host ${host} --scope user`, { env: setup.env }));
  }
  const payload = join(setup.root, 'fake studio');
  const tool = setup.pack.tools.find(tool => tool.id === 'studio');
  const updated = '---\nname: prax-format\ndescription: Write a course.\n---\nUpdated tool-owned skill.\n';
  writeFileSync(join(payload, tool.skillPath, 'SKILL.md'), updated);
  tool.archives['darwin-arm64'] = archive(payload, join(setup.root, 'studio upgrade.tar.gz'));
  setup.pack.version = '0.2.0'; setup.save();
  passed(setup.install());
  for (const folder of ['.claude/skills', '.agents/skills']) {
    assert.equal(readFileSync(join(setup.home, folder, 'prax-format/SKILL.md'), 'utf8'), updated);
  }
  assert.deepEqual(JSON.parse(readFileSync(join(setup.home, '.praxity/toolkit-skills.json'))).hosts, ['claude', 'codex']);
});

test('an upgrade drops an earlier Import and its managed skill, and rollback restores the old pack', t => {
  const setup = installation(t, { tools: ['studio', 'import'], legacyImport: true });
  passed(setup.install());
  const praxity = args => shell(`${quote(posix(join(setup.home, '.praxity/bin/praxity')))} ${args}`, { env: setup.env });
  passed(praxity('skills install --host claude --scope user'));
  const skill = join(setup.home, '.claude/skills/fixture-import/SKILL.md');
  const original = readFileSync(skill, 'utf8');
  setup.pack.tools = setup.pack.tools.filter(tool => tool.id !== 'import');
  setup.pack.version = '0.2.0'; setup.save();
  passed(setup.install());
  assert.equal(JSON.parse(praxity('version').stdout).tools.some(tool => tool.id === 'import'), false);
  assert.equal(existsSync(skill), false);
  assert.equal(praxity('import old-course.zip').stderr, "Import isn't included in this release.\n");
  passed(praxity('rollback'));
  assert.equal(JSON.parse(praxity('version').stdout).pack, '0.1.0');
  passed(praxity('skills refresh --scope user'));
  assert.equal(readFileSync(skill, 'utf8'), original);
});

test('a reinstall backs up edited skill folders before replacing them', t => {
  const setup = installation(t);
  passed(setup.install());
  passed(shell(`${quote(posix(join(setup.home, '.praxity/bin/praxity')))} skills install --host claude --scope user`, { env: setup.env }));
  const folder = join(setup.home, '.claude/skills/prax-format');
  writeFileSync(join(folder, 'SKILL.md'), 'MY EDITS');
  writeFileSync(join(folder, 'extra.txt'), 'STALE FILE');
  const result = setup.install(); passed(result);
  const backup = result.stdout.match(/Backed up prax-format to ([^\r\n]+)/)?.[1];
  assert.ok(backup);
  assert.equal(readFileSync(join(backup, 'SKILL.md'), 'utf8'), 'MY EDITS');
  assert.equal(readFileSync(join(backup, 'extra.txt'), 'utf8'), 'STALE FILE');
  assert.equal(readFileSync(join(folder, 'SKILL.md'), 'utf8'), '---\nname: prax-format\ndescription: Write a course.\n---\nTool-owned skill.\n');
  assert.equal(existsSync(join(folder, 'extra.txt')), false);
});

test('an upgrade with an unreadable skills record keeps the new pack and does not claim the install failed', t => {
  const setup = installation(t);
  passed(setup.install());
  writeFileSync(join(setup.home, '.praxity/toolkit-skills.json'), '{"owner":"rubato","schemaVersion":2,"hosts":{},"files":[]}\n');
  setup.pack.version = '0.2.0'; setup.save();
  const upgrade = setup.install();
  assert.equal(upgrade.status, 1, `${upgrade.stdout}\n${upgrade.stderr}`);
  assert.equal(readFileSync(join(setup.home, '.praxity/toolkit/active'), 'utf8').split('\n')[0], '0.2.0');
  assert.match(upgrade.stderr, /Host skills were not refreshed; the pack is active/);
  assert.doesNotMatch(upgrade.stderr, /Install did not finish/);
});
