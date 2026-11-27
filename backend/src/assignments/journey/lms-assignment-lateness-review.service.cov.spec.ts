import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { LmsAssignmentLatenessReviewService } from './lms-assignment-lateness-review.service';

jest.mock('../lms-assignment-journey.helper', () => ({
  assertJourneyStaffAuthority: jest.fn(),
  isUniqueViolation: (error: { code?: string }) => error?.code === 'P2002',
  journeyNotFound: () =>
    Object.assign(new Error('missing'), { code: 'LMS.ASSIGNMENT.NOT_FOUND' }),
}));
jest.mock('./lms-assignment-result.helper', () => ({
  resolveScopedAttempt: jest.fn(async () => ({
    scope: { organizationId: 'org-1' },
  })),
}));
jest.mock('./lms-assignment-lateness.policy', () => ({
  resolveEffectiveAssessmentPolicy: jest.fn(() => null),
}));
jest.mock('./lms-assignment-journey-audit.helper', () => ({
  journeyAuditInTx: jest.fn(),
}));

const dto = { factVersion: 1, outcome: 'WAIVE', reasonCode: 'reason-1' };

describe('LmsAssignmentLatenessReviewService', () => {
  it('replays, refuses a closed fact, and refuses APPLY_POLICY without a policy', async () => {
    const latest = {
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'WAIVE',
      reason_code: 'reason-1',
      decided_by: 'actor-1',
      classification: 'late',
    };
    const prisma = {
      assignment_lateness_facts: {
        findFirst: jest.fn().mockResolvedValue(latest),
      },
    };
    const service = new LmsAssignmentLatenessReviewService(prisma as never);
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).resolves.toEqual({
      replayed: true,
      body: {
        factVersion: 2,
        classification: 'late',
        reviewState: 'REVIEWED',
        reviewOutcome: 'WAIVE',
      },
    });
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue(null);
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).rejects.toMatchObject({
      code: 'LMS.ASSIGNMENT.NOT_FOUND',
    });
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({
      ...latest,
      fact_version: 3,
      review_state: 'OPEN',
    });
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN,
    });
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({
      ...latest,
      fact_version: 1,
      review_state: 'OPEN',
    });
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', {
        ...dto,
        outcome: 'APPLY_POLICY',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.LMS_ASSIGNMENT_POLICY_REQUIRED });
  });

  it('appends a reviewed fact and maps a unique race', async () => {
    const open = {
      fact_version: 1,
      review_state: 'OPEN',
      classification: 'late',
      receipt_at: new Date('2026-01-01T00:00:00.000Z'),
      school_local_receipt: '2026-01-01',
      version_id: 'ver-1',
      extension_version: null,
    };
    const created = {
      ...open,
      id: 'fact-2',
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'WAIVE',
    };
    const tx = {
      assignment_lateness_facts: {
        create: jest.fn().mockResolvedValue(created),
      },
    };
    const prisma = {
      assignment_lateness_facts: {
        findFirst: jest.fn().mockResolvedValue(open),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const service = new LmsAssignmentLatenessReviewService(prisma as never);
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).resolves.toMatchObject({ replayed: false });
    expect(tx.assignment_lateness_facts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        }),
      }),
    );
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      }),
    );
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_REVIEW_NOT_OPEN,
    });
    prisma.$transaction.mockRejectedValue(new Error('db'));
    await expect(
      service.review('tenant-1', 'actor-1', 'att-1', dto as never),
    ).rejects.toThrow('db');
  });
});
