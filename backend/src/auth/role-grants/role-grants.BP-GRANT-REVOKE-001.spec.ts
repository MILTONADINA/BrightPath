import { ErrorCode } from '../../common/errors/error-codes';
import { issueRoleGrant } from './role-grant-issue.helper';
import { revokeRoleGrant } from './role-grant-revoke.helper';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  actor,
  ADMIN,
  ADMIN_2,
  asRoot,
  grantStoreFake,
  issueBody,
  NOW,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  seedOperator,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/** BP-GRANT-REVOKE-001 under OWNER-GRANT-001 Option A and BP-REVOCATION-001. */
const INTENT = '9b000000-0000-4000-8000-00000000009b';
const INTENT_2 = '9c000000-0000-4000-8000-00000000009c';

async function withTeacher() {
  const db = grantStoreFake();
  seedOperator(db);
  const admin = seedGrant(db, {});
  const teacher = await issueRoleGrant(
    asRoot(db),
    actor(ADMIN),
    issueBody(),
    NOW,
  );
  return { db, admin, teacher, resolver: new RoleGrantResolver(db as never) };
}

describe('BP-GRANT-REVOKE-001 revoke is a new fact', () => {
  it('BP-GRANT-REVOKE-001: revoking appends one revocation fact, event and audit; the grant row is untouched', async () => {
    const { db, teacher } = await withTeacher();
    const grantRow = {
      ...db.access_grants.rows.find((r) => r.id === teacher.id),
    };
    const out = await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      teacher.id,
      { intent_id: INTENT, reason: 'left' },
      NOW,
    );
    expect(out).toMatchObject({
      id: teacher.id,
      state: 'REVOKED',
      revoked_at: NOW.toISOString(),
    });
    expect(db.access_grant_revocations.rows).toEqual([
      expect.objectContaining({
        grant_id: teacher.id,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        revoked_by: ADMIN,
      }),
    ]);
    expect(db.access_grants.rows.find((r) => r.id === teacher.id)).toEqual(
      grantRow,
    );
    expect(db.access_grant_events.rows.map((e) => e.kind)).toEqual([
      'ISSUED',
      'REVOKED',
    ]);
    expect(db.audit_logs.rows.at(-1)).toMatchObject({
      action: 'access.role_grant.revoked',
      resource_id: teacher.id,
    });
  });

  it('BP-GRANT-REVOKE-001 / BP-REVOCATION-001: revoke-then-denied at the next boundary; other grants stay', async () => {
    const { db, teacher, resolver } = await withTeacher();
    const scope = { tenantId: TENANT_A, organizationId: SCHOOL_A };
    expect(
      await resolver.holdsInSchool(
        STAFF,
        'BP-ATTENDANCE-COMMIT-001',
        scope,
        NOW,
      ),
    ).toBe(true);
    await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      teacher.id,
      { intent_id: INTENT },
      NOW,
    );
    expect(
      await resolver.holdsInSchool(
        STAFF,
        'BP-ATTENDANCE-COMMIT-001',
        scope,
        NOW,
      ),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(ADMIN, 'BP-GRANT-ISSUE-001', scope, NOW),
    ).toBe(true);
  });

  it('BP-GRANT-REVOKE-001: a retried intent returns the first revocation; another intent is a conflict', async () => {
    const { db, teacher } = await withTeacher();
    const first = await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      teacher.id,
      { intent_id: INTENT },
      NOW,
    );
    const again = await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      teacher.id,
      { intent_id: INTENT },
      NOW,
    );
    expect(again).toEqual({ ...first, replayed: true });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(ADMIN),
        teacher.id,
        { intent_id: INTENT_2 },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_VERSION_CONFLICT });
    expect(db.access_grant_revocations.rows).toHaveLength(1);
  });

  it('BP-GRANT-REVOKE-001: re-issue after revoke is a new grant (narrowing stays revoke plus re-issue)', async () => {
    const { db, teacher } = await withTeacher();
    await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      teacher.id,
      { intent_id: INTENT },
      NOW,
    );
    const again = await issueRoleGrant(
      asRoot(db),
      actor(ADMIN),
      issueBody(),
      NOW,
    );
    expect(again.id).not.toBe(teacher.id);
    expect(
      db.access_grants.rows.filter((r) => r.principal_id === STAFF),
    ).toHaveLength(2);
  });
});

describe('BP-GRANT-REVOKE-001 who may revoke', () => {
  it('BP-GRANT-REVOKE-001: an administrator may not revoke an administrator grant', async () => {
    const { db } = await withTeacher();
    const second = seedGrant(db, { principal_id: ADMIN_2 });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(ADMIN),
        second.id as string,
        { intent_id: INTENT },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED });
    expect(db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('BP-GRANT-REVOKE-001: the operator revokes a school administrator while another remains', async () => {
    const { db, admin } = await withTeacher();
    seedGrant(db, { principal_id: ADMIN_2 });
    const out = await revokeRoleGrant(
      asRoot(db),
      actor(OPERATOR, TENANT_B),
      admin.id as string,
      { intent_id: INTENT, tenant_id: TENANT_A },
      NOW,
    );
    expect(out.state).toBe('REVOKED');
  });

  it('BP-GRANT-REVOKE-001: a principal with no grant gets a non-disclosing not-found', async () => {
    const { db, teacher } = await withTeacher();
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(STAFF),
        teacher.id,
        { intent_id: INTENT },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
  });

  it('BP-GRANT-REVOKE-001: cross-tenant and sibling-school administrators cannot revoke', async () => {
    const { db, teacher } = await withTeacher();
    seedGrant(db, { principal_id: ADMIN_2, organization_id: SCHOOL_A2 });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(ADMIN_2),
        teacher.id,
        { intent_id: INTENT },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(ADMIN, TENANT_B),
        teacher.id,
        { intent_id: INTENT },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(ADMIN, TENANT_B),
        teacher.id,
        { intent_id: INTENT, tenant_id: TENANT_A },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_NOT_FOUND });
    expect(db.access_grant_revocations.rows).toHaveLength(0);
  });
});

describe('BP-GRANT-REVOKE-001 last administrator protection', () => {
  it('BP-GRANT-REVOKE-001: the last current school administrator of a school is never revoked', async () => {
    const { db, admin } = await withTeacher();
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(OPERATOR, TENANT_B),
        admin.id as string,
        { intent_id: INTENT, tenant_id: TENANT_A },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    });
    expect(db.access_grant_revocations.rows).toHaveLength(0);
    expect(
      db.audit_logs.rows.filter(
        (r) => r.action === 'access.role_grant.revoked',
      ),
    ).toHaveLength(0);
  });

  it('BP-GRANT-REVOKE-001: an expired or sibling-school administrator does not count as another administrator', async () => {
    const { db, admin } = await withTeacher();
    seedGrant(db, {
      principal_id: ADMIN_2,
      effective_to: new Date(NOW.getTime() - 1),
    });
    seedGrant(db, { principal_id: ADMIN_2, organization_id: SCHOOL_A2 });
    await expect(
      revokeRoleGrant(
        asRoot(db),
        actor(OPERATOR, TENANT_B),
        admin.id as string,
        { intent_id: INTENT, tenant_id: TENANT_A },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    });
  });
});
