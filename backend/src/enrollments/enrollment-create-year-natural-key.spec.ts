import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsQueryService } from './enrollments-query.service';

/**
 * F0745 — the single-create duplicate guard was section-scoped, so a student
 * already active in section A of an academic year could be created again into
 * section B of the SAME year: two active rows, two rosters, double-counted
 * attendance / reporting / fee generation. Neither DB constraint catches it
 * (`student_enrollments_active_unique` is section-scoped; the
 * @@unique(student, year, term) never fires because this route leaves term_id
 * NULL and Postgres treats NULLs as distinct).
 *
 * The Prisma double below honours the WHERE clause against a tagged fixture
 * table, so a section-scoped guard cannot coincidentally pass.
 */

const TENANT = 'tenant-fx';
const STUDENT = 'student-fx';
const YEAR = 'year-fx';
const OTHER_YEAR = 'year-2-fx';
const SECTION_A = 'section-a-fx';
const SECTION_B = 'section-b-fx';
const GRADE = 'grade-fx';

type EnrollmentRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  academic_year_id: string;
  class_section_id: string;
  grade_level_id: string;
  status: string;
  deleted_at: Date | null;
};

const activeRow = (over: Partial<EnrollmentRow> = {}): EnrollmentRow => ({
  id: 'enrolment-a-fx',
  tenant_id: TENANT,
  student_id: STUDENT,
  academic_year_id: YEAR,
  class_section_id: SECTION_A,
  grade_level_id: GRADE,
  status: 'enrolled',
  deleted_at: null,
  ...over,
});

function matches(row: EnrollmentRow, where: Record<string, unknown>): boolean {
  for (const [key, cond] of Object.entries(where ?? {})) {
    const value = (row as unknown as Record<string, unknown>)[key];
    if (cond === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }
    if (cond && typeof cond === 'object' && 'in' in cond) {
      if (!(cond as { in: unknown[] }).in.includes(value)) return false;
      continue;
    }
    if (value !== cond) return false;
  }
  return true;
}

function buildHarness(rows: EnrollmentRow[]) {
  const table = [...rows];
  const created: EnrollmentRow[] = [];
  const echoIds = ({ where }: { where: { id: { in: string[] } } }) =>
    Promise.resolve(
      where.id.in.map((id) => ({
        id,
        grade_level_id: null,
        academic_year_id: null,
      })),
    );
  const prisma = {
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          table.find((row) => matches(row, where)) ?? null,
      ),
      count: jest.fn(async () => 0),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          ...(data as unknown as EnrollmentRow),
          id: 'enrolment-new-fx',
          deleted_at: null,
        };
        table.push(row);
        created.push(row);
        return row;
      }),
    },
    // Section rows carry null grade/year so the placement-coherence guard is a
    // no-op here; capacity null = unlimited.
    class_sections: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        grade_level_id: null,
        academic_year_id: null,
        capacity: null,
      })),
      findMany: jest.fn(echoIds),
    },
    students: {
      findFirst: jest.fn(async () => ({
        id: STUDENT,
        current_status: 'active',
      })),
      findMany: jest.fn(echoIds),
    },
    grade_levels: {
      findFirst: jest.fn(async () => ({ id: GRADE })),
      findMany: jest.fn(echoIds),
    },
    academic_years: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
      })),
      findMany: jest.fn(echoIds),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, table, created };
}

async function makeService(rows: EnrollmentRow[]) {
  const harness = buildHarness(rows);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EnrollmentsMutationsService,
      EnrollmentsQueryService,
      { provide: PrismaService, useValue: harness.prisma },
      {
        provide: AuditService,
        useValue: { log: jest.fn(), logAwait: jest.fn() },
      },
    ],
  }).compile();
  return {
    ...harness,
    service: module.get<EnrollmentsMutationsService>(
      EnrollmentsMutationsService,
    ),
    querySvc: module.get<EnrollmentsQueryService>(EnrollmentsQueryService),
  };
}

