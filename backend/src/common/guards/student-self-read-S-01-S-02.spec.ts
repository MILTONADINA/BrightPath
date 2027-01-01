import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { APP_ROLES } from '../../auth/app-roles';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { asPrisma, matches, type Row } from '../testing/in-memory-where';
import { requestSnapshotPrisma } from '../testing/request-snapshot-prisma.spec-helper';
import { ParentChildGuard } from './parent-child.guard';
import { FinanceStudentRecordGuard } from '../../finance/finance-student-record.guard';
import { findStudentAttendanceRecords } from '../../attendance/attendance-record-read.helper';

/**
 * P3 matrix rows S-01/S-02 (docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md,
 * "Ordered build plan" step 8): the learner self reads StudentAttendance and StudentFees issue
 * (`GET /attendance/stats/student/:studentId`, `GET /attendance/student/:studentId/records`,
 * `GET /finance/students/:studentId/{summary,invoices}` via `students/by-profile/:profileId/...`) must derive the
 * learner from the PRINCIPAL, never from the id the client sends:
 *
 *   - R15 (feature 21 FR-009): a host name, header, body, query, token role or tenant claim, route visibility or
 *     cached state can never create membership or scope. The learner's identity is the single students row whose
 *     `profile_id` equals the session subject (ParentChildGuard.isStudentSelf,
 *     FinanceStudentRecordGuard, validateParentChildAccess) - a role label alone admits nothing.
 *   - R14 (feature 21 s208): a relationship at one leaf grants nothing at a sibling leaf. A learner id of another
 *     leaf of the SAME tenant must be refused even though the caller's label covers it.
 *   - INV-TENANCY-012 / ADR-006: every lookup carries the caller's server-derived tenant, so a row that would
 *     otherwise match on `profile_id` alone (a cross-tenant learner) is never found.
 *   - INV-TRUTH-001: a refused read yields no rows, so a page cannot render a stranger's attendance or fees.
 *
 * The fixtures are in-memory rows evaluated through the real Prisma WHERE of the code under test
 * (common/testing/in-memory-where), so a dropped tenant, leaf or profile predicate fails the spec instead of
 * passing on a mock that answers whatever it is asked.
 */
const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
/** Leaf school A: the learner principal's own school. */
const LEAF_A = '33333333-3333-4333-8333-333333333333';
/** Sibling leaf of the same tenant: a real school one relationship must never reach (R14). */
const LEAF_SIBLING = '44444444-4444-4444-8444-444444444444';
/** Another tenant's leaf. */
const LEAF_OTHER_TENANT = '55555555-5555-4555-8555-555555555555';
/** The learner the principal resolves to (students.profile_id == USER), in leaf A. */
const LEARNER_SELF = '66666666-6666-4666-8666-666666666666';
/** The sibling-leaf learner: same tenant, another leaf, no principal. */
const LEARNER_SIBLING = '77777777-7777-4777-8777-777777777777';
/** The cross-tenant learner: carries the SAME profile_id, so only the tenant predicate refuses it. */
const LEARNER_OTHER_TENANT = '88888888-8888-4888-8888-888888888888';
const USER = '99999999-9999-4999-8999-999999999999';

const STUDENT_ROWS: Row[] = [
  {
    id: LEARNER_SELF,
    tenant_id: TENANT_A,
    organization_id: LEAF_A,
    profile_id: USER,
    deleted_at: null,
    current_status: 'active',
    organizations: { tenant_id: TENANT_A },
    profiles: { tenant_id: TENANT_A },
  },
  {
    id: LEARNER_SIBLING,
    tenant_id: TENANT_A,
    organization_id: LEAF_SIBLING,
    profile_id: null,
    deleted_at: null,
    organizations: { tenant_id: TENANT_A },
    profiles: null,
  },
  {
    // A stranger that matches on profile_id ALONE: only the tenant predicate keeps it out.
    id: LEARNER_OTHER_TENANT,
    tenant_id: TENANT_B,
    organization_id: LEAF_OTHER_TENANT,
    profile_id: USER,
    deleted_at: null,
    organizations: { tenant_id: TENANT_B },
    profiles: { tenant_id: TENANT_B },
  },
];

