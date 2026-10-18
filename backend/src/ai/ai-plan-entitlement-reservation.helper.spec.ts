import { PrismaService } from '../prisma/prisma.service';
import { reserveAiPlanUnit } from './ai-plan-entitlement-reservation.helper';

describe('reserveAiPlanUnit', () => {
  const periodStart = new Date('2026-08-01T00:00:00.000Z');
  const periodEnd = new Date('2026-09-01T00:00:00.000Z');

  it.each([
    [{ entitled: false, limit_value: null, reserved: false }],
    [{ entitled: true, limit_value: null, reserved: true }],
    [{ entitled: true, limit_value: 20, reserved: true }],
    [{ entitled: true, limit_value: 20, reserved: false }],
  ])('returns the database reservation verdict %#', async (row) => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([row]),
    } as unknown as PrismaService;

    await expect(
      reserveAiPlanUnit(
        prisma,
        '11111111-1111-4111-8111-111111111111',
        'ai_messages',
        periodStart,
        periodEnd,
      ),
    ).resolves.toEqual({
      entitled: row.entitled,
      limit: row.limit_value,
      reserved: row.reserved,
    });
  });

  it('binds tenant, feature and tenant-local billing window to an atomic guarded upsert', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ entitled: true, limit_value: 5, reserved: true }]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const tenantId = '11111111-1111-4111-8111-111111111111';

    await reserveAiPlanUnit(
      prisma,
      tenantId,
      'ai_messages',
      periodStart,
      periodEnd,
    );

    const statement = queryRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(statement.sql).toContain('JOIN plan_catalog');
    expect(statement.sql).toContain('pc.features');
    expect(statement.sql).toContain('COALESCE(pc.is_active, true) = true');
    expect(statement.sql).toContain('usage_counters.current_value + 1 <=');
    expect(statement.sql).toContain(
      'ON CONFLICT (tenant_id, counter_key, period_start)',
    );
    expect(statement.values).toContain(tenantId);
    expect(statement.values).toContain('ai_messages');
    expect(statement.values).toContain(periodStart.toISOString());
    expect(statement.values).toContain(periodEnd.toISOString());
  });
});
