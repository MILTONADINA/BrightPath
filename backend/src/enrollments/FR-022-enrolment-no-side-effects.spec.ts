import { AuditService } from '../audit/audit.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';

/**
 * Row FR-022 (BP-ENROLMENT-CREATE-001): enrolment emits no guardian or payer
 * grant, invoice, transport/boarding/activity placement, school email or
 * marketing consent, and a duplicate or lost-response retry does not repeat
 * the conversion.
 *
 * The Prisma double is a whitelist: any model outside the enrolment write set
 * (for example guardians, student_guardians, invoices, invoice_items,
 * parental_consents, transport_assignments) throws when touched, so a side
 * effect fails the create instead of being silently recorded.
 */
const TENANT = 'tenant-1';
const INPUT = {
  student_id: 'student-1',
  class_section_id: 'section-1',
  grade_level_id: 'grade-1',
  academic_year_id: 'year-1',
  tenant_id: TENANT,
};

const ALLOWED_MODELS = new Set([
  'tenants',
  'students',
  'class_sections',
  'grade_levels',
  'academic_years',
  'student_enrollments',
  'audit_logs',
]);

function whitelist<T extends object>(base: T, touched: Set<string>): T {
  return new Proxy(base, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop.startsWith('$')) {
        return Reflect.get(target, prop);
      }
      if (!ALLOWED_MODELS.has(prop)) {
        touched.add(prop);
        throw new Error(`FR-022 side effect: unexpected model ${prop}`);
      }
      return Reflect.get(target, prop);
    },
  });
}

function harness() {
  const rows: Array<Record<string, unknown>> = [];
  const touched = new Set<string>();
  const auditCreate = jest.fn().mockResolvedValue({});
  const enrollmentCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const created = {
        id: `enrollment-${rows.length + 1}`,
        deleted_at: null,
        ...data,
      };
      rows.push(created);
      return created;
    },
  );
  const tables = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: INPUT.student_id }]),
      findFirst: jest.fn().mockResolvedValue({ id: INPUT.student_id }),
    },
    class_sections: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: INPUT.class_section_id,
          grade_level_id: INPUT.grade_level_id,
          academic_year_id: INPUT.academic_year_id,
        },
      ]),
      findFirst: jest.fn().mockResolvedValue({
        id: INPUT.class_section_id,
        grade_level_id: INPUT.grade_level_id,
        academic_year_id: INPUT.academic_year_id,
        capacity: null,
      }),
    },
    grade_levels: {
      findMany: jest.fn().mockResolvedValue([{ id: INPUT.grade_level_id }]),
      findFirst: jest.fn().mockResolvedValue({ id: INPUT.grade_level_id }),
    },
    academic_years: {
      findMany: jest.fn().mockResolvedValue([{ id: INPUT.academic_year_id }]),
      findFirst: jest.fn().mockResolvedValue({ id: INPUT.academic_year_id }),
    },
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          rows.find(
            (row) =>
              row.tenant_id === where.tenant_id &&
              row.student_id === where.student_id &&
              row.academic_year_id === where.academic_year_id &&
              row.deleted_at === null,
          ),
      ),
      count: jest.fn().mockResolvedValue(0),
      create: enrollmentCreate,
    },
    audit_logs: { create: auditCreate },
  };
  const client = {
    ...tables,
    $queryRaw: jest.fn(async () => [{ id: INPUT.student_id }]),
  };
  const guarded = whitelist(client, touched);
  const prisma = {
    ...guarded,
    $transaction: jest.fn((op: (tx: unknown) => Promise<unknown>) =>
      op(guarded),
    ),
  };
  // Replay reads the rows the earlier attempt committed, as the real read does.
  const querySvc = {
    checkExistingForCreate: jest.fn(
      async (_t: string, studentId: string, _c: string, yearId: string) =>
        rows.find(
          (row) =>
            row.student_id === studentId &&
            row.academic_year_id === yearId &&
            row.deleted_at === null,
        ) ?? null,
    ),
    checkExisting: jest.fn(async () => null),
  };
  const audit = new AuditService(prisma as never);
  const mutations = new EnrollmentsMutationsService(
    prisma as never,
    audit,
    querySvc as never,
  );
  return { rows, touched, auditCreate, enrollmentCreate, mutations };
}

describe('FR-022 enrolment emits no side effects and does not repeat on retry', () => {
  it('creates only the enrolment row and its audit fact (no grant, invoice, placement or consent)', async () => {
    const { touched, auditCreate, enrollmentCreate, mutations } = harness();

    const created = await mutations.create(INPUT, 'admin-user');

    expect(created).toEqual(
      expect.objectContaining({ student_id: INPUT.student_id }),
    );
    expect(touched.size).toBe(0);
    expect(enrollmentCreate).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledTimes(1);
  });

  it('a lost-response retry returns the same enrolment and does not convert again', async () => {
    const { rows, touched, enrollmentCreate, mutations } = harness();

    const first = await mutations.create(INPUT, 'admin-user');
    const retry = await mutations.create(INPUT, 'admin-user');

    expect(retry).toEqual(first);
    expect(rows).toHaveLength(1);
    expect(enrollmentCreate).toHaveBeenCalledTimes(1);
    expect(touched.size).toBe(0);
  });
});
