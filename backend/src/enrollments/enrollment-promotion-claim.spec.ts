import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * Convergence repro, enrollments candidates c1r2 / c2r2 / c2r3 / c2r4 on
 * enrollments-promotions.service.ts:147-156 and
 * enrollment-promotion-writer.ts:105 (INV-VERIFY-068 "official-record"
 * integrity; INV-TENANCY-001 "a Prisma call on a tenant-scoped model with no
 * tenant_id in its filter").
 *
 *  A. the claim flips the source row to `completed` BEFORE the writer decides
 *     which students it skips (already active in the target year). The skipped
 *     student is reported as failed, yet the source enrolment is left completed
 *     with no promoted_to link.
 *  B. the writer's back-link update is keyed on `id` alone (no tenant predicate).
 *
 * The in-memory Prisma double evaluates the real WHERE clauses. For B the
 * fixture places a foreign-tenant row under the same id: in a real database the
 * primary key makes that impossible, so B is reproduced as a predicate-presence
 * check on the write, not as a demonstrated cross-tenant leak.
 */
const TENANT = 'tenant-fx';
const FROM_SECTION = 'section-from-fx';
const TO_SECTION = 'section-to-fx';
const OTHER_SECTION = 'section-other-fx';
const TARGET_YEAR = 'year-2027-fx';
const SOURCE_YEAR = 'year-2026-fx';
const GRADE = 'grade-fx';
const SCHOOL = 'school-fx';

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

function harness(rows: Row[]) {
  const table: Row[] = rows.map((r) => ({ ...r }));
  let nextId = 0;
  const echo = ({ where }: { where: { id: { in: string[] } } }) =>
    Promise.resolve(
      where.id.in.map((id) => ({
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
          id: `new-${++nextId}-fx`,
          deleted_at: null,
        });
      }
      return { count: data.length };
    }),
    // Predicate-honouring fake: every row the WHERE selects is written.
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
      findMany: jest.fn(echo),
      findFirst: jest.fn(async () => ({ id: GRADE })),
    },
    academic_years: {
      findMany: jest.fn(echo),
      findFirst: jest.fn(async () => ({
        id: TARGET_YEAR,
        status: 'active',
        end_date: new Date('2099-12-31'),
      })),
    },
    students: { findMany: jest.fn(echo), findFirst: jest.fn() },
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

async function service(rows: Row[]) {
  const h = harness(rows);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EnrollmentsPromotionsService,
      { provide: PrismaService, useValue: asPrisma(h.prisma) },
      { provide: AuditService, useValue: { logAwait: jest.fn() } },
    ],
  }).compile();
  return { ...h, svc: module.get(EnrollmentsPromotionsService) };
}

describe('c1r2/c2r2-c2r4 repro: a skipped student keeps their source enrolment (INV-VERIFY-068)', () => {
  it('REPRO batchPromote: a student already active in the target year keeps their source row enrolled', async () => {
    const { svc, table } = await service([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);
    await svc.batchPromote(
      TENANT,
      ['src-1-fx'],
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
      null,
      SOURCE_YEAR,
    );
    expect(table.find((r) => r.id === 'src-1-fx')?.status).toBe('enrolled');
  });

  it('REPRO promote: a blocked student keeps their source row enrolled; the rest promote', async () => {
    const { svc, table } = await service([
      row({ id: 'src-1-fx', student_id: 'student-1-fx' }),
      row({ id: 'src-2-fx', student_id: 'student-2-fx' }),
      row({
        id: 'other-1-fx',
        student_id: 'student-1-fx',
        class_section_id: OTHER_SECTION,
        academic_year_id: TARGET_YEAR,
      }),
    ]);
    await svc.promote(TENANT, FROM_SECTION, TO_SECTION, GRADE, TARGET_YEAR);
    expect(table.find((r) => r.id === 'src-1-fx')?.status).toBe('enrolled');
    expect(table.find((r) => r.id === 'src-2-fx')?.status).toBe('completed');
  });
});

describe('c1r1/c1r2 repro: the promotion back-link write is tenant-scoped (INV-TENANCY-001)', () => {
  it('REPRO: the promoted_to write does not touch a foreign-tenant row', async () => {
    const { svc, table } = await service([
      // Foreign-tenant row first, under the same id as the tenant's source row.
      row({
        id: 'src-2-fx',
        student_id: 'foreign-fx',
        tenant_id: 'other-tenant-fx',
      }),
      row({ id: 'src-2-fx', student_id: 'student-2-fx' }),
    ]);
    await svc.batchPromote(
      TENANT,
      ['src-2-fx'],
      TO_SECTION,
      GRADE,
      TARGET_YEAR,
      null,
      SOURCE_YEAR,
    );
    const foreign = table.find((r) => r.tenant_id === 'other-tenant-fx');
    expect(foreign?.promoted_to).toBeUndefined();
  });
});
