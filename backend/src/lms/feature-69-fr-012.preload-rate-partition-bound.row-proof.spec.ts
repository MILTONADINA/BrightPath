/**
 * Feature 69 row proof — BP-BLUEPRINT-0672-001 / BP-BLUEPRINT-0678-001 FR-012.
 *
 * The row requires preload authorization, package download, lease renewal and
 * transfer reservation to be rate-limited per verified principal AND per
 * registered device through the shared `PostgresThrottlerStorage`, and the sum
 * of authorized bytes per principal and device never to exceed the profile's
 * per-partition storage bound (so preload cannot exfiltrate or exhaust
 * storage).
 *
 * These tests drive the production guard/service. The rate limiter's counter
 * store is a fixed-window fake standing in for the shared Postgres table; the
 * binding of each route to a bucket is asserted from the real decorators.
 * Every assertion fails if the corresponding guard is removed.
 */
import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_RATE_LIMITS,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { LmsOfflinePreloadAuthorizeDto } from './dto/lms-offline-experience.dto';
import { LmsOfflineContentController } from './lms-offline-content.controller';
import { LmsOfflineExperienceController } from './lms-offline-experience.controller';
import { LmsOfflineManifestController } from './lms-offline-manifest.controller';
import { LmsOfflinePreloadService } from './lms-offline-preload.service';
import {
  LMS_OFFLINE_RATE_BUCKET_KEY,
  LmsOfflineRateLimitGuard,
} from './lms-offline-rate-limit.guard';
import {
  LmsOfflineTransferService,
  noStoragePolicySource,
} from './lms-offline-transfer.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const MATERIAL = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const SECOND_INTENT = '77777777-7777-4777-8777-777777777777';
const VERSION = new Date('2027-01-01T00:00:00.000Z');
const HOUR_MS = 60 * 60 * 1000;

type ThrottlerRecord = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

function throttler() {
  const hits = new Map<string, number>();
  const calls: Array<{ key: string; ttl: number; limit: number }> = [];
  const increment = jest.fn(
    async (
      key: string,
      ttl: number,
      limit: number,
    ): Promise<ThrottlerRecord> => {
      calls.push({ key, ttl, limit });
      const totalHits = (hits.get(key) ?? 0) + 1;
      hits.set(key, totalHits);
      return {
        totalHits,
        timeToExpire: Math.ceil(ttl / 1000),
        isBlocked: totalHits > limit,
        timeToBlockExpire: 0,
      };
    },
  );
  const guard = new LmsOfflineRateLimitGuard(new Reflector(), {
    increment,
  } as never);
  return { guard, increment, calls };
}

function rateContext(
  bucket: string | undefined,
  body: Record<string, unknown>,
  sub: string = ACTOR,
) {
  const header = jest.fn();
  const handler = () => undefined;
  if (bucket)
    Reflect.defineMetadata(LMS_OFFLINE_RATE_BUCKET_KEY, bucket, handler);
  const ctx = {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub, tenant_id: TENANT }, body }),
      getResponse: () => ({ header }),
    }),
  } as never;
  return { ctx, header };
}

async function refusal(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (err) {
    return err;
  }
  throw new Error('expected a refusal');
}

function preloadDto(
  over: Partial<LmsOfflinePreloadAuthorizeDto> = {},
): LmsOfflinePreloadAuthorizeDto {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    resource_kind: 'course_material',
    resource_id: MATERIAL,
    resource_version: VERSION.toISOString(),
    device_id: 'device-1',
    byte_bound: 1_000,
    item_bound: 1,
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    custody_key_ref: 'custody/k1',
    data_class: 'course_material',
    integrity_hash: 'b'.repeat(64),
    revocation_rule_ref: 'revoke/r1',
    recovery_rule_ref: 'recover/r1',
    ...over,
  };
}

function preloadHarness(
  opts: { partitionBytes?: Record<string, number>; bound?: number | null } = {},
) {
  const partitionBytes = opts.partitionBytes ?? {};
  const aggWhere: Array<Record<string, unknown>> = [];
  const tx = {
    lms_offline_authorizations: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'auth-1',
        ...data,
      })),
    },
    lms_offline_leases: {
      findFirst: jest.fn(async () => null),
      aggregate: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          aggWhere.push(where);
          const device = String(where.device_id);
          return { _sum: { byte_bound: BigInt(partitionBytes[device] ?? 0) } };
        },
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'lease-1',
        ...data,
      })),
    },
    course_materials: {
      findFirst: jest.fn(async () => ({
        id: MATERIAL,
        file_size_bytes: BigInt(800),
        updated_at: VERSION,
      })),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const profile: LmsOfflineProfile = {
    ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    id: 'TEST_PROFILE',
    cacheableDataClasses: ['course_material'],
    partitionByteBound: opts.bound === undefined ? 10_000 : opts.bound,
    maxLeaseSeconds: 7 * 24 * 3600,
  };
  const service = new LmsOfflinePreloadService(
    prisma as never,
    audit as never,
    {
      has: jest.fn().mockResolvedValue(true),
    } as never,
    profile,
  );
  return { service, tx, audit, aggWhere };
}

