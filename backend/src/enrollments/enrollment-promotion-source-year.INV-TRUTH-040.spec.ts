import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * enrollments-8: a batch promotion reads its source rows only from ONE source
 * academic year of the target's school. The year is the optional
 * `sourceAcademicYearId`; when absent it is the target year's immediate
 * predecessor by `start_date` (a @db.Date column) in the same tenant, and a
 * missing or tied predecessor refuses the whole batch with nothing written.
 * The in-memory double evaluates the real WHERE clauses (tenant, year, school).
 */
const T = 'tenant-sy';
const OTHER_TENANT = 'tenant-other-sy';
const SCHOOL = 'school-1-sy';
const OTHER_SCHOOL = 'school-2-sy';
const TO_SECTION = 'section-to-sy';
const GRADE = 'grade-sy';
const Y2024 = 'year-2024-sy';
const Y2025 = 'year-2025-sy';
const Y2026 = 'year-2026-sy';
const TARGET = 'year-2027-sy';
const FOREIGN_YEAR = 'year-foreign-sy';

const year = (id: string, start: string, tenant = T): Row => ({
  id,
  tenant_id: tenant,
  start_date: new Date(`${start}T00:00:00.000Z`),
  status: 'active',
  end_date: new Date('2099-12-31'),
});

const YEARS: Row[] = [
  year(Y2024, '2024-01-01'),
  year(Y2025, '2025-01-01'),
  year(Y2026, '2026-01-01'),
  year(TARGET, '2027-01-01'),
  year(FOREIGN_YEAR, '2026-01-01', OTHER_TENANT),
];

const enrolment = (
  id: string,
  studentId: string,
  yearId: string,
  school = SCHOOL,
): Row => ({
  id,
  student_id: studentId,
  tenant_id: T,
  academic_year_id: yearId,
  class_section_id: `from-${id}`,
  grade_level_id: GRADE,
  status: 'enrolled',
  deleted_at: null,
  students: { tenant_id: T, organization_id: school },
});

function harness(years: Row[], rows: Row[]) {
  const table: Row[] = rows.map((r) => ({ ...r }));
  const sections: Row[] = [
    {
      id: TO_SECTION,
      tenant_id: T,
      is_active: true,
      grade_level_id: null,
      academic_year_id: null,
      capacity: null,
      classes: { organization_id: SCHOOL },
    },
  ];
  let nextId = 0;
  const byIds = ({ where }: { where: Row }) =>
    Promise.resolve(
      ((where.id as { in: string[] }).in ?? []).map((id) => ({
        id,
        grade_level_id: null,
        academic_year_id: null,
        // Learner status for the PROFILE-R2 3b promotion gate.
        current_status: 'active',
      })),
    );
  const student_enrollments = {
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      table.filter((r) => matches(r, where)).map((r) => ({ ...r })),
    ),
    updateManyAndReturn: jest.fn(
      async ({ where, data }: { where: Row; data: Partial<Row> }) => {
        const hits = table.filter((r) => matches(r, where));
        for (const hit of hits) Object.assign(hit, data);
        return hits.map((r) => ({
          id: r.id,
          student_id: r.student_id,
          tenant_id: r.tenant_id,
        }));
      },
    ),
    createMany: jest.fn(async ({ data }: { data: Partial<Row>[] }) => {
      for (const d of data) {
        table.push({
          ...(d as Row),
          id: `new-${++nextId}-sy`,
          deleted_at: null,
        });
      }
      return { count: data.length };
    }),
    update: jest.fn(
      async ({ where, data }: { where: Row; data: Partial<Row> }) => {
        const hits = table.filter((r) => matches(r, where));
        for (const hit of hits) Object.assign(hit, data);
        return hits[0];
      },
    ),
    count: jest.fn(async () => 0),
  };
  const prisma = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    student_enrollments,
    class_sections: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          sections.find((s) => matches(s, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        sections.filter((s) => matches(s, where)),
      ),
    },
    grade_levels: {
      findMany: jest.fn(byIds),
      findFirst: jest.fn(async () => ({ id: GRADE })),
    },
    academic_years: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        years.filter((y) => matches(y, where)),
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          years.find((y) => matches(y, where)) ?? null,
      ),
    },
    students: { findMany: jest.fn(byIds), findFirst: jest.fn() },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: 'policy-v1-fx',
        configuration: { prerequisite_kinds: ['admission_decision'] },
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, table };
}

async function service(years: Row[], rows: Row[]) {
  const h = harness(years, rows);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EnrollmentsPromotionsService,
      { provide: PrismaService, useValue: asPrisma(h.prisma) },
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
    ],
  }).compile();
  return { ...h, svc: module.get(EnrollmentsPromotionsService) };
}

const statusOf = (table: Row[], id: string) =>
  table.find((r) => r.id === id)?.status;

