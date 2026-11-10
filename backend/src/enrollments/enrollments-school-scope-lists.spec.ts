import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { studentReadScopeWhere } from '../common/guards/school-scoped-resource.guards';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { StudentEnrollmentsCompatService } from './student-enrollments-compat.service';

/**
 * INV-TENANCY-013 — enrolment lists and aggregates. The fake evaluates the
 * WHERE the code sends, so a dropped school predicate shows up as a wrong
 * row set or count. Tenant-wide figures go only to a tenant-wide principal.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';

const enrollments: Row[] = [
  ['e1', 's1-a', S1, 'enrolled'],
  ['e2', 's1-b', S1, 'enrolled'],
  ['e3', 's1-c', S1, 'withdrawn'],
  ['e4', 's2-a', S2, 'enrolled'],
  ['e5', 's2-b', S2, 'withdrawn'],
].map(([id, student_id, organization_id, status]) => ({
  id,
  tenant_id: A,
  student_id,
  status,
  deleted_at: null,
  academic_year_id: 'year-1',
  class_section_id: organization_id === S1 ? 'sec-1' : 'sec-2',
  students: { tenant_id: A, organization_id },
}));
enrollments.push({
  id: 'eb',
  tenant_id: 'tenant-b',
  student_id: 'b-a',
  status: 'enrolled',
  deleted_at: null,
  academic_year_id: 'year-1',
  class_section_id: 'sec-b',
  students: { tenant_id: 'tenant-b', organization_id: 'school-b' },
});

// Enrolment of a soft-deleted student of school 1: never listed or counted.
enrollments.push({
  id: 'e-del',
  tenant_id: A,
  student_id: 's1-del',
  status: 'enrolled',
  deleted_at: null,
  academic_year_id: 'year-1',
  class_section_id: 'sec-1',
  students: {
    tenant_id: A,
    organization_id: S1,
    deleted_at: new Date('2026-01-01'),
  },
});

const school1 = { tenantWide: false, organizationIds: [S1] };
const wide = { tenantWide: true, organizationIds: [] };
const none = { tenantWide: false, organizationIds: [] };
/** The reader of a school-wide (admin) role row per school the scope names. */
const as = (organizationScope: {
  tenantWide: boolean;
  organizationIds: string[];
}) => ({
  userId: 'u1',
  organizationScope,
  authorizedRoleRows: organizationScope.tenantWide
    ? [{ role: 'admin', organization_id: null }]
    : organizationScope.organizationIds.map((organization_id) => ({
        role: 'admin',
        organization_id,
      })),
});
const ids = (rows: Row[]) => rows.map((row) => row.id);

