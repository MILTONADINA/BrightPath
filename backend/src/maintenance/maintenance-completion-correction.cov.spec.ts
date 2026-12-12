import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
jest.mock('./maintenance-asset-binding.helper', () => ({
  findingsDetailJson: jest.fn(() => null),
  schoolLocalInstant: jest.fn(async () => ({
    date: '2026-11-01',
    time: '09:00',
    timezone: 'Africa/Nairobi',
  })),
}));
jest.mock('./maintenance-completion-digest.helper', () => ({
  completionDigest: jest.fn(() => 'digest'),
}));

import { ErrorCode } from '../common/errors';
import { correctCompletionAtomic } from './maintenance-completion-correction.helper';

const ctx = { tenantId: 't1', leafIds: ['o1'] } as never;
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    supersedesCompletionId: 'c0',
    workOrderVersion: 1,
    performerRef: 'perf',
    inspectionAccepted: true,
    performedAt: '2026-11-01T06:00:00Z',
    cost: { amount: '1.00', currency: 'KES' },
    financeRef: 'f',
    inspectionRef: 'ir',
    nextDueRule: 'n',
    ...over,
  }) as never;

function build(
  opts: {
    performer?: unknown;
    prior?: unknown;
    request?: unknown;
    original?: unknown;
    successor?: unknown;
  } = {},
) {
  const tx = {
    maintenance_completions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          if (where.intent_id) return opts.prior ?? null;
          if (where.supersedes_completion_id) return opts.successor ?? null;
          return 'original' in opts
            ? opts.original
            : { id: 'c0', work_order_version: 1 };
        },
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'c1',
        ...data,
      })),
    },
    maintenance_requests: {
      findFirst: jest.fn(async () =>
        'request' in opts
          ? opts.request
          : {
              id: 'r1',
              organization_id: 'o1',
              asset_id: 'a1',
              status: 'completed',
            },
      ),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    profiles: {
      findFirst: jest.fn(async () =>
        'performer' in opts ? opts.performer : { id: 'perf' },
      ),
    },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma: prisma as never, tx, raw: prisma };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  throw new Error('expected refusal');
};

describe('correctCompletionAtomic refusals', () => {
  it('refuses a correction with no accepted inspection before touching the database', async () => {
    const h = build();
    expect(
      await codeOf(
        correctCompletionAtomic(
          h.prisma,
          ctx,
          'r1',
          'actor',
          dto({ inspectionAccepted: false }),
        ),
      ),
    ).toBe(ErrorCode.MAINTENANCE_ACCEPTANCE_MISSING);
    expect(h.raw.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a performer accepting their own work', async () => {
    const h = build();
    expect(
      await codeOf(correctCompletionAtomic(h.prisma, ctx, 'r1', 'perf', dto())),
    ).toBe(ErrorCode.MAINTENANCE_ACCEPTANCE_SEPARATION_OF_DUTIES);
  });

  it('refuses a performer who is not in this tenant', async () => {
    const h = build({ performer: null });
    expect(
      await codeOf(
        correctCompletionAtomic(h.prisma, ctx, 'r1', 'actor', dto()),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(h.raw.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'perf', tenant_id: 't1' },
      select: { id: true },
    });
    expect(h.raw.$transaction).not.toHaveBeenCalled();
  });

  it('answers not-found for a work order outside the caller tenant and school leaf', async () => {
    const h = build({ request: null });
    expect(
      await codeOf(
        correctCompletionAtomic(h.prisma, ctx, 'r1', 'actor', dto()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(h.tx.maintenance_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1', tenant_id: 't1', organization_id: { in: ['o1'] } },
      }),
    );
  });

  it('refuses a completion that is not part of this work order, one already corrected, and a stale work-order version', async () => {
    expect(
      await codeOf(
        correctCompletionAtomic(
          build({ original: null }).prisma,
          ctx,
          'r1',
          'actor',
          dto(),
        ),
      ),
    ).toBe(ErrorCode.MAINTENANCE_COMPLETION_NOT_FOUND);
    expect(
      await codeOf(
        correctCompletionAtomic(
          build({ successor: { id: 'c2' } }).prisma,
          ctx,
          'r1',
          'actor',
          dto(),
        ),
      ),
    ).toBe(ErrorCode.MAINTENANCE_COMPLETION_SUPERSEDED);
    expect(
      await codeOf(
        correctCompletionAtomic(
          build().prisma,
          ctx,
          'r1',
          'actor',
          dto({ workOrderVersion: 9 }),
        ),
      ),
    ).toBe(ErrorCode.MAINTENANCE_WORK_ORDER_STALE);
  });

  it('replays a committed correction only for the same leaf and digest', async () => {
    const prior = { id: 'c9', organization_id: 'o1', intent_digest: 'digest' };
    expect(
      await correctCompletionAtomic(
        build({ prior }).prisma,
        ctx,
        'r1',
        'actor',
        dto(),
      ),
    ).toBe(prior);
    await expect(
      correctCompletionAtomic(
        build({ prior: { ...prior, intent_digest: 'other' } }).prisma,
        ctx,
        'r1',
        'actor',
        dto(),
      ),
    ).rejects.toBeDefined();
    await expect(
      correctCompletionAtomic(
        build({ prior: { ...prior, organization_id: 'foreign' } }).prisma,
        ctx,
        'r1',
        'actor',
        dto(),
      ),
    ).rejects.toBeDefined();
  });

  it('appends a superseding row bound to the original version, keeping the original untouched', async () => {
    const h = build();
    const out = await correctCompletionAtomic(
      h.prisma,
      ctx,
      'r1',
      'actor',
      dto(),
    );
    expect(out).toMatchObject({
      supersedes_completion_id: 'c0',
      work_order_version: 1,
      accepted_by: 'actor',
      tenant_id: 't1',
      organization_id: 'o1',
    });
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});
