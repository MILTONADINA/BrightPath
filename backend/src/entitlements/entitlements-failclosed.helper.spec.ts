import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  LastKnownGoodEntitlements,
  entitlementSourceVersion,
  lastKnownGoodEntitlements,
  planFeaturesToEntitlements,
  resolveEntitlementsFallback,
  subscriptionGrantsAccess,
} from './entitlements-failclosed.helper';

describe('entitlements-failclosed.helper (R79 — entitlements must not fail OPEN)', () => {
  const logger = {
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as Logger;

  const makePrisma = (findUnique: jest.Mock) =>
    ({ tenant_subscription: { findUnique } }) as unknown as PrismaService;

  const sourceVersion = (
    over: Partial<{
      plan_id: string;
      status: string;
      updated_at: Date;
      current_period_end: Date | null;
      plan_catalog: { updated_at: Date; features: unknown };
    }> = {},
  ) =>
    entitlementSourceVersion({
      plan_id: 'plan-1',
      status: 'active',
      updated_at: new Date('2026-08-10T08:00:00.000Z'),
      current_period_end: null,
      plan_catalog: {
        updated_at: new Date('2026-08-01T00:00:00.000Z'),
        features: { finance: true },
      },
      ...over,
    });

  afterEach(() => {
    jest.clearAllMocks();
    lastKnownGoodEntitlements.clear();
  });

  describe('subscriptionGrantsAccess (mirrors SubscriptionGuard)', () => {
    const now = new Date('2026-07-24T00:00:00Z');

    it.each(['active', 'trial', 'trialing'])(
      'grants for status %s',
      (status) => {
        expect(subscriptionGrantsAccess(status, null, now)).toBe(true);
      },
    );

    it('grants past_due inside the 14-day platform grace window', () => {
      const end = new Date('2026-07-20T00:00:00Z');
      expect(subscriptionGrantsAccess('past_due', end, now)).toBe(true);
    });

    it('denies past_due beyond the grace window', () => {
      const end = new Date('2026-06-01T00:00:00Z');
      expect(subscriptionGrantsAccess('past_due', end, now)).toBe(false);
    });

    it('grants past_due with no period info (identical to the guard)', () => {
      expect(subscriptionGrantsAccess('past_due', null, now)).toBe(true);
    });

    it('grants cancelled until the paid period actually ends', () => {
      expect(
        subscriptionGrantsAccess(
          'cancelled',
          new Date('2026-08-01T00:00:00Z'),
          now,
        ),
      ).toBe(true);
      expect(
        subscriptionGrantsAccess(
          'cancelled',
          new Date('2026-07-01T00:00:00Z'),
          now,
        ),
      ).toBe(false);
      expect(subscriptionGrantsAccess('cancelled', null, now)).toBe(false);
    });

    it.each(['expired', 'suspended', 'none', ''])(
      'denies status %s',
      (status) => {
        expect(subscriptionGrantsAccess(status, null, now)).toBe(false);
      },
    );

    it('defaults `now` to the current time', () => {
      expect(
        subscriptionGrantsAccess('cancelled', new Date(Date.now() + 60_000)),
      ).toBe(true);
    });
  });

  describe('planFeaturesToEntitlements', () => {
    it.each([[null], [undefined], ['nope'], [[1, 2]]])(
      'returns [] for non-object features (%p)',
      (features) => {
        expect(planFeaturesToEntitlements(features)).toEqual([]);
      },
    );

    it('maps numeric values to limits and booleans to flags', () => {
      expect(
        planFeaturesToEntitlements({
          students: 500,
          finance: true,
          sms: false,
          disabled_cap: 0,
        }),
      ).toEqual([
        { feature_key: 'students', is_enabled: true, limit_value: 500 },
        { feature_key: 'finance', is_enabled: true, limit_value: null },
        { feature_key: 'sms', is_enabled: false, limit_value: null },
        { feature_key: 'disabled_cap', is_enabled: false, limit_value: 0 },
      ]);
    });

    it('keeps a numeric-STRING limit a limit (never promotes it to unlimited)', () => {
      expect(planFeaturesToEntitlements({ students: '500' })).toEqual([
        { feature_key: 'students', is_enabled: true, limit_value: 500 },
      ]);
    });

    it('does not read falsy strings as enabled', () => {
      expect(
        planFeaturesToEntitlements({ a: 'false', b: '', c: 'off', d: 'yes' }),
      ).toEqual([
        { feature_key: 'a', is_enabled: false, limit_value: null },
        { feature_key: 'b', is_enabled: false, limit_value: null },
        { feature_key: 'c', is_enabled: false, limit_value: null },
        { feature_key: 'd', is_enabled: true, limit_value: null },
      ]);
    });

    it('ignores non-finite numbers and null values', () => {
      expect(planFeaturesToEntitlements({ a: NaN, b: null })).toEqual([
        { feature_key: 'a', is_enabled: false, limit_value: null },
        { feature_key: 'b', is_enabled: false, limit_value: null },
      ]);
    });
  });

  describe('LastKnownGoodEntitlements', () => {
    it('expires entries after the 5-minute TTL', () => {
      const cache = new LastKnownGoodEntitlements();
      const value = [
        { feature_key: 'finance', is_enabled: true, limit_value: null },
      ];
      const version = sourceVersion();
      cache.set('t1', value, version);
      expect(cache.get('t1', version)).toEqual(value);

      const realNow = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(realNow + 5 * 60 * 1000 + 1_000);
      expect(cache.get('t1', version)).toBeNull();
      // Entry was evicted, not just hidden.
      expect(cache.get('t1', version)).toBeNull();
      jest.spyOn(Date, 'now').mockRestore();
    });

    it('returns null for an unknown tenant', () => {
      expect(
        new LastKnownGoodEntitlements().get('missing', sourceVersion()),
      ).toBeNull();
    });

    it('bounds its size', () => {
      const cache = new LastKnownGoodEntitlements();
      for (let i = 0; i < 10_002; i++) {
        cache.set(`t${i}`, [], sourceVersion());
      }
      expect(cache.get('t0', sourceVersion())).toBeNull();
      expect(cache.get('t10001', sourceVersion())).toEqual([]);
    });

    it('does not return an entry for a different source version', () => {
      const cache = new LastKnownGoodEntitlements();
      cache.set('t1', [], sourceVersion());
      expect(
        cache.get('t1', sourceVersion({ plan_id: 'downgraded-plan' })),
      ).toBeNull();
    });
  });

  describe('resolveEntitlementsFallback', () => {
    it('does not replay a premium LKG after the live subscription is downgraded', async () => {
      const premium = [
        { feature_key: 'premium_reports', is_enabled: true, limit_value: null },
      ];
      lastKnownGoodEntitlements.set(
        'tenant-1',
        premium,
        sourceVersion({ plan_id: 'premium-plan' }),
      );
      const findUnique = jest.fn().mockResolvedValue({
        plan_id: 'basic-plan',
        status: 'active',
        updated_at: new Date('2026-08-10T09:00:00.000Z'),
        current_period_end: null,
        plan_catalog: {
          updated_at: new Date('2026-08-01T00:00:00.000Z'),
          features: { premium_reports: false, attendance: true },
        },
      });

      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );

      expect(findUnique).toHaveBeenCalled();
      expect(result).toEqual([
        {
          feature_key: 'premium_reports',
          is_enabled: false,
          limit_value: null,
        },
        { feature_key: 'attendance', is_enabled: true, limit_value: null },
      ]);
    });

    it('DENIES (empty set) when there is no subscription row', async () => {
      const findUnique = jest.fn().mockResolvedValue(null);
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual([]);
      expect(findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('tenant-1'),
      );
    });

    it('DENIES when the subscription status does not grant access', async () => {
      const findUnique = jest.fn().mockResolvedValue({
        status: 'suspended',
        current_period_end: null,
        plan_catalog: { features: { finance: true } },
      });
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual([]);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('suspended'),
      );
    });

    it('DENIES when the subscribed plan defines no features', async () => {
      const findUnique = jest.fn().mockResolvedValue({
        status: 'active',
        current_period_end: null,
        plan_catalog: { features: {} },
      });
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual([]);
    });

    it('DENIES when the plan relation is missing entirely', async () => {
      const findUnique = jest.fn().mockResolvedValue({
        status: 'active',
        current_period_end: null,
        plan_catalog: null,
      });
      expect(
        await resolveEntitlementsFallback(
          makePrisma(findUnique),
          'tenant-1',
          logger,
        ),
      ).toEqual([]);
    });

    it('serves the PLAN-DERIVED set for a paying tenant (no over-grant)', async () => {
      const findUnique = jest.fn().mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86_400_000),
        plan_catalog: { features: { finance: true, students: 500 } },
      });
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual([
        { feature_key: 'finance', is_enabled: true, limit_value: null },
        { feature_key: 'students', is_enabled: true, limit_value: 500 },
      ]);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('PLAN-DERIVED'),
      );
    });

    it('replays last-known-good add-ons only when the live source version matches', async () => {
      const lkg = [
        { feature_key: 'addon_only', is_enabled: true, limit_value: null },
      ];
      const version = sourceVersion();
      lastKnownGoodEntitlements.set('tenant-1', lkg, version);
      const findUnique = jest.fn().mockResolvedValue({
        plan_id: 'plan-1',
        status: 'active',
        updated_at: new Date('2026-08-10T08:00:00.000Z'),
        current_period_end: null,
        plan_catalog: {
          updated_at: new Date('2026-08-01T00:00:00.000Z'),
          features: { finance: true },
        },
      });
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual(lkg);
      expect(findUnique).toHaveBeenCalledTimes(1);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('VERIFIED LAST-KNOWN-GOOD'),
      );
    });

    it('uses updated live plan features when the catalog changed without a timestamp bump', async () => {
      const lkg = [
        { feature_key: 'premium_reports', is_enabled: true, limit_value: null },
      ];
      lastKnownGoodEntitlements.set('tenant-1', lkg, sourceVersion());
      const findUnique = jest.fn().mockResolvedValue({
        plan_id: 'plan-1',
        status: 'active',
        updated_at: new Date('2026-08-10T08:00:00.000Z'),
        current_period_end: null,
        plan_catalog: {
          // Deliberately unchanged: the features hash is the backstop when a
          // catalog writer forgets to bump updated_at.
          updated_at: new Date('2026-08-01T00:00:00.000Z'),
          features: { premium_reports: false },
        },
      });

      await expect(
        resolveEntitlementsFallback(makePrisma(findUnique), 'tenant-1', logger),
      ).resolves.toEqual([
        {
          feature_key: 'premium_reports',
          is_enabled: false,
          limit_value: null,
        },
      ]);
    });

    it('surfaces dependency failure distinctly when the fallback lookup throws', async () => {
      lastKnownGoodEntitlements.set(
        'tenant-1',
        [
          {
            feature_key: 'premium_reports',
            is_enabled: true,
            limit_value: null,
          },
        ],
        sourceVersion(),
      );
      const findUnique = jest.fn().mockRejectedValue(new Error('db down'));
      await expect(
        resolveEntitlementsFallback(
          makePrisma(findUnique),
          'tenant-1',
          logger,
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('db down'),
      );
    });

    it('surfaces a non-Error dependency rejection as unavailable', async () => {
      const findUnique = jest.fn().mockRejectedValue('boom');
      await expect(
        resolveEntitlementsFallback(
          makePrisma(findUnique),
          'tenant-1',
          logger,
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('boom'),
      );
    });
  });
});