const ATTENDANCE_ENTRIES: Row[] = [
  {
    id: 'entry-self',
    student_id: LEARNER_SELF,
    status: 'present',
    attendance_records: {
      tenant_id: TENANT_A,
      date: new Date('2026-11-02T00:00:00Z'),
    },
  },
  {
    id: 'entry-sibling',
    student_id: LEARNER_SIBLING,
    status: 'absent',
    attendance_records: {
      tenant_id: TENANT_A,
      date: new Date('2026-11-02T00:00:00Z'),
    },
  },
  {
    id: 'entry-other',
    student_id: LEARNER_OTHER_TENANT,
    status: 'present',
    attendance_records: {
      tenant_id: TENANT_B,
      date: new Date('2026-11-02T00:00:00Z'),
    },
  },
];

type FindFirstArgs = { where?: Row };
type EntryFindArgs = { where?: Row };

/** The credential-less learner: one `student` label, pinned to its own leaf (seed/e2e-principals.sql). */
const STUDENT_ROLE_ROWS = [
  { role: APP_ROLES.STUDENT, tenant_id: TENANT_A, organization_id: LEAF_A },
];

function buildPrisma() {
  const studentsFindFirst = jest.fn(
    async (args: FindFirstArgs) =>
      STUDENT_ROWS.find((row) => matches(row, args.where ?? {})) ?? null,
  );
  const guardiansFindFirst = jest.fn(async () => null);
  const entriesFindMany = jest.fn(async (args: EntryFindArgs) =>
    ATTENDANCE_ENTRIES.filter((row) => matches(row, args.where ?? {})),
  );
  const entriesCount = jest.fn(
    async (args: EntryFindArgs) =>
      ATTENDANCE_ENTRIES.filter((row) => matches(row, args.where ?? {})).length,
  );

  const prisma = {
    ...requestSnapshotPrisma(TENANT_A, {
      user_roles: { findMany: async () => STUDENT_ROLE_ROWS },
    }),
    students: { findFirst: studentsFindFirst },
    guardians: { findFirst: guardiansFindFirst },
    learner_relationships: { findMany: async () => [] },
    organizations: { findMany: async () => [], findFirst: async () => null },
    attendance_entries: { findMany: entriesFindMany, count: entriesCount },
  };
  return { prisma, studentsFindFirst, guardiansFindFirst, entriesFindMany };
}

const reflector = {
  getAllAndOverride: jest.fn((key: string) =>
    key === ROLES_KEY
      ? [
          APP_ROLES.ADMIN,
          APP_ROLES.FINANCE,
          APP_ROLES.BURSAR,
          APP_ROLES.STUDENT,
          APP_ROLES.PARENT,
        ]
      : undefined,
  ),
} as never;

/** One signed-in learner request; `studentId` is exactly what a client could put in the URL. */
function learnerRequest(studentId: string) {
  const request = {
    user: { sub: USER, tenant_id: TENANT_A },
    headers: {},
    query: {},
    body: {},
    params: { studentId },
  } as RoleScopedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext;
  return { request, context };
}

