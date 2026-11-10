import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { listClassesForActor } from './classes-list-query.helper';
import { listClassSectionsPage } from './classes-sections-pagination.helper';

/**
 * INV-TENANCY-013 — class lists. The caller's school scope comes from the role
 * rows that authorize the register, never from a query parameter; the fake
 * evaluates the WHERE the code sends.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';
const NOW = new Date('2026-10-19T00:00:00Z');

const classes: Row[] = [
  ['c1', S1],
  ['c2', S1],
  ['c3', S2],
].map(([id, organization_id]) => ({
  id,
  tenant_id: A,
  organization_id,
  is_active: true,
  class_sections: [],
}));
classes.push({
  id: 'cb',
  tenant_id: 'tenant-b',
  organization_id: 'school-b',
  is_active: true,
  class_sections: [],
});

const sections: Row[] = [
  ['sec1', S1],
  ['sec2', S2],
].map(([id, organization_id]) => ({
  id,
  tenant_id: A,
  is_active: true,
  created_at: NOW,
  classes: { tenant_id: A, organization_id },
}));
sections.push({
  id: 'secb',
  tenant_id: 'tenant-b',
  is_active: true,
  created_at: NOW,
  classes: { tenant_id: 'tenant-b', organization_id: 'school-b' },
});

const gradeLevels: Row[] = [
  { id: 'g1', tenant_id: A, organization_id: S1 },
  { id: 'g2', tenant_id: A, organization_id: S2 },
  { id: 'gb', tenant_id: 'tenant-b', organization_id: 'school-b' },
];

const roleRows: Record<string, Row[]> = {
  'school-1-admin': [{ role: 'admin', organization_id: S1 }],
  'tenant-admin': [{ role: 'admin', organization_id: null }],
  // A student row never donates a school to the class register.
  'admin-1-student-2': [
    { role: 'admin', organization_id: S1 },
    { role: 'student', organization_id: S2 },
  ],
  nobody: [],
};

const ids = (rows: Row[]) => rows.map((row) => row.id);

describe('class lists are school-scoped (INV-TENANCY-013)', () => {
  let prisma: PrismaService;
  let gradeLevelsService: ClassesGradeLevelsService;

  beforeEach(async () => {
    const fake: any = {
      $queryRaw: jest.fn(async () => [
        { now: new Date('2026-11-10T07:00:00.000Z') },
      ]),
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(fake),
      ),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: A }) },
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          where.tenant_id === A
            ? (roleRows[where.user_id as string] ?? [])
            : [],
        ),
      },
      classes: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          classes.filter((row) => matches(row, where)),
        ),
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            classes.filter((row) => matches(row, where)).length,
        ),
      },
      class_sections: {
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
            sections
              .filter((row) => matches(row, where))
              .slice(skip, take === undefined ? undefined : skip + take),
        ),
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            sections.filter((row) => matches(row, where)).length,
        ),
      },
      grade_levels: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          gradeLevels.filter((row) => matches(row, where)),
        ),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ClassesGradeLevelsService,
        { provide: PrismaService, useValue: fake },
      ],
    }).compile();
    prisma = module.get(PrismaService);
    gradeLevelsService = module.get(ClassesGradeLevelsService);
  });

  describe('GET /classes', () => {
    it('a school-1 admin lists and counts only school 1', async () => {
      const page = await listClassesForActor(prisma, 'school-1-admin');
      expect(ids(page.data)).toEqual(['c1', 'c2']);
      expect(page.meta.total).toBe(2);
    });

    it('a tenant-wide admin lists its whole tenant, never another', async () => {
      const page = await listClassesForActor(prisma, 'tenant-admin');
      expect(ids(page.data)).toEqual(['c1', 'c2', 'c3']);
    });

    it('a school donated by a non-register role row is not listed', async () => {
      const page = await listClassesForActor(prisma, 'admin-1-student-2');
      expect(ids(page.data)).toEqual(['c1', 'c2']);
    });

    it('a caller whose rows do not authorize the register is refused', async () => {
      await expect(listClassesForActor(prisma, 'nobody')).rejects.toThrow(
        'No role row authorizes this organization-scoped operation',
      );
    });
  });

  describe('GET /classes/sections', () => {
    it('a school-1 admin lists only school-1 sections', async () => {
      const page = await listClassSectionsPage(prisma, 'school-1-admin', {
        page: 1,
      });
      expect(ids(page.data)).toEqual(['sec1']);
      expect(page.meta.total).toBe(1);
    });

    it('FR-001/FR-002 a school-1 admin page is labelled SNAPSHOT: cohort_total excludes school 2 sections', async () => {
      const page = await listClassSectionsPage(prisma, 'school-1-admin', {
        page: 1,
        limit: 1,
      });
      expect(page.meta).toMatchObject({
        total: 1,
        cohort_total: 1,
        page_count: 1,
        completeness: 'SNAPSHOT',
        as_of: '2026-11-10T07:00:00.000Z',
      });
      expect(page.meta).toHaveProperty(
        'scope_digest',
        expect.stringMatching(/^[a-f0-9]{64}$/),
      );
    });

    it('a tenant-wide admin lists its whole tenant, never another', async () => {
      const page = await listClassSectionsPage(prisma, 'tenant-admin', {
        page: 1,
      });
      expect(ids(page.data)).toEqual(['sec1', 'sec2']);
    });
  });

  describe('GET /classes/grade-levels', () => {
    it('a school-1 admin lists only school-1 grade levels', async () => {
      await expect(
        gradeLevelsService.findAllGradeLevels('school-1-admin'),
      ).resolves.toEqual([gradeLevels[0]]);
    });

    it('a tenant-wide admin lists its whole tenant, never another', async () => {
      const rows = await gradeLevelsService.findAllGradeLevels('tenant-admin');
      expect(ids(rows)).toEqual(['g1', 'g2']);
    });
  });
});
