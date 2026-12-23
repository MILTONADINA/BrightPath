import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GradesOwnershipService } from './grades-ownership.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const T = 'tenant-1';

describe('GradesOwnershipService', () => {
  let service: GradesOwnershipService;
  let prisma: {
    grades: { findFirst: jest.Mock; count: jest.Mock; findMany: jest.Mock };
    class_subjects: { findMany: jest.Mock };
    class_sections: { findFirst: jest.Mock };
    classes: { findFirst: jest.Mock };
    timetable_entries: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    tenants: { findUnique: jest.Mock };
    hod_assignments: { findMany: jest.Mock };
    staff: { findFirst: jest.Mock };
    departments: { findMany: jest.Mock };
    trade_departments: { findMany: jest.Mock };
    subjects: { findFirst: jest.Mock };
    staff_subject_assignments: { findMany: jest.Mock };
    staff_departments: { findMany: jest.Mock };
  };
  let audit: { record: jest.Mock };

  beforeEach(async () => {
    prisma = staffedAt(
      {
        grades: { findFirst: jest.fn(), count: jest.fn(), findMany: jest.fn() },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        class_sections: {
          findFirst: jest.fn().mockImplementation(({ where }) => ({
            id: where.id,
            class_id: null,
            classes: { organization_id: 'school-a' },
            programs: null,
          })),
        },
        classes: { findFirst: jest.fn().mockResolvedValue(null) },
        timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue(
              ['teacher', 'hod', 'admin', 'principal', 'exam_officer'].map(
                (role) => ({ role, organization_id: null }),
              ),
            ),
        },
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
        },
        // Default: caller heads dept-sci; subject 'subj-sci' maps to dept-sci.
        hod_assignments: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ department_id: 'dept-sci' }]),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        departments: { findMany: jest.fn().mockResolvedValue([]) },
        trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
        subjects: {
          findFirst: jest.fn().mockResolvedValue({ department_id: 'dept-sci' }),
        },
        staff_subject_assignments: {
          findMany: jest.fn().mockResolvedValue([{ staff_id: 'st-1' }]),
        },
        staff_departments: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ department_id: 'dept-sci' }]),
        },
      },
      'school-a',
      'school-b',
    );
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesOwnershipService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(GradesOwnershipService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('assertCanMutate', () => {
    it('allows the grade creator', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'me' });
      await expect(
        service.assertCanMutate('g1', T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('forbids a non-creator teacher', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'other' });
      await expect(
        service.assertCanMutate('g1', T, 'me', ['teacher']),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a privileged role only after resolving the target school', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'other',
        subject_id: 'subj-sci',
        class_sections: {
          classes: { organization_id: 'school-a' },
          programs: null,
        },
      });
      await expect(
        service.assertCanMutate('g1', T, 'me', ['admin']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).toHaveBeenCalled();
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { user_id: 'me', tenant_id: T } }),
      );
    });

    it('does not recombine ADMIN@A with TEACHER@B into a school-B bypass', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'another-teacher',
        subject_id: 'subj-sci',
        class_sections: {
          classes: { organization_id: 'school-b' },
          programs: null,
        },
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);

      await expect(
        service.assertCanMutate('grade-b', T, 'mixed-user', [
          'admin',
          'teacher',
        ]),
      ).rejects.toThrow('grades you entered');
    });

    it('treats a caller with no roles at all as unprivileged', async () => {
      // An absent roles claim must never be read as "no restrictions".
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'other' });
      await expect(
        service.assertCanMutate('g1', T, 'me'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('no-op when no userId is supplied (internal call)', async () => {
      await expect(service.assertCanMutate('g1', T)).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).not.toHaveBeenCalled();
    });

    // R76: a plain HOD is dept-bound, NOT tenant-wide, on grade mutation.
    it('R76: allows a plain HOD to mutate a grade in their department', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'someone-else',
        subject_id: 'subj-sci',
      });
      await expect(
        service.assertCanMutate('g1', T, 'sci-hod', ['hod']),
      ).resolves.toBeUndefined();
    });

    it('R76: FORBIDS a plain HOD mutating a grade in another department', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'someone-else',
        subject_id: 'subj-hist',
      });
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(
        service.assertCanMutate('g1', T, 'sci-hod', ['hod']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('no-ops on a grade that is not in this tenant, and scopes the lookup by tenant_id', async () => {
      // Prisma is service_role and bypasses RLS, so tenant_id in the where is
      // the only isolation: another tenant's grade must read as "not found"
      // and fall through to the tenant-scoped write (which 404s/no-ops),
      // never to a ForbiddenException that would confirm the row exists.
      prisma.grades.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCanMutate('foreign-grade', T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).toHaveBeenCalledWith({
        where: { deleted_at: null, id: 'foreign-grade', tenant_id: T },
        select: {
          entered_by: true,
          subject_id: true,
          class_sections: {
            select: {
              classes: { select: { organization_id: true } },
              programs: { select: { organization_id: true } },
            },
          },
        },
      });
    });

    it('allows a teacher+HOD to mutate a colleague grade inside their headship', async () => {
      // teacher+HOD is NOT dept-bound (keeps the teacher path), so this only
      // reaches the headship check after the entered_by check fails.
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'another-teacher',
        subject_id: 'subj-sci',
      });
      await expect(
        service.assertCanMutate('g1', T, 'teacher-hod', ['teacher', 'hod']),
      ).resolves.toBeUndefined();
    });

    it('FORBIDS a teacher+HOD mutating a colleague grade outside their headship', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'another-teacher',
        subject_id: 'subj-hist',
      });
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(
        service.assertCanMutate('g1', T, 'teacher-hod', ['teacher', 'hod']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('fails closed when the grade subject has no canonical department', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'another-teacher',
        subject_id: 'subj-unmapped',
      });
      prisma.subjects.findFirst.mockResolvedValue({ department_id: null });

      await expect(
        service.assertCanMutate('g1', T, 'sci-hod', ['hod']),
      ).rejects.toThrow('mapped subject department');
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('FORBIDS an HOD role with no backing headship (role-cache poisoning)', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'another-teacher',
        subject_id: 'subj-sci',
      });
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      await expect(
        service.assertCanMutate('g1', T, 'ghost-hod', ['hod']),
      ).rejects.toThrow('active department headship');
    });
  });

  describe('assertCanMutateMany', () => {
    it('forbids when any grade was entered by someone else', async () => {
      prisma.grades.findFirst
        .mockResolvedValueOnce({ entered_by: 'me', subject_id: 'subj-sci' })
        .mockResolvedValueOnce({
          entered_by: 'other',
          subject_id: 'subj-sci',
        });
      await expect(
        service.assertCanMutateMany(['g1', 'g2'], T, 'me', ['teacher']),
      ).rejects.toThrow('grades you entered');
      expect(prisma.grades.findFirst).toHaveBeenCalledTimes(2);
    });

    it('allows when the teacher entered all of them', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'me',
        subject_id: 'subj-sci',
      });
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('no-op for an empty id list or privileged role', async () => {
      await expect(
        service.assertCanMutateMany([], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'other',
        subject_id: 'subj-sci',
      });
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['principal']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).toHaveBeenCalledTimes(1);
    });
  });

  describe('assertCanImport', () => {
    it('allows a teacher+HOD assigned outside their headed department', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'section-history',
          subject_id: 'subject-history',
          class_sections: {
            id: 'section-history',
            class_id: null,
            classes: { organization_id: 'school-a' },
          },
          subjects: { id: 'subject-history' },
        },
      ]);

      await expect(
        service.assertCanImport(
          'section-history',
          'subject-history',
          T,
          'teacher-hod',
          ['teacher', 'hod'],
        ),
      ).resolves.toBeUndefined();
      expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: T,
            teacher_id: 'teacher-hod',
          }),
        }),
      );
    });

    it('still denies an unassigned teacher+HOD', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([]);
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-history',
      });
      await expect(
        service.assertCanImport('section-x', 'subject-x', T, 'teacher-hod', [
          'teacher',
          'hod',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows an unassigned teacher+HOD through their matching headship', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([]);
      await expect(
        service.assertCanImport(
          'section-sci',
          'subject-sci',
          T,
          'teacher-hod',
          ['teacher', 'hod'],
        ),
      ).resolves.toBeUndefined();
    });

    it('bypasses the assignment lookup for a privileged role and for an internal call', async () => {
      await expect(
        service.assertCanImport('sec-1', 'subj-1', T, 'me', ['exam_officer']),
      ).resolves.toBeUndefined();
      await expect(
        service.assertCanImport('sec-1', 'subj-1', T),
      ).resolves.toBeUndefined();
      expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
    });

    it('routes an HOD-only caller through their department, not the teacher assignment', async () => {
      await expect(
        service.assertCanImport('section-sci', 'subj-sci', T, 'sci-hod', [
          'hod',
        ]),
      ).resolves.toBeUndefined();
      // A dept-bound HOD is never granted import rights by a class_subjects row.
      expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
    });

    it('never writes an import-decision audit with the subject id as resource id (ledger grades-16)', async () => {
      await service.assertCanImport('section-sci', 'subj-sci', T, 'sci-hod', [
        'hod',
      ]);
      expect(audit.record).not.toHaveBeenCalledWith(
        expect.objectContaining({ resourceId: 'subj-sci' }),
      );
    });

    it('FORBIDS an HOD-only caller importing another department subject', async () => {
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(
        service.assertCanImport('section-hist', 'subj-hist', T, 'sci-hod', [
          'hod',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
    });

    it('R5 (ledger grades-16 follow-up): a denied HOD import writes one denial audit row with no protected identifier or payload', async () => {
      prisma.subjects.findFirst.mockResolvedValue({
        department_id: 'dept-hist',
      });
      await expect(
        service.assertCanImport('section-hist', 'subj-hist', T, 'sci-hod', [
          'hod',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(audit.record).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith({
        tenantId: T,
        userId: 'sci-hod',
        action: 'grades.import.denied',
        resourceType: 'grades',
      });
      expect(JSON.stringify(audit.record.mock.calls)).not.toContain(
        'subj-hist',
      );
      expect(JSON.stringify(audit.record.mock.calls)).not.toContain(
        'section-hist',
      );
    });

    it('FORBIDS a plain unassigned teacher', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([]);
      await expect(
        service.assertCanImport('sec-1', 'subj-1', T, 'me', ['teacher']),
      ).rejects.toThrow('class/subject you are assigned to');
    });
  });

  describe('assertCanImportMany', () => {
    it('checks each distinct (class, subject) pair exactly once', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'sec-1',
          subject_id: 'subj-1',
          class_sections: {
            classes: { organization_id: 'school-a' },
            id: 'sec-1',
            class_id: null,
          },
          subjects: { id: 'subj-1' },
        },
        {
          class_section_id: 'sec-2',
          subject_id: 'subj-2',
          class_sections: {
            classes: { organization_id: 'school-a' },
            id: 'sec-2',
            class_id: null,
          },
          subjects: { id: 'subj-2' },
        },
      ]);

      await expect(
        service.assertCanImportMany(
          [
            { classSectionId: 'sec-1', subjectId: 'subj-1' },
            { classSectionId: 'sec-1', subjectId: 'subj-1' },
            { classSectionId: 'sec-2', subjectId: 'subj-2' },
          ],
          T,
          'me',
          ['teacher'],
        ),
      ).resolves.toBeUndefined();

      expect(prisma.class_subjects.findMany).toHaveBeenCalledTimes(2);
      expect(
        prisma.class_subjects.findMany.mock.calls.map(([a]) => a.where),
      ).toEqual([
        expect.objectContaining({ tenant_id: T, teacher_id: 'me' }),
        expect.objectContaining({ tenant_id: T, teacher_id: 'me' }),
      ]);
    });

    it('rejects the whole batch when any later pair is unassigned', async () => {
      // A single body-level check would pass this: the smuggled second pair is
      // for a class/subject the teacher does not teach.
      prisma.class_subjects.findMany.mockResolvedValue([
        {
          class_section_id: 'sec-mine',
          subject_id: 'subj-mine',
          class_sections: {
            classes: { organization_id: 'school-a' },
            id: 'sec-mine',
            class_id: null,
          },
          subjects: { id: 'subj-mine' },
        },
      ]);

      await expect(
        service.assertCanImportMany(
          [
            { classSectionId: 'sec-mine', subjectId: 'subj-mine' },
            { classSectionId: 'sec-theirs', subjectId: 'subj-theirs' },
          ],
          T,
          'me',
          ['teacher'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.class_subjects.findMany).toHaveBeenCalledTimes(2);
    });

    it('bypasses for a privileged role and for an internal call', async () => {
      const pairs = [{ classSectionId: 'sec-1', subjectId: 'subj-1' }];
      await expect(
        service.assertCanImportMany(pairs, T, 'me', ['school_admin']),
      ).resolves.toBeUndefined();
      await expect(
        service.assertCanImportMany(pairs, T),
      ).resolves.toBeUndefined();
      expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
    });
  });
});
