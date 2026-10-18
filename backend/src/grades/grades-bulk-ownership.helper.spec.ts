import { ForbiddenException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanMutateGradeBatch } from './grades-bulk-ownership.helper';

const TENANT = 'tenant-1';

/**
 * Batch grade mutation authorization. Three callers converge here and each has a
 * different failure a user would feel:
 *  - a plain TEACHER editing a colleague's marks (must be refused);
 *  - a plain HOD editing marks in another department (must be refused — the
 *    @Roles(HOD) gate is tenant-wide, so this file is the only department bind);
 *  - a TEACHER who is ALSO an HOD (union semantics: their own grades pass on the
 *    teacher path, everyone else's go through the department check).
 *
 * Prisma runs as service_role and bypasses RLS, so every assertion below also
 * pins `tenant_id` in the where clause — that is the only cross-tenant guard.
 */
describe('assertCanMutateGradeBatch', () => {
  let prisma: any;
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      grades: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn() },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      // Default headship: the caller heads dept-sci, and subject 'subj-sci'
      // carries the canonical dept-sci relationship.
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: 'dept-sci' }),
      },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: 'staff-1' }]),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
  });

  const call = (over: Record<string, unknown> = {}) =>
    assertCanMutateGradeBatch({
      prisma: prisma as PrismaService,
      audit: audit as unknown as AuditService,
      gradeIds: ['g1'],
      tenantId: TENANT,
      userId: 'me',
      roles: ['teacher'],
      privileged: false,
      ...over,
    });

  describe('short-circuits that must not query at all', () => {
    // Internal/system callers have no userId; running the ownership query would
    // be meaningless and could refuse a legitimate server-side write.
    it('is a no-op with no userId', async () => {
      await expect(call({ userId: undefined })).resolves.toBeUndefined();
      expect(prisma.grades.count).not.toHaveBeenCalled();
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('is a no-op for a tenant-wide privileged caller', async () => {
      await expect(
        call({ privileged: true, roles: ['admin'] }),
      ).resolves.toBeUndefined();
      expect(prisma.grades.count).not.toHaveBeenCalled();
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('is a no-op for an empty id list', async () => {
      await expect(call({ gradeIds: [] })).resolves.toBeUndefined();
      expect(prisma.grades.count).not.toHaveBeenCalled();
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });
  });

  describe('plain teacher — entered_by ownership', () => {
    it('allows a batch the teacher entered entirely', async () => {
      prisma.grades.count.mockResolvedValue(0);
      await expect(call({ gradeIds: ['g1', 'g2'] })).resolves.toBeUndefined();
    });

    it('refuses the whole batch when one grade belongs to a colleague', async () => {
      prisma.grades.count.mockResolvedValue(1);
      await expect(call({ gradeIds: ['g1', 'g2'] })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(call({ gradeIds: ['g1', 'g2'] })).rejects.toThrow(
        'You can only modify grades you entered',
      );
    });

    it('counts foreign grades scoped by tenant, ids and soft-delete', async () => {
      prisma.grades.count.mockResolvedValue(0);
      await call({ gradeIds: ['g1', 'g2'] });
      expect(prisma.grades.count).toHaveBeenCalledWith({
        where: {
          deleted_at: null,
          id: { in: ['g1', 'g2'] },
          tenant_id: TENANT,
          entered_by: { not: 'me' },
        },
      });
    });

    it('does not run the department check for a plain teacher', async () => {
      prisma.grades.count.mockResolvedValue(0);
      await call();
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
      expect(prisma.hod_assignments.findMany).not.toHaveBeenCalled();
    });
  });

  describe('HOD-only caller — department binding', () => {
    const hod = { userId: 'sci-hod', roles: ['hod'] };

    it('allows a batch whose subjects all sit in a department they head', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await expect(call(hod)).resolves.toBeUndefined();
    });

    // R76: the tenant-wide @Roles(HOD) gate would otherwise let a Science HOD
    // rewrite History marks.
    it('refuses a batch whose subject belongs to another department', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-hist' }]);
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(call(hod)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(call(hod)).rejects.toThrow(
        'department outside your headship',
      );
    });

    // A `hod` role in the JWT with no backing assignment is the role-cache
    // poisoning shape — it must fail closed, not fall through.
    it('refuses an HOD with no active headship anywhere', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      await expect(call(hod)).rejects.toThrow(
        'requires an active department headship',
      );
    });

    // An HOD may legitimately correct a colleague's marks inside their own
    // department, so entered_by must NOT be filtered out of the batch — every
    // grade in the batch has to be department-checked.
    it('inspects every grade in the batch, not just the ones they did not enter', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await call({ ...hod, gradeIds: ['g1', 'g2'] });
      expect(prisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            id: { in: ['g1', 'g2'] },
            tenant_id: TENANT,
          },
          select: { subject_id: true },
        }),
      );
      expect(prisma.grades.count).not.toHaveBeenCalled();
    });

    it('checks each distinct subject exactly once', async () => {
      prisma.grades.findMany.mockResolvedValue([
        { subject_id: 'subj-sci' },
        { subject_id: 'subj-sci' },
        { subject_id: 'subj-bio' },
      ]);
      await call({ ...hod, gradeIds: ['g1', 'g2', 'g3'] });
      expect(prisma.subjects.findFirst).toHaveBeenCalledTimes(2);
      const subjects = prisma.subjects.findFirst.mock.calls.map(
        (c: any[]) => c[0].where.id,
      );
      expect(subjects).toEqual(['subj-sci', 'subj-bio']);
    });

    it('bounds the lookup by the supplied unique-key cardinality', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await call({ ...hod, gradeIds: ['g1', 'g2', 'g3'] });
      expect(prisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 3 }),
      );
    });

    it('resolves subject departments inside the caller tenant', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await call(hod);
      expect(prisma.subjects.findFirst).toHaveBeenCalledWith({
        where: { id: 'subj-sci', tenant_id: TENANT },
        select: { department_id: true },
      });
    });

    it('fails closed for an unmapped canonical subject department', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-orphan' }]);
      prisma.subjects.findFirst.mockResolvedValue({ department_id: null });
      await expect(call(hod)).rejects.toThrow('mapped subject department');
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('fails closed for a grade with no subject_id', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: null }]);
      await expect(call(hod)).rejects.toThrow('mapped subject department');
      expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('does not depend on the audit writer to deny an unmapped target', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-orphan' }]);
      prisma.subjects.findFirst.mockResolvedValue({ department_id: null });
      audit.record.mockRejectedValue(new Error('audit_logs unavailable'));
      await expect(call(hod)).rejects.toThrow('mapped subject department');
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('accepts headship granted through departments.head_of_department_id', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-hod' });
      prisma.departments.findMany.mockResolvedValue([{ id: 'dept-sci' }]);
      await expect(call(hod)).resolves.toBeUndefined();
    });

    it('accepts TVET headship granted through trade_departments.hod_id', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      prisma.trade_departments.findMany.mockResolvedValue([{ id: 'dept-sci' }]);
      await expect(
        call({ userId: 'trade-hod', roles: ['hod_tvet'] }),
      ).resolves.toBeUndefined();
    });
  });

  describe('teacher who is also an HOD — union semantics', () => {
    const both = { userId: 'me', roles: ['teacher', 'hod'] };

    // Their own grades already pass the teacher rule, so only the grades they
    // did NOT enter need the department check. Filtering entered_by out here is
    // what keeps a teacher-HOD able to edit their own marks in any subject.
    it('department-checks only the grades entered by someone else', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await call({ ...both, gradeIds: ['g1', 'g2'] });
      expect(prisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            id: { in: ['g1', 'g2'] },
            tenant_id: TENANT,
            entered_by: { not: 'me' },
          },
        }),
      );
    });

    it('allows a batch made entirely of their own grades without any headship', async () => {
      prisma.grades.findMany.mockResolvedValue([]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      await expect(call(both)).resolves.toBeUndefined();
      expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
    });

    it('still refuses a colleague grade outside their department', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-hist' }]);
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(call(both)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('never falls through to the entered_by count once the HOD path runs', async () => {
      prisma.grades.findMany.mockResolvedValue([{ subject_id: 'subj-sci' }]);
      await call(both);
      expect(prisma.grades.count).not.toHaveBeenCalled();
    });
  });
});
