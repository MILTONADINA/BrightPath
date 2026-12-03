import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { openPeriodReads } from '../enrolment-create/enrolment-period.spec-helper';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';

// Regression (ledger enrollments-F1, INV-VERIFY-068 / INV-CONC-002 /
// INV-SEC-010): enrolment transfer, update, promote, batch-promote and
// batch-withdraw change official enrolment records. Each must write an
// attributed audit row through the transaction client (`{ tx }`), so the change
// and its audit commit or roll back together. PR #474 covered single withdraw,
// complete and delete only. Each path below failed on the unfixed code, where
// no audit call was made at all.

jest.mock('./enrollment-tenant-guard', () => ({
  assertEnrollmentTargetsInTenant: jest.fn().mockResolvedValue(undefined),
  lockAndAssertEnrollmentTargetsInTenant: jest
    .fn()
    .mockResolvedValue(undefined),
}));
jest.mock('./enrollment-capacity-guard', () => ({
  ...jest.requireActual('./enrollment-capacity-guard'),
  assertSectionHasCapacity: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(
    (client: unknown, work: (tx: unknown) => unknown) => work(client),
  ),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../common/tenant-timezone.util'),
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-11-09'),
}));
jest.mock('./enrollment-promotion-fk-guard', () => ({
  assertPromotionTargetInTenant: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./enrollment-promotion-source.helper', () => ({
  ...jest.requireActual('./enrollment-promotion-source.helper'),
  resolvePromotionSource: jest.fn().mockResolvedValue({
    sourceYearId: 'year-2026-audit',
    organizationId: 'school-audit',
  }),
}));
jest.mock('./enrollment-bulk-fk-guard', () => ({
  ...jest.requireActual('./enrollment-bulk-fk-guard'),
  lockAndAssertBulkEnrollmentTargetsInTenant: jest
    .fn()
    .mockResolvedValue(undefined),
}));
jest.mock('./enrollment-bulk-capacity-guard', () => ({
  ...jest.requireActual('./enrollment-bulk-capacity-guard'),
  assertSectionsHaveCapacity: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./enrollment-active-year-guard', () => ({
  ...jest.requireActual('./enrollment-active-year-guard'),
  partitionAlreadyActiveInYear: jest.fn(
    async (_tx: unknown, _tenant: unknown, _key: unknown, list: unknown[]) => ({
      free: list,
      blocked: [],
    }),
  ),
  listStudentsActiveInYear: jest.fn().mockResolvedValue(new Set<string>()),
}));

const TENANT = 'tenant-enrol-audit';
const ACTOR = 'actor-enrol-audit';
const FROM_SECTION = 'section-from-audit';
const TO_SECTION = 'section-to-audit';
const SOURCE_YEAR = 'year-2026-audit';
const TARGET_YEAR = 'year-2027-audit';
const GRADE = 'grade-audit';

type Row = Record<string, unknown> & { id: string; student_id: string };

function makeAudit() {
  return { logAwait: jest.fn().mockResolvedValue(undefined) };
}

/**
 * Prisma double. `$transaction` and the serializable runner pass the same
 * client as `tx`, so the audit's `{ tx }` argument can be asserted against it.
 * The student_enrollments delegate honours the WHERE clauses these paths send.
 */
function makeDb(source: Row[]) {
  const rows: Row[] = [...source];
  const se = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((r) => r.id === where.id) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
      if (where.class_section_id === TO_SECTION) {
        return rows.filter(
          (r) =>
            r.class_section_id === TO_SECTION &&
            r.academic_year_id === TARGET_YEAR,
        );
      }
      return rows.filter((r) => {
        if (where.id && typeof where.id === 'object') {
          const ids = (where.id as { in: string[] }).in;
          return ids.includes(r.id);
        }
        return true;
      });
    }),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const hit = rows.find(
          (r) =>
            r.id === where.id &&
            r.status !== 'completed' &&
            r.status !== 'withdrawn' &&
            r.status !== 'transferred',
        );
        if (!hit) return { count: 0 };
        Object.assign(hit, data);
        return { count: 1 };
      },
    ),
    updateManyAndReturn: jest.fn(
      async ({
        where,
        data,
      }: {
        where: { id: { in: string[] } };
        data: Record<string, unknown>;
      }) => {
        const hits = rows.filter(
          (r) => where.id.in.includes(r.id) && r.status === 'enrolled',
        );
        hits.forEach((r) => Object.assign(r, data));
        return hits.map((r) => ({
          id: r.id,
          student_id: r.student_id,
          tenant_id: r.tenant_id,
        }));
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const created: Row = {
        ...data,
        id: `new-${String(data.student_id)}`,
        student_id: String(data.student_id),
        deleted_at: null,
      };
      rows.push(created);
      return created;
    }),
    createMany: jest.fn(
      async ({ data }: { data: Record<string, unknown>[] }) => {
        for (const d of data) {
          rows.push({
            ...d,
            id: `new-${String(d.student_id)}`,
            student_id: String(d.student_id),
            deleted_at: null,
          });
        }
        return { count: data.length };
      },
    ),
    update: jest.fn(async () => ({})),
  };
  // PROFILE-R2 3b: the promotion gate reads the policy, each learner's status
  // and the target school; these fixtures keep the audit assertions in scope.
  const prisma: Record<string, unknown> = {
    ...openPeriodReads(),
    student_enrollments: se,
    students: {
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id, current_status: 'active' })),
      ),
    },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: 'policy-v1-audit',
        configuration: { prerequisite_kinds: ['admission_decision'] },
      })),
    },
    class_sections: {
      findFirst: jest.fn(async () => ({
        id: TO_SECTION,
        classes: { organization_id: 'school-audit' },
      })),
    },
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return { prisma, rows };
}