describe('enrollments-8: batch promotion source year (INV-TRUTH-040, INV-TENANCY-013)', () => {
  it('explicit source: rows of that year promote, rows of another year are conflicted', async () => {
    const { svc, table } = await service(YEARS, [
      enrolment('e-2025', 'st-1', Y2025),
      enrolment('e-2026', 'st-2', Y2026),
    ]);
    const results = await svc.batchPromote(
      T,
      ['e-2025', 'e-2026'],
      TO_SECTION,
      GRADE,
      TARGET,
      null,
      Y2025,
    );
    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ enrollmentId: 'e-2025', success: true }),
        expect.objectContaining({
          enrollmentId: 'e-2026',
          success: false,
          error: expect.stringMatching(/^Conflicted/),
        }),
      ]),
    );
    expect(statusOf(table, 'e-2025')).toBe('completed');
    expect(statusOf(table, 'e-2026')).toBe('enrolled');
  });

  it('derived source: the immediate predecessor by start date, not an older year', async () => {
    const { svc, table } = await service(YEARS, [
      enrolment('e-2025', 'st-1', Y2025),
      enrolment('e-2026', 'st-2', Y2026),
    ]);
    const results = await svc.batchPromote(
      T,
      ['e-2025', 'e-2026'],
      TO_SECTION,
      GRADE,
      TARGET,
    );
    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ enrollmentId: 'e-2026', success: true }),
        expect.objectContaining({
          enrollmentId: 'e-2025',
          success: false,
          error: expect.stringMatching(/^Conflicted/),
        }),
      ]),
    );
    expect(statusOf(table, 'e-2026')).toBe('completed');
    expect(statusOf(table, 'e-2025')).toBe('enrolled');
  });

  it('no earlier year: the whole batch is refused with a typed answer and nothing is written', async () => {
    const { svc, table, prisma } = await service(
      [year(TARGET, '2027-01-01'), year('year-later-sy', '2028-01-01')],
      [enrolment('e-1', 'st-1', Y2026)],
    );
    const attempt = svc.batchPromote(T, ['e-1'], TO_SECTION, GRADE, TARGET);
    await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'ENROLLMENT.PROMOTION.SOURCE_YEAR_REQUIRED' },
    });
    expect(statusOf(table, 'e-1')).toBe('enrolled');
    expect(
      prisma.student_enrollments.updateManyAndReturn,
    ).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('two predecessors with the same start date: refused, nothing is written', async () => {
    const { svc, table } = await service(
      [
        year(TARGET, '2027-01-01'),
        year('year-a-sy', '2026-01-01'),
        year('year-b-sy', '2026-01-01'),
        year(Y2024, '2024-01-01'),
      ],
      [enrolment('e-1', 'st-1', 'year-a-sy')],
    );
    await expect(
      svc.batchPromote(T, ['e-1'], TO_SECTION, GRADE, TARGET),
    ).rejects.toMatchObject({
      response: { code: 'ENROLLMENT.PROMOTION.SOURCE_YEAR_REQUIRED' },
    });
    expect(statusOf(table, 'e-1')).toBe('enrolled');
  });

  it('a learner of another school is conflicted and never promoted', async () => {
    const { svc, table } = await service(YEARS, [
      enrolment('e-mine', 'st-1', Y2026),
      enrolment('e-other-school', 'st-2', Y2026, OTHER_SCHOOL),
    ]);
    const results = await svc.batchPromote(
      T,
      ['e-mine', 'e-other-school'],
      TO_SECTION,
      GRADE,
      TARGET,
      null,
      Y2026,
    );
    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ enrollmentId: 'e-mine', success: true }),
        expect.objectContaining({
          enrollmentId: 'e-other-school',
          success: false,
          error: expect.stringMatching(/^Conflicted/),
        }),
      ]),
    );
    expect(statusOf(table, 'e-other-school')).toBe('enrolled');
  });

  it('an id that exists nowhere in the tenant is still "Not found", not conflicted', async () => {
    const { svc } = await service(YEARS, [enrolment('e-1', 'st-1', Y2026)]);
    const results = await svc.batchPromote(
      T,
      ['e-1', 'e-missing'],
      TO_SECTION,
      GRADE,
      TARGET,
    );
    expect(results).toContainEqual(
      expect.objectContaining({
        enrollmentId: 'e-missing',
        error: 'Not found',
      }),
    );
  });

  it("tenant isolation: another tenant's year id as the source is the unknown-year 404", async () => {
    const { svc, table } = await service(YEARS, [
      enrolment('e-1', 'st-1', Y2026),
    ]);
    await expect(
      svc.batchPromote(
        T,
        ['e-1'],
        TO_SECTION,
        GRADE,
        TARGET,
        null,
        FOREIGN_YEAR,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(statusOf(table, 'e-1')).toBe('enrolled');
  });
});
