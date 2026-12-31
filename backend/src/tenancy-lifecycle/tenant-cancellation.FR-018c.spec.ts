/**
 * Feature 36 FR-018c (J035): the owner withdraws a recorded cancellation until
 * its effective date, and a billing stop left pending is retried by the
 * lifecycle worker, never only by a replayed request.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SubscriptionLifecycleService } from '../subscriptions/subscription-lifecycle.service';
import { ErrorCode } from '../common/errors/error-codes';
import { CancellationTermsDraftDto } from './dto/cancellation-terms.dto';
import { retryPendingBillingStops } from './cancellation-billing-stop.helper';
import { TenantCancellationService } from './tenant-cancellation.service';
import type { TenantBillingStopPort } from './tenant-cancellation.helper';

jest.mock('../organization/principal-transfer-transition.helper', () => ({
  activateDuePrincipalTransfers: jest.fn(async () => undefined),
}));
jest.mock(
  '../subscriptions/lifecycle/saas-legacy-clock-retirement.helper',
  () => ({ reportClockOnlyPastDueRetired: jest.fn(async () => undefined) }),
);

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER = '99999999-9999-4999-8999-999999999999';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-12T12:00:00Z');

function world(effectiveAt = '2026-12-12T00:00:00Z') {
  const row = {
    id: 'c1',
    tenant_id: TENANT,
    subscription_id: 's1',
    billing_stop_effect_id: 'e1',
    state: 'scheduled',
    effective_at: new Date(effectiveAt),
    billing_stop_state: 'pending',
    billing_stop_ref: null as string | null,
    billing_stop_attempts: 0,
    version: 1,
  };
  const events: any[] = [];
  const matches = (where: Record<string, any>) =>
    Object.entries(where).every(([key, want]) =>
      key === 'effective_at'
        ? row.effective_at > want.gt
        : (row as any)[key] === want,
    );
  const tx: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: TENANT }]),
    tenant_cancellations: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(matches(where) ? { ...row } : null),
      ),
      findMany: jest.fn(({ where }) =>
        Promise.resolve(matches(where) ? [{ ...row }] : []),
      ),
      updateMany: jest.fn(({ where, data }) => {
        if (!matches(where)) return Promise.resolve({ count: 0 });
        for (const [key, value] of Object.entries<any>(data))
          (row as any)[key] =
            value?.increment === undefined
              ? value
              : (row as any)[key] + value.increment;
        return Promise.resolve({ count: 1 });
      }),
    },
    tenant_cancellation_events: {
      create: jest.fn(({ data }) => Promise.resolve(events.push(data))),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  tx.$transaction = (fn: (t: unknown) => unknown) => fn(tx);
  const stop = jest.fn().mockResolvedValue({ outcome: 'not_configured' });
  const billing: TenantBillingStopPort = { stop };
  const service = new TenantCancellationService(tx, billing);
  const retry = () => retryPendingBillingStops(tx, billing);
  return { row, events, stop, service, retry, tx };
}

describe('FR-018c withdrawing a recorded cancellation', () => {
  it('withdraws before the effective date and records who did it, once', async () => {
    const { row, events, service } = world();
    await service.withdraw(TENANT, ACTOR, 'c1', NOW);
    await service.withdraw(TENANT, ACTOR, 'c1', NOW);
    expect(row.state).toBe('withdrawn');
    expect(events.map((e) => [e.fact, e.actor_id])).toEqual([
      ['withdrawn', ACTOR],
    ]);
  });

  it('refuses from the effective date on and changes nothing', async () => {
    const { row, events, service } = world(NOW.toISOString());
    await expect(
      service.withdraw(TENANT, ACTOR, 'c1', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_CANCELLATION_CONFLICT,
    });
    expect(row.state).toBe('scheduled');
    expect(events).toEqual([]);
  });

  it('does not find another organization’s cancellation', async () => {
    const { row, service } = world();
    await expect(
      service.withdraw(OTHER, ACTOR, 'c1', NOW),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(row.state).toBe('scheduled');
  });
});

describe('FR-018c a pending billing stop is retried by the worker', () => {
  it('counts an unconfigured attempt without an event, then records the stop', async () => {
    const { row, events, stop, retry } = world();
    await retry();
    expect(row).toMatchObject({
      billing_stop_state: 'pending',
      billing_stop_attempts: 1,
    });
    expect(events).toEqual([]);
    stop.mockResolvedValue({ outcome: 'stopped', ref: 'r1' });
    await retry();
    await retry();
    expect(row.billing_stop_state).toBe('stopped');
    expect(events.map((e) => e.fact)).toEqual(['billing_stop_stopped']);
    expect(stop).toHaveBeenCalledTimes(2);
  });

  it('never stops billing for a withdrawn cancellation', async () => {
    const { stop, service, retry } = world();
    await service.withdraw(TENANT, ACTOR, 'c1', NOW);
    await retry();
    expect(stop).not.toHaveBeenCalled();
  });
});

describe('FR-018b terms give at least one day of notice', () => {
  it('refuses a zero-day notice and admits one day', async () => {
    const errors = async (notice_period_days: number) =>
      (
        await validate(
          plainToInstance(CancellationTermsDraftDto, {
            intent_id: 'i1',
            notice_period_days,
            appeal_period_days: 0,
            reactivation_window_days: 0,
            retained_paths: [],
            source_ref: 'agreement 1',
            effective_from: '2027-01-01T00:00:00.000Z',
          }),
        )
      ).map((e) => e.property);
    expect(await errors(0)).toEqual(['notice_period_days']);
    expect(await errors(1)).toEqual([]);
  });
});

describe('FR-018c the lifecycle worker performs the retry', () => {
  it('sends a pending stop from the hourly subscription run', async () => {
    const { row, stop, tx } = world();
    stop.mockResolvedValue({ outcome: 'stopped', ref: 'r1' });
    Object.assign(tx, {
      tenant_subscription: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    });
    const worker = new SubscriptionLifecycleService(
      tx,
      {} as never,
      { invalidateSubscriptionCaches: jest.fn() } as never,
      {} as never,
      { stop },
    );
    await worker.handleExpiration();
    expect(row.billing_stop_state).toBe('stopped');
  });
});
