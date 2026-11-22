import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { parseSeedCredentials } from './auth-principals.ts';
import { LIST_A_FIXTURE_KEYS, resolveListAFixtures } from './list-a-fixtures.ts';

/**
 * The list A seeded values: the process environment wins, then the local
 * fixtures file written by deploy/selfhost/seed/e2e-principals.mjs; only the
 * named non-secret keys are taken from that file.
 */
const file = parseSeedCredentials(
  [
    '# List A seeded values (seed/e2e-principals.mjs). Non-secret ids and names only; never a credential.',
    'E2E_ROSTER_PERIOD=Synthetic Academic Year 2027',
    'E2E_ROSTER_CLASS=Synthetic Grade 7 A',
    'E2E_WITHDRAW_ENROLMENT_ID=5e1f0008-0000-4000-8000-00000000003c',
    'E2E_TEACHER_GRADE_ASSESSMENT_ID=5e1f0015-0000-4000-8000-000000000007',
    'E2E_SESSION_TARGET_NAME=Synthetic Teacher',
    'E2E_PLATFORM_GRANTEE_ID=5e1f000d-0000-4000-8000-000000000007',
    'SYNTH_TEACHER_PASSWORD=must-never-be-read',
    '',
  ].join('\n'),
);

describe('list A fixtures: environment override over the local fixtures file', () => {
  it('reads the seeded values from the file, names with spaces intact', () => {
    const resolved = resolveListAFixtures({}, file);
    assert.equal(resolved.E2E_ROSTER_PERIOD, 'Synthetic Academic Year 2027');
    assert.equal(resolved.E2E_ROSTER_CLASS, 'Synthetic Grade 7 A');
    assert.equal(resolved.E2E_WITHDRAW_ENROLMENT_ID, '5e1f0008-0000-4000-8000-00000000003c');
    assert.equal(resolved.E2E_TEACHER_GRADE_ASSESSMENT_ID, '5e1f0015-0000-4000-8000-000000000007');
    assert.equal(resolved.E2E_SESSION_TARGET_NAME, 'Synthetic Teacher');
    assert.equal(resolved.E2E_PLATFORM_GRANTEE_ID, '5e1f000d-0000-4000-8000-000000000007');
  });

  it('leaves a value the file does not provide empty, so the gate reports it missing', () => {
    const resolved = resolveListAFixtures({}, file);
    assert.equal(resolved.E2E_GRADE_ASSESSMENT_ID, '');
    assert.equal(resolved.E2E_OPS_SIGNAL_JOURNEY, '');
    assert.equal(resolved.E2E_STATEMENT_ADMISSION_NUMBER, '');
    assert.deepEqual(resolveListAFixtures({}, {}).E2E_ROSTER_PERIOD, '');
  });

  it('lets a non-empty environment value win over the file', () => {
    const resolved = resolveListAFixtures({ E2E_ROSTER_CLASS: 'Env Class', E2E_ROSTER_PERIOD: '' }, file);
    assert.equal(resolved.E2E_ROSTER_CLASS, 'Env Class');
    assert.equal(resolved.E2E_ROSTER_PERIOD, 'Synthetic Academic Year 2027');
  });

  it('drops a seeded value bound to a principal that the environment replaces', () => {
    const teacherFromEnv = resolveListAFixtures({ E2E_TEACHER_EMAIL: 'teacher@example.test' }, file);
    assert.equal(teacherFromEnv.E2E_SESSION_TARGET_NAME, '');
    assert.equal(teacherFromEnv.E2E_TEACHER_GRADE_ASSESSMENT_ID, '');
    assert.equal(teacherFromEnv.E2E_ROSTER_CLASS, 'Synthetic Grade 7 A');
    const named = resolveListAFixtures(
      { E2E_TEACHER_EMAIL: 'teacher@example.test', E2E_SESSION_TARGET_NAME: 'Env Teacher' },
      file,
    );
    assert.equal(named.E2E_SESSION_TARGET_NAME, 'Env Teacher');
  });

  it('never takes a key outside the fixture list from the file', () => {
    const resolved = resolveListAFixtures({}, file) as Record<string, string>;
    assert.deepEqual(Object.keys(resolved).sort(), [...LIST_A_FIXTURE_KEYS].sort());
    assert.equal(resolved.SYNTH_TEACHER_PASSWORD, undefined);
  });

  it('the seed writes only fixture keys, never a credential key', () => {
    const seed = readFileSync(new URL('../../../deploy/selfhost/seed/e2e-principals.mjs', import.meta.url), 'utf8');
    const block = /const FIXTURE_KEYS = \[([^\]]*)\]/.exec(seed)?.[1] ?? '';
    const written = [...block.matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]);
    assert.ok(written.length > 0, 'e2e-principals.mjs declares FIXTURE_KEYS');
    for (const key of written) {
      assert.ok((LIST_A_FIXTURE_KEYS as readonly string[]).includes(key), key);
      assert.doesNotMatch(key, /EMAIL|PASSWORD|SECRET|TOKEN/);
    }
  });
});
