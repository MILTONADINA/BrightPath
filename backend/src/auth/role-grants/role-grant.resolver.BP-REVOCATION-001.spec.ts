// INV-VERIFY-024-CLASS: Enumerates every role-grants production file and asserts none sources grants from the role rank map.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  FIRST_SCHOOL_ROLES,
  LIST_A_OPERATION_IDS,
  ROLE_CAPABILITIES,
  roleFromCeilingRef,
  STAFF_ASSIST_OPERATION_IDS,
} from './first-school-role.catalogue';
import {
  liveTenantSchoolRoleGrantRead,
  RoleGrantResolver,
} from './role-grant.resolver';
import { LIVE_GRANT_PAGE_BUDGET } from './live-grant-pages.helper';
import {
  ADMIN,
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  STAFF,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

const A = { tenantId: TENANT_A, organizationId: SCHOOL_A };
const DAY = 86_400_000;

describe('INV-AUTHZ-154 tenant-wide school grant ceiling read', () => {
  const input = {
    tenantId: TENANT_A,
    principalId: STAFF,
    roles: ['teacher'] as const,
    now: NOW,
  };

  function reader() {
    const db = grantStoreFake();
    const prisma = grantPrisma(db);
    jest
      .spyOn(prisma.access_grant_revocations, 'findMany')
      .mockImplementation(
        jest.fn().mockImplementation(db.access_grant_revocations.findMany),
      );
    return { db, prisma };
  }

  it.each([{ tenantId: '' }, { principalId: '' }, { roles: [] }])(
    'returns a complete empty answer without reading for %j',
    async (missing) => {
      const { db, prisma } = reader();
      await expect(
        liveTenantSchoolRoleGrantRead(prisma, { ...input, ...missing }),
      ).resolves.toEqual({ rows: [], complete: true });
      expect(db.access_grants.findMany).not.toHaveBeenCalled();
      expect(db.access_grant_revocations.findMany).not.toHaveBeenCalled();
    },
  );

  it('reads all schools of only this tenant and principal, excluding revoked and non-current grants', async () => {
    const { db, prisma } = reader();
    for (const [id, over] of [
      ['live-a', {}],
      ['live-b', { organization_id: SCHOOL_A2 }],
      ['foreign', { tenant_id: TENANT_B }],
      ['other-principal', { principal_id: ADMIN }],
      ['platform', { scope_kind: 'PLATFORM' }],
      ['other-role', { role: 'finance_preparer' }],
      ['inactive', { status: 'REVOKED' }],
      ['future', { effective_from: new Date(NOW.getTime() + 1) }],
      ['expired', { effective_to: NOW }],
      ['revoked', {}],
    ] as const) {
      seedGrant(db, { id, principal_id: STAFF, role: 'teacher', ...over });
    }
    db.access_grant_revocations.rows.push({
      tenant_id: TENANT_A,
      grant_id: 'revoked',
    });
    // A revocation in another tenant cannot remove this tenant's live row.
    db.access_grant_revocations.rows.push({
      tenant_id: TENANT_B,
      grant_id: 'live-a',
    });
    const answer = await liveTenantSchoolRoleGrantRead(prisma, input);
    expect(answer.complete).toBe(true);
    expect(answer.rows.map((row) => row.id)).toEqual(['live-a', 'live-b']);
    expect(db.access_grants.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_A,
        principal_id: STAFF,
        scope_kind: 'SCHOOL',
        role: { in: ['teacher'] },
        status: 'ACTIVE',
        effective_from: { lte: NOW },
        OR: [{ effective_to: null }, { effective_to: { gt: NOW } }],
      },
      select: expect.objectContaining({ id: true, organization_id: true }),
      orderBy: { id: 'asc' },
      take: 200,
    });
    expect(db.access_grant_revocations.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_A,
        grant_id: { in: ['live-a', 'live-b', 'revoked'] },
      },
      select: { grant_id: true },
      take: 200,
    });
  });

  it.each([false, true])(
    'marks a capped read incomplete (all revoked=%s)',
    async (revoked) => {
      const { db, prisma } = reader();
      const count = revoked ? 200 * LIVE_GRANT_PAGE_BUDGET : 200;
      for (let i = 0; i < count; i += 1) {
        const id = `grant-${String(i).padStart(5, '0')}`;
        seedGrant(db, { id, principal_id: STAFF, role: 'teacher' });
        if (revoked)
          db.access_grant_revocations.rows.push({
            tenant_id: TENANT_A,
            grant_id: id,
          });
      }
      const answer = await liveTenantSchoolRoleGrantRead(prisma, input);
      expect(answer.complete).toBe(false);
      expect(answer.rows).toHaveLength(revoked ? 0 : 200);
      expect(db.access_grants.findMany).toHaveBeenCalledTimes(
        revoked ? LIVE_GRANT_PAGE_BUDGET : 1,
      );
      if (revoked)
        expect(db.access_grants.findMany.mock.calls[1][0].where).toMatchObject({
          tenant_id: TENANT_A,
          principal_id: STAFF,
          id: { gt: 'grant-00199' },
        });
    },
  );
});

