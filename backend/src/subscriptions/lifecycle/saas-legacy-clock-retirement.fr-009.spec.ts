import type { Logger } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { PrismaService } from '../../prisma/prisma.service';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import {
  LEGACY_CLOCK_PAST_DUE_RETIRED,
  reportClockOnlyPastDueRetired,
} from './saas-legacy-clock-retirement.helper';
import { SubscriptionLifecycleService } from '../subscription-lifecycle.service';

// The lifecycle run ends with the principal-transfer activation, proved in its
// own spec; it is isolated here so the run reaches every billing write.
jest.mock('../../organization/principal-transfer-transition.helper', () => ({
  activateDuePrincipalTransfers: jest.fn(async () => undefined),
}));

const NOW = new Date('2027-02-01T00:00:00Z');

function prismaWith(count: number) {
  return {
    tenant_subscription: {
      count: jest.fn().mockResolvedValue(count),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
  };
}

/** FR-009: elapsed time alone never enters past-due. */
describe('FR-009 legacy clock-only past-due is retired', () => {
  it('FR-009 counts overdue active subscriptions and writes nothing', async () => {
    const prisma = prismaWith(4);
    const logger = { log: jest.fn(), warn: jest.fn() };
    const before = feature93Metrics.past_due_policy_unavailable_total;

    const n = await reportClockOnlyPastDueRetired(
      prisma as unknown as PrismaService,
      logger as unknown as Logger,
      NOW,
    );

    expect(n).toBe(4);
    expect(prisma.tenant_subscription.count).toHaveBeenCalledWith({
      where: { status: 'active', current_period_end: { lt: NOW } },
    });
    expect(prisma.tenant_subscription.updateMany).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    expect(feature93Metrics.past_due_policy_unavailable_total).toBe(before + 4);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(LEGACY_CLOCK_PAST_DUE_RETIRED),
    );
  });

  it('FR-009 is silent when nothing is overdue', async () => {
    const prisma = prismaWith(0);
    const logger = { log: jest.fn(), warn: jest.fn() };
    await reportClockOnlyPastDueRetired(
      prisma as unknown as PrismaService,
      logger as unknown as Logger,
      NOW,
    );
    expect(logger.warn).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.updateMany).not.toHaveBeenCalled();
  });

  it('FR-009 behaviour: the hourly lifecycle run counts overdue actives and never writes past_due', async () => {
    const prisma = {
      tenant_subscription: {
        count: jest.fn().mockResolvedValue(3),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        update: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const statusService = {
      invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
    };
    const service = new SubscriptionLifecycleService(
      prisma as never,
      {} as never,
      statusService as never,
      {} as never,
    );
    await service.handleExpiration();
    expect(prisma.tenant_subscription.count).toHaveBeenCalledWith({
      where: {
        status: 'active',
        current_period_end: expect.objectContaining({ lt: expect.any(Date) }),
      },
    });
    const written = prisma.tenant_subscription.updateMany.mock.calls.map(
      ([args]: [{ data: { status: string } }]) => args.data.status,
    );
    expect(written.length).toBeGreaterThan(0);
    expect(written).not.toContain('past_due');
    expect(written.every((status: string) => status === 'expired')).toBe(true);
    expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    expect(statusService.invalidateSubscriptionCaches).toHaveBeenCalled();
  });

  it('FR-009 the lifecycle cron source holds no clock-only past_due write', () => {
    const src = readFileSync(
      join(__dirname, '../subscription-lifecycle.service.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/SubscriptionStatus\.PAST_DUE\s*,\s*updated_at/);
    expect(src).toMatch(/reportClockOnlyPastDueRetired/);
  });
});
