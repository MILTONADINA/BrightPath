import { readCurrentUserAuthority } from './current-user-authority.helper';
import { AuthController } from './auth.controller';
import * as capabilityGrants from './role-grants/school-capability-grants.helper';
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

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 a grant read that hit its row cap lists no grant school: 200 live rows, then a live grant at a second school', async () => {
    // The read takes at most 200 LIVE rows ordered by id (row 87b: revoked
    // rows no longer count toward the cap): the window holds 200 live grants
    // at school A and cuts off the live grant at school A2. Returning [A]
    // would let the portal take A as the ONE current school (ADR-006).
    const db = build();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 200; n += 1) {
      seedGrant(db, {
        id: id(n),
        principal_id: ADMIN,
        organization_id: SCHOOL_A,
      });
    }
    seedGrant(db, {
      id: id(201),
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    const answer = await readCurrentUserAuthority(db as never, ADMIN, TENANT_A);
    expect(answer.grant_schools).toEqual([]);
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 199 revoked rows, then live grants at two schools, list both (revoked rows do not use the cap, row 87b)', async () => {
    const db = build();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 199; n += 1) {
      const old = seedGrant(db, {
        id: id(n),
        principal_id: ADMIN,
        organization_id: SCHOOL_A,
      });
      db.access_grant_revocations.rows.push({
        grant_id: old.id,
        tenant_id: TENANT_A,
      });
    }
    seedGrant(db, {
      id: id(200),
      principal_id: ADMIN,
      organization_id: SCHOOL_A,
    });
    seedGrant(db, {
      id: id(201),
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    const answer = await readCurrentUserAuthority(db as never, ADMIN, TENANT_A);
    expect(answer.grant_schools).toEqual([SCHOOL_A, SCHOOL_A2].sort());
  });

  it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 grant_schools keeps its own completeness check, independent of schoolCapabilityGrants', async () => {
    // INV-VERIFY-013 defence in depth: the list is decided from the read that
    // carries `complete`, not from schoolCapabilityGrants (whose own guard
    // would otherwise be the only protection). Even an answer of [A] from
    // that function must not reach grant_schools when the read was capped.
    const spy = jest
      .spyOn(capabilityGrants, 'schoolCapabilityGrants')
      .mockResolvedValue([
        {
          organizationId: SCHOOL_A,
          role: 'school_administrator',
          capability: 'BP-GRANT-ISSUE-001',
        },
      ]);
    try {
      const db = build();
      const id = (n: number) =>
        `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
      for (let n = 1; n <= 200; n += 1) {
        seedGrant(db, {
          id: id(n),
          principal_id: ADMIN,
          organization_id: SCHOOL_A,
        });
      }
      seedGrant(db, {
        id: id(201),
        principal_id: ADMIN,
        organization_id: SCHOOL_A2,
      });
      const answer = await readCurrentUserAuthority(
        db as never,
        ADMIN,
        TENANT_A,
      );
      expect(answer.grant_schools).toEqual([]);
    } finally {
      spy.mockRestore();
    }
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