const createInput = (over: Record<string, string> = {}) => ({
  student_id: STUDENT,
  class_section_id: SECTION_B,
  grade_level_id: GRADE,
  academic_year_id: YEAR,
  tenant_id: TENANT,
  ...over,
});

describe('single-create active natural key (F0745)', () => {
  it('REGRESSION: rejects a second active enrolment in another section of the same year', async () => {
    const { service, prisma, table } = await makeService([activeRow()]);

    await expect(service.create(createInput())).rejects.toThrow(
      ConflictException,
    );

    expect(prisma.student_enrollments.create).not.toHaveBeenCalled();
    const stillActive = table.filter(
      (row) =>
        row.deleted_at === null &&
        row.student_id === STUDENT &&
        row.academic_year_id === YEAR &&
        ['active', 'enrolled'].includes(row.status),
    );
    expect(stillActive).toHaveLength(1);
    expect(stillActive[0].id).toBe('enrolment-a-fx');
  });

  it('REGRESSION: rejects against a legacy "active" status row in another section', async () => {
    const { service, prisma } = await makeService([
      activeRow({ status: 'active' }),
    ]);

    await expect(service.create(createInput())).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a repeat create for the SAME section returns the existing row idempotently', async () => {
    const { service, prisma } = await makeService([activeRow()]);

    const result = await service.create(
      createInput({ class_section_id: SECTION_A }),
    );

    expect(result.id).toBe('enrolment-a-fx');
    expect(prisma.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a student with no active enrolment for the year is enrolled', async () => {
    const { service, prisma, created } = await makeService([]);

    const result = await service.create(createInput());

    expect(result.id).toBe('enrolment-new-fx');
    expect(prisma.student_enrollments.create).toHaveBeenCalledTimes(1);
    expect(created[0].class_section_id).toBe(SECTION_B);
    expect(created[0].status).toBe('enrolled');
  });

  it('PRESERVATION: an active enrolment in a DIFFERENT academic year does not block', async () => {
    const { service, created } = await makeService([activeRow()]);

    const result = await service.create(
      createInput({ academic_year_id: OTHER_YEAR }),
    );

    expect(result.id).toBe('enrolment-new-fx');
    expect(created).toHaveLength(1);
    expect(created[0].academic_year_id).toBe(OTHER_YEAR);
  });

  it('PRESERVATION: a withdrawn enrolment in another section does not block', async () => {
    const { service, created } = await makeService([
      activeRow({ status: 'withdrawn' }),
    ]);

    const result = await service.create(createInput());

    expect(result.id).toBe('enrolment-new-fx');
    expect(created).toHaveLength(1);
  });

  it('PRESERVATION: a soft-deleted enrolment in another section does not block', async () => {
    const { service, created } = await makeService([
      activeRow({ deleted_at: new Date('2026-01-01T00:00:00.000Z') }),
    ]);

    const result = await service.create(createInput());

    expect(result.id).toBe('enrolment-new-fx');
    expect(created).toHaveLength(1);
  });

  it('PRESERVATION: another tenant’s active row for the same student+year does not block', async () => {
    const { service, created } = await makeService([
      activeRow({ tenant_id: 'other-tenant-fx', id: 'foreign-enrolment-fx' }),
    ]);

    const result = await service.create(createInput());

    expect(result.id).toBe('enrolment-new-fx');
    expect(created).toHaveLength(1);
  });

  it('PRESERVATION: checkExisting stays section-scoped for the transfer target lookup', async () => {
    const { querySvc } = await makeService([activeRow()]);

    await expect(
      querySvc.checkExisting(TENANT, STUDENT, SECTION_B, YEAR),
    ).resolves.toBeNull();
    await expect(
      querySvc.checkExisting(TENANT, STUDENT, SECTION_A, YEAR),
    ).resolves.toEqual(expect.objectContaining({ id: 'enrolment-a-fx' }));
  });
});
