import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  raiseLogbookDispute,
  resolveLogbookDispute,
} from './tvet-logbook-dispute.helper';
import { assertPlacementCapability } from './tvet-placement-capability.guard';

jest.mock('./tvet-placement-capability.guard', () => ({
  assertPlacementCapability: jest.fn(),
}));

const codeOf = (e: unknown) =>
  ((e as DomainException).getResponse() as { code?: string }).code;
const scope = { tenantWide: false, organizationIds: ['org-1'] };
const ENTRY = {
  attachment_id: 'att-1',
  entry_version: 2,
  industry_attachments: { students: { organization_id: 'org-1' } },
};

function makePrisma() {
  const prisma = {
    attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(ENTRY) },
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'att-1' }),
    },
    students: { findFirst: jest.fn() },
    placement_supervisor_assignments: { findFirst: jest.fn() },
    placement_log_disputes: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'd1',
        ...data,
      })),
    },
    placement_log_dispute_resolutions: {
      findFirst: jest.fn(),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'res-1',
        ...data,
      })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const audit = { logAwait: jest.fn() };

beforeEach(() => jest.clearAllMocks());

describe('raiseLogbookDispute (supervisor path)', () => {
  const ctx = {
    tenantId: 't1',
    userId: 'sup-1',
    userRoles: ['teacher'],
    organizationScope: scope,
  };
  const input = { intent_id: 'i1', entry_version: 2, reason: 'wrong hours' };
  const run = (prisma: ReturnType<typeof makePrisma>, c: object = ctx) =>
    raiseLogbookDispute(prisma as never, audit as never, {
      entryId: 'e1',
      ctx: c as never,
      input: input as never,
    });
  const current = (prisma: ReturnType<typeof makePrisma>, row: unknown) =>
    prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(row);

  it('hides an entry outside the caller school scope', async () => {
    const prisma = makePrisma();
    prisma.attachment_logbooks.findFirst.mockResolvedValue(null);
    await expect(run(prisma)).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.attachment_logbooks.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'e1', tenant_id: 't1' });
  });

  it('applies no school predicate when the context carries no scope', async () => {
    const prisma = makePrisma();
    prisma.attachment_logbooks.findFirst.mockResolvedValue(null);
    await expect(
      run(prisma, { ...ctx, organizationScope: undefined }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.attachment_logbooks.findFirst.mock.calls[0][0].where
        .industry_attachments,
    ).toEqual({});
  });

  it('refuses a staff caller who is not the current staff supervisor', async () => {
    const prisma = makePrisma();
    current(prisma, { kind: 'staff', staff_user_id: 'other' });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
    );
    current(prisma, { kind: 'external_contact', staff_user_id: null });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
    );
    expect(prisma.placement_log_disputes.create).not.toHaveBeenCalled();
  });

  it('replays the same intent and refuses a divergent reuse', async () => {
    const prisma = makePrisma();
    current(prisma, { kind: 'staff', staff_user_id: 'sup-1' });
    const stored = {
      raised_by: 'sup-1',
      entry_version: 2,
      reason: 'wrong hours',
    };
    prisma.placement_log_disputes.findFirst.mockResolvedValueOnce(stored);
    await expect(run(prisma)).resolves.toBe(stored);
    prisma.placement_log_disputes.findFirst.mockResolvedValueOnce({
      ...stored,
      reason: 'different',
    });
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });

  it('records a supervisor dispute for the leaf school of the learner', async () => {
    const prisma = makePrisma();
    current(prisma, { kind: 'staff', staff_user_id: 'sup-1' });
    const out = await run(prisma);
    expect(out).toMatchObject({
      raised_as: 'supervisor',
      organization_id: 'org-1',
      entry_version: 2,
    });
  });
});

describe('resolveLogbookDispute', () => {
  const input = { intent_id: 'r1', outcome: 'upheld', reason: 'checked' };
  const DISPUTE = { id: 'd1', organization_id: 'org-1', raised_by: 'sup-1' };
  const run = (
    prisma: ReturnType<typeof makePrisma>,
    actorId = 'adj-1',
    organizationScope: object | null = scope,
  ) =>
    resolveLogbookDispute(prisma as never, audit as never, {} as never, {
      disputeId: 'd1',
      tenantId: 't1',
      actorId,
      input: input as never,
      organizationScope: (organizationScope ?? undefined) as never,
    });
  const withDispute = (
    prisma: ReturnType<typeof makePrisma>,
    resolutions: unknown[] = [],
  ) =>
    prisma.placement_log_disputes.findFirst.mockResolvedValue({
      ...DISPUTE,
      resolutions,
    });

  it('hides an unknown or out-of-scope dispute before the capability check', async () => {
    const prisma = makePrisma();
    await expect(run(prisma, 'adj-1', null)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.placement_log_disputes.findFirst.mock.calls[0][0].where
        .attachment_logbooks,
    ).toEqual({ industry_attachments: {} });
    expect(assertPlacementCapability).not.toHaveBeenCalled();
  });

  it('refuses re-resolution under a new intent and replays the same one', async () => {
    const prisma = makePrisma();
    const prior = { intent_id: 'r1', outcome: 'upheld', reason: 'checked' };
    withDispute(prisma, [{ ...prior, intent_id: 'other' }]);
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.WORKFLOW_VERSION_STALE,
    );
    withDispute(prisma, [prior]);
    await expect(run(prisma)).resolves.toBe(prior);
    withDispute(prisma, [{ ...prior, reason: 'x' }]);
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
    expect(assertPlacementCapability).toHaveBeenCalledWith(
      {},
      { tenantId: 't1', actorId: 'adj-1', organizationId: 'org-1' },
      'placement.dispute.adjudicate',
    );
  });

  it('refuses the raiser resolving their own dispute', async () => {
    const prisma = makePrisma();
    withDispute(prisma);
    expect(codeOf(await run(prisma, 'sup-1').catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    );
  });

  it('appends the resolution with an audit row', async () => {
    const prisma = makePrisma();
    withDispute(prisma);
    await expect(run(prisma)).resolves.toMatchObject({
      dispute_id: 'd1',
      resolved_by: 'adj-1',
      organization_id: 'org-1',
    });
    expect(audit.logAwait.mock.calls[0][0].resourceType).toBe(
      'placement_log_dispute_resolution',
    );
  });

  it('after a write race replays the same intent, refuses another, rethrows otherwise', async () => {
    const prisma = makePrisma();
    withDispute(prisma);
    prisma.placement_log_dispute_resolutions.create.mockRejectedValue(
      new Error('unique'),
    );
    const winner = { intent_id: 'r1' };
    prisma.placement_log_dispute_resolutions.findFirst.mockResolvedValueOnce(
      winner,
    );
    await expect(run(prisma)).resolves.toBe(winner);
    prisma.placement_log_dispute_resolutions.findFirst.mockResolvedValueOnce({
      intent_id: 'other',
    });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.WORKFLOW_VERSION_STALE,
    );
    prisma.placement_log_dispute_resolutions.findFirst.mockResolvedValueOnce(
      null,
    );
    await expect(run(prisma)).rejects.toThrow('unique');
  });
});
