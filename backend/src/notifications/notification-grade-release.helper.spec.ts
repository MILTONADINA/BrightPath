import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { fanOutGradeRelease } from './notification-grade-release.helper';

// Follow-up 2 (FR-014): these cases exercise delivery once the publication
// gate admits (every covered grade published to a learner/guardian audience,
// which no FIRST_SCHOOL_PORTAL_V1 grade is). The gate itself is proved in
// learner-grade-notification.FR-014.spec.ts.
jest.mock('../academic-publication/learner-grade-publication.helper', () => ({
  ...jest.requireActual(
    '../academic-publication/learner-grade-publication.helper',
  ),
  assertLearnerGradesPublished: jest.fn().mockResolvedValue(undefined),
}));
// SEC-F13: the release-authority object check (school scope, teaching
// assignment, HOD department) is exercised in its own spec; here it admits.
jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../grades/hod-department-guard', () => ({
  assertHodDepartmentAuthority: jest.fn().mockResolvedValue(undefined),
}));
const GRADE_CALLER = { userId: 'teacher-1', roles: ['teacher'] };

describe('fanOutGradeRelease completeness', () => {
  it('INV-TRUTH-004: duplicate completed rows cannot hide another completed recipient', async () => {
    const prisma = {
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assessment-1',
          is_published: true,
        }),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { profile_id: 'profile-1' },
          { profile_id: 'profile-2' },
        ]),
      notifications: {
        findMany: jest
          .fn()
          .mockImplementation(async (args) =>
            args.distinct?.includes('recipient_id')
              ? [{ recipient_id: 'profile-1' }, { recipient_id: 'profile-2' }]
              : [
                  { recipient_id: 'profile-1' },
                  { recipient_id: 'profile-1' },
                ].slice(0, args.take),
          ),
      },
      notification_preferences: { findMany: jest.fn().mockResolvedValue([]) },
      message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const delivery = {
      sendNotification: jest.fn().mockResolvedValue('sent'),
    };

    const result = await fanOutGradeRelease(
      prisma as unknown as PrismaService,
      delivery as unknown as NotificationDeliveryService,
      'tenant-1',
      'assessment-1',
      GRADE_CALLER,
    );

    expect(result).toBe(2);
    expect(delivery.sendNotification).not.toHaveBeenCalled();
    expect(prisma.notifications.findMany.mock.calls[0][0].distinct).toEqual([
      'recipient_id',
    ]);
  });
});
