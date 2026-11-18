import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
  type RegistrationCommitRefusal,
} from './university-registration-commit.helper';

/*
 * university-registration-commit.helper:REGISTRATION_COMMIT_REFUSALS
 * The refusal vocabulary is module-private and reached through the exported
 * scope check and error mapper. The literal list below pins the contract: every
 * listed refusal must map to a coded HTTP error, and the checker must only ever
 * emit listed refusals.
 */
const LISTED_COMMIT_REFUSALS: RegistrationCommitRefusal[] = [
  'offering_not_found',
  'offering_scope_missing',
  'mixed_school_scope',
  'school_scope_refused',
  'capacity_undefined',
];

describe('university-registration-commit.helper:REGISTRATION_COMMIT_REFUSALS', () => {
  const tenantWide = { tenantWide: true, organizationIds: [] };

  it('maps every listed refusal to a coded error with its own code', () => {
    for (const refusal of LISTED_COMMIT_REFUSALS) {
      const error = registrationScopeError(refusal);
      const isForbidden = refusal === 'school_scope_refused';
      expect(error).toBeInstanceOf(
        isForbidden ? ForbiddenException : UnprocessableEntityException,
      );
      const body = error.getResponse() as { code: string };
      expect(body.code).toBe(
        isForbidden
          ? 'REGISTRATION_SCHOOL_SCOPE_REFUSED'
          : `REGISTRATION_${refusal.toUpperCase()}`,
      );
    }
  });

  it('only emits refusals from the listed vocabulary', () => {
    const cases: Array<{
      rows: CommitOfferingRow[];
      requested: number;
      scope: typeof tenantWide;
    }> = [
      { rows: [], requested: 1, scope: tenantWide },
      {
        rows: [{ id: 'a', organization_id: null, max_enrollment: 1 }],
        requested: 1,
        scope: tenantWide,
      },
      {
        rows: [
          { id: 'a', organization_id: 'x', max_enrollment: 1 },
          { id: 'b', organization_id: 'y', max_enrollment: 1 },
        ],
        requested: 2,
        scope: tenantWide,
      },
      {
        rows: [{ id: 'a', organization_id: 'x', max_enrollment: null }],
        requested: 1,
        scope: tenantWide,
      },
      {
        rows: [{ id: 'a', organization_id: 'x', max_enrollment: 1 }],
        requested: 1,
        scope: { tenantWide: false, organizationIds: ['z'] },
      },
    ];
    const seen = new Set<RegistrationCommitRefusal>();
    for (const c of cases) {
      const result = checkOfferingScope(c.rows, c.requested, c.scope);
      if (!result.ok) seen.add(result.refusal);
    }
    expect([...seen].sort()).toEqual([...LISTED_COMMIT_REFUSALS].sort());
    for (const refusal of seen) {
      expect(LISTED_COMMIT_REFUSALS).toContain(refusal);
    }
  });
});