describe('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): preload and renewal are rate-limited per verified principal and per registered device', () => {
  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): allows exactly 10 preload requests per principal and per device per hour and answers the eleventh with a neutral 429 and Retry-After', async () => {
    const t = throttler();
    const first = rateContext('preload', { device_id: 'device-1' });
    for (let i = 0; i < LMS_OFFLINE_RATE_LIMITS.preload.limit; i += 1) {
      await expect(t.guard.canActivate(first.ctx)).resolves.toBe(true);
    }
    const eleventh = (await refusal(
      t.guard.canActivate(first.ctx),
    )) as HttpException;
    expect(eleventh).toBeInstanceOf(HttpException);
    expect(eleventh.getStatus()).toBe(429);
    expect(eleventh.getResponse()).toMatchObject({
      code: ErrorCode.LMS_OFFLINE_RATE_LIMITED,
      message: 'Too many requests. Please try again later.',
    });
    expect(JSON.stringify(eleventh.getResponse())).not.toContain('device-1');
    expect(first.header).toHaveBeenCalledWith('Retry-After', '3600');
    expect(t.calls[0]).toEqual({
      key: `lms-offline:preload:principal:${TENANT}:${ACTOR}`,
      ttl: HOUR_MS,
      limit: 10,
    });
    expect(t.calls[1]).toEqual({
      key: `lms-offline:preload:device:${TENANT}:device-1`,
      ttl: HOUR_MS,
      limit: 10,
    });
    // The eleventh request was refused on the principal counter and never
    // spent the device bucket's eleventh slot.
    expect(t.calls).toHaveLength(21);
    expect(t.calls.filter((c) => c.key.includes(':device:'))).toHaveLength(10);
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): blocks another principal that shares a saturated registered device, while a malformed device id never creates a device bucket', async () => {
    const t = throttler();
    const first = rateContext('preload', { device_id: 'device-1' });
    for (let i = 0; i < 10; i += 1) await t.guard.canActivate(first.ctx);
    const other = rateContext(
      'preload',
      { device_id: 'device-1' },
      'other-sub',
    );
    const blocked = (await refusal(
      t.guard.canActivate(other.ctx),
    )) as HttpException;
    expect(blocked.getStatus()).toBe(429);
    expect(other.header).toHaveBeenCalledWith('Retry-After', '3600');

    const fresh = throttler();
    const malformed = rateContext('preload', { device_id: 'bad/device id' });
    for (let i = 0; i < 10; i += 1) {
      await expect(fresh.guard.canActivate(malformed.ctx)).resolves.toBe(true);
    }
    expect(fresh.calls.every((c) => c.key.includes(':principal:'))).toBe(true);
    expect(fresh.calls.some((c) => c.key.includes(':device:'))).toBe(false);
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): draws the separate 30-per-hour renewal bucket and fails closed when the shared counter store is unavailable', async () => {
    const t = throttler();
    const renew = rateContext('renew', { device_id: 'device-1' });
    for (let i = 0; i < LMS_OFFLINE_RATE_LIMITS.renew.limit; i += 1) {
      await expect(t.guard.canActivate(renew.ctx)).resolves.toBe(true);
    }
    const over = (await refusal(
      t.guard.canActivate(renew.ctx),
    )) as HttpException;
    expect(over.getStatus()).toBe(429);
    expect(t.calls[0]).toEqual({
      key: `lms-offline:renew:principal:${TENANT}:${ACTOR}`,
      ttl: HOUR_MS,
      limit: 30,
    });

    const failing = {
      increment: jest.fn().mockRejectedValue(
        new ServiceUnavailableException({
          code: 'THROTTLE_STORAGE_UNAVAILABLE',
        }),
      ),
    };
    const guard = new LmsOfflineRateLimitGuard(
      new Reflector(),
      failing as never,
    );
    const context = rateContext('preload', { device_id: 'device-1' });
    const outage = (await refusal(
      guard.canActivate(context.ctx),
    )) as ServiceUnavailableException;
    expect(outage).toBeInstanceOf(ServiceUnavailableException);
    expect(outage.getStatus()).toBe(503);
    expect(context.header).not.toHaveBeenCalled();
    expect(failing.increment).toHaveBeenCalledTimes(1);
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): binds preload authorization, package download and manifest reads to the preload bucket and renewal to its own, all behind the shared guard', () => {
    const routes: Array<[string, () => unknown, string, unknown]> = [
      [
        'preload authorize',
        LmsOfflineExperienceController.prototype.authorize,
        'preload',
        LmsOfflineExperienceController,
      ],
      [
        'lease renewal',
        LmsOfflineExperienceController.prototype.renew,
        'renew',
        LmsOfflineExperienceController,
      ],
      [
        'quiz package download',
        LmsOfflineContentController.prototype.offlinePackage,
        'preload',
        LmsOfflineContentController,
      ],
      [
        'preload manifest',
        LmsOfflineManifestController.prototype.list,
        'preload',
        LmsOfflineManifestController,
      ],
    ];
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const [label, handler, bucket, controller] of routes) {
      expect([
        label,
        Reflect.getMetadata(LMS_OFFLINE_RATE_BUCKET_KEY, handler),
      ]).toEqual([label, bucket]);
      const guards = [
        ...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []),
        ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
      ];
      expect([label, guards.includes(LmsOfflineRateLimitGuard)]).toEqual([
        label,
        true,
      ]);
    }
  });
});

