import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { assertPlacementCapability } from './tvet-placement-capability.guard';
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import {
  currentResultVersion,
  latestOutcome,
  loadResultPlacement,
  pendingAppealOn,
} from './tvet-placement-result-common.helper';
import { publishPlacementResult } from './tvet-placement-result-publish.helper';

jest.mock('./tvet-placement-capability.guard', () => ({
  assertPlacementCapability: jest.fn(),
}));
jest.mock('./tvet-placement-conflict.helper', () => ({
  assertAssessorIndependent: jest.fn(),
}));
jest.mock('./tvet-placement-result-common.helper', () => ({
  ...jest.requireActual('./tvet-placement-result-common.helper'),
  loadResultPlacement: jest.fn(),
  currentResultVersion: jest.fn(),
  latestOutcome: jest.fn(),
  pendingAppealOn: jest.fn(),
}));

describe('publishPlacementResult', () => {
  const placement = {
    id: 'pl-1',
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    studentId: 'stu-1',
  };
  const input = {
    intent_id: 'idem-test-1',
    outcome_id: 'out-1',
    base_result_version: 0,
    reason: 'final',
  };
  const mk = () => {
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'rv-1', version_no: 1, supersedes: null });
    const find = jest.fn().mockResolvedValue(null);
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const prisma = {
      placement_result_versions: { findFirst: find },
      placement_outcomes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'out-1', outcome_kind: 'competent' }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ placement_result_versions: { create } }),
      ),
    };
    return { prisma, find, create, audit: { logAwait } };
  };
  const run = (m: ReturnType<typeof mk>, i: Record<string, unknown> = {}) =>
    publishPlacementResult(
      m.prisma as never,
      m.audit as never,
      {} as never,
      {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        placementId: 'pl-1',
        input: { ...input, ...i },
      } as never,
    );

  beforeEach(() => {
    (loadResultPlacement as jest.Mock).mockReset().mockResolvedValue(placement);
    (assertPlacementCapability as jest.Mock)
      .mockReset()
      .mockResolvedValue(undefined);
    (assertAssessorIndependent as jest.Mock)
      .mockReset()
      .mockResolvedValue(undefined);
    (currentResultVersion as jest.Mock).mockReset().mockResolvedValue(null);
    (latestOutcome as jest.Mock).mockReset().mockResolvedValue({ id: 'out-1' });
    (pendingAppealOn as jest.Mock).mockReset().mockResolvedValue(false);
  });

  it('replays the stored version for an identical retry and conflicts for a different body', async () => {
    const stored = {
      basis: 'publication',
      outcome_id: 'out-1',
      version_no: 1,
      reason: 'final',
      published_by: 'actor-1',
    };
    const m = mk();
    m.find.mockResolvedValueOnce(stored);
    await expect(run(m)).resolves.toBe(stored);
    m.find.mockResolvedValueOnce({ ...stored, reason: 'other' });
    await expect(run(m)).rejects.toBeInstanceOf(ConflictException);
    expect(assertAssessorIndependent).not.toHaveBeenCalled();
  });

  it('404s an unknown outcome', async () => {
    const m = mk();
    m.prisma.placement_outcomes.findFirst.mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses to publish an outcome that a later outcome superseded', async () => {
    const m = mk();
    (latestOutcome as jest.Mock).mockResolvedValue({ id: 'out-2' });
    await expect(run(m)).rejects.toMatchObject({
      details: { latest_outcome_id: 'out-2' },
    });
    (latestOutcome as jest.Mock).mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
  });

  it('refuses a second publication of the same outcome', async () => {
    const m = mk();
    m.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'rv-0' });
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
    expect(m.create).not.toHaveBeenCalled();
  });

  it('refuses a stale base version', async () => {
    const m = mk();
    (currentResultVersion as jest.Mock).mockResolvedValue({
      id: 'rv-0',
      version_no: 2,
    });
    await expect(run(m, { base_result_version: 1 })).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('refuses while an appeal against the current result is pending', async () => {
    const m = mk();
    (currentResultVersion as jest.Mock).mockResolvedValue({
      id: 'rv-0',
      version_no: 1,
    });
    (pendingAppealOn as jest.Mock).mockResolvedValue(true);
    await expect(run(m, { base_result_version: 1 })).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(pendingAppealOn).toHaveBeenCalledWith(m.prisma, placement, 'rv-0');
    expect(m.create).not.toHaveBeenCalled();
  });

  it('creates the next version superseding the current one and audits it', async () => {
    const m = mk();
    (currentResultVersion as jest.Mock).mockResolvedValue({
      id: 'rv-0',
      version_no: 1,
    });
    await expect(run(m, { base_result_version: 1 })).resolves.toMatchObject({
      id: 'rv-1',
    });
    expect(m.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      basis: 'publication',
      supersedes: 'rv-0',
      outcome_kind: 'competent',
      published_by: 'actor-1',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          event: 'placement.outcome_published',
        }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('rethrows non-unique transaction errors', async () => {
    const m = mk();
    const boom = new Error('db down');
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(run(m)).rejects.toBe(boom);
  });

  const uniq = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });

  it('resolves a unique-violation race to the prior version of the same intent', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(uniq());
    m.find
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'prior', outcome_id: 'out-1' });
    await expect(run(m)).resolves.toMatchObject({ id: 'prior' });
  });

  it('reports a stale version when the race loser finds no prior intent row', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(uniq());
    (currentResultVersion as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 5 });
    await expect(run(m)).rejects.toMatchObject({
      details: { currentVersion: 5 },
    });
  });

  it('falls back to the base version when the post-race re-read finds nothing', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValue(uniq());
    await expect(run(m)).rejects.toMatchObject({
      details: { currentVersion: 0 },
    });
  });
});
