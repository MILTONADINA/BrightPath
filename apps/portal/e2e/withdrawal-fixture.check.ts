import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { requireWithdrawalFixtureTarget, withdrawalFixtureSql } from './withdrawal-fixture.ts';

const template = '5e1f0008-0000-4000-8000-000000000001';
const learner = '5e1f0007-0000-4000-8000-000000000064';
const enrolment = '5e1f0008-0000-4000-8000-000000000064';
const local = { COMPOSE_PROJECT_NAME: 'bp-v1b-20261127', APP_URL: 'https://bp-staging-b.localhost:19443' };

describe('withdrawal journey synthetic fixture boundary', () => {
  it('admits only the explicit local stack B project and origin', () => {
    assert.equal(requireWithdrawalFixtureTarget(local), 'bp-v1b-20261127-db-1');
    for (const env of [
      {}, { ...local, COMPOSE_PROJECT_NAME: 'another-job' },
      { ...local, APP_URL: 'https://example.org:19443' },
      { ...local, APP_URL: 'https://bp-staging-b.localhost:18443' },
    ]) assert.throws(() => requireWithdrawalFixtureTarget(env));
  });

  it('creates new learner and legacy enrolment rows, never resetting consumed state or rate controls', () => {
    const sql = withdrawalFixtureSql(template, learner, enrolment);
    assert.match(sql, /INSERT INTO public\.students/);
    assert.match(sql, /INSERT INTO public\.student_enrollments/);
    assert.match(sql, /'enrolled', current_date - 1/);
    assert.match(sql, /RETURNING id;/);
    assert.doesNotMatch(sql, /\b(?:UPDATE|DELETE|TRUNCATE|ALTER)\b|rate|throttle|auth\./i);
    assert.ok(sql.includes(`WHERE e.id = '${template}'::uuid`));
    assert.ok(sql.includes(`SELECT '${learner}'::uuid`));
    assert.ok(sql.includes(`SELECT '${enrolment}'::uuid`));
    assert.match(sql, /e\.tenant_id = '5e1f0001-0000-4000-8000-000000000001'::uuid/);
    assert.match(sql, /s\.organization_id = '5e1f0002-0000-4000-8000-000000000001'::uuid/);
  });

  it('refuses malformed identifiers before constructing SQL', () => {
    for (const args of [
      ['bad-id', learner, enrolment], [template, "'; SELECT 1; --", enrolment],
      [template, learner, ''],
    ]) assert.throws(() => withdrawalFixtureSql(args[0], args[1], args[2]), /match/);
  });
});