const source = (over: Partial<Row> = {}): Row => ({
  id: 'enr-src',
  student_id: 'stu-1',
  tenant_id: TENANT,
  class_section_id: FROM_SECTION,
  grade_level_id: GRADE,
  academic_year_id: SOURCE_YEAR,
  status: 'enrolled',
  deleted_at: null,
  transfer_details: null,
  ...over,
});

describe('enrolment official-record writes are audited in the same transaction (INV-VERIFY-068)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('transfer', () => {
    it('audits the source transfer and the new target enrolment on the transaction client', async () => {
      const { prisma } = makeDb([source()]);
      const audit = makeAudit();
      const querySvc = {
        verifyEnrollmentOwnership: jest.fn().mockResolvedValue(source()),
        checkExisting: jest.fn().mockResolvedValue(null),
      };
      const svc = new EnrollmentsMutationsService(
        prisma as never,
        audit as never,
        querySvc as never,
      );

      await svc.transfer(TENANT, 'enr-src', TO_SECTION, undefined, ACTOR);

      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'UPDATE',
          resourceType: 'Enrollment',
          resourceId: 'enr-src',
          changes: expect.objectContaining({ status: 'transferred' }),
        }),
        { tx: prisma },
      );
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'CREATE',
          resourceType: 'Enrollment',
          resourceId: 'new-stu-1',
          changes: expect.objectContaining({ status: 'enrolled' }),
        }),
        { tx: prisma },
      );
    });
  });

  describe('update', () => {
    it('audits a status change made through PATCH on the transaction client', async () => {
      const { prisma } = makeDb([source()]);
      const audit = makeAudit();
      const querySvc = {
        verifyEnrollmentOwnership: jest.fn().mockResolvedValue(source()),
      };
      const svc = new EnrollmentsMutationsService(
        prisma as never,
        audit as never,
        querySvc as never,
      );

      await svc.update(
        TENANT,
        'enr-src',
        { status: 'withdrawn', withdrawal_reason: 'moved away' } as never,
        ACTOR,
      );

      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'UPDATE',
          resourceType: 'Enrollment',
          resourceId: 'enr-src',
          changes: { status: 'withdrawn' },
        }),
        { tx: prisma },
      );
    });
  });

  describe('promote and batch-promote', () => {
    it('promote audits each source completion and each new target enrolment', async () => {
      const { prisma } = makeDb([source()]);
      const audit = makeAudit();
      const svc = new EnrollmentsPromotionsService(
        prisma as never,
        audit as never,
      );

      await svc.promote(
        TENANT,
        FROM_SECTION,
        TO_SECTION,
        GRADE,
        TARGET_YEAR,
        ACTOR,
      );

      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'UPDATE',
          resourceType: 'Enrollment',
          resourceId: 'enr-src',
          changes: expect.objectContaining({ status: 'completed' }),
        }),
        { tx: prisma },
      );
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'CREATE',
          resourceType: 'Enrollment',
          resourceId: 'new-stu-1',
          changes: expect.objectContaining({ status: 'enrolled' }),
        }),
        { tx: prisma },
      );
    });

    it('batch-promote audits the source completion and new target enrolment', async () => {
      const { prisma } = makeDb([source()]);
      const audit = makeAudit();
      const svc = new EnrollmentsPromotionsService(
        prisma as never,
        audit as never,
      );

      await svc.batchPromote(
        TENANT,
        ['enr-src'],
        TO_SECTION,
        GRADE,
        TARGET_YEAR,
        ACTOR,
      );

      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: ACTOR,
          action: 'UPDATE',
          resourceId: 'enr-src',
          changes: expect.objectContaining({ status: 'completed' }),
        }),
        { tx: prisma },
      );
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: ACTOR,
          action: 'CREATE',
          resourceId: 'new-stu-1',
        }),
        { tx: prisma },
      );
    });
  });

  describe('batch-withdraw', () => {
    it('audits each withdrawn enrolment on the transaction client', async () => {
      const { prisma } = makeDb([source()]);
      const audit = makeAudit();
      const svc = new EnrollmentsBulkService(prisma as never, audit as never);

      await svc.batchWithdraw(TENANT, ['enr-src'], 'moved away', ACTOR);

      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'UPDATE',
          resourceType: 'Enrollment',
          resourceId: 'enr-src',
          changes: { status: 'withdrawn' },
        }),
        { tx: prisma },
      );
    });
  });
});