describe('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): authorized bytes per principal and device stay inside the partition bound', () => {
  const actor = { tenantId: TENANT, actorId: ACTOR };

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): refuses the request that would exceed the bound and scopes the active-byte sum to the exact principal, device, school and live lease', async () => {
    const full = preloadHarness({ partitionBytes: { 'device-1': 9_001 } });
    const refused = await refusal(full.service.authorize(actor, preloadDto()));
    expect(refused).toMatchObject({
      code: ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
    });
    expect(full.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    expect(full.tx.lms_offline_leases.create).not.toHaveBeenCalled();
    expect(full.audit.logAwait).not.toHaveBeenCalled();
    expect(full.aggWhere[0]).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: ACTOR,
      device_id: 'device-1',
      revoked_at: null,
      superseded_at: null,
      expires_at: { gt: expect.any(Date) },
    });

    const exact = preloadHarness({ partitionBytes: { 'device-1': 9_000 } });
    await exact.service.authorize(actor, preloadDto());
    expect(exact.tx.lms_offline_authorizations.create).toHaveBeenCalledTimes(1);
    expect(exact.tx.lms_offline_leases.create).toHaveBeenCalledTimes(1);
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): counts only the requesting device, so bytes authorized on another device neither block nor are charged to this one', async () => {
    const h = preloadHarness({
      partitionBytes: { 'device-1': 9_000, 'device-2': 9_999 },
    });
    await h.service.authorize(actor, preloadDto({ device_id: 'device-1' }));
    expect(h.tx.lms_offline_authorizations.create).toHaveBeenCalledTimes(1);
    const other = await refusal(
      h.service.authorize(
        actor,
        preloadDto({ device_id: 'device-2', intent_id: SECOND_INTENT }),
      ),
    );
    expect(other).toMatchObject({
      code: ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
    });
    expect(h.aggWhere.map((w) => w.device_id)).toEqual([
      'device-1',
      'device-2',
    ]);
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): refuses by default when the active profile declares no partition bound', async () => {
    const h = preloadHarness({ bound: null });
    const refused = await refusal(h.service.authorize(actor, preloadDto()));
    expect(refused).toMatchObject({
      code: ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
    });
    expect(h.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
  });

  it('feature 69 BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012: NOT_PROVEN: no device-bound LMS transfer-reservation route exists yet, so its per-device bucket cannot be exercised; the dormant reservation path stays deny-by-default', async () => {
    const transfer = new LmsOfflineTransferService(
      {
        lms_transfer_limits: { findFirst: jest.fn(async () => null) },
      } as never,
      {
        has: jest.fn().mockResolvedValue(false),
      } as never,
      { ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE, id: 'TEST_PROFILE' },
      noStoragePolicySource,
    );
    const refused = await refusal(
      transfer.evaluate(actor, {
        organizationId: SCHOOL,
        category: 'lms_video',
        sizeBytes: 1_000,
        warningAcknowledged: true,
      }),
    );
    expect(refused).toMatchObject({
      code: ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    });
  });
});
