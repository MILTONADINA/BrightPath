import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * F0745 (remaining path) — the PROMOTION writer's duplicate guard was scoped to
 * the TARGET SECTION, so it only saw students already active in the section
 * being promoted into. A student holding a live enrolment in ANY OTHER section
 * of the target academic year was promoted anyway and ended up on two live
 * rosters for one year: double attendance, double class reporting, double fee
 * generation.
 *
 * Neither database constraint catches it — `student_enrollments_active_unique`
 * (migration 20260717000000) is `(student_id, class_section_id,
 * academic_year_id)`, and `@@unique([student_id, academic_year_id, term_id])`
 * never fires because promotion leaves `term_id` NULL and Postgres treats NULLs
 * as distinct. The application read is the only enforcement.
 *
 * The Prisma double below is a real fixture table honouring the WHERE clause,
 * so a section-scoped guard cannot coincidentally pass: it must actually look
 * across sections.
 */

const TENANT = 'tenant-fx';
const FROM_SECTION = 'section-from-fx';
const TO_SECTION = 'section-to-fx';
const OTHER_SECTION = 'section-other-fx';
const TARGET_YEAR = 'year-2027-fx';
const SOURCE_YEAR = 'year-2026-fx';
const SCHOOL = 'school-fx';
const GRADE = 'grade-fx';

type Row = {
  id: string;
  tenant_id: string;
  student_id: string;
  academic_year_id: string;
  class_section_id: string;
  grade_level_id: string;
  status: string;
  deleted_at: Date | null;
  completion_date?: Date | null;
  promoted_to?: string | null;
};

const row = (over: Partial<Row> & { id: string; student_id: string }): Row => ({
  tenant_id: TENANT,
  academic_year_id: SOURCE_YEAR,
  class_section_id: FROM_SECTION,
  grade_level_id: GRADE,
  status: 'enrolled',
  deleted_at: null,
  students: { tenant_id: TENANT, organization_id: SCHOOL },
  ...over,
});

function matches(r: Row, where: Record<string, unknown>): boolean {
  for (const [key, cond] of Object.entries(where ?? {})) {
    const value = (r as unknown as Record<string, unknown>)[key];
    if (cond === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }
    if (cond && typeof cond === 'object' && 'in' in cond) {
      if (!(cond as { in: unknown[] }).in.includes(value)) return false;
      continue;
    }
    if (cond && typeof cond === 'object' && 'is' in cond) {
      // to-one relation filter (the promotion's school predicate on `students`)
      if (!value || !matches(value as Row, (cond as { is: Row }).is)) {
        return false;
      }
      continue;
    }
    if (cond && typeof cond === 'object' && 'not' in cond) {
      if ((cond as { not: unknown }).not === value) return false;
      continue;
    }
    if (value !== cond) return false;
  }
  return true;
}

function project(r: Row, select?: Record<string, boolean>) {
  if (!select) return { ...r };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(select)) {
    out[key] = (r as unknown as Record<string, unknown>)[key];
  }
  return out;
}

function buildHarness(rows: Row[]) {
  const table: Row[] = rows.map((r) => ({ ...r }));
  let nextId = 0;
  const echoIds = ({ where }: { where: { id: { in: string[] } } }) =>
    Promise.resolve(
      where.id.in.map((id) => ({
        id,
        grade_level_id: null,
        academic_year_id: null,
      })),
    );
  const enrollments = {
    findMany: jest.fn(
      async ({
        where,
        select,
        distinct,
      }: {
        where: Record<string, unknown>;
        select?: Record<string, boolean>;
        distinct?: string[];
      }) => {
        let hits = table.filter((r) => matches(r, where));
        if (distinct?.includes('student_id')) {
          const seen = new Set<string>();
          hits = hits.filter((r) =>
            seen.has(r.student_id) ? false : (seen.add(r.student_id), true),
          );
        }
        return hits.map((r) => project(r, select));
      },
    ),
    updateManyAndReturn: jest.fn(
      async ({
        where,
        data,
        select,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
        select?: Record<string, boolean>;
      }) => {
        const hits = table.filter((r) => matches(r, where));
        for (const hit of hits) Object.assign(hit, data);
        return hits.map((r) => project(r, select));
      },
    ),
    createMany: jest.fn(async ({ data }: { data: Partial<Row>[] }) => {
      for (const d of data) {
        table.push({
          ...(d as Row),
          id: `new-${++nextId}-fx`,
          deleted_at: null,
        });
      }
      return { count: data.length };
    }),
    update: jest.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Row>;
      }) => {
        const hit = table.find((r) => r.id === where.id);
        if (hit) Object.assign(hit, data);
        return hit;
      },
    ),
    count: jest.fn(async () => 0),
  };
  const prisma = {
    student_enrollments: enrollments,
    // capacity null = unlimited; null grade/year makes placement coherence a no-op.
    class_sections: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        grade_level_id: null,
        academic_year_id: null,
        capacity: null,
        classes: { organization_id: SCHOOL },
      })),
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({
            id,
            grade_level_id: null,
            academic_year_id: null,
            capacity: null,
          })),
      ),
    },
    grade_levels: { findMany: jest.fn(echoIds), findFirst: jest.fn() },
    academic_years: {
      findMany: jest.fn(echoIds),
      findFirst: jest.fn(async () => ({
        id: SOURCE_YEAR,
        status: 'active',
        end_date: new Date('2099-12-31'),
      })),
    },
    students: {
      // Q15 period lifecycle is independent of the source roster's status.
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id, current_status: 'active' })),
      ),
      findFirst: jest.fn(),
    },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: 'policy-v1-fx',
        configuration: { prerequisite_kinds: ['admission_decision'] },
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    $executeRaw: jest.fn().mockResolvedValue(0),
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, table };
}

