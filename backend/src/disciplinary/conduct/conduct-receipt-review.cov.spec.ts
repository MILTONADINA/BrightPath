jest.mock('./conduct-case-scope.helper', () => ({
  assertConductCaseInActorSchool: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-safety-authority.helper', () => ({
  assertSafetyAuthority: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-conflict-gate', () => ({
  assertConflictCleared: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-measure-review.policy', () => ({
  assertIndependentReviewer: jest.fn(),
  assertReviewAdmissible: jest.fn(),
}));
jest.mock('./conduct-measure-review.helper', () => ({
  safetySchools: jest.fn().mockResolvedValue(['org']),
  loadReviewStates: jest.fn().mockResolvedValue(new Map()),
  stateOf: jest.fn().mockReturnValue({}),
}));

import { Prisma } from '@prisma/client';
import { ConductHearingReceiptService } from './conduct-hearing-receipt.service';
import { ConductMeasureReviewService } from './conduct-measure-review.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { assertReviewAdmissible } from './conduct-measure-review.policy';
import { safetySchools } from './conduct-measure-review.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('ConductHearingReceiptService edge paths', () => {
  const dto: any = {
    intent_id: 'i1',
    receipt_kind: 'notice_delivered',
    delivered_on: '2026-01-02',
  };
  const digest = intakeRequestDigest({
    ...dto,
    hearing_id: 'h1',
    actor_id: 'actor',
  });
  function build(over: Record<string, any> = {}) {
    const prisma: any = {
      disciplinary_hearings: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ incident_id: 'inc', is_final: false }),
      },
      behavior_incidents: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'incident' in over ? over.incident : { student_id: 's1' },
          ),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'student' in over ? over.student : { organization_id: 'org' },
          ),
      },
      conduct_hearing_receipts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(),
    };
    return { prisma, service: new ConductHearingReceiptService(prisma) };
  }

  it('404s with the hearing message when the incident or the student is gone', async () => {
    const a = build({ incident: null });
    await expect(
      a.service.recordReceipt('tn', 'actor', 'h1', dto),
    ).rejects.toThrow('Hearing not found');
    expect(a.prisma.students.findFirst).not.toHaveBeenCalled();
    const b = build({ student: null });
    await expect(
      b.service.recordReceipt('tn', 'actor', 'h1', dto),
    ).rejects.toThrow('Hearing not found');
    expect(b.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the race winner as a replay when its request matches', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(unique());
    prisma.conduct_hearing_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'r0',
        receipt_kind: 'notice_delivered',
        request_digest: digest,
      });
    await expect(
      service.recordReceipt('tn', 'actor', 'h1', dto),
    ).resolves.toEqual({
      receipt_id: 'r0',
      receipt_kind: 'notice_delivered',
      replayed: true,
    });
  });

  it('rethrows the unique violation when no winner exists and other failures unchanged', async () => {
    const a = build();
    const u = unique();
    a.prisma.$transaction.mockRejectedValue(u);
    await expect(
      a.service.recordReceipt('tn', 'actor', 'h1', dto),
    ).rejects.toBe(u);
    const b = build();
    const boom = new Error('db down');
    b.prisma.$transaction.mockRejectedValue(boom);
    await expect(
      b.service.recordReceipt('tn', 'actor', 'h1', dto),
    ).rejects.toBe(boom);
  });
});

describe('ConductMeasureReviewService concurrent writes', () => {
  const dto: any = {
    intent_id: 'i1',
    decision: 'continue',
    reason_code: 'safe',
  };
  const measure = {
    id: 'm1',
    organization_id: 'org',
    behavior_incident_id: 'inc',
  };
  const digest = intakeRequestDigest({
    ...dto,
    measure_id: 'm1',
    actor_id: 'actor',
  });
  const winnerRow = {
    id: 'rv0',
    measure_id: 'm1',
    request_digest: digest,
    decision: 'continue',
    reason_code: 'safe',
    new_review_by: null,
    new_expires_at: null,
    reviewer_id: 'other',
    reviewed_at: new Date('2026-01-01T00:00:00Z'),
  };
  function build() {
    const prisma: any = {
      conduct_protective_measures: {
        findFirst: jest.fn().mockResolvedValue(measure),
      },
      conduct_measure_reviews: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(),
    };
    return { prisma, service: new ConductMeasureReviewService(prisma) };
  }
  beforeEach(() => (assertReviewAdmissible as jest.Mock).mockReset());

  it('returns the winning review as a replay on a unique violation', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(unique());
    prisma.conduct_measure_reviews.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winnerRow);
    await expect(
      service.review('tn', 'actor', 'm1', dto),
    ).resolves.toMatchObject({
      id: 'rv0',
      replayed: true,
      reviewed_at: '2026-01-01T00:00:00.000Z',
    });
    expect(safetySchools).toHaveBeenCalledWith(prisma, 'tn', 'actor');
    expect(
      prisma.conduct_protective_measures.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'm1',
      tenant_id: 'tn',
      organization_id: { in: ['org'] },
    });
  });

  it('answers the admissibility conflict, not a 500, when a concurrent end made the write fail', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(new Error('guard'));
    const conflict = new Error('already ended');
    (assertReviewAdmissible as jest.Mock)
      .mockImplementationOnce(() => undefined)
      .mockImplementationOnce(() => {
        throw conflict;
      });
    await expect(service.review('tn', 'actor', 'm1', dto)).rejects.toBe(
      conflict,
    );
  });

  it('rethrows the original write error when the measure is still reviewable', async () => {
    const { prisma, service } = build();
    const boom = new Error('db down');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.review('tn', 'actor', 'm1', dto)).rejects.toBe(boom);
  });
});
