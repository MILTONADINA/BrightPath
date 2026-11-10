import { ConflictException } from '@nestjs/common';
import { transitionAssessmentStatus } from './assessment-status-transition';

/**
 * INV-AUTHZ-023: the generic PATCH /assessments/:id/status to `released` must
 * stamp the grade rows' release evidence (grades/grades-assessment-transition
 * .helper.ts) in the same transaction as the assessment CAS, as the named
 * release path does.
 */
describe('generic status release stamps grade release evidence', () => {
  function fixture(status: string, claimCount = 1) {
    const row = {
      id: 'a1',
      tenant_id: 't1',
      status,
      class_section_id: 'c1',
      subject_id: 's1',
    };
    const assessments = {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
    };
    // No grade was entered by the releasing admin (BP-GRADE-APPROVE-001 check).
    const grades = {
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      findFirst: jest.fn().mockResolvedValue(null),
    };
    const prisma = {
      assessments,
      grades,
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
    } as never;
    return { prisma, grades };
  }

  it('stamps grades.verified_at when an admin releases a verified assessment via PATCH /status', async () => {
    const { prisma, grades } = fixture('verified');
    await transitionAssessmentStatus(prisma, 'a1', 't1', 'released', {
      userId: 'admin-1',
      roles: ['admin'],
    });

    expect(grades.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          assessment_id: 'a1',
          tenant_id: 't1',
        }),
        data: expect.objectContaining({
          verified_at: expect.any(Date),
          verified_by: 'admin-1',
        }),
      }),
    );
  });

  it('control: a rejected compare-and-set stamps no grades', async () => {
    const { prisma, grades } = fixture('verified', 0);
    await expect(
      transitionAssessmentStatus(prisma, 'a1', 't1', 'released', {
        userId: 'admin-1',
        roles: ['admin'],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('control: a non-release transition does not touch grade evidence', async () => {
    const { prisma, grades } = fixture('draft');
    await transitionAssessmentStatus(prisma, 'a1', 't1', 'published');
    expect(grades.updateMany).not.toHaveBeenCalled();
  });
});
