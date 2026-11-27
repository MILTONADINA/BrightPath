import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  NOW,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  grant,
} from './principal-capabilities.spec-helper';

/** FR-002: a high-rank or platform label without exact grants denies; rank never bypasses scope or purpose. */
describe('FR-002 high-rank labels without exact operation and resource grants deny', () => {
  const at = {
    tenantId: T1,
    principalId: ADMIN,
    organizationId: SCHOOL_A,
    at: NOW,
  };
  const ctx = { path: 'request' as const, mfaVerified: true };

  it('denies owner/platform-admin/nurse holders that have no grant for the operation', () => {
    expect(
      decideAuthority([], {
        ...at,
        operationId: 'access.grant.issue',
        context: ctx,
      }).allowed,
    ).toBe(false);
  });

  it('a grant at a sibling school does not open this school', () => {
    const sibling = grant({ organization_id: SCHOOL_B });
    expect(
      decideAuthority([sibling], {
        ...at,
        operationId: 'access.grant.read',
        context: ctx,
      }).allowed,
    ).toBe(false);
  });

  it('a grant in another tenant does not open this tenant', () => {
    const foreign = grant({ tenant_id: T2 });
    expect(
      decideAuthority([foreign], {
        ...at,
        operationId: 'access.grant.read',
        context: ctx,
      }).allowed,
    ).toBe(false);
  });

  it('a tenant-wide grant does not stand in for a school-scoped operation', () => {
    const tenantWide = grant({ scope_kind: 'TENANT', organization_id: null });
    expect(
      decideAuthority([tenantWide], {
        ...at,
        operationId: 'access.grant.read',
        context: ctx,
      }).allowed,
    ).toBe(false);
  });

  it('a purpose restriction holds against an otherwise matching grant', () => {
    const g = grant({ forbidden_purposes: ['safeguarding'] });
    const decision = decideAuthority([g], {
      ...at,
      operationId: 'access.grant.read',
      context: { ...ctx, purpose: 'safeguarding' },
    });
    expect(decision).toEqual(
      expect.objectContaining({ allowed: false, reason: 'PURPOSE_FORBIDDEN' }),
    );
  });

  it('a school-scoped operation without a school denies (no tenant-only fallback)', () => {
    expect(
      decideAuthority([grant()], {
        ...at,
        organizationId: null,
        operationId: 'access.grant.read',
        context: ctx,
      }),
    ).toEqual(
      expect.objectContaining({ allowed: false, reason: 'SCOPE_MISSING' }),
    );
  });
});
