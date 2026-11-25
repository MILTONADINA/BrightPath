import { AlumniMentorshipReviewService } from './alumni-mentorship-review.service';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';
import { ErrorCode } from '../common/errors/error-codes';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'reviewer-1' };
const FUTURE = new Date(Date.now() + 90 * 86_400_000).toISOString();

function prismaDouble() {
  const tx = {
    mentorship_proposals: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(),
    },
    mentorship_reviews: {
      create: jest.fn((a) => Promise.resolve({ id: 'rev-row', ...a.data })),
    },
    mentorship_relationships: {
      create: jest.fn((a) => Promise.resolve({ id: 'rel-1', ...a.data })),
    },
    mentorship_requests: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    mentorship_reviews: { findFirst: jest.fn().mockResolvedValue(null) },
    mentorship_relationships: { findFirst: jest.fn().mockResolvedValue(null) },
    mentorship_proposals: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'p-1',
        offer_id: 'off-1',
        request_id: 'req-1',
        state: 'PENDING_REVIEW',
        version: 1,
      }),
    },
    mentor_offers: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'off-1', mentor_user_id: 'mentor-1' }),
    },
    mentorship_requests: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'req-1', learner_user_id: 'mentee-1' }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

const DTO = {
  intent_id: '11111111-1111-4111-8111-111111111111',
  expected_version: 1,
  conflict: 'CLEAR' as const,
  suitability: 'SUITABLE' as const,
  disclosure: 'COMPLETE' as const,
  consent: 'CONFIRMED' as const,
  decision: 'APPROVED' as const,
  reason: 'All checks passed',
  window_end: FUTURE,
};

describe('AlumniMentorshipReviewService (feature 45)', () => {
  it('FR-005 US-45.4 a flagged conflict blocks approval and creates no relationship', async () => {
    const { prisma, tx } = prismaDouble();

    const svc = new AlumniMentorshipReviewService(prisma as any);
    await expect(
      svc.review(SCOPE, 'p-1', { ...DTO, conflict: 'FLAGGED' }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_SAFEGUARDING_BLOCK,
    });
    expect(tx.mentorship_relationships.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-005 the mentor cannot review their own proposal', async () => {
    const { prisma } = prismaDouble();

    const svc = new AlumniMentorshipReviewService(prisma as any);
    await expect(
      svc.review({ ...SCOPE, actorId: 'mentor-1' }, 'p-1', DTO),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_SELF_REVIEW,
    });
  });

  it('FR-005 US-45.4 an approved human review creates one bounded relationship with audit', async () => {
    const { prisma, tx } = prismaDouble();

    const svc = new AlumniMentorshipReviewService(prisma as any);
    const out = await svc.review(SCOPE, 'p-1', DTO);
    expect(out.relationship).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      review_id: 'rev-row',
    });
    expect(out.relationship?.window_end.toISOString()).toBe(FUTURE);
    expect(
      tx.mentorship_proposals.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      version: 1,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(2);
  });

  it('FR-005 a stale version answers 409 and a rejection creates no relationship', async () => {
    const { prisma, tx } = prismaDouble();

    const svc = new AlumniMentorshipReviewService(prisma as any);
    await expect(
      svc.review(SCOPE, 'p-1', { ...DTO, expected_version: 2 }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_VERSION_CONFLICT,
    });
    const rejected = await svc.review(SCOPE, 'p-1', {
      ...DTO,
      conflict: 'FLAGGED',
      decision: 'REJECTED',
    });
    expect(rejected.relationship).toBeNull();
    expect(tx.mentorship_relationships.create).not.toHaveBeenCalled();
  });

  it('FR-005 offers need a mentorship purpose grant and learner requests stay disabled (O-45-3)', async () => {
    const prisma = { mentor_offers: { findFirst: jest.fn() } };
    const grants = {
      discoveryRecords: jest.fn(),
      currentPurposeGrant: jest.fn().mockResolvedValue(null),
    };
    const identity = {
      boundAlumniId: jest.fn().mockResolvedValue('alum-1'),
      learnerEligibility: jest.fn().mockResolvedValue(null),
    };

    const svc = new AlumniMentorshipMatchService(
      prisma as any,
      grants,
      identity,
    );
    await expect(
      svc.createOffer(SCOPE, {
        intent_id: DTO.intent_id,
        expertise: 'Engineering',
        availability: 'monthly',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_PURPOSE_GRANT_MISSING,
    });
    await expect(
      svc.createRequest(SCOPE, { intent_id: DTO.intent_id }),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_LEARNER_INELIGIBLE,
    });
  });
});

describe('AlumniMentorshipReviewService spec rows (feature 45)', () => {
  it('BP-BLUEPRINT-0717-001 FR-005 each missing safeguarding check blocks approval and the mentee cannot review their own proposal', async () => {
    for (const patch of [
      { suitability: 'UNSUITABLE' },
      { disclosure: 'INCOMPLETE' },
      { consent: 'MISSING' },
    ] as const) {
      const { prisma, tx } = prismaDouble();

      const svc = new AlumniMentorshipReviewService(prisma as any);
      await expect(
        svc.review(SCOPE, 'p-1', { ...DTO, ...patch }),
      ).rejects.toMatchObject({
        code: ErrorCode.MENTORSHIP_SAFEGUARDING_BLOCK,
      });
      expect(tx.mentorship_relationships.create).not.toHaveBeenCalled();
    }
    const { prisma } = prismaDouble();

    const svc = new AlumniMentorshipReviewService(prisma as any);
    await expect(
      svc.review({ ...SCOPE, actorId: 'mentee-1' }, 'p-1', DTO),
    ).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_SELF_REVIEW,
    });
  });

  it('BP-BLUEPRINT-0717-001 FR-005 a proposal only carries explainable factors and creates no relationship', async () => {
    const { AlumniMentorshipMatchService: Match } =
      await import('./alumni-mentorship-match.service');
    const tx = {
      mentorship_proposals: {
        create: jest.fn((a) => Promise.resolve({ id: 'p-9', ...a.data })),
      },
      mentorship_relationships: { create: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      mentorship_requests: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'r', programme: 'Eng', industry: 'Oil' }),
      },
      mentor_offers: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'o',
          programme: 'eng',
          industry: 'Oil',
          availability: 'wk',
        }),
      },
      mentorship_proposals: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const svc = new Match(prisma as any, {} as any, {} as any);
    const out = await svc.createProposal(SCOPE, {
      request_id: 'r',
      offer_id: 'o',
    } as never);
    expect(out.factors).toEqual({
      programme: 'MATCH',
      industry: 'MATCH',
      availability: 'STATED',
    });
    expect(JSON.stringify(out)).not.toMatch(/score|rank/i);
    expect(tx.mentorship_relationships.create).not.toHaveBeenCalled();
  });
});
