import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { StudentsCoreService } from './students-core.service';
import { StudentsService } from './students.service';
import { StudentsMutationsService } from './students-mutations.service';
import { StudentsProfileService } from './students-profile.service';

/**
 * INV-TENANCY-013 — students lists and aggregates. The fake evaluates the
 * WHERE the code sends, so a dropped school predicate shows up as a wrong
 * count. Tenant-wide figures are produced only for a tenant-wide principal.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';

const students: Row[] = [
  ['s1-a', S1, 'active'],
  ['s1-b', S1, 'active'],
  ['s1-c', S1, 'suspended'],
  ['s2-a', S2, 'active'],
  ['s2-b', S2, 'suspended'],
  // Graduated and created long ago: the only `inactive` students, and the
  // ones `newThisMonth` must exclude.
  ['s1-grad', S1, 'graduated'],
  ['s2-grad', S2, 'graduated'],
].map(([id, organization_id, current_status]) => ({
  id,
  tenant_id: A,
  organization_id,
  current_status,
  deleted_at: null,
  created_at:
    current_status === 'graduated' ? new Date('2020-01-15') : new Date(),
}));
students.push({
  id: 'b-a',
  tenant_id: 'tenant-b',
  organization_id: 'school-b',
  current_status: 'active',
  deleted_at: null,
  created_at: new Date(),
});

// A soft-deleted student of school 1: its sessions are not listed.
const deletedStudent = {
  id: 's1-del',
  tenant_id: A,
  organization_id: S1,
  deleted_at: new Date('2026-01-01'),
};

const sessions: Row[] = [
  { id: 'cs-1', tenant_id: A, student_id: 's1-a', counselor_id: null },
  { id: 'cs-del', tenant_id: A, student_id: 's1-del', counselor_id: null },
  { id: 'cs-2', tenant_id: A, student_id: 's2-a', counselor_id: null },
  { id: 'cs-b', tenant_id: 'tenant-b', student_id: 'b-a', counselor_id: null },
].map((row) => ({
  ...row,
  students: [...students, deletedStudent].find(
    (student) => student.id === row.student_id,
  ),
}));

const school1 = { tenantWide: false, organizationIds: [S1] };
const wide = { tenantWide: true, organizationIds: [] };
const none = { tenantWide: false, organizationIds: [] };
/** The caller of a school-wide (admin) role row per school the scope names. */
const caller = (organizationScope: typeof wide) => ({
  tenantId: A,
  organizationScope,
  authorizedRoleRows: organizationScope.tenantWide
    ? [{ role: 'admin', organization_id: null }]
    : organizationScope.organizationIds.map((organization_id) => ({
        role: 'admin',
        organization_id,
      })),
});

describe('students lists and aggregates are school-scoped (INV-TENANCY-013)', () => {
  let service: StudentsService;
  let coreService: StudentsCoreService;

  beforeEach(async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: A }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      students: {
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            students.filter((row) => matches(row, where)).length,
        ),
      },
      counseling_sessions: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          sessions.filter((row) => matches(row, where)),
        ),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        StudentsService,
        StudentsCoreService,
        StudentsProfileService,
        { provide: StudentsMutationsService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StudentsService);
    coreService = module.get(StudentsCoreService);
  });

  describe('GET /students/stats', () => {
    it('a school-1 principal counts only school 1', async () => {
      await expect(service.getStats('u1', caller(school1))).resolves.toEqual({
        total: 4,
        active: 2,
        suspended: 1,
        newThisMonth: 3,
        inactive: 1,
      });
    });

    it('a tenant-wide principal counts its whole tenant, never another', async () => {
      await expect(service.getStats('u1', caller(wide))).resolves.toEqual({
        total: 7,
        active: 3,
        suspended: 2,
        newThisMonth: 5,
        inactive: 2,
      });
    });

    it('a request without scope counts nothing (fail closed)', async () => {
      await expect(service.getStats('u1', { tenantId: A })).resolves.toEqual({
        total: 0,
        active: 0,
        suspended: 0,
        newThisMonth: 0,
        inactive: 0,
      });
    });
  });

  describe('GET /students/count', () => {
    it('a school-1 principal counts only school 1', async () => {
      await expect(
        service.countStudents('u1', caller(school1)),
      ).resolves.toEqual({ count: 4 });
      await expect(
        service.countStudents('u1', caller(school1), 'active'),
      ).resolves.toEqual({ count: 2 });
    });

    it('a tenant-wide principal counts its whole tenant, never another', async () => {
      await expect(service.countStudents('u1', caller(wide))).resolves.toEqual({
        count: 7,
      });
    });

    it('a request without scope counts nothing (fail closed)', async () => {
      await expect(
        service.countStudents('u1', { tenantId: A }),
      ).resolves.toEqual({
        count: 0,
      });
    });

    it('a bare organizationScope without published role rows counts nothing (fail closed)', async () => {
      await expect(
        service.countStudents('u1', { tenantId: A, organizationScope: wide }),
      ).resolves.toEqual({ count: 0 });
    });

    it('the figure comes from the principal, not from the status filter', async () => {
      await expect(
        coreService.countStudents('u1', caller(none), 'active'),
      ).resolves.toEqual({ count: 0 });
    });
  });

  describe('GET /students/counseling/sessions', () => {
    const list = (scope: typeof school1) =>
      service
        .getCounselingSessions(A, scope)
        .then((rows) => rows.map((row) => row.id));

    it('a school-1 counselor sees only school-1 sessions', async () => {
      await expect(list(school1)).resolves.toEqual(['cs-1']);
    });

    it('a tenant-wide principal sees its own tenant only', async () => {
      await expect(list(wide)).resolves.toEqual(['cs-1', 'cs-2']);
    });

    it('does not list the sessions of a soft-deleted student', async () => {
      await expect(list(wide)).resolves.not.toContain('cs-del');
      await expect(list(school1)).resolves.not.toContain('cs-del');
    });

    it('no scope sees nothing', async () => {
      await expect(list(none)).resolves.toEqual([]);
    });
  });
});
