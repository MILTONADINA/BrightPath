import { principalHoldsMfaRequiredRole } from './role-grant.resolver';
import {
  ADMIN,
  grantStoreFake,
  NOW,
  OPERATOR,
  SCHOOL_A2,
  seedGrant,
  seedOperator,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/** OWNER-IDENTITY-001 MFA policy input from the OWNER-GRANT-001 grant store. */
describe('principalHoldsMfaRequiredRole', () => {
  it('is true for a current platform operator, whatever the tenant', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_B, OPERATOR, NOW),
    ).toBe(true);
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, OPERATOR, NOW),
    ).toBe(true);
  });

  it('is true for a current school administrator at any school of this tenant only', async () => {
    const db = grantStoreFake();
    seedGrant(db, { organization_id: SCHOOL_A2 });
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_A, ADMIN, NOW),
    ).toBe(true);
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_B, ADMIN, NOW),
    ).toBe(false);
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, ADMIN, NOW),
    ).toBe(false);
  });

  it('is false for teacher and finance roles', async () => {
    const db = grantStoreFake();
    for (const role of ['teacher', 'finance_preparer', 'finance_approver']) {
      seedGrant(db, { principal_id: STAFF, role, granted_by: ADMIN });
    }
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_A, STAFF, NOW),
    ).toBe(false);
  });

  it('is false once the administrator grant is revoked, expired or not yet effective', async () => {
    const revoked = grantStoreFake();
    const row = seedGrant(revoked, {});
    revoked.access_grant_revocations.rows.push({
      grant_id: row.id,
      tenant_id: TENANT_A,
    });
    const expired = grantStoreFake();
    seedGrant(expired, { effective_to: new Date(NOW.getTime() - 1) });
    const future = grantStoreFake();
    seedGrant(future, { effective_from: new Date(NOW.getTime() + 60_000) });
    for (const db of [revoked, expired, future]) {
      expect(
        await principalHoldsMfaRequiredRole(db as never, TENANT_A, ADMIN, NOW),
      ).toBe(false);
    }
  });
});
