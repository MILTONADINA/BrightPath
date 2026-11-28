import { principalHoldsMfaRequiredRole } from './role-grant.resolver';
import {
  ADMIN,
  grantStoreFake,
  NOW,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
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
});
