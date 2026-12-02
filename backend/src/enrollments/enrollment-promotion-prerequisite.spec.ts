import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * PROFILE-R2 item 3b (promotion path). The versioned enrolment prerequisite
 * (policy v1, enrolment-prerequisite-policy.helper.ts) gates single enrolment
 * and the learner batch; a promotion that creates a student_enrollments row
 * must pass the same gate BEFORE the enrolled->completed claim. The fake below
 * evaluates the real WHERE clauses, so a dropped tenant or school predicate
 * lets the foreign row through and the spec fails.
 */
const TENANT = 'tenant-pp';
const SCHOOL = 'school-pp';
const OTHER_SCHOOL = 'school-other-pp';
const FROM_SECTION = 'section-from-pp';
const TO_SECTION = 'section-to-pp';
const GRADE = 'grade-pp';
const SOURCE_YEAR = 'year-2026-pp';
const TARGET_YEAR = 'year-2027-pp';
const REFUSED_CODE = 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED';
const NOT_CONFIGURED_CODE = 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED';

const enrollment = (
  over: Partial<Row> & { id: string; student_id: string },
): Row => ({
  tenant_id: TENANT,
  academic_year_id: SOURCE_YEAR,
  class_section_id: FROM_SECTION,
  grade_level_id: GRADE,
  status: 'enrolled',
  deleted_at: null,
  students: { tenant_id: TENANT, organization_id: SCHOOL },
  ...over,
});

const learner = (
  id: string,
  current_status: string,
  organization_id: string = SCHOOL,
): Row => ({
  id,
  tenant_id: TENANT,
  organization_id,
  deleted_at: null,
  current_status,
});

function harness(opts: { policy: boolean; learners: Row[]; rows: Row[] }) {
  const table: Row[] = opts.rows.map((r) => ({ ...r }));
  let nextId = 0;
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
          id: `new-${++nextId}-pp`,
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
  const students = {
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      opts.learners.filter((l) => matches(l, where)).map((l) => ({ ...l })),
    ),
    findFirst: jest.fn(),
  };
  const prisma = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    student_enrollments,
    students,
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn(async () =>
        opts.policy
          ? {
              id: 'policy-v1-pp',
              configuration: { prerequisite_kinds: ['admission_decision'] },
            }
          : null,
      ),
    },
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
    grade_levels: {
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({
            id,
            grade_level_id: null,
            academic_year_id: null,
          })),
      ),
      findFirst: jest.fn(async () => ({ id: GRADE })),
    },
    academic_years: {
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({
            id,
            grade_level_id: null,
            academic_year_id: null,
          })),
      ),
      findFirst: jest.fn(async () => ({
        id: TARGET_YEAR,
        status: 'active',
        end_date: new Date('2099-12-31'),
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, table, student_enrollments, students };
}

async function service(opts: {
  policy: boolean;
  learners: Row[];
  rows: Row[];
}) {
  const h = harness(opts);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EnrollmentsPromotionsService,
      { provide: PrismaService, useValue: asPrisma(h.prisma) },
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
    ],
  }).compile();
  return { ...h, svc: module.get(EnrollmentsPromotionsService) };
}

const promotedRowsFor = (table: Row[], studentId: string) =>
  table.filter(
    (r) => r.student_id === studentId && r.class_section_id === TO_SECTION,
  );

const batch = (svc: EnrollmentsPromotionsService, ids: string[]) =>
  svc.batchPromote(
    TENANT,
    ids,
    TO_SECTION,
    GRADE,
    TARGET_YEAR,
    null,
    SOURCE_YEAR,
  );

