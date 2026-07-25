import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  LastKnownGoodEntitlements,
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
      cache.set('t1', value);
      expect(cache.get('t1')).toEqual(value);

      const realNow = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(realNow + 5 * 60 * 1000 + 1_000);
      expect(cache.get('t1')).toBeNull();
      // Entry was evicted, not just hidden.
      expect(cache.get('t1')).toBeNull();
      jest.spyOn(Date, 'now').mockRestore();
    });

    it('returns null for an unknown tenant', () => {
      expect(new LastKnownGoodEntitlements().get('missing')).toBeNull();
    });

    it('bounds its size', () => {
      const cache = new LastKnownGoodEntitlements();
      for (let i = 0; i < 10_002; i++) {
        cache.set(`t${i}`, []);
      }
      expect(cache.get('t0')).toBeNull();
      expect(cache.get('t10001')).toEqual([]);
    });
  });

  describe('resolveEntitlementsFallback', () => {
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

    it('prefers the last-known-good set over a DB round trip', async () => {
      const lkg = [
        { feature_key: 'addon_only', is_enabled: true, limit_value: null },
      ];
      lastKnownGoodEntitlements.set('tenant-1', lkg);
      const findUnique = jest.fn();
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual(lkg);
      expect(findUnique).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('LAST-KNOWN-GOOD'),
      );
    });

    it('DENIES and logs when the fallback lookup itself throws', async () => {
      const findUnique = jest.fn().mockRejectedValue(new Error('db down'));
      const result = await resolveEntitlementsFallback(
        makePrisma(findUnique),
        'tenant-1',
        logger,
      );
      expect(result).toEqual([]);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('db down'),
      );
    });

    it('DENIES when the thrown value is not an Error', async () => {
      const findUnique = jest.fn().mockRejectedValue('boom');
      expect(
        await resolveEntitlementsFallback(
          makePrisma(findUnique),
          'tenant-1',
          logger,
        ),
      ).toEqual([]);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('boom'),
      );
    });
  });
});
