import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'vitest';
import { parseSeedCredentials } from '../../e2e/auth-principals';
import { gradeReviewConsumesTeacherSubmission, LIST_A_FIXTURE_KEYS, resolveListAFixtures } from '../../e2e/list-a-fixtures';

const HERE = dirname(fileURLToPath(import.meta.url));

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

  it('binds the seeded grade review values to the seeded teacher whose submission they consume', () => {
    const graded = {
      ...file,
      E2E_GRADE_ASSESSMENT_ID: '5e1f0015-0000-4000-8000-000000000007',
      E2E_GRADE_ASSESSMENT_NAME: 'Synthetic Grade 7B Mathematics CAT 1',
      E2E_GRADE_CORRECT_LEARNER_ID: '5e1f0007-0000-4000-8000-000000000015',
      E2E_GRADE_WITHDRAW_LEARNER_ID: '5e1f0007-0000-4000-8000-000000000016',
    };
    const seeded = resolveListAFixtures({}, graded);
    assert.equal(seeded.E2E_GRADE_ASSESSMENT_ID, seeded.E2E_TEACHER_GRADE_ASSESSMENT_ID);
    assert.equal(seeded.E2E_GRADE_ASSESSMENT_NAME, 'Synthetic Grade 7B Mathematics CAT 1');
    assert.equal(seeded.E2E_GRADE_CORRECT_LEARNER_ID, '5e1f0007-0000-4000-8000-000000000015');
    assert.equal(seeded.E2E_GRADE_WITHDRAW_LEARNER_ID, '5e1f0007-0000-4000-8000-000000000016');
    const teacherFromEnv = resolveListAFixtures({ E2E_TEACHER_EMAIL: 'teacher@example.test' }, graded);
    for (const key of [
      'E2E_GRADE_ASSESSMENT_ID',
      'E2E_GRADE_ASSESSMENT_NAME',
      'E2E_GRADE_CORRECT_LEARNER_ID',
      'E2E_GRADE_WITHDRAW_LEARNER_ID',
    ] as const) {
      assert.equal(teacherFromEnv[key], '', key);
    }
    const reviewFromEnv = resolveListAFixtures(
      { E2E_TEACHER_EMAIL: 'teacher@example.test', E2E_GRADE_ASSESSMENT_ID: 'env-assessment' },
      graded,
    );
    assert.equal(reviewFromEnv.E2E_GRADE_ASSESSMENT_ID, 'env-assessment');
  });

  it('makes the review depend on the teacher journey only when both name the same assessment', () => {
    const same = '5e1f0015-0000-4000-8000-000000000007';
    assert.equal(
      gradeReviewConsumesTeacherSubmission({ E2E_GRADE_ASSESSMENT_ID: same, E2E_TEACHER_GRADE_ASSESSMENT_ID: same }),
      true,
    );
    assert.equal(
      gradeReviewConsumesTeacherSubmission({ E2E_GRADE_ASSESSMENT_ID: 'env-assessment', E2E_TEACHER_GRADE_ASSESSMENT_ID: same }),
      false,
    );
    assert.equal(
      gradeReviewConsumesTeacherSubmission({ E2E_GRADE_ASSESSMENT_ID: '', E2E_TEACHER_GRADE_ASSESSMENT_ID: '' }),
      false,
    );
  });

  it('declares the teacher journey before the review in one serial grade spec', () => {
    const spec = readFileSync(resolve(HERE, '../../e2e/list-a-grades.spec.ts'), 'utf8');
    const serial = spec.indexOf("test.describe.configure({ mode: 'serial' });");
    const teacher = spec.indexOf('declareTeacherGradeJourney();');
    const review = spec.indexOf("'grade review and publication'");
    assert.ok(serial > 0, 'list-a-grades.spec.ts configures serial mode');
    assert.ok(serial < teacher && teacher < review, 'serial mode, then the teacher journey, then the review');
    assert.equal(existsSync(resolve(HERE, '../../e2e/list-a-teacher-grades.spec.ts')), false);
  });

  it('the seed writes only fixture keys, never a credential key', () => {
    const seed = readFileSync(resolve(HERE, '../../../../deploy/selfhost/seed/e2e-principals.mjs'), 'utf8');
    const block = /const FIXTURE_KEYS = \[([^\]]*)\]/.exec(seed)?.[1] ?? '';
    const written = [...block.matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]);
    assert.ok(written.length > 0, 'e2e-principals.mjs declares FIXTURE_KEYS');
    for (const key of written) {
      assert.ok((LIST_A_FIXTURE_KEYS as readonly string[]).includes(key), key);
      assert.doesNotMatch(key, /EMAIL|PASSWORD|SECRET|TOKEN/);
    }
  });
});
