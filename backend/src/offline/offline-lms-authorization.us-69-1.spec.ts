/**
 * Feature 69 behaviour proof for US-69.1, FR-001 and FR-012 on the legacy
 * offline routes (API Requirements: GET|POST /lms/offline/packs,
 * POST /lms/offline/packs/:id/download, POST /lms/pwa/install).
 *
 * - US-69.1 / FR-001: release 1 admits none of the legacy operations; a pack
 *   is served only under a live lease of an authorization for the exact
 *   principal, tenant, school, pack and version; scope misses leak nothing.
 * - FR-012: download draws on the 'preload' bucket per principal AND device;
 *   the authorized-bytes sum per principal and device must fit the bound.
 */
import {
  ConflictException,
  HttpException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuditService } from '../audit/audit.service';
import type { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_RATE_LIMITS,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { LmsOfflineProfileGuard } from '../lms/lms-offline-profile.guard';
import { LmsOfflineRateLimitGuard } from '../lms/lms-offline-rate-limit.guard';
import { OfflineController } from './offline.controller';
import {
  LMS_OFFLINE_LEGACY_OPERATIONS,
  OFFLINE_PACK_RESOURCE_KIND,
  OfflineLmsPackGate,
} from './offline-lms-gate.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const PACK = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const AUTH_ID = '66666666-6666-4666-8666-666666666666';
const LEASE_ID = '77777777-7777-4777-8777-777777777777';
const actor = { tenantId: TENANT, actorId: ACTOR };
const user = { sub: ACTOR, tenant_id: TENANT };
const HOUR = 60 * 60 * 1000;

function codeOf(err: unknown): string | undefined {
  if (!(err instanceof HttpException)) return undefined;
  return (err.getResponse() as { code?: string }).code;
}

function context(
  method: keyof OfflineController,
  req: Record<string, unknown>,
  res = { header: jest.fn() },
): ExecutionContext {
  return {
    getHandler: () => OfflineController.prototype[method],
    getClass: () => OfflineController,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
}

describe('US-69.1 / FR-001: release 1 admits no legacy offline operation', () => {
  const audit = { log: jest.fn() };
  const guard = new LmsOfflineProfileGuard(
    new Reflector(),
    audit as unknown as AuditService,
    FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  );
  const methods: (keyof OfflineController)[] = [
    'list',
    'create',
    'download',
    'install',
  ];

  it.each(methods)(
    '%s answers 404 RELEASE.OPERATION.DISABLED before any domain read',
    (method) => {
      let thrown: unknown;
      try {
        guard.canActivate(context(method, { user }));
      } catch (err) {
        thrown = err;
      }
      expect(codeOf(thrown)).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      expect((thrown as HttpException).getStatus()).toBe(404);
    },
  );

  it('the denial body is byte-identical across routes (no existence leak)', () => {
    const bodies = methods.map((m) => {
      try {
        guard.canActivate(context(m, { user }));
      } catch (err) {
        return JSON.stringify((err as HttpException).getResponse());
      }
      return 'admitted';
    });
    expect(new Set(bodies).size).toBe(1);
  });

  it('the release-1 profile names none of the legacy ids', () => {
    const enabled =
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE.enabledOperations as ReadonlySet<string>;
    expect(Array.from(LMS_OFFLINE_LEGACY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of LMS_OFFLINE_LEGACY_OPERATIONS) {
      expect(enabled.has(op)).toBe(false);
    }
  });
});

describe('FR-012: pack download draws on the preload bucket per principal and device', () => {
  it('counts principal and device keys and refuses the 11th request with 429', async () => {
    const counts = new Map<string, number>();
    const storage = {
      increment: jest.fn(async (key: string) => {
        const n = (counts.get(key) ?? 0) + 1;
        counts.set(key, n);
        return {
          totalHits: n,
          isBlocked: false,
          timeToExpire: 60,
          timeToBlockExpire: 0,
        };
      }),
    };
    const guard = new LmsOfflineRateLimitGuard(
      new Reflector(),
      storage as unknown as PostgresThrottlerStorage,
    );
    const req = { user, body: { device_id: 'device-A' } };
    const { limit } = LMS_OFFLINE_RATE_LIMITS.preload;
    for (let i = 0; i < limit; i++) {
      await expect(guard.canActivate(context('download', req))).resolves.toBe(
        true,
      );
    }
    const res = { header: jest.fn() };
    await expect(
      guard.canActivate(context('download', req, res)),
    ).rejects.toMatchObject({ status: 429 });
    expect(res.header).toHaveBeenCalledWith('Retry-After', expect.any(String));
    const keys = storage.increment.mock.calls.map((c) => c[0]);
    expect(keys).toContain(`lms-offline:preload:principal:${TENANT}:${ACTOR}`);
    expect(keys).toContain(`lms-offline:preload:device:${TENANT}:device-A`);
  });
});

describe('US-69.1 / FR-001 / FR-012: lease-bound pack download', () => {
  const OPEN_PROFILE: LmsOfflineProfile = {
    ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    id: 'TEST_OPEN',
    partitionByteBound: 10_000,
  };
  const dto = { intent_id: INTENT, organization_id: ORG, device_id: 'dev-1' };
  let tx: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    lms_offline_authorizations: { findMany: jest.Mock };
    lms_offline_leases: { findFirst: jest.Mock; aggregate: jest.Mock };
  };
  let audit: { log: jest.Mock; logAwait: jest.Mock };
  let capability: { has: jest.Mock };

  const future = () => new Date(Date.now() + HOUR);
  const lease = (over: Record<string, unknown> = {}) => ({
    id: LEASE_ID,
    byte_bound: BigInt(5_000),
    expires_at: future(),
    revoked_at: null,
    superseded_at: null,
    ...over,
  });

  function gate(profile: LmsOfflineProfile = OPEN_PROFILE) {
    const prisma = {
      $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    };
    return new OfflineLmsPackGate(
      prisma as never,
      audit as unknown as AuditService,
      capability as never,
      profile,
      // FR-005 transfer gate stub: these US-69.1 cases exercise the
      // authorization path, so the transfer verdict is always reservable.
      {
        evaluate: jest.fn().mockResolvedValue({
          status: 'reservable',
          resumable: false,
          warningKey: '',
        }),
      } as never,
    );
  }

  async function refusal(p: Promise<unknown>): Promise<string | undefined> {
    try {
      await p;
    } catch (err) {
      return codeOf(err);
    }
    return 'served';
  }

  beforeEach(() => {
    tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([]) // no prior intent
        .mockResolvedValueOnce([
          { id: PACK, version: '3', data_size_bytes: BigInt(4_000) },
        ]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      lms_offline_authorizations: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: AUTH_ID, resource_version: '3', expires_at: future() },
          ]),
      },
      lms_offline_leases: {
        findFirst: jest.fn().mockResolvedValue(lease()),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { byte_bound: BigInt(5_000) } }),
      },
    };
    audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    capability = { has: jest.fn().mockResolvedValue(true) };
  });

  it('serves a pack under a live lease and records it with an in-transaction audit row', async () => {
    const out = await gate().download(actor, PACK, dto);
    expect(out).toMatchObject({ success: true, lease_id: LEASE_ID });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'LmsOfflinePackDownload',
        schoolId: ORG,
      }),
      { tx },
    );
  });

  it('binds every lookup to the exact tenant, school, principal and device', async () => {
    await gate().download(actor, PACK, dto);
    expect(tx.lms_offline_authorizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          principal_id: ACTOR,
          resource_kind: OFFLINE_PACK_RESOURCE_KIND,
          resource_id: PACK,
        },
      }),
    );
    expect(tx.lms_offline_leases.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          principal_id: ACTOR,
          device_id: 'dev-1',
          authorization_id: AUTH_ID,
          superseded_at: null,
        }),
      }),
    );
    const packSql = tx.$queryRaw.mock.calls[1][0] as { values: unknown[] };
    expect(packSql.values).toEqual(expect.arrayContaining([PACK, TENANT, ORG]));
  });

  it('refuses with no existence leak when the capability is not granted (deny by default)', async () => {
    capability.has.mockResolvedValue(false);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses a pack outside the school (wrong tenant/school/resource)', async () => {
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
    expect(capability.has).not.toHaveBeenCalled();
  });

  it('refuses when the principal holds no authorization even though the pack exists', async () => {
    tx.lms_offline_authorizations.findMany.mockResolvedValue([]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
  });

  it('refuses an authorization for another pack version as stale', async () => {
    tx.lms_offline_authorizations.findMany.mockResolvedValue([
      { id: AUTH_ID, resource_version: '2', expires_at: future() },
    ]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_VERSION_STALE,
    );
  });

  it('refuses a device with no lease (wrong device or principal)', async () => {
    tx.lms_offline_leases.findFirst.mockResolvedValue(null);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
  });

  it('refuses a revoked lease', async () => {
    tx.lms_offline_leases.findFirst.mockResolvedValue(
      lease({ revoked_at: new Date() }),
    );
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_LEASE_REVOKED,
    );
  });

  it('refuses an expired lease and an expired authorization by server time', async () => {
    tx.lms_offline_leases.findFirst.mockResolvedValue(
      lease({ expires_at: new Date(Date.now() - 1) }),
    );
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_LEASE_EXPIRED,
    );
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: PACK, version: '3', data_size_bytes: BigInt(4_000) },
      ]);
    tx.lms_offline_leases.findFirst.mockResolvedValue(lease());
    tx.lms_offline_authorizations.findMany.mockResolvedValue([
      { id: AUTH_ID, resource_version: '3', expires_at: new Date(0) },
    ]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_LEASE_EXPIRED,
    );
  });

  it('refuses a pack larger than the lease bound, or of unknown size', async () => {
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: PACK, version: '3', data_size_bytes: BigInt(6_000) },
      ]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_PROJECTION_EXCEEDS_BOUND,
    );
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: PACK, version: '3', data_size_bytes: null },
      ]);
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_PROJECTION_EXCEEDS_BOUND,
    );
  });

  it('FR-012: refuses when authorized bytes on the principal and device exceed the bound', async () => {
    tx.lms_offline_leases.aggregate.mockResolvedValue({
      _sum: { byte_bound: BigInt(10_001) },
    });
    expect(await refusal(gate().download(actor, PACK, dto))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
    );
    expect(tx.lms_offline_leases.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          principal_id: ACTOR,
          device_id: 'dev-1',
          revoked_at: null,
        }),
      }),
    );
  });

  it('FR-012: the release-1 profile (no partition bound) serves nothing', async () => {
    expect(
      await refusal(
        gate(FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE).download(actor, PACK, dto),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('replays the same intent without a second record and refuses a reused intent', async () => {
    const g = gate();
    await g.download(actor, PACK, dto);
    const digest = (tx.$executeRaw.mock.calls[0][0] as { values: unknown[] })
      .values[7];
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ lease_id: LEASE_ID, request_digest: digest }]);
    tx.lms_offline_leases.findFirst.mockResolvedValue(lease());
    await expect(g.download(actor, PACK, dto)).resolves.toMatchObject({
      lease_id: LEASE_ID,
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    tx.$queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ lease_id: LEASE_ID, request_digest: 'other' }]);
    await expect(g.download(actor, PACK, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('refuses list/create without a school or without a grant', async () => {
    const g = gate();
    expect(
      await refusal(
        g.assertSchoolGrant(actor, null, 'lms.offline.pack.create'),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    capability.has.mockResolvedValue(false);
    expect(
      await refusal(g.assertSchoolGrant(actor, ORG, 'lms.offline.pack.list')),
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    expect(audit.log).toHaveBeenCalledTimes(2);
  });
});
