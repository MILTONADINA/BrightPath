import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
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
import { LmsOfflineLeaseService } from './lms-offline-lease.service';
import { requestDigest } from './lms-offline-experience.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const LEASE = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const actor = { tenantId: TENANT, actorId: ACTOR };

const profile: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  maxLeaseSeconds: 3600,
};

const leaseRow = (over: Record<string, unknown> = {}) => ({
  id: LEASE,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  authorization_id: 'auth-1',
  principal_id: ACTOR,
  device_id: 'device-1',
  byte_bound: BigInt(1000),
  issued_at: new Date(Date.now() - 60_000),
  expires_at: new Date(Date.now() + 60_000),
  superseded_at: null,
  revoked_at: null,
  revoke_intent_id: null,
  revoke_digest: null,
  request_digest: 'x',
  ...over,
});

function harness(
  opts: {
    lease?: unknown;
    granted?: boolean;
    prior?: unknown;
    p?: LmsOfflineProfile;
  } = {},
) {
  const tx = {
    lms_offline_leases: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(opts.prior ?? null)
        .mockResolvedValue(opts.lease === undefined ? leaseRow() : opts.lease),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'lease-2', ...data, revoked_at: null }),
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
  const service = new LmsOfflineLeaseService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as LmsOfflineCapabilityService,
    opts.p ?? profile,
  );
  return { service, tx, audit, capability };
}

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

