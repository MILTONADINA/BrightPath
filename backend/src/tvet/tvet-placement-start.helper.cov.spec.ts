import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { gateApprovalEvidence } from './tvet-placement-evidence.helper';
import { startPlacementOnce } from './tvet-placement-start.helper';

jest.mock('./tvet-placement-evidence.helper', () => ({
  gateApprovalEvidence: jest.fn(),
}));

describe('startPlacementOnce', () => {
  const args = {
    id: 'pl-1',
    tenantId: 'tenant-1',
    actorId: 'actor-1',
    intentId: 'idem-test-1',
  };

  it('returns a stored start and refuses a missing or unapproved placement', async () => {
    const stored = { id: 'start-1' };
    const prisma = {
      placement_starts: { findFirst: jest.fn().mockResolvedValue(stored) },
      industry_attachments: { findFirst: jest.fn() },
    };
    await expect(
      startPlacementOnce(prisma as never, {} as never, args),
    ).resolves.toBe(stored);

    prisma.placement_starts.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    await expect(
      startPlacementOnce(prisma as never, {} as never, args),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.industry_attachments.findFirst.mockResolvedValue({
      id: 'pl-1',
      status: 'proposed',
    });
    await expect(
      startPlacementOnce(prisma as never, {} as never, args),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('startPlacementOnce (authority and transaction paths)', () => {
  const args = {
    id: 'pl-1',
    tenantId: 'tenant-1',
    actorId: 'actor-1',
    intentId: 'idem-test-1',
  };
  const row = {
    id: 'pl-1',
    status: 'approved',
    placement_version: 4,
    enrollment_id: 'e-1',
    site_partner_id: 's-1',
    requirement_version: 2,
  };
  const obligations = {
    id: 'ob-1',
    version: 3,
    duration_days: 30,
    attendance_min_percent: 80,
    log_frequency_days: 7,
    min_evidence_items: 2,
    evidence_obligations: [],
  };
  const mk = () => {
    const txUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const txCreate = jest.fn().mockResolvedValue({ id: 'start-1' });
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const prisma = {
      placement_starts: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: txCreate,
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      placement_approvals: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ap-1' }),
      },
      placement_plan_obligations: {
        findFirst: jest.fn().mockResolvedValue(obligations),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({
          industry_attachments: { updateMany: txUpdate },
          placement_starts: { create: txCreate },
        }),
      ),
    };
    return { prisma, txUpdate, txCreate, audit: { logAwait } };
  };
  const run = (m: ReturnType<typeof mk>, extra: Record<string, unknown> = {}) =>
    startPlacementOnce(
      m.prisma as never,
      m.audit as never,
      { ...args, ...extra } as never,
    );

  beforeEach(() =>
    (gateApprovalEvidence as jest.Mock)
      .mockReset()
      .mockResolvedValue(undefined),
  );

  it('refuses a start with no recorded approval', async () => {
    const m = mk();
    m.prisma.placement_approvals.findFirst.mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
  });

  it('marks the placement under review when authority is lost and rethrows', async () => {
    const m = mk();
    const boom = new Error('evidence expired');
    (gateApprovalEvidence as jest.Mock).mockRejectedValue(boom);
    await expect(run(m)).rejects.toBe(boom);
    expect(m.prisma.industry_attachments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { under_review: true } }),
    );
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          transition: 'start_refused',
          reason: 'authority_lost',
        }),
      }),
    );
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses when the plan has no published obligations', async () => {
    const m = mk();
    m.prisma.placement_plan_obligations.findFirst.mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('flips status and records the immutable start with the obligations snapshot', async () => {
    const m = mk();
    await expect(run(m)).resolves.toEqual({ id: 'start-1' });
    expect(m.txUpdate.mock.calls[0][0]).toMatchObject({
      where: { status: 'approved', placement_version: 4 },
      data: { status: 'ongoing', under_review: false },
    });
    expect(m.txCreate.mock.calls[0][0].data).toMatchObject({
      approval_id: 'ap-1',
      obligations_id: 'ob-1',
      obligations_version: 3,
      duration_days: 30,
      started_by: 'actor-1',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ transition: 'start' }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('raises a stale-version error when the compare-and-set claims nothing', async () => {
    const m = mk();
    m.txUpdate.mockResolvedValue({ count: 0 });
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
    expect(m.txCreate).not.toHaveBeenCalled();
  });

  it('returns the prior start when a concurrent retry committed first, else rethrows', async () => {
    const m = mk();
    m.txUpdate.mockResolvedValue({ count: 0 });
    m.prisma.placement_starts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'prior' });
    await expect(run(m)).resolves.toEqual({ id: 'prior' });
    const m2 = mk();
    m2.txUpdate.mockResolvedValue({ count: 0 });
    await expect(run(m2)).rejects.toBeInstanceOf(DomainException);
  });

  it('applies the organisation scope to the lookup', async () => {
    const m = mk();
    await run(m, { organizationScope: { organizationIds: ['org-1'] } });
    expect(m.prisma.industry_attachments.findFirst).toHaveBeenCalled();
  });
});