async function makeService(rows: Row[]) {
  const harness = buildHarness(rows);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EnrollmentsPromotionsService,
      { provide: PrismaService, useValue: harness.prisma },
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
    ],
  }).compile();
  return {
    ...harness,
    service: module.get<EnrollmentsPromotionsService>(
      EnrollmentsPromotionsService,
    ),
  };
}

const liveInYear = (table: Row[], studentId: string, yearId: string) =>
  table.filter(
    (r) =>
      r.deleted_at === null &&
      r.tenant_id === TENANT &&
      r.student_id === studentId &&
      r.academic_year_id === yearId &&
      ['active', 'enrolled'].includes(r.status),
  );

describe('promotion active natural key (F0745, remaining path)', () => {
  it('REGRESSION: does not promote a student already active in ANOTHER section of the target year', async () => {
    const { service, prisma, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      // student-1 was already placed into a DIFFERENT section of the target year.
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    // INV-CONC-017: the blocked source row is never claimed, so nothing is inserted.
    expect(prisma.student_enrollments.createMany).not.toHaveBeenCalled();
    expect(table.find((r) => r.id === 'src-1-fx')?.status).toBe('enrolled');
    const live = liveInYear(table, 'student-1-fx', TARGET_YEAR);
    expect(live).toHaveLength(1);
    expect(live[0].id).toBe('other-1-fx');
    expect(result).toEqual({ promoted: 0, failed: 1 });
  });

  it('REGRESSION: batchPromote reports the real reason, not a write failure', async () => {
    const { service, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const results = await service.batchPromote(
      TENANT,
      ['src-1-fx'],
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
      null,
      SOURCE_YEAR,
    );

    expect(results).toEqual([
      {
        enrollmentId: 'src-1-fx',
        success: false,
        newEnrollmentId: undefined,
        error:
          'Student already has an active enrollment for this academic year',
      },
    ]);
    expect(liveInYear(table, 'student-1-fx', TARGET_YEAR)).toHaveLength(1);
  });

  it('REGRESSION: a legacy "active" status row in another section blocks too', async () => {
    const { service, prisma } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
        status: 'active',
      }),
    ]);

    await service.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR);

    // INV-CONC-017: the blocked source row is never claimed, so nothing is inserted.
    expect(prisma.student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('PRESERVATION: the normal year-to-year promotion still runs end to end', async () => {
    const { service, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({ id: 'src-2-fx', student_id: 'student-2-fx' }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    expect(result).toEqual({ promoted: 2, failed: 0 });
    for (const studentId of ['student-1-fx', 'student-2-fx']) {
      const live = liveInYear(table, studentId, TARGET_YEAR);
      expect(live).toHaveLength(1);
      expect(live[0].class_section_id).toBe(TO_SECTION);
    }
    // Sources closed and back-linked, not left live.
    const sources = table.filter((r) => r.id.startsWith('src-'));
    expect(sources.every((r) => r.status === 'completed')).toBe(true);
    expect(sources.every((r) => !!r.promoted_to)).toBe(true);
  });

  it('PRESERVATION: a SAME-year section promotion still works (own claim is not self-blocking)', async () => {
    const { service, table } = await makeService([
      row({
        id: 'src-1-fx',
        student_id: 'student-1-fx',
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    expect(result).toEqual({ promoted: 1, failed: 0 });
    const live = liveInYear(table, 'student-1-fx', TARGET_YEAR);
    expect(live).toHaveLength(1);
    expect(live[0].class_section_id).toBe(TO_SECTION);
  });

  it('PRESERVATION: an idempotent replay into the TARGET section stays success:true', async () => {
    const { service, prisma } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'already-1-fx',
        student_id: 'student-1-fx',
        class_section_id: TO_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const results = await service.batchPromote(
      TENANT,
      ['src-1-fx'],
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
      null,
      SOURCE_YEAR,
    );

    expect(results).toEqual([
      {
        enrollmentId: 'src-1-fx',
        success: true,
        newEnrollmentId: 'already-1-fx',
        error: undefined,
      },
    ]);
    expect(prisma.student_enrollments.createMany).toHaveBeenCalledWith({
      data: [],
    });
  });

  it('PRESERVATION: a withdrawn / soft-deleted row in another section does not block', async () => {
    const { service, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'withdrawn-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
        status: 'withdrawn',
      }),
      row({
        id: 'deleted-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
        deleted_at: new Date('2026-01-01T00:00:00.000Z'),
      }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    expect(result).toEqual({ promoted: 1, failed: 0 });
    expect(liveInYear(table, 'student-1-fx', TARGET_YEAR)).toHaveLength(1);
  });

  it('PRESERVATION: another tenant’s active row for the same student+year does not block', async () => {
    const { service, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'foreign-1-fx',
        student_id: 'student-1-fx',
        tenant_id: 'other-tenant-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    expect(result).toEqual({ promoted: 1, failed: 0 });
    expect(liveInYear(table, 'student-1-fx', TARGET_YEAR)).toHaveLength(1);
  });

  it('PRESERVATION: only the blocked student is skipped; the rest of the roster promotes', async () => {
    const { service, table } = await makeService([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({ id: 'src-2-fx', student_id: 'student-2-fx' }),
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);

    const result = await service.promote(
      TENANT,
      FROM_SECTION,
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
    );

    expect(result).toEqual({ promoted: 1, failed: 1 });
    expect(liveInYear(table, 'student-1-fx', TARGET_YEAR)).toHaveLength(1);
    const promoted = liveInYear(table, 'student-2-fx', TARGET_YEAR);
    expect(promoted).toHaveLength(1);
    expect(promoted[0].class_section_id).toBe(TO_SECTION);
  });
});
