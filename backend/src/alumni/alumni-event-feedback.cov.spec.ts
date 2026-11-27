import { ErrorCode } from '../common/errors/error-codes';

jest.mock(
  '../common/graph-alumni-onboarding-events-contribution-policy-helper',
  () => ({
    ...jest.requireActual(
      '../common/graph-alumni-onboarding-events-contribution-policy-helper',
    ),
    permissionsFromParticipation: () => ({
      media: false,
      feedback: true,
      messaging: false,
    }),
  }),
);

import { submitEventFeedback } from './alumni-event-feedback.helper';

describe('feedback never rests on a participation-derived permission', () => {
  it('refuses with consent-missing and writes nothing if participation ever derived a feedback permission', async () => {
    const prisma = {
      alumni_identity_bindings: {
        findFirst: jest.fn(async () => ({ student_id: 's1' })),
      },
      alumni_event_registrations: {
        findFirst: jest.fn(async () => ({ id: 'p1' })),
      },
      alumni_event_feedback_responses: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(),
      },
      alumni_event_feedback_grants: { findFirst: jest.fn(), count: jest.fn() },
      $transaction: jest.fn(),
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    const input = {
      tenantId: 't1',
      organizationId: 'o1',
      principalId: 'u1',
      eventId: 'e1',
      intentId: 'i1',
      participantId: 'p1',
      answers: [],
    };
    let code = '';
    try {
      await submitEventFeedback(
        { prisma, audit } as never,
        input as never,
        new Date(),
      );
    } catch (e) {
      code = (e as { getResponse(): { code: string } }).getResponse().code;
    }
    expect(code).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
    expect(
      prisma.alumni_event_feedback_responses.create,
    ).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
