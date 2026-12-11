import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { admitAcademicOperation } from '../../academic-publication/academic-publication-actor.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../../common/capabilities/academic-publication.capabilities';
import { FinanceAdjustmentsAdmissionGuard } from '../../finance-adjustments/finance-adjustments-admission.guard';
import { FinanceCollectionCapabilityGuard } from '../../finance-collection/finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../../finance-collection/finance-collection-capability.service';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { schoolCapabilityGrants } from './school-capability-grants.helper';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from './school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

// Feature 18 operations are profile-disabled in R1; admission is forced on
// here so the capability step itself is what the F1 test exercises.
jest.mock('../../finance-adjustments/finance-adjustments.catalogue', () => ({
  ...jest.requireActual(
    '../../finance-adjustments/finance-adjustments.catalogue',
  ),
  isFinanceAdjustmentsOperationAdmitted: () => true,
}));

/**
 * Independent review of the role-grant rewiring (OWNER-GRANT-001):
 * F1 impersonation, F7 request-boundary tenant/school checks, F8 use-time
 * leaf-school re-check.
 */
const ATTENDANCE = 'BP-ATTENDANCE-SESSION-001';
const SCHOOL_ROW_A2 = '3c000000-0000-4000-8000-00000000003c';

function storeWithSchools() {
  const db = grantStoreFake();
  const schools = {
    rows: [
      { id: SCHOOL_ROW_A2, tenant_id: TENANT_A, organization_id: SCHOOL_A2 },
    ],
    findMany: jest.fn(
      async (a: { where: { id: { in: string[] }; tenant_id: string } }) =>
        schools.rows.filter(
          (s) =>
            a.where.id.in.includes(s.id) && s.tenant_id === a.where.tenant_id,
        ),
    ),
  };
  return Object.assign(db, { schools });
}

function ctx(req: unknown): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function schoolGuard(db: object, caps: string[] = [ATTENDANCE]) {
  const reflector = {
    getAllAndOverride: (key: string) =>
      key === 'schoolGrantCapability' ? caps : undefined,
  } as unknown as Reflector;
  return new SchoolCapabilityGuard(reflector, db as never);
}

const impersonating = (sub: string) => ({
  sub,
  tenant_id: TENANT_A,
  actorSub: OPERATOR,
  impersonationSessionId: '4a000000-0000-4000-8000-00000000004a',
});

