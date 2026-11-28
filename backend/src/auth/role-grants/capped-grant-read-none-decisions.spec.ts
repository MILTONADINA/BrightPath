import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { principalHoldsMfaRequiredRole } from './role-grant.resolver';
import { assertNoDuplicateOrDutyConflict } from './role-grant-rules.helper';
import {
  ADMIN,
  grantStoreFake,
  NOW,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  TENANT_A,
  type GrantStoreFake,
} from './role-grants.spec-helper';

/**
 * INV-VERIFY-013 sweep of the capped grant read in role-grant.resolver: it
 * reads at most 200 grant rows ordered by id and filters revocations AFTER
 * the cap. "The principal holds NO such grant" is a set decision, so a read
 * that hit its cap and kept no live row proves nothing: 200 revoked rows hide
 * the live grant that follows them.
 */
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function revokedRows(
  db: GrantStoreFake,
  count: number,
  over: Record<string, unknown>,
): void {
  for (let n = 1; n <= count; n += 1) {
    const old = seedGrant(db, { id: id(n), ...over });
    db.access_grant_revocations.rows.push({
      grant_id: old.id,
      tenant_id: TENANT_A,
    });
  }
}

describe('INV-VERIFY-013: a capped grant read never answers "none"', () => {
  it('OWNER-IDENTITY-001: 200 revoked administrator rows at school A2, then a live administrator grant at school A, still require MFA', async () => {
    const db = grantStoreFake();
    revokedRows(db, 200, { principal_id: ADMIN, organization_id: SCHOOL_A2 });
    seedGrant(db, {
      id: id(201),
      principal_id: ADMIN,
      organization_id: SCHOOL_A,
    });
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_A, ADMIN, NOW),
    ).toBe(true);
  });

  it('OWNER-IDENTITY-001: a complete read with only revoked rows still requires no MFA', async () => {
    const db = grantStoreFake();
    revokedRows(db, 3, { principal_id: ADMIN, organization_id: SCHOOL_A2 });
    expect(
      await principalHoldsMfaRequiredRole(db as never, TENANT_A, ADMIN, NOW),
    ).toBe(false);
  });

  it('BP-GRANT-ISSUE-001: 200 revoked preparer rows, then a live approver grant, refuse a preparer grant (duty conflict)', async () => {
    const db = grantStoreFake();
    revokedRows(db, 200, {
      principal_id: STAFF,
      organization_id: SCHOOL_A,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    seedGrant(db, {
      id: id(201),
      principal_id: STAFF,
      organization_id: SCHOOL_A,
      role: 'finance_approver',
      granted_by: ADMIN,
    });
    const attempt = assertNoDuplicateOrDutyConflict(db as never, {
      tenantId: TENANT_A,
      organizationId: SCHOOL_A,
      principalId: STAFF,
      role: 'finance_preparer',
      now: NOW,
    });
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
  });

  it('BP-GRANT-ISSUE-001: a complete read with only revoked rows admits the grant', async () => {
    const db = grantStoreFake();
    revokedRows(db, 3, {
      principal_id: STAFF,
      organization_id: SCHOOL_A,
      role: 'finance_approver',
      granted_by: ADMIN,
    });
    await expect(
      assertNoDuplicateOrDutyConflict(db as never, {
        tenantId: TENANT_A,
        organizationId: SCHOOL_A,
        principalId: STAFF,
        role: 'finance_preparer',
        now: NOW,
      }),
    ).resolves.toBeUndefined();
  });
});
