import { describe, expect, it } from 'vitest';
import {
  answersSignInChallenge,
  requirementLabels,
  resolvePrincipalCredentials,
} from '../../e2e/auth-principals';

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
  it('explicitly selects the record-11 invited administrator without borrowing another factor', () => {
    const selected = resolvePrincipalCredentials(
      { E2E_ADMIN_SEEDED_PRINCIPAL: 'stepup' },
      {
        SYNTH_STEPUP_EMAIL: 'stepup@example.test',
        SYNTH_STEPUP_PASSWORD: 'placeholder-password',
        SYNTH_STEPUP_TOTP_SECRET: 'A2'.repeat(8),
      }
    );
    expect(selected.admin).toEqual(selected.stepup);
    expect(selected.admin?.email).toBe('stepup@example.test');
    expect(
      resolvePrincipalCredentials({ E2E_ADMIN_SEEDED_PRINCIPAL: 'stepup' }, {}).admin
    ).toBeNull();
  });
  it('maps teacher from SYNTH_TEACHER_* and finance from the seeded preparer', () => {
    const resolved = resolvePrincipalCredentials({}, seed);
    expect(resolved.teacher).toEqual({
      email: 'synthetic.teacher@example.org',
      password: 'seed-teacher-password',
    });
    expect(resolved.finance).toEqual({
      email: 'synthetic.preparer@example.org',
      password: 'seed-preparer-password',
    });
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
      seed
    );
    expect(resolved.teacher).toEqual({ email: 'teacher@example.test', password: 'env-teacher' });
    expect(resolved.finance).toEqual({ email: 'finance@example.test', password: 'env-finance' });
  });

  it('falls back to the seeded pair when the E2E_* pair is incomplete, and never mixes the two', () => {
    const resolved = resolvePrincipalCredentials(
      { E2E_TEACHER_EMAIL: 'teacher@example.test' },
      seed
    );
    expect(resolved.teacher).toEqual({
      email: 'synthetic.teacher@example.org',
      password: 'seed-teacher-password',
    });
    const half = resolvePrincipalCredentials(
      {},
      { SYNTH_TEACHER_EMAIL: 'synthetic.teacher@example.org' }
    );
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
    const env = {
      E2E_ADMIN_EMAIL: 'synthetic.stepup@example.org',
      E2E_ADMIN_PASSWORD: 'stepup-password',
    };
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

  it("the full-*.spec.ts seeded administrator is always seed.sh's SYNTH_ADMIN_* triple, never the E2E_ADMIN_* step-up administrator", () => {
    const adminSeed = {
      SYNTH_ADMIN_EMAIL: 'synthetic.admin@example.org',
      SYNTH_ADMIN_PASSWORD: 'seed-admin-password',
      SYNTH_ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
    };
    const env = {
      E2E_ADMIN_EMAIL: 'synthetic.stepup@example.org',
      E2E_ADMIN_PASSWORD: 'stepup-password',
    };
    expect(resolvePrincipalCredentials(env, adminSeed).seededAdmin).toEqual({
      email: 'synthetic.admin@example.org',
      password: 'seed-admin-password',
      totpSecret: 'JBSWY3DPEHPK3PXP',
    });
    expect(resolvePrincipalCredentials(env, {}).seededAdmin).toBeNull();
    expect(requirementLabels.seededAdmin).toMatch(/never E2E_ADMIN_\*/);
  });
});

/**
 * P3 matrix step 9 (G-04/G-06, P-02): the synthetic guardian and payer. Both are seeded with a factor
 * (seed/e2e-principals.mjs enrols one for every synthetic principal it creates), and BOTH hold the `parent`
 * label. INV-SEC-108 requires their verified factors on the current session; the live server decision,
 * not the role label or possession of a seed secret, determines whether the fixture answers a challenge.
 * Synthetic placeholder values only.
 */
const p3Seed = {
  SYNTH_GUARDIAN_EMAIL: 'synthetic.guardian@example.org',
  SYNTH_GUARDIAN_PASSWORD: 'seed-guardian-password',
  SYNTH_GUARDIAN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
  SYNTH_PAYER_EMAIL: 'synthetic.payer@example.org',
  SYNTH_PAYER_PASSWORD: 'seed-payer-password',
  SYNTH_PAYER_TOTP_SECRET: 'KRSXG5DSN5UXGIDB',
};