describe('BPB-LMS-OFFLINE-EXPERIENCE rows FR-001, FR-011 and US-69.1 (leases)', () => {
  it('INV-TENANCY-001: renewal never supersedes another tenant lease with the same id', async () => {
    const foreign = leaseRow({ tenant_id: 'tenant-b' });
    const h = harness({ lease: foreign });
    const store = scopedRowStore('lms_offline_leases', [foreign]);
    h.tx.lms_offline_leases.update.mockImplementation(store.update);
    await expect(
      h.service.renew(actor, LEASE, {
        intent_id: INTENT,
        device_id: 'device-1',
      }),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].superseded_at).toBeNull();
    expect(h.tx.lms_offline_leases.create).not.toHaveBeenCalled();
  });

  it('FR-001: renewal supersedes the active lease and runs at most the profile maximum from server now', async () => {
    const h = harness();
    // renew looks up the intent first (null), then the lease.
    const before = Date.now();
    const lease = await h.service.renew(actor, LEASE, {
      intent_id: INTENT,
      device_id: 'device-1',
    });
    expect(lease.state).toBe('active');
    expect(new Date(lease.expires_at).getTime()).toBeLessThanOrEqual(
      Date.now() + 3600_000,
    );
    expect(new Date(lease.expires_at).getTime()).toBeGreaterThanOrEqual(
      before + 3600_000,
    );
    expect(h.tx.lms_offline_leases.update).toHaveBeenCalledWith({
      where: { id: LEASE, tenant_id: TENANT },
      data: { superseded_at: expect.any(Date) },
    });
    expect(h.tx.lms_offline_leases.findFirst).toHaveBeenNthCalledWith(2, {
      where: {
        tenant_id: TENANT,
        id: LEASE,
        principal_id: ACTOR,
        device_id: 'device-1',
      },
    });
  });

  it('US-69.1: renewal is denied after revocation or expiry and for another principal or device', async () => {
    const revoked = harness({ lease: leaseRow({ revoked_at: new Date() }) });
    expect(
      await codeOf(
        revoked.service.renew(actor, LEASE, {
          intent_id: INTENT,
          device_id: 'device-1',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_LEASE_REVOKED);
    const expired = harness({
      lease: leaseRow({ expires_at: new Date(Date.now() - 1000) }),
    });
    expect(
      await codeOf(
        expired.service.renew(actor, LEASE, {
          intent_id: INTENT,
          device_id: 'device-1',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_LEASE_EXPIRED);
    const foreign = harness({ lease: null });
    expect(
      await codeOf(
        foreign.service.renew(actor, LEASE, {
          intent_id: INTENT,
          device_id: 'device-2',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_LEASE_NOT_FOUND);
    const noPolicy = harness({ p: FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE });
    expect(
      await codeOf(
        noPolicy.service.renew(actor, LEASE, {
          intent_id: INTENT,
          device_id: 'device-1',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_PRELOAD_EXPIRY_OUT_OF_POLICY);
    for (const h of [revoked, expired, foreign, noPolicy]) {
      expect(h.tx.lms_offline_leases.create).not.toHaveBeenCalled();
    }
  });

  it('FR-001: revocation needs the exact revoke capability and locks the partition of that authorization', async () => {
    const denied = harness({ granted: false });
    // revoke reads the lease directly (no prior-intent lookup).
    denied.tx.lms_offline_leases.findFirst
      .mockReset()
      .mockResolvedValue(leaseRow());
    expect(
      await codeOf(
        denied.service.revoke(actor, LEASE, {
          intent_id: INTENT,
          reason: 'device_lost',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_LEASE_NOT_FOUND);
    expect(denied.tx.lms_offline_leases.updateMany).not.toHaveBeenCalled();
    const h = harness();
    h.tx.lms_offline_leases.findFirst.mockReset().mockResolvedValue(leaseRow());
    const out = await h.service.revoke(actor, LEASE, {
      intent_id: INTENT,
      reason: 'device_lost',
    });
    expect(out.state).toBe('revoked');
    expect(h.tx.lms_offline_leases.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        authorization_id: 'auth-1',
        device_id: 'device-1',
        revoked_at: null,
      },
      data: expect.objectContaining({
        revoke_reason: 'device_lost',
        revoked_by: ACTOR,
        revoke_intent_id: INTENT,
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        resourceType: 'LmsOfflineLease',
      }),
      expect.objectContaining({ tx: h.tx }),
    );
  });

  it('FR-011 (AC-004): a revoked lease is not revoked twice under a different intent', async () => {
    const h = harness();
    h.tx.lms_offline_leases.findFirst
      .mockReset()
      .mockResolvedValue(
        leaseRow({ revoked_at: new Date(), revoke_intent_id: 'other-intent' }),
      );
    expect(
      await codeOf(
        h.service.revoke(actor, LEASE, {
          intent_id: INTENT,
          reason: 'device_lost',
        }),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_LEASE_REVOKED);
    expect(h.tx.lms_offline_leases.updateMany).not.toHaveBeenCalled();
  });

  describe('intent replay and revocation idempotence', () => {
    const renewBody = { intent_id: INTENT, device_id: 'device-1' };
    const digestOf = (op: string, body: Record<string, unknown>) =>
      requestDigest(op, actor, { lease_id: LEASE, ...body });

    it('renew replays the committed lease for the same intent and refuses a reused intent', async () => {
      const prior = leaseRow({
        request_digest: digestOf('lms.offline.lease.renew', renewBody),
      });
      const same = harness({ prior });
      const lease = await same.service.renew(actor, LEASE, renewBody);
      expect(lease).toMatchObject({ state: 'active' });
      expect(same.tx.lms_offline_leases.create).not.toHaveBeenCalled();
      const other = harness({
        prior: leaseRow({ request_digest: 'different' }),
      });
      expect(await codeOf(other.service.renew(actor, LEASE, renewBody))).toBe(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      );
    });

    it('revoke on an already revoked lease: same intent replays, another intent is unusable, reused intent refused', async () => {
      const revokeBody = { intent_id: INTENT } as never;
      const base = { revoked_at: new Date(), revoke_intent_id: INTENT };
      const digest = digestOf('lms.offline.lease.revoke', revokeBody);
      const replay = harness({
        lease: leaseRow({ ...base, revoke_digest: digest }),
      });
      replay.tx.lms_offline_leases.findFirst
        .mockReset()
        .mockResolvedValue(leaseRow({ ...base, revoke_digest: digest }));
      expect(
        await replay.service.revoke(actor, LEASE, revokeBody),
      ).toMatchObject({ state: 'revoked' });
      expect(replay.tx.lms_offline_leases.updateMany).not.toHaveBeenCalled();

      const unusable = harness({
        lease: leaseRow({
          ...base,
          revoke_intent_id: 'older-intent',
          revoke_digest: digest,
        }),
      });
      unusable.tx.lms_offline_leases.findFirst
        .mockReset()
        .mockResolvedValue(
          leaseRow({ ...base, revoke_intent_id: 'older-intent' }),
        );
      expect(
        await codeOf(unusable.service.revoke(actor, LEASE, revokeBody)),
      ).toBe(ErrorCode.LMS_OFFLINE_LEASE_REVOKED);

      const reused = harness();
      reused.tx.lms_offline_leases.findFirst
        .mockReset()
        .mockResolvedValue(leaseRow({ ...base, revoke_digest: 'different' }));
      expect(
        await codeOf(reused.service.revoke(actor, LEASE, revokeBody)),
      ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    });
  });
});
