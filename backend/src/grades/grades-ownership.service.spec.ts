import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GradesOwnershipService } from './grades-ownership.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const T = 'tenant-1';

describe('GradesOwnershipService', () => {
  let service: GradesOwnershipService;
  let prisma: {
    grades: { findFirst: jest.Mock; count: jest.Mock; findMany: jest.Mock };
    class_subjects: { findFirst: jest.Mock };
    tenants: { findUnique: jest.Mock };
    hod_assignments: { findMany: jest.Mock };
    staff: { findFirst: jest.Mock };
    departments: { findMany: jest.Mock };
    trade_departments: { findMany: jest.Mock };
    staff_subject_assignments: { findMany: jest.Mock };
    staff_departments: { findMany: jest.Mock };
  };
  let audit: { record: jest.Mock };

  beforeEach(async () => {
    prisma = {
      grades: { findFirst: jest.fn(), count: jest.fn(), findMany: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      // Default: caller heads dept-sci; subject 'subj-sci' maps to dept-sci.
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: 'st-1' }]),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
    };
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

    it('allows a privileged role without checking ownership', async () => {
      await expect(
        service.assertCanMutate('g1', T, 'me', ['admin']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).not.toHaveBeenCalled();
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
      prisma.staff_departments.findMany.mockResolvedValue([
        { department_id: 'dept-hist' },
      ]);
      await expect(
        service.assertCanMutate('g1', T, 'sci-hod', ['hod']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('assertCanMutateMany', () => {
    it('forbids when any grade was entered by someone else', async () => {
      prisma.grades.count.mockResolvedValue(2);
      await expect(
        service.assertCanMutateMany(['g1', 'g2'], T, 'me', ['teacher']),
      ).rejects.toThrow('grades you entered');
      expect(prisma.grades.count.mock.calls[0][0].where).toMatchObject({
        entered_by: { not: 'me' },
      });
    });

    it('allows when the teacher entered all of them', async () => {
      prisma.grades.count.mockResolvedValue(0);
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('no-op for an empty id list or privileged role', async () => {
      await expect(
        service.assertCanMutateMany([], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['principal']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.count).not.toHaveBeenCalled();
    });
  });

  describe('assertCanImport', () => {
    it('allows a teacher+HOD assigned outside their headed department', async () => {
      prisma.class_subjects.findFirst.mockResolvedValue({
        id: 'assigned-foreign-section',
      });
      prisma.staff_departments.findMany.mockResolvedValue([
        { department_id: 'dept-hist' },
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
      expect(prisma.class_subjects.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          class_section_id: 'section-history',
          subject_id: 'subject-history',
          teacher_id: 'teacher-hod',
        },
        select: { id: true },
      });
    });

    it('still denies an unassigned teacher+HOD', async () => {
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      prisma.staff_departments.findMany.mockResolvedValue([
        { department_id: 'dept-history' },
      ]);
      await expect(
        service.assertCanImport('section-x', 'subject-x', T, 'teacher-hod', [
          'teacher',
          'hod',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows an unassigned teacher+HOD through their matching headship', async () => {
      prisma.class_subjects.findFirst.mockResolvedValue(null);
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
  });
});
