import { readFileSync } from 'node:fs';

const lastJsonBlock = (path) => {
  const blocks = [...readFileSync(path, 'utf8').matchAll(/```json\s*\n([\s\S]*?)\n```/g)];
  if (!blocks.length) throw new Error(`${path}: no json block`);
  return JSON.parse(blocks.at(-1)[1]);
};

export function score(selection, expected) {
  const chosen = [...new Set(selection.patterns.map((p) => p.pattern))];
  const envelope = new Set([...expected.required.flat(), ...expected.allowed]);
  const barriers = new Map((selection.barriers ?? []).map((barrier) => [barrier.id, barrier]));
  const outsideCourse = selection.outsideCourse ?? [];
  const jobAids = selection.jobAids ?? [];
  const invalidOutsideCourse = outsideCourse.filter((entry) => barriers.get(entry.barrier)?.category !== 'environment'
    || typeof entry.fix !== 'string' || !entry.fix.trim());
  const invalidJobAids = jobAids.filter((entry) => !barriers.has(entry.barrier)
    || barriers.get(entry.barrier).category === 'environment'
    || typeof entry.aid !== 'string' || !entry.aid.trim());
  const result = {
    chosen,
    form: selection.form ?? null,
    wrongForm: !expected.forms.includes(selection.form)
      || (selection.form === 'job-aid' && !jobAids.length),
    invalidJobAids,
    missingRequired: expected.required.filter((group) => !group.some((id) => chosen.includes(id)
      || (id === 'job-aid' && jobAids.length > 0))),
    forbidden: chosen.filter((id) => expected.forbidden.includes(id)),
    outsideEnvelope: chosen.filter((id) => !envelope.has(id) && !expected.forbidden.includes(id)),
    untracedPatterns: selection.patterns.filter((p) => !Array.isArray(p.barriers) || !p.barriers.length
      || p.barriers.some((id) => id === 'record'
        ? !['final-check', 'written-task'].includes(p.pattern) : !barriers.has(id))).map((p) => p.pattern),
    invalidOutsideCourse,
    environmentFlagged: outsideCourse.length - invalidOutsideCourse.length,
  };
  result.pass = !result.wrongForm && !result.invalidJobAids.length && !result.missingRequired.length && !result.forbidden.length && !result.outsideEnvelope.length
    && !result.untracedPatterns.length && !result.invalidOutsideCourse.length
    && (expected.environment.length === 0 || result.environmentFlagged > 0);
  return result;
}

if (process.argv[2] === '--self-test') {
  const expected = { forms: ['course'], required: [['a', 'b'], ['c']], allowed: ['d'], forbidden: ['x'], environment: ['e'] };
  const ok = score({
    form: 'course',
    barriers: [{ id: 'k1', category: 'knowledge' }, { id: 'k2', category: 'skill' }, { id: 'e', category: 'environment' }],
    patterns: [{ pattern: 'b', barriers: ['k1'] }, { pattern: 'c', barriers: ['k2'] }],
    outsideCourse: [{ barrier: 'e', fix: 'Correct the display.' }],
  }, expected);
  const bad = score({ patterns: [{ pattern: 'a', barriers: [] }, { pattern: 'x', barriers: ['k1'] }, { pattern: 'z', barriers: ['k1'] }] }, expected);
  if (!ok.pass || bad.pass || bad.missingRequired.length !== 1 || bad.forbidden[0] !== 'x'
    || bad.outsideEnvelope[0] !== 'z' || bad.untracedPatterns[0] !== 'a') throw new Error('self-test failed');
  console.log('self-test ok');
} else if (process.argv[2]) {
  const result = score(lastJsonBlock(process.argv[2]), lastJsonBlock(process.argv[3]));
  console.log(JSON.stringify(result));
  process.exitCode = result.pass ? 0 : 1;
}
