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

function sqlText(query: unknown): string {
  return (query as { strings?: readonly string[] }).strings?.join(' ') ?? '';
}

function setup(options?: {
  claimed?: string[];
  outcomes?: Array<'sent' | 'failed' | 'suppressed' | Error>;
  claimError?: Error;
}) {
  const recipients = ['recipient-a', 'recipient-b'];
  const claimed = options?.claimed ?? recipients;
  const prisma = {
    assessments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'assessment-1',
        is_published: true,
      }),
    },
    notifications: { findMany: jest.fn().mockResolvedValue([]) },
    notification_preferences: { findMany: jest.fn().mockResolvedValue([]) },
    message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockImplementation((query: unknown) => {
      const text = sqlText(query);
      if (text.includes('INSERT INTO public.idempotency_keys')) {
        if (options?.claimError) return Promise.reject(options.claimError);
        return Promise.resolve(
          claimed.map((recipient_id) => ({ recipient_id })),
        );
      }
      return Promise.resolve(recipients.map((profile_id) => ({ profile_id })));
    }),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const outcomes = options?.outcomes ?? ['sent', 'sent'];
  let deliveryIndex = 0;
  const delivery = {
    sendNotification: jest.fn().mockImplementation(() => {
      const outcome = outcomes[deliveryIndex++];
      return outcome instanceof Error
        ? Promise.reject(outcome)
        : Promise.resolve(outcome);
    }),
  };
  return { prisma, delivery };
}

describe('grade-release applied-schema durable claims', () => {
  it('claims each recipient in the applied idempotency store before delivery and sends only DB winners', async () => {
    const { prisma, delivery } = setup({ claimed: ['recipient-a'] });

    const count = await fanOutGradeRelease(
      prisma as unknown as PrismaService,
      delivery as unknown as NotificationDeliveryService,
      'tenant-1',
      'assessment-1',
      GRADE_CALLER,
    );

    expect(count).toBe(1);
    expect(delivery.sendNotification).toHaveBeenCalledTimes(1);
    expect(delivery.sendNotification.mock.calls[0][0].userId).toBe(
      'recipient-a',
    );
    const claimCall = prisma.$queryRaw.mock.calls.find((call) =>
      sqlText(call[0]).includes('INSERT INTO public.idempotency_keys'),
    );
    const claim = claimCall?.[0] as {
      strings: readonly string[];
      values: unknown[];
    };
    expect(sqlText(claim)).toContain('ON CONFLICT (key) DO NOTHING');
    expect(sqlText(claim)).toContain("'infinity'::timestamptz");
    expect(claim.values).toContain('notifications:grade-release');
    expect(claim.values).toContain('/internal/notifications/grade-release');
    expect(prisma.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      delivery.sendNotification.mock.invocationCallOrder[0],
    );
  });

  it('does not deliver when another request already owns every claim', async () => {
    const { prisma, delivery } = setup({ claimed: [] });

    await expect(
      fanOutGradeRelease(
        prisma as unknown as PrismaService,
        delivery as unknown as NotificationDeliveryService,
        'tenant-1',
        'assessment-1',
        GRADE_CALLER,
      ),
    ).resolves.toBe(0);
    expect(delivery.sendNotification).not.toHaveBeenCalled();
  });

  it('fails closed without delivery when the durable reservation write fails', async () => {
    const { prisma, delivery } = setup({
      claimError: new Error('idempotency store unavailable'),
    });

    await expect(
      fanOutGradeRelease(
        prisma as unknown as PrismaService,
        delivery as unknown as NotificationDeliveryService,
        'tenant-1',
        'assessment-1',
        GRADE_CALLER,
      ),
    ).rejects.toThrow('idempotency store unavailable');
    expect(delivery.sendNotification).not.toHaveBeenCalled();
  });

  it('releases conclusively effect-free failures but retains ambiguous claims', async () => {
    const { prisma, delivery } = setup({
      outcomes: ['failed', new Error('reconcile unavailable')],
    });

    await fanOutGradeRelease(
      prisma as unknown as PrismaService,
      delivery as unknown as NotificationDeliveryService,
      'tenant-1',
      'assessment-1',
      GRADE_CALLER,
    );

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const release = prisma.$executeRaw.mock.calls[0][0] as {
      values: unknown[];
      strings: readonly string[];
    };
    expect(release.strings.join(' ')).toContain(
      'DELETE FROM public.idempotency_keys AS claim',
    );
    expect(release.values).toContain(JSON.stringify(['recipient-a']));
    expect(release.values).not.toContain(JSON.stringify(['recipient-b']));
    expect(release.values).toContain('notifications:grade-release');
    expect(release.values).toContain('/internal/notifications/grade-release');
  });
});