describe('auth principals: seeded P3 guardian and payer', () => {
  it('maps both from their seeded triple, factor included', () => {
    const resolved = resolvePrincipalCredentials({}, p3Seed);
    expect(resolved.guardian).toEqual({
      email: 'synthetic.guardian@example.org',
      password: 'seed-guardian-password',
      totpSecret: 'JBSWY3DPEHPK3PXP',
    });
    expect(resolved.payer).toEqual({
      email: 'synthetic.payer@example.org',
      password: 'seed-payer-password',
      totpSecret: 'KRSXG5DSN5UXGIDB',
    });
  });

  it('keeps E2E_* ahead of the seeded pair, and never borrows a seeded secret for another address', () => {
    const overridden = resolvePrincipalCredentials(
      {
        E2E_GUARDIAN_EMAIL: 'guardian@example.test',
        E2E_GUARDIAN_PASSWORD: 'env-guardian',
        E2E_PAYER_EMAIL: 'payer@example.test',
        E2E_PAYER_PASSWORD: 'env-payer',
      },
      p3Seed
    );
    expect(overridden.guardian).toEqual({
      email: 'guardian@example.test',
      password: 'env-guardian',
    });
    expect(overridden.payer).toEqual({ email: 'payer@example.test', password: 'env-payer' });
    const withSecret = resolvePrincipalCredentials(
      {
        E2E_GUARDIAN_EMAIL: 'guardian@example.test',
        E2E_GUARDIAN_PASSWORD: 'env-guardian',
        E2E_GUARDIAN_TOTP_SECRET: 'MZXW6YTBOI======',
      },
      p3Seed
    );
    expect(withSecret.guardian).toEqual({
      email: 'guardian@example.test',
      password: 'env-guardian',
      totpSecret: 'MZXW6YTBOI======',
    });
  });

  it('stays unavailable without either source, and never mixes a half pair', () => {
    const empty = resolvePrincipalCredentials({}, {});
    expect(empty.guardian).toBeNull();
    expect(empty.payer).toBeNull();
    expect(
      resolvePrincipalCredentials({}, { SYNTH_GUARDIAN_EMAIL: 'synthetic.guardian@example.org' })
        .guardian
    ).toBeNull();
    expect(
      resolvePrincipalCredentials({}, { ...p3Seed, SYNTH_PAYER_TOTP_SECRET: undefined }).payer
    ).toBeNull();
  });

  it('answers the live server challenge for an enrolled guardian or payer', () => {
    expect(resolvePrincipalCredentials({}, p3Seed).guardian?.totpSecret).toBe('JBSWY3DPEHPK3PXP');
    expect(answersSignInChallenge('challenged')).toBe(true);
    expect(answersSignInChallenge('landed')).toBe(false);
  });

  it('never infers the server challenge from a principal label or public refusal', () => {
    const challenged = ['challenged'];
    expect(challenged.filter(answersSignInChallenge)).toEqual(challenged);
    expect(answersSignInChallenge('teacher')).toBe(false);
    expect(answersSignInChallenge('finance')).toBe(false);
    expect(answersSignInChallenge('refused')).toBe(false);
  });

  it('names both sources in the requirement labels', () => {
    expect(requirementLabels.guardian).toMatch(/E2E_GUARDIAN_EMAIL \/ E2E_GUARDIAN_PASSWORD/);
    expect(requirementLabels.guardian).toMatch(/SYNTH_GUARDIAN_EMAIL/);
    expect(requirementLabels.payer).toMatch(/E2E_PAYER_EMAIL \/ E2E_PAYER_PASSWORD/);
    expect(requirementLabels.payer).toMatch(/SYNTH_PAYER_EMAIL/);
  });
});

/** The `student` journeys sign in as the seeded synthetic learner (SYNTH_LEARNER_*); placeholder values only. */
// Built at run time so no secret-shaped literal sits in the repository.
const placeholderTotp = 'A2'.repeat(8);
const learnerSeed = {
  SYNTH_LEARNER_EMAIL: 'synthetic.learner@example.org',
  SYNTH_LEARNER_PASSWORD: 'seed-learner-password',
  SYNTH_LEARNER_TOTP_SECRET: placeholderTotp,
};

describe('auth principals: seeded student', () => {
  it('maps student from the seeded learner triple, exactly as learner', () => {
    const resolved = resolvePrincipalCredentials({}, learnerSeed);
    expect(resolved.student).toEqual({
      email: 'synthetic.learner@example.org',
      password: 'seed-learner-password',
      totpSecret: placeholderTotp,
    });
    expect(resolved.student).toEqual(resolved.learner);
  });

  it('keeps E2E_STUDENT_* ahead of the seeded learner and declares nothing without either', () => {
    const resolved = resolvePrincipalCredentials(
      { E2E_STUDENT_EMAIL: 'student@example.test', E2E_STUDENT_PASSWORD: 'env-student' },
      learnerSeed
    );
    expect(resolved.student).toEqual({ email: 'student@example.test', password: 'env-student' });
    expect(resolvePrincipalCredentials({}, {}).student).toBeNull();
    expect(
      resolvePrincipalCredentials({}, { ...learnerSeed, SYNTH_LEARNER_TOTP_SECRET: undefined })
        .student
    ).toBeNull();
  });

  it('names both sources in the student requirement label', () => {
    expect(requirementLabels.student).toMatch(/E2E_STUDENT_EMAIL \/ E2E_STUDENT_PASSWORD/);
    expect(requirementLabels.student).toMatch(/SYNTH_LEARNER_EMAIL/);
  });
});
