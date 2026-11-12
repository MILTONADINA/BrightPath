/**
 * Feature 69 behaviour proof for FR-005 and FR-012 on the pack-download path
 * (POST /lms/offline/packs/:id/download), the costly transfer that today
 * reaches LmsOfflineTransferService.evaluate. POST /files/reservations is
 * owned by feature 54 and is not built here.
 *
 * - FR-005: a download above the per-category limit, on a storage-policy
 *   mismatch, or beyond the single-request envelope without approved
 *   resumability is refused before any download row is written; a permitted
 *   download first answers the data-cost warning key and writes nothing.
 * - Deny by default: the shipped storage-policy source reports no value and
 *   no limit row is seeded, so every download is refused.
 * - FR-012: the limit row is read inside the download transaction with
 *   tenant AND school AND profile predicates.
 */
import { HttpException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { LMS_TRANSFER_DATA_COST_WARNING_KEY } from '../common/graph-lms-offline-media-policy-helper';
import {
  LmsOfflineTransferService,
  noStoragePolicySource,
  type LmsStoragePolicySource,
} from '../lms/lms-offline-transfer.service';
import {
  OFFLINE_PACK_TRANSFER_CATEGORY,
  OfflineLmsPackGate,
} from './offline-lms-gate.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const PACK = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const AUTH_ID = '66666666-6666-4666-8666-666666666666';
const LEASE_ID = '77777777-7777-4777-8777-777777777777';
const HOUR = 60 * 60 * 1000;
const actor = { tenantId: TENANT, actorId: ACTOR };
const PACK_BYTES = 4_000;
const LIMIT = 8_000;

const OPEN_PROFILE: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_OPEN',
  partitionByteBound: 10_000,
  singleRequestEnvelopeBytes: 6_000,
};

function codeOf(err: unknown): string | undefined {
  if (!(err instanceof HttpException)) return undefined;
  return (err.getResponse() as { code?: string }).code;
}

async function refusal(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (err) {
    return codeOf(err);
  }
  return 'served';
}

describe('FR-005 / FR-012: transfer gate on pack download', () => {
  let tx: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    lms_offline_authorizations: { findMany: jest.Mock };
    lms_offline_leases: { findFirst: jest.Mock; aggregate: jest.Mock };
    lms_transfer_limits: { findFirst: jest.Mock };
  };
  let audit: { log: jest.Mock; logAwait: jest.Mock };
  let capability: { has: jest.Mock };
  let poolLimits: { findFirst: jest.Mock };

  const dto = (ack?: boolean) => ({
    intent_id: INTENT,
    organization_id: ORG,
    device_id: 'dev-1',
    ...(ack === undefined ? {} : { data_cost_warning_acknowledged: ack }),
  });

  function gate(
    storage: LmsStoragePolicySource = {
      maxBytesFor: () => Promise.resolve(LIMIT),
    },
    profile: LmsOfflineProfile = OPEN_PROFILE,
  ) {
    const prisma = {
      $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
      lms_transfer_limits: poolLimits,
    };
    const transfer = new LmsOfflineTransferService(
      prisma as never,
      capability as never,
      profile,
      storage,
    );
    return new OfflineLmsPackGate(
      prisma as never,
      audit as unknown as AuditService,
      capability as never,
      profile,
      transfer,
    );
  }

  beforeEach(() => {
    tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([]) // no prior intent
        .mockResolvedValueOnce([
          { id: PACK, version: '3', data_size_bytes: BigInt(PACK_BYTES) },
        ]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      lms_offline_authorizations: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: AUTH_ID,
            resource_version: '3',
            expires_at: new Date(Date.now() + HOUR),
          },
        ]),
      },
      lms_offline_leases: {
        findFirst: jest.fn().mockResolvedValue({
          id: LEASE_ID,
          byte_bound: BigInt(5_000),
          expires_at: new Date(Date.now() + HOUR),
          revoked_at: null,
          superseded_at: null,
        }),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { byte_bound: BigInt(5_000) } }),
      },
      lms_transfer_limits: {
        findFirst: jest.fn().mockResolvedValue({
          limit_bytes: BigInt(LIMIT),
          resumable_approved: false,
        }),
      },
    };
    poolLimits = { findFirst: jest.fn() };
    audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    capability = { has: jest.fn().mockResolvedValue(true) };
  });

  it('answers the data-cost warning key first and writes nothing', async () => {
    const out = await gate().download(actor, PACK, dto());
    expect(out).toEqual({
      success: false,
      status: 'warning_required',
      lease_id: null,
      expires_at: null,
      warning_key: LMS_TRANSFER_DATA_COST_WARNING_KEY,
      size_bytes: PACK_BYTES,
      resumable: false,
    });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('records the download once the warning is acknowledged', async () => {
    const out = await gate().download(actor, PACK, dto(true));
    expect(out).toMatchObject({
      success: true,
      status: 'downloaded',
      lease_id: LEASE_ID,
      warning_key: LMS_TRANSFER_DATA_COST_WARNING_KEY,
      resumable: false,
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('reads the limit row in the download transaction with full scope', async () => {
    await gate().download(actor, PACK, dto(true));
    expect(tx.lms_transfer_limits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          profile_id: OPEN_PROFILE.id,
          category: OFFLINE_PACK_TRANSFER_CATEGORY,
        },
      }),
    );
    expect(poolLimits.findFirst).not.toHaveBeenCalled();
  });

  it('refuses above the per-category limit before any download row', async () => {
    tx.lms_transfer_limits.findFirst.mockResolvedValue({
      limit_bytes: BigInt(PACK_BYTES - 1),
      resumable_approved: false,
    });
    const storage = { maxBytesFor: () => Promise.resolve(PACK_BYTES - 1) };
    expect(await refusal(gate(storage).download(actor, PACK, dto(true)))).toBe(
      ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED,
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses beyond the single-request envelope without approved resumability', async () => {
    const profile = { ...OPEN_PROFILE, singleRequestEnvelopeBytes: 1_000 };
    expect(
      await refusal(
        gate(undefined, profile).download(actor, PACK, dto(true)),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses an undeclared category (no limit row) before any download row', async () => {
    tx.lms_transfer_limits.findFirst.mockResolvedValue(null);
    expect(await refusal(gate().download(actor, PACK, dto(true)))).toBe(
      ErrorCode.LMS_OFFLINE_TRANSFER_CATEGORY_UNDECLARED,
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('the shipped storage-policy source refuses every download (parity unproved)', async () => {
    expect(
      await refusal(
        gate(noStoragePolicySource).download(actor, PACK, dto(true)),
      ),
    ).toBe(ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('without the transfer capability the download is a 404 with no row', async () => {
    capability.has.mockImplementation(
      (_t: string, _o: string, _a: string, cap: string) =>
        Promise.resolve(cap !== 'lms.offline.transfer.reserve'),
    );
    expect(await refusal(gate().download(actor, PACK, dto(true)))).toBe(
      ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
