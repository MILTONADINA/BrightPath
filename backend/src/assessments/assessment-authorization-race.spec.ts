import { serviceDriver } from './lms-quiz-acceptance.spec-helper';
import { ac0649 } from './lms-quiz-acceptance-scenarios.spec-helper';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteAssessmentWithoutGrades } from './assessment-delete-guard';
import { transitionAssessmentStatus } from './assessment-status-transition';

describe('assessment authorization snapshot races', () => {
  const authorized = {
    class_section_id: 'class-authorized',
    subject_id: 'subject-authorized',
  };

  it('status CAS fails when the assessment was reassigned after authorization', async () => {
    const db = {
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      assessments: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'assessment-1',
            status: 'draft',
            ...authorized,
          })
          .mockResolvedValueOnce(null),
        updateMany: jest.fn(async ({ where }: any) => ({
          count:
            where.class_section_id === authorized.class_section_id &&
            where.subject_id === authorized.subject_id
              ? 0
              : 1,
        })),
      },
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
    } as unknown as PrismaService;

    await expect(
      transitionAssessmentStatus(
        prisma,
        'assessment-1',
        'tenant-1',
        'published',
        { userId: 'admin-1', roles: ['admin'] },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('delete fails before counting or deleting when the locked scope moved', async () => {
    const prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'assessment-1',
          class_section_id: 'class-moved',
          subject_id: 'subject-moved',
        },
      ]),
      grades: { count: jest.fn() },
      assessments: { deleteMany: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      deleteAssessmentWithoutGrades(
        prisma,
        'assessment-1',
        'tenant-1',
        () => new Error('missing'),
        authorized,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.grades.count).not.toHaveBeenCalled();
    expect(prisma.assessments.deleteMany).not.toHaveBeenCalled();
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number', () => ac0649(serviceDriver));
});