describe('enrolment lists and aggregates are school-scoped (INV-TENANCY-013)', () => {
  let lists: EnrollmentsListsService;
  let query: EnrollmentsQueryService;
  let compat: StudentEnrollmentsCompatService;

  beforeEach(async () => {
    const prisma: any = {
      $queryRaw: jest.fn(async () => [
        { now: new Date('2026-11-10T07:00:00.000Z') },
      ]),
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(prisma),
      ),
      student_enrollments: {
        findMany: jest.fn(
          async ({
            where,
            skip = 0,
            take,
          }: {
            where: Row;
            skip?: number;
            take?: number;
          }) =>
            enrollments
              .filter((row) => matches(row, where))
              .slice(skip, take === undefined ? undefined : skip + take),
        ),
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            enrollments.find((row) => matches(row, where)) ?? null,
        ),
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            enrollments.filter((row) => matches(row, where)).length,
        ),
      },
      class_sections: { findFirst: jest.fn(async () => ({ capacity: 40 })) },
    };
    const module = await Test.createTestingModule({
      providers: [
        EnrollmentsListsService,
        EnrollmentsQueryService,
        StudentEnrollmentsCompatService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    lists = module.get(EnrollmentsListsService);
    query = module.get(EnrollmentsQueryService);
    compat = module.get(StudentEnrollmentsCompatService);
  });

  describe('GET /enrollments', () => {
    it('a school-1 principal lists and counts only school 1', async () => {
      const page = await lists.findAll(A, as(school1));
      expect(ids(page.data)).toEqual(['e1', 'e2', 'e3']);
      expect(page.meta.total).toBe(3);
    });

    it('FR-002 labels the school-1 count as a SNAPSHOT: cohort_total excludes school 2 and page_count is this page only', async () => {
      const page = await lists.findAll(A, as(school1), { page: 1, limit: 2 });
      expect(page.meta).toMatchObject({
        total: 3,
        cohort_total: 3,
        page_count: 2,
        hasMore: true,
        completeness: 'SNAPSHOT',
        as_of: '2026-11-10T07:00:00.000Z',
      });
      expect(page.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
      const wideMeta = (await lists.findAll(A, as(wide))).meta;
      expect(wideMeta.scope_digest).not.toBe(page.meta.scope_digest);
    });

    it('a school-1 principal cannot widen the list with a sibling section filter', async () => {
      const page = await lists.findAll(A, as(school1), {
        classSectionId: 'sec-2',
      });
      expect(page.data).toEqual([]);
      expect(page.meta.total).toBe(0);
    });

    it('a tenant-wide principal lists its whole tenant, never another', async () => {
      const page = await lists.findAll(A, as(wide));
      expect(ids(page.data)).toEqual(['e1', 'e2', 'e3', 'e4', 'e5']);
    });

    it('does not list the enrolment of a soft-deleted student', async () => {
      const page = await lists.findAll(A, as(wide));
      expect(ids(page.data)).not.toContain('e-del');
      expect(page.meta.total).toBe(5);
    });

    it('a request without scope lists nothing (fail closed)', async () => {
      const page = await lists.findAll(A, as(none));
      expect(page.data).toEqual([]);
      expect(page.meta.total).toBe(0);
    });
  });

  describe('GET /enrollments/stats', () => {
    it('a school-1 principal counts only school 1', async () => {
      await expect(query.getStats(A, as(school1))).resolves.toEqual({
        total: 3,
        active: 2,
        withdrawn: 1,
      });
    });

    it('a tenant-wide principal counts its whole tenant, never another', async () => {
      await expect(query.getStats(A, as(wide), 'year-1')).resolves.toEqual({
        total: 5,
        active: 3,
        withdrawn: 2,
      });
    });

    it('a request without scope counts nothing (fail closed)', async () => {
      await expect(query.getStats(A, as(none))).resolves.toEqual({
        total: 0,
        active: 0,
        withdrawn: 0,
      });
    });
  });

  describe('GET /student-enrollments', () => {
    it('a school-1 principal lists only school 1', async () => {
      expect(ids(await compat.list(A, as(school1)))).toEqual([
        'e1',
        'e2',
        'e3',
      ]);
      expect(
        await compat.list(A, as(school1), { classSectionId: 'sec-2' }),
      ).toEqual([]);
    });

    it('a tenant-wide principal lists its whole tenant, never another', async () => {
      expect(ids(await compat.list(A, as(wide)))).toEqual([
        'e1',
        'e2',
        'e3',
        'e4',
        'e5',
      ]);
    });

    it('a request without scope lists nothing (fail closed)', async () => {
      await expect(compat.list(A, as(none))).resolves.toEqual([]);
    });
  });

  describe('by-student / by-class / by-id reads carry the reader school (readScope)', () => {
    const readScope = (organizationScope: typeof school1) =>
      studentReadScopeWhere({ organizationScope, authorizedRoles: ['admin'] });
    const own = readScope(school1);
    const all = readScope(wide);
    const nobody = readScope(none);

    it('findByStudent / findByStudentDetailed list a sibling-school student to nobody', async () => {
      expect(ids(await lists.findByStudent(A, own, 's1-a'))).toEqual(['e1']);
      expect(await lists.findByStudent(A, own, 's2-a')).toEqual([]);
      expect(await lists.findByStudentDetailed(A, own, 's2-a')).toEqual([]);
      expect(ids(await lists.findByStudent(A, all, 's2-a'))).toEqual(['e4']);
      expect(await lists.findByStudent(A, nobody, 's1-a')).toEqual([]);
    });

    it('findByClass / findByClassDetailed list a sibling-school section to nobody', async () => {
      expect(ids(await lists.findByClass(A, own, 'sec-1'))).toEqual([
        'e1',
        'e2',
      ]);
      expect(await lists.findByClass(A, own, 'sec-2')).toEqual([]);
      expect(await lists.findByClassDetailed(A, own, 'sec-2')).toEqual([]);
      expect(await lists.findByClass(A, nobody, 'sec-1')).toEqual([]);
    });

    it('findOne 404s a sibling-school enrolment and finds an own one', async () => {
      await expect(query.findOne(A, own, 'e1')).resolves.toMatchObject({
        id: 'e1',
      });
      await expect(query.findOne(A, own, 'e4')).rejects.toThrow(
        'Enrollment not found',
      );
      await expect(query.findOne(A, all, 'e4')).resolves.toMatchObject({
        id: 'e4',
      });
    });

    it('class stats and count only count the reader school', async () => {
      await expect(query.getClassStats(A, own, 'sec-2')).resolves.toMatchObject(
        { total: 0, active: 0, withdrawn: 0 },
      );
      await expect(query.getClassStats(A, own, 'sec-1')).resolves.toMatchObject(
        { total: 3, active: 2, withdrawn: 1 },
      );
      await expect(query.getActiveCount(A, own, 'sec-2')).resolves.toBe(0);
      await expect(query.getActiveCount(A, all, 'sec-2')).resolves.toBe(1);
    });

    it('a guardian/self reader (learner-only) carries no school predicate', async () => {
      const learner = studentReadScopeWhere({
        organizationScope: none,
        authorizedRoles: ['parent'],
      });
      expect(learner).toEqual({});
      expect(ids(await lists.findByStudent(A, learner, 's2-a'))).toEqual([
        'e4',
      ]);
    });
  });
});