describe('P3 S-01/S-02 learner self reads: the learner comes from the principal (R15)', () => {
  it("S-01/S-02 (R15): admits the caller's OWN attendance read, resolved by students.profile_id and its tenant", async () => {
    const { prisma, studentsFindFirst, guardiansFindFirst } = buildPrisma();
    const guard = new ParentChildGuard(asPrisma(prisma), reflector);
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context } = learnerRequest(LEARNER_SELF);

    await expect(rolesGuard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).resolves.toBe(true);

    // The identity decision is the server's own predicate: id + profile_id + the session tenant.
    expect(studentsFindFirst).toHaveBeenCalledWith({
      where: {
        id: LEARNER_SELF,
        profile_id: USER,
        tenant_id: TENANT_A,
        deleted_at: null,
        current_status: 'active',
      },
      select: { id: true },
    });
    // A self read is never a guardian read: the legacy link is not consulted at all.
    expect(guardiansFindFirst).not.toHaveBeenCalled();
  });

  it('S-01/S-02 (R15): refuses ANOTHER learner id the client supplies, even with a valid student label', async () => {
    const { prisma, guardiansFindFirst } = buildPrisma();
    const guard = new ParentChildGuard(asPrisma(prisma), reflector);
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context } = learnerRequest(LEARNER_SIBLING);

    // The label passes RolesGuard - a role label is a route-admission input, never authority ...
    await expect(rolesGuard.canActivate(context)).resolves.toBe(true);
    // ... and the learner boundary still refuses the record: it is not this principal's.
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(guardiansFindFirst).toHaveBeenCalled();
  });

  it('S-01/S-02 (R14): refuses a sibling-leaf learner of the same tenant', async () => {
    const { prisma } = buildPrisma();
    const guard = new ParentChildGuard(asPrisma(prisma), reflector);
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context } = learnerRequest(LEARNER_SIBLING);

    await rolesGuard.canActivate(context);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('S-01/S-02 (R15, INV-TENANCY-012): refuses a cross-tenant learner that carries the SAME profile_id', async () => {
    const { prisma, studentsFindFirst } = buildPrisma();
    const guard = new ParentChildGuard(asPrisma(prisma), reflector);
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context } = learnerRequest(LEARNER_OTHER_TENANT);

    await rolesGuard.canActivate(context);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    // The self lookup carried the session tenant, which is the only reason the row was not found.
    expect(studentsFindFirst).toHaveBeenCalledWith({
      where: {
        id: LEARNER_OTHER_TENANT,
        profile_id: USER,
        tenant_id: TENANT_A,
        deleted_at: null,
        current_status: 'active',
      },
      select: { id: true },
    });
  });
});

describe('P3 S-02 learner fee reads: the learner comes from the principal (R15)', () => {
  it("S-02 (R15, ADR-006): admits the caller's own fee record and narrows the read to the learner's OWN leaf", async () => {
    const { prisma } = buildPrisma();
    const guard = new FinanceStudentRecordGuard(asPrisma(prisma));
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context, request } = learnerRequest(LEARNER_SELF);

    await expect(rolesGuard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).resolves.toBe(true);

    // The downstream statement/invoice reads keep an explicit SCHOOL predicate: the learner's own leaf.
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [LEAF_A],
    });
  });

  it("S-02 (R14): refuses the same tenant's sibling-leaf learner", async () => {
    const { prisma } = buildPrisma();
    const guard = new FinanceStudentRecordGuard(asPrisma(prisma));
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context, request } = learnerRequest(LEARNER_SIBLING);

    await rolesGuard.canActivate(context);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    // The target's leaf never reaches the read scope: it keeps the caller's own label scope and nothing widens
    // it to the leaf the client named.
    expect(request.organizationScope?.organizationIds).toEqual([LEAF_A]);
  });

  it('S-02 (R15, INV-TENANCY-012): refuses a cross-tenant learner before any record read', async () => {
    const { prisma } = buildPrisma();
    const guard = new FinanceStudentRecordGuard(asPrisma(prisma));
    const rolesGuard = new RolesGuard(reflector, asPrisma(prisma));
    const { context } = learnerRequest(LEARNER_OTHER_TENANT);

    await rolesGuard.canActivate(context);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe("P3 S-02 attendance records: the read stays inside the caller's tenant", () => {
  it("S-02 (R15, INV-TENANCY-012): the learner's own records carry the tenant predicate and its own student id", async () => {
    const { prisma, entriesFindMany } = buildPrisma();

    const page = await findStudentAttendanceRecords(
      asPrisma(prisma),
      USER,
      LEARNER_SELF,
      { page: 1, limit: 25, roles: [APP_ROLES.STUDENT] },
    );

    expect(entriesFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          student_id: LEARNER_SELF,
          attendance_records: expect.objectContaining({ tenant_id: TENANT_A }),
        }),
      }),
    );
    expect(page.data).toEqual([{ status: 'present', date: '2026-11-02' }]);
  });

  it("S-02 (INV-TRUTH-001): a cross-tenant learner id yields no rows, never another tenant's record", async () => {
    const { prisma } = buildPrisma();

    const page = await findStudentAttendanceRecords(
      asPrisma(prisma),
      USER,
      LEARNER_OTHER_TENANT,
      { page: 1, limit: 25, roles: [APP_ROLES.STUDENT] },
    );

    expect(page.data).toEqual([]);
    expect(page.meta.total).toBe(0);
  });
});
