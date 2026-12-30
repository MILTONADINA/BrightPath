import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { fanOutGradeRelease } from './notification-grade-release.helper';
import { assertAssessmentReleasable } from './notification-grade-release-guard';

// The grades workflow's object check: only the assigned teacher (school scope +
// class/subject teaching assignment) is admitted; anyone else is refused the
// way assertAssessmentReadable refuses (404 out of school scope, 403 otherwise).
const ASSIGNED_TEACHER = 'teacher-school-b';
const mockReadable = jest.fn(
  async (
    _prisma: unknown,
    _id: string,
    _tenantId: string,
    caller: { userId: string },
  ) => {
    if (caller.userId !== ASSIGNED_TEACHER) {
      throw new ForbiddenException(
        'You can only modify an assessment for a class/subject you teach',
      );
    }
  },
);
const mockHod = jest.fn().mockResolvedValue(undefined);
jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: (
    ...args: [unknown, string, string, { userId: string }]
  ) => mockReadable(...args),
}));
jest.mock('../grades/hod-department-guard', () => ({
  assertHodDepartmentAuthority: (...args: unknown[]) => mockHod(...args),
}));

function prismaFor(assessment: unknown) {
  return {
    assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
    $queryRaw: jest.fn().mockResolvedValue([{ profile_id: 'student-1' }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    notifications: { findMany: jest.fn().mockResolvedValue([]) },
    notification_preferences: { findMany: jest.fn().mockResolvedValue([]) },
    message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const PUBLISHED = {
  id: 'assessment-b',
  is_published: true,
  name: 'End of Term 2',
  courses: { course_name: 'Chemistry' },
  classes: { name: 'Form 4B' },
};

describe('SEC-F13 grade-release fan-out requires release authority over the assessment', () => {
  beforeEach(() => jest.clearAllMocks());

  it('SEC-F13 a teacher who does not teach the assessment cannot trigger (or pre-empt) its release push', async () => {
    const prisma = prismaFor(PUBLISHED);
    const delivery = { sendNotification: jest.fn().mockResolvedValue('sent') };

    await expect(
      fanOutGradeRelease(
        prisma as unknown as PrismaService,
        delivery as unknown as NotificationDeliveryService,
        'tenant-1',
        'assessment-b',
        { userId: 'teacher-school-a', roles: ['teacher'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(mockReadable).toHaveBeenCalledWith(
      prisma,
      'assessment-b',
      'tenant-1',
      { userId: 'teacher-school-a', roles: ['teacher'] },
    );
    // No audience read, no durable claim, no push: the genuine release stays possible.
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(delivery.sendNotification).not.toHaveBeenCalled();
  });

  it('SEC-F13 a caller with no authorizing role is refused before any lookup', async () => {
    const prisma = prismaFor(PUBLISHED);
    await expect(
      assertAssessmentReleasable(
        prisma as unknown as PrismaService,
        'tenant-1',
        'assessment-b',
        { userId: ASSIGNED_TEACHER, roles: [] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.assessments.findFirst).not.toHaveBeenCalled();
  });

  it('SEC-F13 the assigned teacher passes and the push labels come from the assessment record', async () => {
    const prisma = prismaFor(PUBLISHED);
    const labels = await assertAssessmentReleasable(
      prisma as unknown as PrismaService,
      'tenant-1',
      'assessment-b',
      { userId: ASSIGNED_TEACHER, roles: ['teacher'] },
    );
    expect(labels).toEqual({
      assessmentName: 'End of Term 2',
      courseName: 'Chemistry',
      className: 'Form 4B',
    });
    expect(mockHod).toHaveBeenCalledWith(prisma, {
      userId: ASSIGNED_TEACHER,
      tenantId: 'tenant-1',
      assessmentId: 'assessment-b',
      roles: ['teacher'],
    });
  });

  it('keeps R67: an unknown assessment is 404 and an unpublished one is 403', async () => {
    await expect(
      assertAssessmentReleasable(
        prismaFor(null) as unknown as PrismaService,
        'tenant-1',
        'missing',
        { userId: ASSIGNED_TEACHER, roles: ['teacher'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertAssessmentReleasable(
        prismaFor({
          ...PUBLISHED,
          is_published: false,
        }) as unknown as PrismaService,
        'tenant-1',
        'assessment-b',
        { userId: ASSIGNED_TEACHER, roles: ['teacher'] },
      ),
    ).rejects.toThrow('have not been released');
  });
});
