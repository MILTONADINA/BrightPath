import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { requirementLabels, resolvePrincipalCredentials } from './auth-principals.ts';

/**
 * The teacher and finance principals of the list A journeys: seed.sh writes
 * SYNTH_TEACHER_* and SYNTH_PREPARER_* / SYNTH_APPROVER_* to the local accounts
 * file. Teacher maps from SYNTH_TEACHER_*, finance from the PREPARER (the
 * statement journey's /finance/reports is a `finance`-label route; the
 * approver's `bursar` label is not offered it). E2E_* still wins.
 * Synthetic placeholder values only.
 */
const seed = {
  SYNTH_TEACHER_EMAIL: 'synthetic.teacher@example.org',
  SYNTH_TEACHER_PASSWORD: 'seed-teacher-password',
  SYNTH_PREPARER_EMAIL: 'synthetic.preparer@example.org',
  SYNTH_PREPARER_PASSWORD: 'seed-preparer-password',
  SYNTH_APPROVER_EMAIL: 'synthetic.approver@example.org',
  SYNTH_APPROVER_PASSWORD: 'seed-approver-password',
};

describe('auth principals: seeded teacher and finance accounts', () => {
  it('maps teacher from SYNTH_TEACHER_* and finance from the seeded preparer', () => {
    const resolved = resolvePrincipalCredentials({}, seed);
    assert.deepEqual(resolved.teacher, { email: 'synthetic.teacher@example.org', password: 'seed-teacher-password' });
    assert.deepEqual(resolved.finance, { email: 'synthetic.preparer@example.org', password: 'seed-preparer-password' });
  });

  it('never maps finance from the approver alone', () => {
    const { SYNTH_PREPARER_EMAIL: _e, SYNTH_PREPARER_PASSWORD: _p, ...approverOnly } = seed;
    assert.equal(resolvePrincipalCredentials({}, approverOnly).finance, null);
  });

  it('keeps E2E_* overrides ahead of the seeded accounts', () => {
    const resolved = resolvePrincipalCredentials(
      {
        E2E_TEACHER_EMAIL: 'teacher@example.test',
        E2E_TEACHER_PASSWORD: 'env-teacher',
        E2E_FINANCE_EMAIL: 'finance@example.test',
        E2E_FINANCE_PASSWORD: 'env-finance',
      },
      seed,
    );
    assert.deepEqual(resolved.teacher, { email: 'teacher@example.test', password: 'env-teacher' });
    assert.deepEqual(resolved.finance, { email: 'finance@example.test', password: 'env-finance' });
  });

  it('falls back to the seeded pair when the E2E_* pair is incomplete, and never mixes the two', () => {
    const resolved = resolvePrincipalCredentials({ E2E_TEACHER_EMAIL: 'teacher@example.test' }, seed);
    assert.deepEqual(resolved.teacher, { email: 'synthetic.teacher@example.org', password: 'seed-teacher-password' });
    const half = resolvePrincipalCredentials({}, { SYNTH_TEACHER_EMAIL: 'synthetic.teacher@example.org' });
    assert.equal(half.teacher, null);
  });

  it('stays unavailable with neither source', () => {
    const resolved = resolvePrincipalCredentials({}, {});
    assert.equal(resolved.teacher, null);
    assert.equal(resolved.finance, null);
  });

  it('names both sources in the requirement labels', () => {
    assert.match(requirementLabels.teacher, /E2E_TEACHER_EMAIL \/ E2E_TEACHER_PASSWORD/);
    assert.match(requirementLabels.teacher, /SYNTH_TEACHER_EMAIL \/ SYNTH_TEACHER_PASSWORD/);
    assert.match(requirementLabels.finance, /E2E_FINANCE_EMAIL \/ E2E_FINANCE_PASSWORD/);
    assert.match(requirementLabels.finance, /SYNTH_PREPARER_EMAIL \/ SYNTH_PREPARER_PASSWORD/);
  });
});
