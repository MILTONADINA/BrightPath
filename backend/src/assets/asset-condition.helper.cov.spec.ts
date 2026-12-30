import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  appendConditionEvent,
  conditionEventDigest,
  readConditionHistory,
} from './asset-condition.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { AssetLeafContext } from './asset-stock-model.helper';
import type { PrismaService } from '../prisma/prisma.service';

const ctx: AssetLeafContext = { tenantId: 'tenant-1', leafIds: ['sch'] };
const dto = { intent_id: 'idem-test-1', baseVersion: 2, reason: 'check' };

function db() {
  const client = {
    assets: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'asset-1',
        organization_id: 'sch',
        asset_category_id: 'cat',
        condition: 'fair',
        location: 'lab',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    asset_categories: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ asset_class_code: 'ORDINARY_FURNITURE' }),
    },
    asset_condition_events: {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) =>
          where.intent_id
            ? null
            : { version_no: 2, condition: 'worn', location: 'store' },
      ),
      findMany: jest.fn(),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'ev',
        created_at: new Date('2026-01-02T00:00:00.000Z'),
        ...data,
      })),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(
    async (cb: (tx: typeof client) => unknown) => cb(client),
  );
  return client;
}

describe('condition append uncovered branches', () => {
  it('copies condition and location from the latest version when the body omits them', async () => {
    const prisma = db();
    const out = await appendConditionEvent(
      prisma as unknown as PrismaService,
      ctx,
      'actor',
      'asset-1',
      dto as never,
    );
    expect(out).toMatchObject({
      condition: 'worn',
      location: 'store',
      version_no: 3,
      replayed: false,
    });
    expect(prisma.asset_categories.findFirst).toHaveBeenCalled();
  });

  it('rejects a projection update that matches no row', async () => {
    const prisma = db();
    prisma.assets.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      appendConditionEvent(
        prisma as unknown as PrismaService,
        ctx,
        'actor',
        'asset-1',
        dto as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CONDITION_STALE });
  });

  it('replays the committed intent after losing a unique race', async () => {
    const prisma = db();
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });
    prisma.asset_condition_events.findFirst.mockResolvedValue({
      id: 'ev',
      asset_id: 'asset-1',
      intent_digest: conditionEventDigest('asset-1', dto as never),
      version_no: 3,
      base_version: 2,
      event_type: 'CHANGED',
      condition: 'worn',
      location: 'store',
      reason: 'check',
      organization_id: 'sch',
      created_by: 'actor',
      created_at: new Date('2026-01-02T00:00:00.000Z'),
    });
    const out = await appendConditionEvent(
      prisma as unknown as PrismaService,
      ctx,
      'actor',
      'asset-1',
      dto as never,
    );
    expect(out.replayed).toBe(true);
  });

  it('answers stale when the unique race has no stored intent', async () => {
    const prisma = db();
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });
    prisma.asset_condition_events.findFirst.mockResolvedValue(null);
    await expect(
      appendConditionEvent(
        prisma as unknown as PrismaService,
        ctx,
        'actor',
        'asset-1',
        dto as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CONDITION_STALE });
  });

  it('returns a cursor when history has another page', async () => {
    const prisma = db();
    const row = (n: number) => ({
      id: `e${n}`,
      version_no: n,
      base_version: n - 1,
      event_type: 'CHANGED',
      condition: 'a',
      location: 'b',
      reason: null,
      organization_id: 'sch',
      created_by: 'actor',
      created_at: new Date('2026-01-02T00:00:00.000Z'),
    });
    prisma.asset_condition_events.findMany.mockResolvedValue([row(3), row(2)]);
    prisma.asset_condition_events.findFirst.mockResolvedValue({
      version_no: 3,
    });
    const page = await readConditionHistory(
      prisma as unknown as PrismaService,
      ctx,
      'asset-1',
      { limit: 1 } as never,
    );
    expect(page.next_cursor).toEqual(expect.any(String));
    expect(page.items).toHaveLength(1);
  });
});
