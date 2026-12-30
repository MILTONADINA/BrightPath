import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  HOUR,
  NOW,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  adminGrant,
  grant,
} from './principal-capabilities.spec-helper';

/** FR-015: an expired or wrong-school grant denies even on a high-rank title; a valid scoped low-rank capability succeeds. */
describe('FR-015 expiry and school scope beat any title', () => {
  const q = (principalId: string) => ({
    tenantId: T1,
    principalId,
    organizationId: SCHOOL_A,
    operationId: 'access.grant.read',
    at: NOW,
    context: { path: 'request' as const, mfaVerified: true },
  });

  it('the administrator with only an expired grant is denied', () => {
    expect(
      decideAuthority(
        [adminGrant({ effective_to: new Date(NOW.getTime() - HOUR) })],
        q(ADMIN),
      ).allowed,
    ).toBe(false);
  });

  it('the administrator with a grant at another school is denied here', () => {
    expect(
      decideAuthority([adminGrant({ organization_id: SCHOOL_B })], q(ADMIN))
        .allowed,
    ).toBe(false);
  });

  it('a teacher holding exactly this capability at this school succeeds without any wildcard', () => {
    const g = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read'],
    });
    expect(decideAuthority([g], q(TEACHER))).toEqual(
      expect.objectContaining({ allowed: true, grantId: g.id }),
    );
  });
});
