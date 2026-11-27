import { readCurrentUserAuthority } from './current-user-authority.helper';
import { AuthController } from './auth.controller';
import {
  ADMIN,
  GROUP_A,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants/role-grants.spec-helper';

/**
 * BP-ACCOUNT-MULTITENANT-001 / ADR-006 (feature-21 FR-015, FR-009): an
 * invited staff member is grant-only (no profile school, no user_roles
 * label). GET /auth/roles carries `grant_schools`, the distinct leaf schools
 * of THIS user's current school role grants in the session tenant, so the
 * portal can derive a current school. The predicate is the one shared with
 * GET /identity/contexts (currentSchoolRoleGrants).
 */
function build() {
  const db = Object.assign(grantStoreFake(), {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { role_rows: [], profile_rows: [], family_rows: [] },
      ]),
  });
  return db;
}

describe('BP-ACCOUNT-MULTITENANT-001 / ADR-006 GET /auth/roles grant_schools', () => {
  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 lists only this user live leaf grants in the session tenant', async () => {
    const db = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    // The same school twice (another role) is one school.
    seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A,
      role: 'teacher',
    });
    // Another user's grant at the sibling school is not ours.
    seedGrant(db, { principal_id: STAFF, organization_id: SCHOOL_A2 });
    // A revoked grant answers nothing.
    const revoked = seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
    });
    db.access_grant_revocations.rows.push({
      grant_id: revoked.id,
      tenant_id: TENANT_A,
    });
    // An expired grant answers nothing.
    seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      effective_to: new Date(Date.now() - 1000),
    });
    // Our grant in ANOTHER tenant never reaches tenant A.
    seedGrant(db, {
      principal_id: ADMIN,
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    // A grant at the group root is not a leaf school.
    seedGrant(db, { principal_id: ADMIN, organization_id: GROUP_A });

    const answer = await readCurrentUserAuthority(db as never, ADMIN, TENANT_A);
    expect(answer.grant_schools).toEqual([SCHOOL_A]);
    expect(db.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_A,
          principal_id: ADMIN,
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 lists every distinct live leaf school, sorted', async () => {
    const db = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A2 });
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    const answer = await readCurrentUserAuthority(db as never, ADMIN, TENANT_A);
    expect(answer.grant_schools).toEqual([SCHOOL_A, SCHOOL_A2].sort());
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 no session tenant or an impersonated read never reads grants', async () => {
    const db = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    await expect(
      readCurrentUserAuthority(db as never, ADMIN, null),
    ).resolves.toMatchObject({ grant_schools: [] });
    await expect(
      readCurrentUserAuthority(db as never, ADMIN, TENANT_A, {
        readGrants: false,
      }),
    ).resolves.toMatchObject({ grant_schools: [] });
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 a grant-store failure keeps the error answer (INV-TRUTH-001)', async () => {
    const db = build();
    db.access_grants.findMany.mockRejectedValueOnce(
      new Error('grant store down'),
    );
    const controller = new AuthController(db as never, {} as never);
    await expect(
      controller.getCurrentUserRoles({
        user: { sub: ADMIN, tenant_id: TENANT_A },
      } as never),
    ).rejects.toThrow('grant store down');
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 the controller never reads an impersonated subject grants', async () => {
    const db = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    const controller = new AuthController(db as never, {} as never);
    await expect(
      controller.getCurrentUserRoles({
        user: { sub: ADMIN, tenant_id: TENANT_A, actorSub: STAFF },
      } as never),
    ).resolves.toMatchObject({ grant_schools: [] });
    await expect(
      controller.getCurrentUserRoles({
        user: { sub: ADMIN, tenant_id: TENANT_A },
      } as never),
    ).resolves.toMatchObject({ grant_schools: [SCHOOL_A] });
  });
});
