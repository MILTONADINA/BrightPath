import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { LmsOfflinePreloadService } from './lms-offline-preload.service';
import type { LmsOfflinePreloadAuthorizeDto } from './dto/lms-offline-experience.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const MATERIAL = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const VERSION = new Date('2027-01-01T00:00:00.000Z');

const profile: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  cacheableDataClasses: ['course_material'],
  partitionByteBound: 10_000,
  maxLeaseSeconds: 7 * 24 * 3600,
};

const dto = (
  over: Partial<LmsOfflinePreloadAuthorizeDto> = {},
): LmsOfflinePreloadAuthorizeDto => ({
  intent_id: INTENT,
  organization_id: SCHOOL,
  resource_kind: 'course_material',
  resource_id: MATERIAL,
  resource_version: VERSION.toISOString(),
  device_id: 'device-1',
  byte_bound: 1_000,
  item_bound: 1,
  expires_at: new Date(Date.now() + 3600_000).toISOString(),
  custody_key_ref: 'custody/key-1',
  data_class: 'course_material',
  integrity_hash: 'b'.repeat(64),
  revocation_rule_ref: 'revoke/rule-1',
  recovery_rule_ref: 'recover/rule-1',
  ...over,
});

function harness(
  opts: {
    granted?: boolean;
    material?: unknown;
    activeBytes?: number;
    prior?: unknown;
  } = {},
) {
  const tx = {
    lms_offline_authorizations: {
      findFirst: jest.fn().mockResolvedValue(opts.prior ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'auth-1', ...data }),
        ),
    },
    lms_offline_leases: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'lease-1',
        device_id: 'device-1',
        expires_at: new Date(),
      }),
      aggregate: jest.fn().mockResolvedValue({
        _sum: {
          byte_bound:
            opts.activeBytes === undefined ? null : BigInt(opts.activeBytes),
        },
      }),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'lease-1', ...data }),
        ),
    },
    course_materials: {
      findFirst: jest.fn().mockResolvedValue(
        opts.material === undefined
          ? {
              id: MATERIAL,
              file_size_bytes: BigInt(800),
              updated_at: VERSION,
            }
          : opts.material,
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = { has: jest.fn().mockResolvedValue(opts.granted ?? true) };
  const service = new LmsOfflinePreloadService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as LmsOfflineCapabilityService,
    profile,
  );
  return { service, tx, audit, capability, prisma };
}

const actor = { tenantId: TENANT, actorId: ACTOR };

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    if (err instanceof DomainException) return err.code;
    if (err instanceof ConflictException)
      return String((err.getResponse() as { code: string }).code);
    throw err;
  }
  return 'resolved';
}