describe('PROFILE-R2 3b: promotion creates a membership only when the policy gate passes', () => {
  it.each(['ended', 'archived'])(
    'Q15: %s target year refuses both promotion paths before source completion',
    async (state) => {
      const h = await service({
        policy: true,
        learners: [learner('student-ok-pp', 'active')],
        rows: [enrollment({ id: 'src-ok-pp', student_id: 'student-ok-pp' })],
      });
      h.prisma.academic_years.findFirst.mockResolvedValue({
        id: TARGET_YEAR,
        status: state === 'archived' ? 'archived' : 'active',
        end_date: new Date(state === 'ended' ? '2000-01-01' : '2099-12-31'),
      });
      await expect(batch(h.svc, ['src-ok-pp'])).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PERIOD_NOT_OPEN' },
      });
      await expect(
        h.svc.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PERIOD_NOT_OPEN' },
      });
      expect(h.student_enrollments.updateManyAndReturn).not.toHaveBeenCalled();
      expect(h.student_enrollments.createMany).not.toHaveBeenCalled();
      expect(h.table[0].status).toBe('enrolled');
    },
  );
  it.each(['active', 'admitted', 'enrolled'])(
    'a permitted learner (status %s) is promoted by batchPromote',
    async (status) => {
      const { svc, table } = await service({
        policy: true,
        learners: [learner('student-ok-pp', status)],
        rows: [enrollment({ id: 'src-ok-pp', student_id: 'student-ok-pp' })],
      });
      const results = await batch(svc, ['src-ok-pp']);
      expect(results).toEqual([
        expect.objectContaining({ enrollmentId: 'src-ok-pp', success: true }),
      ]);
      expect(promotedRowsFor(table, 'student-ok-pp')).toHaveLength(1);
      expect(table.find((r) => r.id === 'src-ok-pp')?.status).toBe('completed');
    },
  );

  it('a permitted learner is promoted by promote() (single class section)', async () => {
    const { svc, table } = await service({
      policy: true,
      learners: [learner('student-ok-pp', 'active')],
      rows: [enrollment({ id: 'src-ok-pp', student_id: 'student-ok-pp' })],
    });
    await expect(
      svc.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR),
    ).resolves.toEqual({ promoted: 1, failed: 0 });
    expect(promotedRowsFor(table, 'student-ok-pp')).toHaveLength(1);
  });

  it('a withdrawn learner is refused by batchPromote: no membership row, source not completed', async () => {
    const { svc, table, student_enrollments } = await service({
      policy: true,
      learners: [learner('student-out-pp', 'withdrawn')],
      rows: [enrollment({ id: 'src-out-pp', student_id: 'student-out-pp' })],
    });
    const results = await batch(svc, ['src-out-pp']);
    expect(results).toEqual([
      { enrollmentId: 'src-out-pp', success: false, error: REFUSED_CODE },
    ]);
    expect(promotedRowsFor(table, 'student-out-pp')).toHaveLength(0);
    expect(table.find((r) => r.id === 'src-out-pp')?.status).toBe('enrolled');
    expect(
      table.find((r) => r.id === 'src-out-pp')?.completion_date,
    ).toBeUndefined();
    expect(student_enrollments.updateManyAndReturn).not.toHaveBeenCalled();
    expect(student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('a withdrawn learner is refused by promote(): counted failed, no membership row', async () => {
    const { svc, table, student_enrollments } = await service({
      policy: true,
      learners: [learner('student-out-pp', 'withdrawn')],
      rows: [enrollment({ id: 'src-out-pp', student_id: 'student-out-pp' })],
    });
    await expect(
      svc.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR),
    ).resolves.toEqual({ promoted: 0, failed: 1 });
    expect(promotedRowsFor(table, 'student-out-pp')).toHaveLength(0);
    expect(table.find((r) => r.id === 'src-out-pp')?.status).toBe('enrolled');
    expect(student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('school predicate: a permitted learner of another school is refused by promote()', async () => {
    const { svc, table } = await service({
      policy: true,
      learners: [learner('student-other-pp', 'active', OTHER_SCHOOL)],
      rows: [
        enrollment({
          id: 'src-other-pp',
          student_id: 'student-other-pp',
          students: { tenant_id: TENANT, organization_id: OTHER_SCHOOL },
        }),
      ],
    });
    await expect(
      svc.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR),
    ).resolves.toEqual({ promoted: 0, failed: 1 });
    expect(promotedRowsFor(table, 'student-other-pp')).toHaveLength(0);
  });

  it('policy not configured refuses batchPromote with the existing code, writing nothing', async () => {
    const { svc, table, student_enrollments } = await service({
      policy: false,
      learners: [learner('student-ok-pp', 'active')],
      rows: [enrollment({ id: 'src-ok-pp', student_id: 'student-ok-pp' })],
    });
    const err = await batch(svc, ['src-ok-pp']).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err).toMatchObject({ response: { code: NOT_CONFIGURED_CODE } });
    expect(promotedRowsFor(table, 'student-ok-pp')).toHaveLength(0);
    expect(table.find((r) => r.id === 'src-ok-pp')?.status).toBe('enrolled');
    expect(student_enrollments.updateManyAndReturn).not.toHaveBeenCalled();
    expect(student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('policy not configured refuses promote() with the existing code, writing nothing', async () => {
    const { svc, table, student_enrollments } = await service({
      policy: false,
      learners: [learner('student-ok-pp', 'active')],
      rows: [enrollment({ id: 'src-ok-pp', student_id: 'student-ok-pp' })],
    });
    const err = await svc
      .promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err).toMatchObject({ response: { code: NOT_CONFIGURED_CODE } });
    expect(promotedRowsFor(table, 'student-ok-pp')).toHaveLength(0);
    expect(student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('a retry after the status refusal writes nothing and is refused again', async () => {
    const { svc, table, student_enrollments } = await service({
      policy: true,
      learners: [learner('student-out-pp', 'withdrawn')],
      rows: [enrollment({ id: 'src-out-pp', student_id: 'student-out-pp' })],
    });
    const first = await batch(svc, ['src-out-pp']);
    const retry = await batch(svc, ['src-out-pp']);
    expect(first).toEqual(retry);
    expect(retry).toEqual([
      { enrollmentId: 'src-out-pp', success: false, error: REFUSED_CODE },
    ]);
    expect(table.filter((r) => r.class_section_id === TO_SECTION)).toHaveLength(
      0,
    );
    expect(table.find((r) => r.id === 'src-out-pp')?.status).toBe('enrolled');
    expect(student_enrollments.createMany).not.toHaveBeenCalled();
  });
});
