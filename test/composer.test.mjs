import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const assets = fileURLToPath(new URL('./composer/', import.meta.url));
const cases = [
  ['01-store-returns', ['dialogue-branching', 'checklist'], 'Correct the old till limits.'],
  ['02-incident-reviews', ['self-check', 'worked-example']],
  ['03-heat-and-temperature', ['knowledge-check', 'self-check', 'written-task']],
  ['04-phone-privacy-refresher', ['check-first', 'scenario', 'final-check'], 'Make the consent field easy to find.'],
  ['05-scam-texts', ['dont-know', 'retrieval-sheet', 'knowledge-check'], 'Provide a library drop-in hour.'],
];

test('composer prefers another family and still runs a labelled fresh-context review on single-family hosts', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /fidelity reviewer also judges alignment/);
  assert.match(skill, /fresh-context reviewer from a different model family than the writer/);
  assert.match(skill, /no other model family is available, run a fresh-context reviewer from the same family/);
  assert.match(skill, /different model if one is available/);
  assert.match(skill, /single label "Draft"[^\n]*outline\.md[^\n]*report[^\n]*blocking reason or reasons/);
  assert.match(skill, /independent review still needed because only a same-family reviewer was available/);
  assert.doesNotMatch(skill, /label(?:led)?[^\n]*"(?:same-family review|not independently reviewed)"/);
});

