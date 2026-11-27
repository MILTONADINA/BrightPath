import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipReviewService } from './alumni-mentorship-review.service';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'reviewer-1' };
const LEAF = { tenant_id: 't-1', organization_id: 'o-1' };
const DTO = {
  intent_id: '11111111-1111-4111-8111-111111111111',
  expected_version: 1,
  conflict: 'CLEAR' as const,
  suitability: 'SUITABLE' as const,
  disclosure: 'COMPLETE' as const,
  consent: 'CONFIRMED' as const,
  decision: 'APPROVED' as const,
  reason: 'ok',
  window_end: new Date(Date.now() + 86_400_000).toISOString(),
};

function build() {
  const tx = {
    mentorship_proposals: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    mentorship_reviews: {
      create: jest.fn((a) => Promise.resolve({ id: 'rev-1', ...a.data })),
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
      findFirst: jest
        .fn()
        .mockResolvedValue({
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
  return {
    prisma,
    tx,
    svc: new AlumniMentorshipReviewService(prisma as never),
  };
}

describe('AlumniMentorshipReviewService edges', () => {
  it('replays a lost response with the original review and relationship, writing nothing', async () => {
    const { prisma, svc } = build();
    prisma.mentorship_reviews.findFirst.mockResolvedValue({ id: 'rev-0' });
    prisma.mentorship_relationships.findFirst.mockResolvedValue({
      id: 'rel-0',
    });
    expect(await svc.review(SCOPE, 'p-1', DTO)).toEqual({
      review: { id: 'rev-0' },
      relationship: { id: 'rel-0' },
    });
    expect(prisma.mentorship_reviews.findFirst).toHaveBeenCalledWith({
      where: { ...LEAF, intent_id: DTO.intent_id },
    });
    expect(prisma.mentorship_proposals.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the proposal lookup to the leaf and reports an unknown proposal as not found', async () => {
    const { prisma, svc } = build();
    prisma.mentorship_proposals.findFirst.mockResolvedValue(null);
    await expect(svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_NOT_FOUND,
    });
    expect(prisma.mentorship_proposals.findFirst).toHaveBeenCalledWith({
      where: { ...LEAF, id: 'p-1' },
    });
  });

  it.each([
    ['wrong state', { state: 'APPROVED', version: 1 }],
    ['stale version', { state: 'PENDING_REVIEW', version: 2 }],
  ])('refuses a proposal with %s as a version conflict', async (_n, patch) => {
    const { prisma, svc } = build();
    prisma.mentorship_proposals.findFirst.mockResolvedValue({
      id: 'p-1',
      offer_id: 'o',
      request_id: 'r',
      ...patch,
    });
    await expect(svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_VERSION_CONFLICT,
    });
  });

  it('treats a missing offer or request (outside the leaf) as not found', async () => {
    const a = build();
    a.prisma.mentor_offers.findFirst.mockResolvedValue(null);
    await expect(a.svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_NOT_FOUND,
    });
    const b = build();
    b.prisma.mentorship_requests.findFirst.mockResolvedValue(null);
    await expect(b.svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_NOT_FOUND,
    });
    expect(b.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an approval whose window has already ended', async () => {
    const { prisma, svc } = build();
    await expect(
      svc.review(SCOPE, 'p-1', {
        ...DTO,
        window_end: '2020-01-01T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses when the compare-and-set loses the race', async () => {
    const { tx, svc } = build();
    tx.mentorship_proposals.updateMany.mockResolvedValue({ count: 0 });
    await expect(svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_VERSION_CONFLICT,
    });
    expect(tx.mentorship_reviews.create).not.toHaveBeenCalled();
  });

  it('on a unique violation replays the winner, else reports a version conflict, else rethrows', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const a = build();
    a.prisma.$transaction.mockRejectedValue(unique);
    a.prisma.mentorship_reviews.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'rev-w' });
    expect(await a.svc.review(SCOPE, 'p-1', DTO)).toEqual({
      review: { id: 'rev-w' },
      relationship: null,
    });
    const b = build();
    b.prisma.$transaction.mockRejectedValue(unique);
    await expect(b.svc.review(SCOPE, 'p-1', DTO)).rejects.toMatchObject({
      code: ErrorCode.MENTORSHIP_VERSION_CONFLICT,
    });
    const c = build();
    c.prisma.$transaction.mockRejectedValue(new Error('db down'));
    await expect(c.svc.review(SCOPE, 'p-1', DTO)).rejects.toThrow('db down');
  });

  it('an approval creates the relationship for the mentor/mentee pair and marks the request MATCHED', async () => {
    const { tx, svc } = build();
    const out = await svc.review(SCOPE, 'p-1', DTO);
    expect(out.relationship).toMatchObject({
      mentor_user_id: 'mentor-1',
      mentee_user_id: 'mentee-1',
      review_id: 'rev-1',
      ...LEAF,
    });
    expect(tx.mentorship_requests.updateMany).toHaveBeenCalledWith({
      where: { ...LEAF, id: 'req-1' },
      data: { state: 'MATCHED', version: { increment: 1 } },
    });
  });
});