function teacherAt(over: Record<string, unknown> = {}) {
  const db = grantStoreFake();
  const row = seedGrant(db, {
    principal_id: STAFF,
    role: 'teacher',
    granted_by: ADMIN,
    ...over,
  });
  return { db, row, resolver: new RoleGrantResolver(db as never) };
}

describe('OWNER-GRANT-001 closed catalogue', () => {
  it('maps exactly the five roles to list A or the closed school-administrator staff-assist set', () => {
    expect(Object.keys(ROLE_CAPABILITIES).sort()).toEqual(
      [...FIRST_SCHOOL_ROLES].sort(),
    );
    expect(STAFF_ASSIST_OPERATION_IDS).toEqual([
      'BP-IDENTITY-RECOVERY-ASSIST-001',
      'BP-INVITATION-REISSUE-001',
    ]);
    for (const [role, caps] of Object.entries(ROLE_CAPABILITIES)) {
      for (const cap of caps) {
        if (STAFF_ASSIST_OPERATION_IDS.some((id) => id === cap)) {
          expect(role).toBe('school_administrator');
          expect(LIST_A_OPERATION_IDS).not.toContain(cap);
        } else {
          expect(LIST_A_OPERATION_IDS).toContain(cap.replace(/:APPROVE$/, ''));
        }
      }
    }
    // The K14-approved operation set: 46 profile rows + the 8 owner-added ones,
    // plus profile row 55 (O-3, BP-ENROLMENT-BATCH-001).
    expect(LIST_A_OPERATION_IDS).toHaveLength(55);
    expect(new Set(LIST_A_OPERATION_IDS).size).toBe(55);
  });

  it('preparer and approver of a financial transition hold different capabilities', () => {
    expect(ROLE_CAPABILITIES.finance_preparer).not.toContain(
      'BP-FIN-CORRECTION-001:APPROVE',
    );
    expect(ROLE_CAPABILITIES.finance_approver).not.toContain(
      'BP-FIN-CORRECTION-001',
    );
  });

  it('the @Roles rank map is never the grant source (gate [37])', () => {
    const dir = __dirname;
    expect(
      Array.from(
        readdirSync(dir).filter(
          (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const file of readdirSync(dir).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
    )) {
      const text = readFileSync(join(dir, file), 'utf8');
      expect(text).not.toMatch(
        /from '[^']*app-roles'|getRoleLevel\(|\.user_roles\b/,
      );
    }
  });

  it('an invitation ceiling names exactly one school role', () => {
    expect(roleFromCeilingRef('ceiling:teacher')).toBe('teacher');
    expect(roleFromCeilingRef('ceiling:platform_operator')).toBeNull();
    expect(roleFromCeilingRef('ceiling:librarian')).toBeNull();
    expect(roleFromCeilingRef('teacher')).toBeNull();
  });
});

describe('BP-REVOCATION-001 resolver answers from current grants only', () => {
  it('a current teacher grant holds teacher capabilities and nothing else', async () => {
    const { resolver } = teacherAt();
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW),
    ).toBe(true);
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-GRADE-PUBLISH-001', A, NOW),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(STAFF, 'not-a-capability', A, NOW),
    ).toBe(false);
  });

  it('expired-then-denied: a grant past effective_to answers no', async () => {
    const { resolver } = teacherAt({
      effective_to: new Date(NOW.getTime() - 1),
    });
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW),
    ).toBe(false);
  });

  it('a grant fenced by status (exit or feature-30 revoke) answers no', async () => {
    const { resolver } = teacherAt({ status: 'REVOKED' });
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW),
    ).toBe(false);
  });

  it('expires exactly at effective_to (exclusive)', async () => {
    const end = new Date(NOW.getTime() + DAY);
    const { resolver } = teacherAt({ effective_to: end });
    expect(
      await resolver.holdsInSchool(
        STAFF,
        'BP-ATTENDANCE-CAPTURE-001',
        A,
        new Date(end.getTime() - 1),
      ),
    ).toBe(true);
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, end),
    ).toBe(false);
  });

  it('a not-yet-effective grant answers no', async () => {
    const { resolver } = teacherAt({
      effective_from: new Date(NOW.getTime() + DAY),
    });
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW),
    ).toBe(false);
  });

  it('revoke-then-denied: a revocation fact removes the grant at once', async () => {
    const { db, row, resolver } = teacherAt();
    db.access_grant_revocations.rows.push({
      grant_id: row.id,
      tenant_id: TENANT_A,
    });
    expect(
      await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW),
    ).toBe(false);
  });

  it('cross-tenant and sibling-school scopes answer no', async () => {
    const { resolver } = teacherAt();
    const cap = 'BP-ATTENDANCE-CAPTURE-001';
    expect(
      await resolver.holdsInSchool(
        STAFF,
        cap,
        { tenantId: TENANT_A, organizationId: SCHOOL_A2 },
        NOW,
      ),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(
        STAFF,
        cap,
        { tenantId: TENANT_B, organizationId: SCHOOL_A },
        NOW,
      ),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(
        STAFF,
        cap,
        { tenantId: TENANT_B, organizationId: SCHOOL_B },
        NOW,
      ),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(
        STAFF,
        cap,
        { tenantId: '', organizationId: '' },
        NOW,
      ),
    ).toBe(false);
  });

  it('the platform operator holds control-plane capabilities but no school content', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    const resolver = new RoleGrantResolver(db as never);
    expect(
      await resolver.holdsOnPlatform(OPERATOR, 'BP-TENANT-RESTRICT-001', NOW),
    ).toBe(true);
    expect(
      await resolver.holdsOnPlatform(
        OPERATOR,
        'BP-ATTENDANCE-CAPTURE-001',
        NOW,
      ),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(OPERATOR, 'BP-REPORT-VIEW-001', A, NOW),
    ).toBe(false);
    expect(
      await resolver.holdsOnPlatform(ADMIN, 'BP-TENANT-RESTRICT-001', NOW),
    ).toBe(false);
  });

  it('a school administrator grant is not a platform grant', async () => {
    const db = grantStoreFake();
    seedGrant(db, {});
    const resolver = new RoleGrantResolver(db as never);
    expect(
      await resolver.holdsOnPlatform(ADMIN, 'BP-GRANT-ISSUE-001', NOW),
    ).toBe(false);
    expect(
      await resolver.holdsInSchool(ADMIN, 'BP-GRANT-ISSUE-001', A, NOW),
    ).toBe(true);
  });

  it('sends the explicit tenant and leaf-school predicates to the store', async () => {
    const { db, resolver } = teacherAt();
    await resolver.holdsInSchool(STAFF, 'BP-ATTENDANCE-CAPTURE-001', A, NOW);
    expect(db.access_grants.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      scope_kind: 'SCHOOL',
      principal_id: STAFF,
    });
  });
});
