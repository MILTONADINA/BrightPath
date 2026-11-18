import { BadRequestException, ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { openPlacementCase } from './tvet-placement-case-open.helper';
import {
  emitPlacementCaseSignal,
  loadPlacementForCase,
} from './tvet-placement-case-scope.helper';

jest.mock('./tvet-placement-case-scope.helper', () => ({
  ...jest.requireActual('./tvet-placement-case-scope.helper'),
  loadPlacementForCase: jest.fn(),
  emitPlacementCaseSignal: jest.fn(),
}));

const codeOf = (e: unknown) =>
  ((e as DomainException).getResponse() as { code?: string }).code;
const OWNER = '22222222-2222-4222-8222-222222222222';
const BASE = {
  intent_id: 'i1',
  kind: 'employer_outage',
  base_version: 3,
  owner_id: OWNER,
  reason: 'r',
};

function makePrisma() {
  const prisma = {
    placement_cases: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'case-1',
        ...data,
      })),
    },
    placement_supervisor_assignments: { findFirst: jest.fn() },
    placement_log_disputes: { findFirst: jest.fn() },
    user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'ur' }) },
    attachment_logbooks: { count: jest.fn().mockResolvedValue(4) },
    industry_attachments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const audit = { logAwait: jest.fn() };
const run = (
  prisma: ReturnType<typeof makePrisma>,
  input: Record<string, unknown> = BASE,
) =>
  openPlacementCase(prisma as never, audit as never, {} as never, {
    placementId: 'pl-1',
    tenantId: 't1',
    actorId: 'actor-1',
    input: input as never,
  });
const placement = (status = 'ongoing') =>
  (loadPlacementForCase as jest.Mock).mockResolvedValue({
    status,
    placement_version: 3,
    organizationId: 'org-1',
  });

beforeEach(() => {
  jest.clearAllMocks();
  placement();
});

describe('openPlacementCase', () => {
  it('replays the same intent and refuses a divergent reuse', async () => {
    const prisma = makePrisma();
    const stored = {
      id: 'case-0',
      kind: 'employer_outage',
      state: 'open',
      placement_base_version: 3,
      owner_id: OWNER,
      reason: 'r',
      subject_id: null,
      declared_unsynced_count: null,
    };
    prisma.placement_cases.findFirst.mockResolvedValueOnce(stored);
    await expect(run(prisma)).resolves.toBe(stored);
    expect(emitPlacementCaseSignal).toHaveBeenCalledWith(
      'replayed',
      expect.objectContaining({ caseId: 'case-0' }),
    );
    prisma.placement_cases.findFirst.mockResolvedValueOnce({
      ...stored,
      reason: 'x',
    });
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a kind the placement status does not admit', async () => {
    placement('approved');
    expect(codeOf(await run(makePrisma()).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_CASE_STATE_INVALID,
    );
  });

  it('refuses a stale base version', async () => {
    expect(
      codeOf(
        await run(makePrisma(), { ...BASE, base_version: 2 }).catch(
          (e: unknown) => e,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
  });

  it('enforces the subject and declared-count inputs per kind', async () => {
    const prisma = makePrisma();
    await expect(
      run(prisma, { ...BASE, subject_id: 's' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(run(prisma, { ...BASE, kind: 'device_loss' })).rejects.toThrow(
      'declared_unsynced_count',
    );
  });

  it('refuses a supervisor subject that is not a replacement of this placement', async () => {
    const prisma = makePrisma();
    prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(null);
    await expect(
      run(prisma, { ...BASE, kind: 'changed_supervisor', subject_id: 's1' }),
    ).rejects.toThrow('not a supervisor replacement');
    expect(
      prisma.placement_supervisor_assignments.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 's1',
      tenant_id: 't1',
      placement_id: 'pl-1',
      replaces_id: { not: null },
    });
  });

  it('refuses a dispute subject of another placement', async () => {
    const prisma = makePrisma();
    prisma.placement_log_disputes.findFirst.mockResolvedValue(null);
    await expect(
      run(prisma, { ...BASE, kind: 'disputed_entry', subject_id: 'd1' }),
    ).rejects.toThrow('not a dispute of this placement');
    prisma.placement_log_disputes.findFirst.mockResolvedValue({ id: 'd1' });
    await expect(
      run(prisma, { ...BASE, kind: 'disputed_entry', subject_id: 'd1' }),
    ).resolves.toMatchObject({ subject_id: 'd1' });
  });

  it('refuses an owner who is not staff of the school, and a second open case', async () => {
    const prisma = makePrisma();
    prisma.user_roles.findFirst.mockResolvedValueOnce(null);
    await expect(run(prisma)).rejects.toThrow('not staff of this school');
    prisma.placement_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'open-1' });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_CASE_ALREADY_OPEN,
    );
  });

  it('suspends a running placement for an unsafe case and audits both', async () => {
    const prisma = makePrisma();
    const row = await run(prisma, { ...BASE, kind: 'unsafe_placement' });
    expect(row).toMatchObject({
      suspended_placement: true,
      synced_entry_count: null,
    });
    expect(prisma.industry_attachments.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'pl-1',
        tenant_id: 't1',
        status: 'ongoing',
        placement_version: 3,
      },
      data: { status: 'suspended', placement_version: { increment: 1 } },
    });
    expect(audit.logAwait).toHaveBeenCalledTimes(2);
    expect(emitPlacementCaseSignal).toHaveBeenCalledWith(
      'opened',
      expect.objectContaining({ suspended: true }),
    );
  });

  it('snapshots the server-held entry count for a device loss', async () => {
    const prisma = makePrisma();
    const row = await run(prisma, {
      ...BASE,
      kind: 'device_loss',
      declared_unsynced_count: 2,
    });
    expect(row).toMatchObject({
      synced_entry_count: 4,
      declared_unsynced_count: 2,
      suspended_placement: false,
    });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('treats a lost suspend compare-and-set as stale', async () => {
    const prisma = makePrisma();
    prisma.industry_attachments.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      codeOf(
        await run(prisma, { ...BASE, kind: 'unsafe_placement' }).catch(
          (e: unknown) => e,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    expect(prisma.placement_cases.create).not.toHaveBeenCalled();
  });

  it('on a write race replays the winner or reports a retryable conflict', async () => {
    const prisma = makePrisma();
    prisma.placement_cases.create.mockRejectedValue(new Error('unique'));
    const winner = {
      kind: 'employer_outage',
      placement_base_version: 3,
      owner_id: OWNER,
      reason: 'r',
      subject_id: null,
      declared_unsynced_count: null,
    };
    prisma.placement_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(run(prisma)).resolves.toBe(winner);
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });
});
