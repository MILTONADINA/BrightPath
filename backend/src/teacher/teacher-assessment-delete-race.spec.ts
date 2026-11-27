import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import * as deleteGuard from '../assessments/assessment-delete-guard';
import * as mutateAuthz from '../assessments/assessment-ownership';

/**
 * grades.assessment_id is onDelete: Cascade, so deleting an assessment destroys
 * every grade under it. Counting grades and then deleting in two statements
 * leaves a window where a grade committed in between is silently erased and
 * BOTH requests report success — a teacher's saved marks vanish with no error.
 *
 * The two sibling assessment services were fixed to route through
 * deleteAssessmentWithoutGrades, which holds SELECT ... FOR UPDATE from the
 * count through the delete. This reachable teacher route kept its own unlocked
 * copy, so the fix did not cover it.
 */
describe('TeacherAssessmentsService.deleteAssessment — cascade race', () => {
  const TENANT = 'tenant-1';
  const ASSESSMENT = 'assess-1';

  let prisma: PrismaService;
  let service: TeacherAssessmentsService;
  let lockedDelete: jest.SpyInstance;

  beforeEach(() => {
    jest.restoreAllMocks();
    prisma = {
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          class_section_id: 'class-1',
          subject_id: 'subject-1',
        }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as PrismaService;

    jest
      .spyOn(mutateAuthz, 'assertCallerCanMutateAssessment')
      .mockResolvedValue(undefined as never);
    lockedDelete = jest
      .spyOn(deleteGuard, 'deleteAssessmentWithoutGrades')
      .mockResolvedValue({ count: 1 } as never);

    service = new TeacherAssessmentsService(prisma);
  });

  it('REGRESSION: deletes through the LOCKED guard, never a bare deleteMany', async () => {
    await service.deleteAssessment(ASSESSMENT, TENANT, {
      userId: 'u1',
      roles: ['teacher'],
    } as never);

    // The 5th argument is the (class_section_id, subject_id) pair the caller
    // was actually authorized against. The guard re-asserts it under the row
    // lock, so an admin reassigning the assessment between the authorization
    // read and the delete cannot have a stale-authorized delete land.
    expect(lockedDelete).toHaveBeenCalledWith(
      prisma,
      ASSESSMENT,
      TENANT,
      expect.any(Function),
      { class_section_id: 'class-1', subject_id: 'subject-1' },
    );
    // The unlocked path is what allowed a concurrently saved grade to be
    // cascade-erased; it must not be reachable from this route any more.
    expect(prisma.assessments.deleteMany).not.toHaveBeenCalled();
  });

  it('binds the delete to the pair authorization SAW, not a re-read', async () => {
    // Authorization runs on this snapshot...
    (prisma.assessments.findFirst as jest.Mock).mockResolvedValue({
      class_section_id: 'class-authorized',
      subject_id: 'subject-authorized',
    });

    await service.deleteAssessment(ASSESSMENT, TENANT, {
      userId: 'u1',
      roles: ['teacher'],
    } as never);

    // ...so that exact pair — not a fresh read taken after the check — is what
    // the locked guard is told to match.
    expect(lockedDelete.mock.calls[0][4]).toEqual({
      class_section_id: 'class-authorized',
      subject_id: 'subject-authorized',
    });
  });

  it('PRESERVATION: a legitimate delete of a grade-free assessment still succeeds', async () => {
    await expect(
      service.deleteAssessment(ASSESSMENT, TENANT, {
        userId: 'u1',
        roles: ['teacher'],
      } as never),
    ).resolves.toEqual({ count: 1 });
  });

  it('PRESERVATION: object-level authorization still runs before any delete', async () => {
    await service.deleteAssessment(ASSESSMENT, TENANT, {
      userId: 'u1',
      roles: ['teacher'],
    } as never);

    expect(mutateAuthz.assertCallerCanMutateAssessment).toHaveBeenCalled();
  });

  it('still 404s an assessment outside the caller tenant, before authorizing', async () => {
    (prisma.assessments.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      service.deleteAssessment(ASSESSMENT, TENANT, {
        userId: 'u1',
        roles: ['teacher'],
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(lockedDelete).not.toHaveBeenCalled();
  });

  it('propagates the guard rejection when grades exist (nothing deleted)', async () => {
    lockedDelete.mockRejectedValue(
      new Error('Cannot delete assessment with 3 grade record(s).'),
    );

    await expect(
      service.deleteAssessment(ASSESSMENT, TENANT, {
        userId: 'u1',
        roles: ['teacher'],
      } as never),
    ).rejects.toThrow(/3 grade record/);
  });
});
