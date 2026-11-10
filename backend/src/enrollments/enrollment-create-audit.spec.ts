import { AuditService } from '../audit/audit.service';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsService } from './enrollments.service';

/**
 * Convergence repro, enrollments candidates c1r1-c1r4 / c2r1-c2r4 on
 * enrollments-mutations.service.ts:70-72 (INV-CONC-002, INV-SEC-010,
 * INV-TENANCY-012, INV-VERIFY-068 "unaudited mutation of official records").
 *
 * Three defects on the single-create audit row:
 *  A. the CREATE audit is fire-and-forget: create() acknowledges 201 even when
 *     the audit row fails to persist (INV-CONC-002: an effect whose audit fails
 *     MUST NOT be acknowledged).
 *  B. the audit row hard-codes userId 'system' although the controller holds an
 *     authenticated actor (INV-SEC-010: attribution must name the actor).
 *  C. on the concurrent-create race the loser logs a CREATE for the winner's
 *     row, which this request did not create.
 *
 * The Prisma double is an in-memory fake honouring the WHERE clauses that
 * insertEnrollmentWithCapacity sends; audit writes are captured on audit_logs.
 */
const TENANT = 'tenant-1';
const INPUT = {
  student_id: 'student-1',
  class_section_id: 'section-1',
  grade_level_id: 'grade-1',
  academic_year_id: 'year-1',
  tenant_id: TENANT,
};

function harness(seed: Array<Record<string, unknown>> = []) {
  const rows: Array<Record<string, unknown>> = [...seed];
  const auditCreate = jest.fn().mockResolvedValue({});
  const tables = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: INPUT.student_id }]),
      findFirst: jest.fn().mockResolvedValue({
        id: INPUT.student_id,
        current_status: 'active',
      }),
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
      findFirst: jest.fn().mockResolvedValue({
        id: INPUT.academic_year_id,
        status: 'active',
      }),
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
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `enrollment-${rows.length + 1}`,
          deleted_at: null,
          ...data,
        };
        rows.push(created);
        return created;
      }),
    },
    audit_logs: { create: auditCreate },
  };
  const client = {
    ...tables,
    $queryRaw: jest.fn(async () => [{ id: INPUT.student_id }]),
  };
  const prisma = {
    ...client,
    $transaction: jest.fn((op: (tx: unknown) => Promise<unknown>) =>
      op(client),
    ),
  };
  const querySvc = {
    checkExistingForCreate: jest.fn().mockResolvedValue(null),
    checkExisting: jest.fn().mockResolvedValue(null),
  };
  const audit = new AuditService(prisma as never);
  const mutations = new EnrollmentsMutationsService(
    prisma as never,
    audit,
    querySvc as never,
  );
  const service = new EnrollmentsService(
    null as never,
    null as never,
    mutations,
    null as never,
    null as never,
  );
  const controller = new EnrollmentsMutationsController(service);
  return { rows, auditCreate, mutations, controller };
}

const adminReq = {
  user: { sub: 'admin-user', tenant_id: TENANT },
} as never;

describe('c2r4/c1r4 repro: create() audit must persist before ack and name the actor (INV-CONC-002, INV-SEC-010)', () => {
  it('REPRO A: refuses to acknowledge a create whose CREATE audit fails to persist', async () => {
    const { controller, auditCreate } = harness();
    auditCreate.mockRejectedValue(new Error('audit insert failed'));
    await expect(controller.create(INPUT as never, adminReq)).rejects.toThrow();
  });

  it('REPRO B: the CREATE audit row is attributed to the acting admin, not "system"', async () => {
    const { controller, auditCreate } = harness();
    await controller.create(INPUT as never, adminReq);
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user_id: 'admin-user' }),
      }),
    );
  });

  it('REPRO C: a create that loses the race does not log CREATE for the winner row', async () => {
    const winner = {
      id: 'enrollment-winner',
      tenant_id: TENANT,
      student_id: INPUT.student_id,
      academic_year_id: INPUT.academic_year_id,
      class_section_id: INPUT.class_section_id,
      deleted_at: null,
      status: 'enrolled',
    };
    const { mutations, auditCreate } = harness([winner]);
    // The pre-read raced: it saw no row, the Serializable recheck sees the winner.
    const returned = await mutations.create(INPUT);
    expect(returned).toEqual(winner);
    expect(auditCreate).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ resource_id: 'enrollment-winner' }),
      }),
    );
  });
});
