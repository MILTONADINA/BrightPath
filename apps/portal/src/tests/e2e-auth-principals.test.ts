import { describe, expect, it } from 'vitest';
import { requirementLabels, resolvePrincipalCredentials } from '../../e2e/auth-principals';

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
    expect(resolved.teacher).toEqual({ email: 'synthetic.teacher@example.org', password: 'seed-teacher-password' });
    expect(resolved.finance).toEqual({ email: 'synthetic.preparer@example.org', password: 'seed-preparer-password' });
  });

  it('never maps finance from the approver alone', () => {
    const approverOnly = {
      SYNTH_TEACHER_EMAIL: seed.SYNTH_TEACHER_EMAIL,
      SYNTH_TEACHER_PASSWORD: seed.SYNTH_TEACHER_PASSWORD,
      SYNTH_APPROVER_EMAIL: seed.SYNTH_APPROVER_EMAIL,
      SYNTH_APPROVER_PASSWORD: seed.SYNTH_APPROVER_PASSWORD,
    };
    expect(resolvePrincipalCredentials({}, approverOnly).finance).toBeNull();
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
    expect(resolved.teacher).toEqual({ email: 'teacher@example.test', password: 'env-teacher' });
    expect(resolved.finance).toEqual({ email: 'finance@example.test', password: 'env-finance' });
  });

  it('falls back to the seeded pair when the E2E_* pair is incomplete, and never mixes the two', () => {
    const resolved = resolvePrincipalCredentials({ E2E_TEACHER_EMAIL: 'teacher@example.test' }, seed);
    expect(resolved.teacher).toEqual({ email: 'synthetic.teacher@example.org', password: 'seed-teacher-password' });
    const half = resolvePrincipalCredentials({}, { SYNTH_TEACHER_EMAIL: 'synthetic.teacher@example.org' });
    expect(half.teacher).toBeNull();
  });

  it('stays unavailable with neither source', () => {
    const resolved = resolvePrincipalCredentials({}, {});
    expect(resolved.teacher).toBeNull();
    expect(resolved.finance).toBeNull();
  });

  it('names both sources in the requirement labels', () => {
    expect(requirementLabels.teacher).toMatch(/E2E_TEACHER_EMAIL \/ E2E_TEACHER_PASSWORD/);
    expect(requirementLabels.teacher).toMatch(/SYNTH_TEACHER_EMAIL \/ SYNTH_TEACHER_PASSWORD/);
    expect(requirementLabels.finance).toMatch(/E2E_FINANCE_EMAIL \/ E2E_FINANCE_PASSWORD/);
    expect(requirementLabels.finance).toMatch(/SYNTH_PREPARER_EMAIL \/ SYNTH_PREPARER_PASSWORD/);
  });

  it('FR-010: the grade approver is always the seeded second administrator, never the E2E_ADMIN_* list A admin', () => {
    const adminSeed = {
      SYNTH_GRADE_APPROVER_EMAIL: 'synthetic.grade-approver@example.org',
      SYNTH_GRADE_APPROVER_PASSWORD: 'seed-approver-password',
      SYNTH_GRADE_APPROVER_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
    };
    const env = { E2E_ADMIN_EMAIL: 'synthetic.stepup@example.org', E2E_ADMIN_PASSWORD: 'stepup-password' };
    const resolved = resolvePrincipalCredentials(env, adminSeed);
    expect(resolved.gradeApprover).toEqual({
      email: 'synthetic.grade-approver@example.org',
      password: 'seed-approver-password',
      totpSecret: 'JBSWY3DPEHPK3PXP',
    });
    expect(resolved.gradeApprover?.email).not.toBe(resolved.admin?.email);
    expect(resolvePrincipalCredentials(env, {}).gradeApprover).toBeNull();
    expect(requirementLabels.gradeApprover).toMatch(/SYNTH_GRADE_APPROVER_EMAIL/);
  });
});
