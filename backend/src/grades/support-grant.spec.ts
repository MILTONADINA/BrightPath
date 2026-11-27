import {
  canReadSupportData,
  minimumStandingProjection,
  SUPPORT_PURPOSE,
  type StandingProjection,
  type SupportGrant,
} from './support-grant.helper';

/**
 * FR-024 (BP-BLUEPRINT-0590-001): support-plan data is read only under its own
 * minimum-purpose grant; standing reads never expose support fields.
 */
describe('FR-024 purpose-partitioned support data', () => {
  const now = new Date('2026-11-10T08:00:00.000Z');
  const grant = (overrides: Partial<SupportGrant> = {}): SupportGrant => ({
    grant_id: 'g-1',
    student_id: 'stu-1',
    grantee_id: 'advisor-1',
    purpose: SUPPORT_PURPOSE,
    expires_at: new Date('2026-12-01T00:00:00.000Z'),
    revoked_at: null,
    ...overrides,
  });
  const read = (
    overrides: Partial<{
      student_id: string;
      grantee_id: string;
      purpose: string;
    }> = {},
  ) => ({
    student_id: 'stu-1',
    grantee_id: 'advisor-1',
    purpose: SUPPORT_PURPOSE,
    now,
    ...overrides,
  });

  it('FR-024 allows a support read under a matching, live, minimum-purpose grant', () => {
    expect(canReadSupportData(grant(), read())).toBe(true);
  });

  it('FR-024 never opens support data for a standing purpose or any other purpose', () => {
    expect(
      canReadSupportData(
        grant({ purpose: 'standing_review' }),
        read({ purpose: 'standing_review' }),
      ),
    ).toBe(false);
    expect(
      canReadSupportData(grant(), read({ purpose: 'standing_review' })),
    ).toBe(false);
  });

  it('FR-024 refuses a missing grant, a different grantee or a different learner', () => {
    expect(canReadSupportData(null, read())).toBe(false);
    expect(canReadSupportData(grant(), read({ grantee_id: 'other' }))).toBe(
      false,
    );
    expect(canReadSupportData(grant(), read({ student_id: 'stu-2' }))).toBe(
      false,
    );
  });

  it('FR-024 refuses an expired or revoked grant', () => {
    expect(
      canReadSupportData(
        grant({ expires_at: new Date('2026-11-01T00:00:00.000Z') }),
        read(),
      ),
    ).toBe(false);
    expect(
      canReadSupportData(
        grant({ revoked_at: new Date('2026-11-05T00:00:00.000Z') }),
        read(),
      ),
    ).toBe(false);
  });

  it('FR-024 standing projection carries only the minimum standing fields', () => {
    const source: StandingProjection & Record<string, unknown> = {
      student_id: 'stu-1',
      academic_standing: 'good',
      decision_id: 'dec-9',
      effective_at: '2026-11-01T00:00:00.000Z',
      support_plan_notes: 'reduced load agreed',
      counsellor_id: 'c-4',
    };
    const projected = minimumStandingProjection(source);
    expect(projected).toEqual({
      student_id: 'stu-1',
      academic_standing: 'good',
      decision_id: 'dec-9',
      effective_at: '2026-11-01T00:00:00.000Z',
    });
    expect(projected).not.toHaveProperty('support_plan_notes');
  });
});
