import { randomUUID } from 'node:crypto';
import { SCHOOL_ROLES } from './first-school-role.catalogue';
import { liveTenantSchoolRoleGrantRead } from './role-grant.resolver';
import {
  grantPrisma,
  grantStoreFake,
  NOW,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/**
 * INV-AUTHZ-154: the ceiling of an account is every live SCHOOL grant it holds
 * at ANY school of the tenant. The read carries explicit tenant and principal
 * predicates (Prisma bypasses RLS) and reads nothing for an empty key.
 */
function harness() {
  const db = grantStoreFake();
  const prisma = grantPrisma(db);
  jest
    .spyOn(prisma.access_grant_revocations, 'findMany')
    .mockImplementation(
      jest.fn().mockImplementation(db.access_grant_revocations.findMany),
    );
  return { db, prisma, read: jest.mocked(prisma.access_grants.findMany) };
}

describe('INV-AUTHZ-154 liveTenantSchoolRoleGrantRead', () => {
  it('reads nothing for an empty tenant, principal or role list', async () => {
    const { prisma, read } = harness();
    const base = { tenantId: TENANT_A, principalId: STAFF, now: NOW };
    for (const input of [
      { ...base, tenantId: '', roles: SCHOOL_ROLES },
      { ...base, principalId: '', roles: SCHOOL_ROLES },
      { ...base, roles: [] },
    ]) {
      await expect(
        liveTenantSchoolRoleGrantRead(prisma, input),
      ).resolves.toEqual({ rows: [], complete: true });
    }
    expect(read).not.toHaveBeenCalled();
  });

  it("returns the principal's live grants at every school of its tenant, never another tenant's, another principal's, a revoked or a future one", async () => {
    const { db, prisma, read } = harness();
    const keep = [
      seedGrant(db, { principal_id: STAFF, role: 'teacher' }),
      seedGrant(db, {
        principal_id: STAFF,
        role: 'teacher',
        organization_id: SCHOOL_A2,
      }),
    ];
    seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    seedGrant(db, { principal_id: STAFF_2, role: 'teacher' });
    seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      effective_from: new Date(NOW.getTime() + 60_000),
    });
    const revoked = seedGrant(db, { principal_id: STAFF, role: 'teacher' });
    db.access_grant_revocations.rows.push({
      id: randomUUID(),
      grant_id: revoked.id,
      tenant_id: TENANT_A,
      intent_id: randomUUID(),
    });
    const result = await liveTenantSchoolRoleGrantRead(prisma, {
      tenantId: TENANT_A,
      principalId: STAFF,
      roles: SCHOOL_ROLES,
      now: NOW,
    });
    expect(result.complete).toBe(true);
    expect(result.rows.map((r) => r.id).sort()).toEqual(
      keep.map((r) => String(r.id)).sort(),
    );
    expect(read.mock.calls[0]?.[0]?.where).toMatchObject({
      tenant_id: TENANT_A,
      principal_id: STAFF,
      scope_kind: 'SCHOOL',
    });
  });
});