test('composer feedback and fidelity rules accept sourced neighbouring cases', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  const writing = skill.split('## 7. Hand off the writing')[1].split('## 8.')[0];
  assert.match(writing, /Feedback adds no claim that the course or the brief's sources don't support/);
  assert.match(writing, /neighbouring-case explanation[^\n]*claim and conditions in the brief's sources/);
  assert.match(writing, /teaching added to support feedback must itself be supported by those sources/);
  assert.match(writing, /Otherwise add teaching supported by those sources first, or drop the option/);
  const fidelity = skill.split('1. Fidelity.')[1].split('2. Run')[0];
  assert.match(fidelity, /checks support[^\n]*course or the brief's sources/);
  assert.match(fidelity, /every teaching page added to support feedback directly against the brief's sources/);
  assert.match(fidelity, /unsourced teaching or a wrong condition goes back to the writer/);
  assert.doesNotMatch(skill, /adds no new claims|each claim the teaching doesn't support/);
});

test('French banks remain unverified while all available checks finish before asking the person', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  const attack = skill.split('2. Write every keyed')[1].split('3. Sort facts')[0];
  assert.match(attack, /masked gate covers English only/);
  assert.match(attack, /including French[^\n]*plain choices-only and cover-the-options probes, the key check and the explanations probe/);
  assert.match(attack, /masked gate as "not applicable"/);
  assert.match(attack, /bank unverified[^\n]*blocking reason/);
  assert.match(attack, /Continue through steps 7\.3 to 9[^\n]*fidelity review[^\n]*alignment check[^\n]*report[^\n]*unattended/);
  assert.match(attack, /Ask the person[^\n]*at the end in step 9/);
  assert.doesNotMatch(attack, /In an unattended run, stop/);
});

test('composer declares polls to assessment-writing and defers a tooling-limited bank to step 9', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  const attack = skill.split('2. Write every keyed')[1].split('3. Sort facts')[0];
  assert.match(attack, /list each deliberate poll in the course by ref: its hand-in checklist declares them/);
  const tooling = attack.split(/\r?\n\s*\r?\n/).find(paragraph => paragraph.includes('`"tooling"`'));
  assert.ok(tooling, 'Say what a tooling-limited gate means for the course');
  assert.match(tooling, /check pass 1's rewrites first/);
  assert.match(tooling, /unverified because of the tooling limit, add it as a blocking reason under Draft, continue through steps 7\.3 to 9, and ask the person at the end in step 9/);
});

test('composer routing and export order preserve the owning skills and draft gates', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  const description = skill.match(/^description: (.*)$/m)[1];
  assert.doesNotMatch(description, /new course, module or lesson/);
  assert.match(skill, /For a lesson added to an existing outline, use prax-format directly/);
  assert.match(skill, /Agree on French register/);
  assert.match(skill, /When the choice is `tu`, tell the person[^\n]*mismatch[^\n]*Questions/);
  assert.match(skill, /course includes French and the register or regional variety is unstated/);
  assert.match(skill, /steps 1 to 6 of its build list; export comes in step 8/);
  const patterns = readFileSync(new URL('../skills/composer/patterns.md', import.meta.url), 'utf8');
  assert.match(patterns.split('### dont-know')[1].split('### knowledge-check')[0], /don't choose `dont-know`, set `dontKnow=false` on practice choices/);
  const template = readFileSync(new URL('../skills/composer/outline-template.md', import.meta.url), 'utf8');
  assert.doesNotMatch(template, /nightly check/);
});

test('drafts receive a temporary accessibility-check export with retained findings and no shipped artifact', () => {
  const skill = readFileSync(new URL('../skills/composer/SKILL.md', import.meta.url), 'utf8');
  const checking = skill.split('3. Export every course')[1].split('4. Fix through')[0];
  assert.ok(checking);
  assert.match(checking, /including a draft[^\n]*fresh temporary folder[^\n]*solely for checking/);
  assert.match(checking, /Run praxity-check on that export/);
  assert.match(checking, /save its findings outside the temporary folder[^\n]*results in the report/);
  assert.match(checking, /delete the temporary export[^\n]*never ship it/);
  assert.match(checking, /deliverable exports only after all blocking reasons are cleared/);
  const template = readFileSync(new URL('../skills/composer/outline-template.md', import.meta.url), 'utf8');
  assert.match(template, /## Status\nDraft\. Blocking reasons:/);
});

test('composer fixtures cover all six briefs', () => {
  const ids = [...cases.map(([id]) => id), '06-water-shutoff-notice'];
  assert.deepEqual(readdirSync(join(assets, 'fixtures')).sort(), ids);
  for (const id of ids) assert.ok(readFileSync(join(assets, 'fixtures', id, 'brief.md'), 'utf8').trim());
});

for (const [id, patterns, fix] of cases) test(`composer selection CLI checks ${id} against expected.md`, t => {
  const directory = mkdtempSync(join(tmpdir(), 'rubato-composer-'));
  t.after(() => rmSync(directory, { recursive: true }));
  const outline = join(directory, 'outline.md');
  const selection = {
    form: 'course',
    barriers: [
      { id: 'b1', category: 'knowledge' },
      ...(fix ? [{ id: 'environment', category: 'environment' }] : []),
    ],
    patterns: patterns.map(pattern => ({ pattern, barriers: [pattern === 'written-task' || pattern === 'final-check' ? 'record' : 'b1'] })),
    outsideCourse: fix ? [{ barrier: 'environment', fix }] : [],
  };
  const run = value => {
    writeFileSync(outline, '# Selection\n\n```json\n' + JSON.stringify(value) + '\n```\n');
    const result = spawnSync(process.execPath, [join(assets, 'score-selection.mjs'), outline, join(assets, 'fixtures', id, 'expected.md')], { encoding: 'utf8', timeout: 10_000 });
    assert.ifError(result.error);
    assert.equal(result.stderr, '');
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  const passing = run(selection);
  assert.equal(passing.status, 0);
  assert.equal(passing.pass, true);
  assert.deepEqual(passing.chosen, patterns);

  const jobAidOnly = run({ ...selection, form: 'job-aid' });
  assert.equal(jobAidOnly.status, 1);
  assert.equal(jobAidOnly.wrongForm, true);

  const missing = run({ ...selection, patterns: [] });
  assert.equal(missing.status, 1);
  assert.equal(missing.pass, false);
  assert.ok(missing.missingRequired.length);

  const forbidden = run({ ...selection, patterns: [...selection.patterns, { pattern: 'test-out', barriers: ['b1'] }] });
  assert.equal(forbidden.status, 1);
  assert.deepEqual(forbidden.forbidden, ['test-out']);

  const outside = run({ ...selection, patterns: [...selection.patterns, { pattern: 'unknown-pattern', barriers: ['b1'] }] });
  assert.equal(outside.status, 1);
  assert.deepEqual(outside.outsideEnvelope, ['unknown-pattern']);

  const untraced = run({ ...selection, patterns: selection.patterns.map(p => ({ ...p, barriers: [] })) });
  assert.equal(untraced.status, 1);
  assert.deepEqual(untraced.untracedPatterns, patterns);

  const dangling = run({ ...selection, patterns: selection.patterns.map(p => ({ ...p, barriers: ['b1', 'does-not-exist'] })) });
  assert.equal(dangling.status, 1, 'Every reference must resolve, even alongside a valid reference');
  assert.deepEqual(dangling.untracedPatterns, patterns);

  const undeclared = run({ ...selection, barriers: [] });
  assert.equal(undeclared.status, 1, 'A nonempty reference list needs declared barriers');

  const invalidRecord = run({ ...selection, patterns: selection.patterns.map(p => ({ ...p, barriers: ['record'] })) });
  assert.equal(invalidRecord.status, 1, 'Only final-check and written-task may use record');
  assert.deepEqual(invalidRecord.untracedPatterns, patterns.filter(pattern => !['final-check', 'written-task'].includes(pattern)));

  for (const outsideCourse of [
    [{ barrier: 'does-not-exist', fix: 'Correct the display.' }],
    [{ barrier: 'b1', fix: 'Correct the display.' }],
  ]) {
    const invalidFix = run({ ...selection, outsideCourse });
    assert.equal(invalidFix.status, 1, 'A fix must reference a declared environment barrier');
    assert.equal(invalidFix.environmentFlagged, 0);
  }

  if (fix) {
    const absentFix = run({ ...selection, outsideCourse: [] });
    assert.equal(absentFix.status, 1);
    assert.equal(absentFix.environmentFlagged, 0);

    for (const empty of ['', '  \t ']) {
      const emptyFix = run({ ...selection, outsideCourse: [{ barrier: 'environment', fix: empty }] });
      assert.equal(emptyFix.status, 1, 'An environment fix must contain text');
      assert.equal(emptyFix.environmentFlagged, 0);
      const extraEmptyFix = run({ ...selection, outsideCourse: [...selection.outsideCourse, { barrier: 'environment', fix: empty }] });
      assert.equal(extraEmptyFix.status, 1, 'A valid fix must not hide an empty one');
    }
  }
});

test('composer selection CLI lets a counter card cover the forgotten store limits', t => {
  const directory = mkdtempSync(join(tmpdir(), 'rubato-composer-'));
  t.after(() => rmSync(directory, { recursive: true }));
  const outline = join(directory, 'outline.md');
  const run = jobAids => {
    writeFileSync(outline, '```json\n' + JSON.stringify({
      form: 'course',
      barriers: [{ id: 'b1', category: 'knowledge' }, { id: 'b2', category: 'skill' }, { id: 'b3', category: 'environment' }],
      jobAids,
      patterns: [{ pattern: 'scenario', barriers: ['b2'] }],
      outsideCourse: [{ barrier: 'b3', fix: 'Correct the old till limits.' }],
    }) + '\n```\n');
    return spawnSync(process.execPath, [join(assets, 'score-selection.mjs'), outline, join(assets, 'fixtures', '01-store-returns', 'expected.md')], { encoding: 'utf8', timeout: 10_000 }).status;
  };
  assert.equal(run([{ barrier: 'b1', aid: 'A counter card with the three limits.' }]), 0);
  assert.equal(run([]), 1);
});

test('composer selection CLI accepts a job aid and refuses a course when looking the steps up is enough', t => {
  const directory = mkdtempSync(join(tmpdir(), 'rubato-composer-'));
  t.after(() => rmSync(directory, { recursive: true }));
  const outline = join(directory, 'outline.md');
  const run = value => {
    writeFileSync(outline, '```json\n' + JSON.stringify(value) + '\n```\n');
    const result = spawnSync(process.execPath, [join(assets, 'score-selection.mjs'), outline, join(assets, 'fixtures', '06-water-shutoff-notice', 'expected.md')], { encoding: 'utf8', timeout: 10_000 });
    assert.equal(result.stderr, '');
    return { status: result.status, ...JSON.parse(result.stdout) };
  };
  const selection = {
    form: 'job-aid',
    barriers: [{ id: 'b1', category: 'knowledge' }, { id: 'b2', category: 'environment' }],
    jobAids: [{ barrier: 'b1', aid: 'A numbered procedure at the desk.' }],
    patterns: [],
  };
  assert.equal(run(selection).status, 0);
  assert.equal(run({ ...selection, form: 'course' }).wrongForm, true);
  assert.equal(run({ ...selection, form: undefined }).wrongForm, true);
  assert.equal(run({ ...selection, jobAids: [] }).wrongForm, true);
  for (const entry of [{ barrier: 'b2', aid: 'A card.' }, { barrier: 'missing', aid: 'A card.' }, { barrier: 'b1', aid: ' ' }]) {
    const invalid = run({ ...selection, jobAids: [entry] });
    assert.equal(invalid.status, 1);
    assert.equal(invalid.invalidJobAids.length, 1);
  }
});
