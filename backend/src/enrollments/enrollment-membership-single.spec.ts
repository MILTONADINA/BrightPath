import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';

// The single create path (POST /enrollments) runs the same membership rules as
// the batch path (BP-ENROLMENT-CREATE-001). The in-memory tables honour the
// tenant, school and status predicates, so each refusal is the one the rule names.

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row | undefined, where: Where): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return (value ?? null) === null;
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const op = cond as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(value);
      if ('is' in op) return matches(value as Row | undefined, op.is as Where);
    }
    return value === cond;
  });
}

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const YEAR = 'year-1';
const SECTION = 'section-1';
const GRADE = 'grade-1';
const DATE = '2026-11-09';

const input = {
  tenant_id: TENANT,
  student_id: 'learner-1',
  class_section_id: SECTION,
  grade_level_id: GRADE,
  academic_year_id: YEAR,
  enrollment_date: DATE,
};

function harness(
  opts: { student?: Row; section?: Row; enrollments?: Row[] } = {},
) {
  const students: Row[] = [
    {
      id: 'learner-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
      ...opts.student,
    },
    {
      id: 'learner-withdrawn',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'withdrawn',
      deleted_at: null,
    },
    {
      id: 'learner-other-tenant',
      tenant_id: 'tenant-2',
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
  ];
  const years: Row[] = [
    { id: YEAR, tenant_id: TENANT, status: 'active' },
    { id: 'year-closed', tenant_id: TENANT, status: 'archived' },
  ];
  const sections: Row[] = [
    {
      id: SECTION,
      tenant_id: TENANT,
      is_active: true,
      grade_level_id: GRADE,
      academic_year_id: YEAR,
      capacity: null,
      classes: { organization_id: SCHOOL },
      ...opts.section,
    },
    {
      id: 'section-other-school',
      tenant_id: TENANT,
      is_active: true,
      grade_level_id: GRADE,
      academic_year_id: YEAR,
      capacity: null,
      classes: { organization_id: 'org-2' },
    },
  ];
  const enrollments: Row[] = [...(opts.enrollments ?? [])];
  let seq = 0;
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const tx = {
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          students.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id })),
      ),
    },
    academic_years: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          years.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id })),
      ),
    },
    class_sections: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          sections.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id })),
      ),
    },
    grade_levels: {
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id })),
      ),
      findFirst: jest.fn(async () => ({ id: GRADE })),
    },
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          enrollments.find((r) => matches(r, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where: Where }) =>
          enrollments.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: `enrol-${++seq}`, deleted_at: null, ...data };
        enrollments.push(row);
        return row;
      }),
    },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: unknown) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  return { prisma, audit, enrollments, tx };
}

describe('single create path runs the batch membership rules (BP-ENROLMENT-CREATE-001)', () => {
  it('creates the membership and writes its CREATE audit row in the same transaction', async () => {
    const h = harness();
    const row = await insertEnrollmentWithCapacity(
      h.prisma as never,
      input,
      h.audit as never,
      'actor-1',
    );
    expect(row).toMatchObject({
      student_id: 'learner-1',
      class_section_id: SECTION,
      status: 'enrolled',
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: 'actor-1',
        action: 'CREATE',
        resourceType: 'Enrollment',
        changes: {
          studentId: 'learner-1',
          classSectionId: SECTION,
          policy_version: 'BP-ENROLMENT-CREATE-001/v1',
          reason: 'BP-ENROLMENT-CREATE-001',
        },
      }),
      expect.objectContaining({ tx: h.tx }),
    );
  });

  it('refuses a withdrawn learner with a conflict and creates nothing', async () => {
    const h = harness();
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        { ...input, student_id: 'learner-withdrawn' },
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(ConflictException);
    expect(h.enrollments).toHaveLength(0);
    expect(h.audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses a learner of another tenant as not found', async () => {
    const h = harness();
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        { ...input, student_id: 'learner-other-tenant' },
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(h.enrollments).toHaveLength(0);
  });

  it('refuses a section of another school as not found', async () => {
    const h = harness();
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        { ...input, class_section_id: 'section-other-school' },
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(h.enrollments).toHaveLength(0);
  });

  it('refuses a closed period with a conflict', async () => {
    const h = harness();
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        { ...input, academic_year_id: 'year-closed' },
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(ConflictException);
    expect(h.enrollments).toHaveLength(0);
  });

  it('a replay into the same section returns the live row and writes no second row or audit', async () => {
    const live = {
      id: 'enrol-live',
      tenant_id: TENANT,
      student_id: 'learner-1',
      academic_year_id: YEAR,
      class_section_id: SECTION,
      status: 'enrolled',
      deleted_at: null,
    };
    const h = harness({ enrollments: [live] });
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        input,
        h.audit as never,
        null,
      ),
    ).resolves.toEqual(live);
    expect(h.enrollments).toHaveLength(1);
    expect(h.audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses a second live membership for the period in another section', async () => {
    const live = {
      id: 'enrol-other',
      tenant_id: TENANT,
      student_id: 'learner-1',
      academic_year_id: YEAR,
      class_section_id: 'section-elsewhere',
      status: 'enrolled',
      deleted_at: null,
    };
    const h = harness({ enrollments: [live] });
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        input,
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(
      'Student already has an active enrollment for this academic year',
    );
    expect(h.enrollments).toHaveLength(1);
  });

  it('refuses a section at capacity with a bad request', async () => {
    const seated = {
      id: 'enrol-seat',
      tenant_id: TENANT,
      student_id: 'learner-withdrawn',
      academic_year_id: YEAR,
      class_section_id: SECTION,
      status: 'enrolled',
      deleted_at: null,
    };
    const h = harness({ section: { capacity: 1 }, enrollments: [seated] });
    await expect(
      insertEnrollmentWithCapacity(
        h.prisma as never,
        input,
        h.audit as never,
        null,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(h.enrollments).toHaveLength(1);
  });
});