describe('GRANT-REV-F1 grants are never read for an impersonated subject', () => {
  it('GRANT-REV-F1-1 SchoolCapabilityGuard refuses an impersonated request even though the target holds the grant', async () => {
    const db = storeWithSchools();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    await expect(
      schoolGuard(db).canActivate(
        ctx({ user: { sub: STAFF, tenant_id: TENANT_A } }),
      ),
    ).resolves.toBe(true);
    await expect(
      schoolGuard(db).canActivate(ctx({ user: impersonating(STAFF) })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.access_grants.findMany).toHaveBeenCalledTimes(1);
  });

  it('GRANT-REV-F1-2 either impersonation marker alone refuses (actorSub or impersonationSessionId)', () => {
    expect(() =>
      requestGrantPrincipalId({ user: { sub: STAFF, actorSub: OPERATOR } }),
    ).toThrow(ForbiddenException);
    expect(() =>
      requestGrantPrincipalId({
        user: { sub: STAFF, impersonationSessionId: 'x' },
      }),
    ).toThrow(ForbiddenException);
    expect(requestGrantPrincipalId({ user: { sub: STAFF } })).toBe(STAFF);
  });

  it('GRANT-REV-F1-3 admitAcademicOperation refuses an impersonated teacher before any grant read', async () => {
    const db = storeWithSchools();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    await expect(
      admitAcademicOperation(
        db as never,
        { user: impersonating(STAFF) } as never,
        OPS.GRADE_DRAFT_SAVE,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('GRANT-REV-F1-4 impersonating the preparer then the approver cannot defeat preparer != approver', async () => {
    const db = storeWithSchools();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'finance_approver',
      granted_by: ADMIN,
    });
    const guardFor = (op: string) =>
      new FinanceAdjustmentsAdmissionGuard(
        { get: () => op } as unknown as Reflector,
        db as never,
      );
    // Control: the real holders are admitted.
    await expect(
      guardFor('finance.correction.prepare').canActivate(
        ctx({ user: { sub: STAFF, tenant_id: TENANT_A } }),
      ),
    ).resolves.toBe(true);
    await expect(
      guardFor('finance.correction.approve').canActivate(
        ctx({ user: { sub: STAFF_2, tenant_id: TENANT_A } }),
      ),
    ).resolves.toBe(true);
    const denied = {
      response: expect.objectContaining({ code: 'FINANCE.CAPABILITY.DENIED' }),
    };
    await expect(
      guardFor('finance.correction.prepare').canActivate(
        ctx({ user: impersonating(STAFF) }),
      ),
    ).rejects.toMatchObject(denied);
    await expect(
      guardFor('finance.correction.approve').canActivate(
        ctx({ user: impersonating(STAFF_2) }),
      ),
    ).rejects.toMatchObject(denied);
  });

  it('GRANT-REV-F1-5 FinanceCollectionCapabilityGuard refuses an impersonated preparer', async () => {
    const db = storeWithSchools();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    const guard = new FinanceCollectionCapabilityGuard(
      { getAllAndOverride: () => 'finance.fee.draft' } as unknown as Reflector,
      new FinanceCollectionCapabilityService(db as never),
    );
    await expect(
      guard.canActivate(ctx({ user: { sub: STAFF, tenant_id: TENANT_A } })),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(ctx({ user: impersonating(STAFF) })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('GRANT-REV-F1 sweep: platform-grant consumers', () => {
  // Tenancy lifecycle, platform tenant lifecycle and cohort profiles decide
  // through PLATFORM role grants (RoleGrantResolver.holdsOnPlatform); their
  // controllers must derive the actor with requestGrantPrincipalId.
  const SRC = join(__dirname, '..', '..');
  const dirs = [
    'tenancy-lifecycle',
    'platform/tenant-lifecycle',
    'cohort-profiles',
  ];
  const controllers = dirs.flatMap((d) =>
    readdirSync(join(SRC, d))
      .filter((f) => f.endsWith('.controller.ts'))
      .map((f) => join(d, f)),
  );

  it('GRANT-REV-F1-6 no platform-grant controller reads the (possibly impersonated) sub directly', () => {
    expect(controllers.length).toBeGreaterThan(10);
    const offenders = controllers.filter((f) =>
      /requireActorId\(req\.user\?\.sub\)|requestActorId\(req\)|req\.user\??\.sub\b/.test(
        readFileSync(join(SRC, f), 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe('GRANT-REV-F7 SchoolCapabilityGuard keeps the RolesGuard request-boundary checks', () => {
  function teacherAtA() {
    const db = storeWithSchools();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    return db;
  }
  const req = (
    extra: Partial<SchoolCapabilityRequest>,
  ): SchoolCapabilityRequest => ({
    user: { sub: STAFF, tenant_id: TENANT_A },
    ...extra,
  });

  it.each([
    ['header', { headers: { 'x-tenant-id': TENANT_B } }],
    ['query', { query: { tenant_id: TENANT_B } }],
    ['body', { body: { tenantId: TENANT_B } }],
  ])(
    'GRANT-REV-F7-1 a supplied %s tenant that differs from the session tenant is refused',
    async (_l, extra) => {
      await expect(
        schoolGuard(teacherAtA()).canActivate(
          ctx(req(extra as Partial<SchoolCapabilityRequest>)),
        ),
      ).rejects.toThrow('Tenant context mismatch');
    },
  );

  it('GRANT-REV-F7-2 a supplied tenant equal to the session tenant is admitted', async () => {
    await expect(
      schoolGuard(teacherAtA()).canActivate(
        ctx(req({ headers: { 'x-tenant-id': TENANT_A } })),
      ),
    ).resolves.toBe(true);
  });

  it.each([
    ['route param organizationId', { params: { organizationId: SCHOOL_A2 } }],
    ['query school_id (schools row)', { query: { school_id: SCHOOL_ROW_A2 } }],
    ['body organization_id', { body: { organization_id: SCHOOL_A2 } }],
    [
      'x-organization-id header',
      { headers: { 'x-organization-id': SCHOOL_A2 } },
    ],
  ])(
    'GRANT-REV-F7-3 a sibling school named by %s is refused',
    async (_l, extra) => {
      await expect(
        schoolGuard(teacherAtA()).canActivate(
          ctx(req(extra as Partial<SchoolCapabilityRequest>)),
        ),
      ).rejects.toMatchObject({
        status: 404,
        response: {
          statusCode: 404,
          message: 'School not found',
          error: 'Not Found',
        },
      });
    },
  );

  it('GRANT-REV-F7-4 naming the granted school is admitted, but an absent organization is opaque', async () => {
    await expect(
      schoolGuard(teacherAtA()).canActivate(
        ctx(req({ params: { organizationId: SCHOOL_A } })),
      ),
    ).resolves.toBe(true);
    await expect(
      schoolGuard(teacherAtA()).canActivate(
        ctx(
          req({
            body: { organizationId: '5f000000-0000-4000-8000-00000000005f' },
          }),
        ),
      ),
    ).rejects.toMatchObject({
      status: 404,
      response: {
        statusCode: 404,
        message: 'School not found',
        error: 'Not Found',
      },
    });
  });
});

describe('GRANT-REV-F8 a grant counts only while its organization is an active leaf school of the tenant', () => {
  const grantsFor = (db: ReturnType<typeof grantStoreFake>) =>
    schoolCapabilityGrants(db as never, {
      tenantId: TENANT_A,
      principalId: STAFF,
      capabilities: [ATTENDANCE],
    });

  it.each([
    ['deactivated', { is_active: false }],
    ['archived', { archived_at: new Date('2026-11-01T00:00:00Z') }],
    ['re-typed as a group', { type: 'group' }],
    ['moved to another tenant', { tenant_id: TENANT_B }],
  ])(
    'GRANT-REV-F8-1 a still-ACTIVE grant at a %s organization answers nothing',
    async (_l, over) => {
      const db = grantStoreFake();
      seedGrant(db, {
        principal_id: STAFF,
        role: 'teacher',
        granted_by: ADMIN,
      });
      const org = db.organizations.rows.find((o) => o.id === SCHOOL_A)!;
      Object.assign(org, over);
      expect(await grantsFor(db)).toEqual([]);
    },
  );

  it("GRANT-REV-F8-2 a grant naming another tenant's school under this tenant answers nothing", async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
      organization_id: SCHOOL_B,
    });
    expect(await grantsFor(db)).toEqual([]);
  });

  it('GRANT-REV-F8-3 the sibling grant at an active school still answers (only the dead school drops)', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
    seedGrant(db, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
      organization_id: SCHOOL_A2,
    });
    db.organizations.rows.find((o) => o.id === SCHOOL_A)!.is_active = false;
    expect((await grantsFor(db)).map((g) => g.organizationId)).toEqual([
      SCHOOL_A2,
    ]);
  });
});
