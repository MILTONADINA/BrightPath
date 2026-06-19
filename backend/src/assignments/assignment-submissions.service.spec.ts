import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssignmentSubmissionsService', () => {
  let service: AssignmentSubmissionsService;

  const prisma = {
    assignment_submissions: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    class_subjects: {
      findFirst: jest.fn(),
    },
  };

  const TENANT = 't1';
  const SUB_ID = 'sub-1';

  const submissionWith = (assignment: Record<string, unknown>) => ({
    id: SUB_ID,
    tenant_id: TENANT,
    lms_assignments: {
      created_by: 'owner-teacher',
      class_id: 'class-1',
      subject_id: 'subj-1',
      max_score: 100,
      ...assignment,
    },
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentSubmissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AssignmentSubmissionsService);
    jest.clearAllMocks();
  });

  describe('grade', () => {
    it('persists score/feedback/graded_by and sets status=graded', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(
        SUB_ID,
        TENANT,
        { score: 90, feedback: 'Good' },
        'owner-teacher',
        ['teacher'],
      );

      const arg = prisma.assignment_submissions.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: SUB_ID });
      expect(Number(arg.data.score)).toBe(90);
      expect(arg.data.feedback).toBe('Good');
      expect(arg.data.status).toBe('graded');
      expect(arg.data.graded_by).toBe('owner-teacher');
      expect(arg.data.graded_at).toBeInstanceOf(Date);
    });

    it('sets status=returned when return_to_student is true', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(
        SUB_ID,
        TENANT,
        { score: 50, return_to_student: true },
        undefined,
        ['admin'],
      );

      expect(
        prisma.assignment_submissions.update.mock.calls[0][0].data.status,
      ).toBe('returned');
    });

    it('rejects a score above the assignment total', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ max_score: 20 }),
      );
      await expect(
        service.grade(SUB_ID, TENANT, { score: 21 }, 'owner-teacher', [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    });

    it('404s when the submission is not in the caller tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        service.grade(SUB_ID, TENANT, { score: 10 }, 'u1', ['teacher']),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('403s for an unauthorized teacher who neither owns nor teaches', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.grade(SUB_ID, TENANT, { score: 10 }, 'intruder', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a teacher who teaches the assignment class/subject', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({ created_by: 'someone-else' }),
      );
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.grade(SUB_ID, TENANT, { score: 10 }, 'teaching-teacher', [
        'teacher',
      ]);
      expect(prisma.assignment_submissions.update).toHaveBeenCalled();
    });
  });

  describe('returnToStudent', () => {
    it('flips status to returned and applies feedback', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.returnToStudent(
        SUB_ID,
        TENANT,
        { feedback: 'Revise' },
        'owner-teacher',
        ['teacher'],
      );

      const arg = prisma.assignment_submissions.update.mock.calls[0][0];
      expect(arg.data.status).toBe('returned');
      expect(arg.data.feedback).toBe('Revise');
    });

    it('omits feedback from the update when not provided', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(
        submissionWith({}),
      );
      prisma.assignment_submissions.update.mockResolvedValue({ id: SUB_ID });

      await service.returnToStudent(SUB_ID, TENANT, {}, undefined, ['admin']);
      expect(
        prisma.assignment_submissions.update.mock.calls[0][0].data,
      ).not.toHaveProperty('feedback');
    });
  });
});