describe('BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives', () => {
  it('BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key', async () => {
    const cases: [Partial<LmsOfflinePreloadAuthorizeDto>, ErrorCode][] = [
      [{ byte_bound: undefined }, ErrorCode.LMS_OFFLINE_PRELOAD_BOUND_MISSING],
      [{ expires_at: undefined }, ErrorCode.LMS_OFFLINE_PRELOAD_EXPIRY_MISSING],
      [
        { custody_key_ref: undefined },
        ErrorCode.LMS_OFFLINE_PRELOAD_CUSTODY_KEY_MISSING,
      ],
      [
        { data_class: undefined },
        ErrorCode.LMS_OFFLINE_PRELOAD_DATA_CLASS_UNCLASSIFIED,
      ],
      [
        { integrity_hash: undefined },
        ErrorCode.LMS_OFFLINE_PRELOAD_INTEGRITY_MISSING,
      ],
      [
        { revocation_rule_ref: undefined },
        ErrorCode.LMS_OFFLINE_PRELOAD_REVOCATION_RULE_MISSING,
      ],
      [
        { recovery_rule_ref: undefined },
        ErrorCode.LMS_OFFLINE_PRELOAD_RECOVERY_RULE_MISSING,
      ],
    ];
    for (const [over, code] of cases) {
      const h = harness();
      expect(await codeOf(h.service.authorize(actor, dto(over)))).toBe(code);
      // Refused before any domain read, even though the online read would succeed.
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    }
    // Wrong principal/school/resource: the material is not found in scope, or no grant.
    const missing = harness({ material: null });
    expect(await codeOf(missing.service.authorize(actor, dto()))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
    const ungranted = harness({ granted: false });
    expect(await codeOf(ungranted.service.authorize(actor, dto()))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
    expect(
      ungranted.tx.lms_offline_authorizations.create,
    ).not.toHaveBeenCalled();
    const protectedClass = harness();
    expect(
      await codeOf(
        protectedClass.service.authorize(
          actor,
          dto({ data_class: 'answer_key' }),
        ),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_PRELOAD_DATA_CLASS_PROTECTED);
    // A complete request stores only the exact bounded projection with expiry and custody.
    const ok = harness();
    const manifest = await ok.service.authorize(actor, dto());
    expect(ok.tx.course_materials.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, id: MATERIAL },
      }),
    );
    expect(manifest).toMatchObject({
      byte_bound: 1000,
      item_bound: 1,
      custody_key_ref: 'custody/key-1',
      data_class: 'course_material',
      device_id: 'device-1',
    });
    expect(JSON.stringify(manifest)).not.toMatch(/https?:\/\//);
    expect(ok.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        resourceType: 'LmsOfflineAuthorization',
      }),
      expect.objectContaining({ tx: ok.tx }),
    );
  });

  it('BP-BLUEPRINT-0672-AC-001: Release 1 stores nothing on the device', async () => {
    const h = harness();
    const release1 = new LmsOfflinePreloadService(
      h.prisma as unknown as PrismaService,
      h.audit as unknown as AuditService,
      h.capability as unknown as LmsOfflineCapabilityService,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    expect(await codeOf(release1.authorize(actor, dto()))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_DATA_CLASS_UNCLASSIFIED,
    );
    expect(h.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    expect(h.tx.lms_offline_leases.create).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-OFFLINE-EXPERIENCE rows US-69.1, FR-001 and FR-012 (preload service)', () => {
  it('US-69.1: a stale resource version or an over-bound projection is refused', async () => {
    const stale = harness();
    expect(
      await codeOf(
        stale.service.authorize(actor, dto({ resource_version: 'v0' })),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_VERSION_STALE);
    const big = harness({
      material: {
        id: MATERIAL,
        file_size_bytes: BigInt(5000),
        updated_at: VERSION,
      },
    });
    expect(await codeOf(big.service.authorize(actor, dto()))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_PROJECTION_EXCEEDS_BOUND,
    );
  });

  it('FR-012: the authorized byte sum per principal and device stays within the partition bound', async () => {
    const full = harness({ activeBytes: 9_500 });
    expect(await codeOf(full.service.authorize(actor, dto()))).toBe(
      ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
    );
    expect(full.tx.lms_offline_leases.aggregate).toHaveBeenCalledWith({
      _sum: { byte_bound: true },
      where: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: ACTOR,
        device_id: 'device-1',
        revoked_at: null,
        superseded_at: null,
      }),
    });
  });

  it('FR-011 (AC-004): one intent_id per authorization; a different request under it is refused', async () => {
    const h = harness({
      prior: { request_digest: 'other', organization_id: SCHOOL },
    });
    expect(await codeOf(h.service.authorize(actor, dto()))).toBe(
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
    expect(h.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
  });

  it('FR-001: a replay of the same intent returns the original manifest without a second write', async () => {
    const first = harness();
    const manifest = await first.service.authorize(actor, dto());
    const created =
      first.tx.lms_offline_authorizations.create.mock.calls[0][0].data;
    const replay = harness({ prior: { id: 'auth-1', ...created } });
    replay.tx.lms_offline_leases.findFirst.mockResolvedValue({
      id: 'lease-1',
      device_id: 'device-1',
      expires_at: created.expires_at,
    });
    const again = await replay.service.authorize(
      actor,
      dto({ expires_at: created.expires_at.toISOString() }),
    );
    expect(replay.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    expect(again.authorization_id).toBe(manifest.authorization_id);
  });

  describe('concurrent same-intent authorization', () => {
    const unique = () => Object.assign(new Error('unique'), { code: 'P2002' });

    it('replays through a second attempt after losing a unique race', async () => {
      const h = harness();
      h.prisma.$transaction.mockImplementationOnce(() =>
        Promise.reject(unique()),
      );
      const manifest = await h.service.authorize(actor, dto());
      expect(manifest.authorization_id).toBe('auth-1');
      expect(h.prisma.$transaction).toHaveBeenCalledTimes(2);
    });

    it('answers the authorization conflict when the retry also hits the unique key', async () => {
      const h = harness();
      h.prisma.$transaction.mockImplementation(() => Promise.reject(unique()));
      expect(await codeOf(h.service.authorize(actor, dto()))).toBe(
        ErrorCode.LMS_OFFLINE_AUTHORIZATION_CONFLICT,
      );
      expect(h.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    });

    it('rethrows a non-unique failure from the retry and from the first attempt', async () => {
      const h = harness();
      h.prisma.$transaction.mockImplementationOnce(() =>
        Promise.reject(unique()),
      );
      h.prisma.$transaction.mockImplementationOnce(() =>
        Promise.reject(new Error('retry boom')),
      );
      await expect(h.service.authorize(actor, dto())).rejects.toThrow(
        'retry boom',
      );
      h.prisma.$transaction.mockImplementationOnce(() =>
        Promise.reject(new Error('first boom')),
      );
      await expect(h.service.authorize(actor, dto())).rejects.toThrow(
        'first boom',
      );
    });

    it('a committed authorization whose lease is missing answers not-found, not a manifest', async () => {
      const first = harness();
      await first.service.authorize(actor, dto());
      const created =
        first.tx.lms_offline_authorizations.create.mock.calls[0][0].data;
      const h2 = harness({ prior: { id: 'auth-1', ...created } });
      h2.tx.lms_offline_leases.findFirst.mockResolvedValue(null);
      expect(
        await codeOf(
          h2.service.authorize(
            actor,
            dto({ expires_at: created.expires_at.toISOString() }),
          ),
        ),
      ).toBe('LMS_OFFLINE.RESOURCE.NOT_FOUND');
      expect(h2.tx.lms_offline_leases.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          organization_id: created.organization_id,
          intent_id: INTENT,
        },
      });
    });
  });
});
