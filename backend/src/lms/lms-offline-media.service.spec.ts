import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { LmsOfflineMediaService } from './lms-offline-media.service';
import {
  LmsOfflineTransferService,
  type LmsStoragePolicySource,
} from './lms-offline-transfer.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const MATERIAL = '44444444-4444-4444-8444-444444444444';
const INTENT = '99999999-9999-4999-8999-999999999999';
const actor = { tenantId: TENANT, actorId: ACTOR };

const repRow = (over: Record<string, unknown>) => ({
  id: 'rep',
  codec: 'h264',
  container: 'mp4',
  measured_compatible: true,
  decode_cost_ok: true,
  byte_size: BigInt(1000),
  licence_download_allowed: false,
  privacy_download_allowed: false,
  download_expires_at: null,
  storage_authority_ref: null,
  alternative_ref: 'transcript/1',
  ...over,
});

function mediaHarness(
  opts: {
    profile?: LmsOfflineProfile;
    reps?: unknown[];
    material?: unknown;
    granted?: boolean;
  } = {},
) {
  const prisma = {
    course_materials: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.material === undefined ? { id: MATERIAL } : opts.material,
        ),
    },
    lms_media_representations: {
      findMany: jest.fn().mockResolvedValue(opts.reps ?? []),
    },
  };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = { has: jest.fn().mockResolvedValue(opts.granted ?? true) };
  const service = new LmsOfflineMediaService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as LmsOfflineCapabilityService,
    opts.profile ?? FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  );
  return { service, prisma, audit };
}

function transferHarness(opts: {
  limit?: unknown;
  storage?: number | null;
  profile?: LmsOfflineProfile;
}) {
  const prisma = {
    lms_transfer_limits: {
      findFirst: jest.fn().mockResolvedValue(opts.limit ?? null),
    },
  };
  const capability = { has: jest.fn().mockResolvedValue(true) };
  const storage: LmsStoragePolicySource = {
    maxBytesFor: () =>
      Promise.resolve(opts.storage === undefined ? null : opts.storage),
  };
  return new LmsOfflineTransferService(
    prisma as unknown as PrismaService,
    capability as unknown as LmsOfflineCapabilityService,
    opts.profile ?? {
      ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      id: 'TEST_PROFILE',
      singleRequestEnvelopeBytes: 1000,
    },
    storage,
  );
}

async function codeOf(
  p: Promise<unknown>,
): Promise<{ code: string; details: unknown }> {
  try {
    await p;
  } catch (err) {
    if (err instanceof DomainException)
      return { code: err.code, details: err.details };
    throw err;
  }
  return { code: 'resolved', details: null };
}

describe('BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives', () => {
  it('BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device', async () => {
    const h = mediaHarness({
      reps: [
        repRow({ id: 'hevc', codec: 'hevc', byte_size: BigInt(500) }),
        repRow({ id: 'h264' }),
      ],
    });
    const out = await h.service.representations(actor, MATERIAL, SCHOOL, [
      'h264',
    ]);
    expect(out.chosen_id).toBe('h264');
    expect(out.download_offered).toBe(false);
    expect(out.text_alternative_ref).toBe('transcript/1');
    expect(h.prisma.lms_media_representations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          material_id: MATERIAL,
          profile_id: 'FIRST_SCHOOL_PORTAL_V1',
        },
        take: 100,
      }),
    );
    const noDecoder = await h.service.representations(
      actor,
      MATERIAL,
      SCHOOL,
      [],
    );
    expect(noDecoder).toMatchObject({
      chosen_id: null,
      text_alternative_ref: 'transcript/1',
    });
  });

  it('BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved', async () => {
    const limit = { limit_bytes: BigInt(1000), resumable_approved: false };
    const over = transferHarness({ limit, storage: 1000 });
    expect(
      (
        await codeOf(
          over.evaluate(actor, {
            organizationId: SCHOOL,
            category: 'lms_video',
            sizeBytes: 1001,
            warningAcknowledged: true,
          }),
        )
      ).code,
    ).toBe(ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED);
    const warn = transferHarness({ limit, storage: 1000 });
    await expect(
      warn.evaluate(actor, {
        organizationId: SCHOOL,
        category: 'lms_video',
        sizeBytes: 900,
        warningAcknowledged: false,
      }),
    ).resolves.toMatchObject({
      status: 'warning_required',
      warningKey: 'lms.offline.transfer.data_cost_warning',
    });
    await expect(
      warn.evaluate(actor, {
        organizationId: SCHOOL,
        category: 'lms_video',
        sizeBytes: 900,
        warningAcknowledged: true,
      }),
    ).resolves.toMatchObject({ status: 'reservable', resumable: false });
    // The object-storage policy must hold the same limit, so a direct upload above L fails too.
    const mismatch = transferHarness({ limit, storage: 5000 });
    expect(
      (
        await codeOf(
          mismatch.evaluate(actor, {
            organizationId: SCHOOL,
            category: 'lms_video',
            sizeBytes: 900,
            warningAcknowledged: true,
          }),
        )
      ).details,
    ).toEqual({
      reason: 'storage_policy_mismatch',
    });
  });

  it('BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy', async () => {
    const reps = [repRow({ id: 'h264' })];
    const noPolicy = mediaHarness({ reps });
    expect(
      (
        await codeOf(
          noPolicy.service.print(actor, MATERIAL, {
            intent_id: INTENT,
            organization_id: SCHOOL,
            include_private_data: false,
          }),
        )
      ).details,
    ).toEqual({ reason: 'print_policy_missing' });
    // The essential content stays reachable through the text alternative.
    expect(
      (await noPolicy.service.representations(actor, MATERIAL, SCHOOL, []))
        .text_alternative_ref,
    ).toBe('transcript/1');
    const policy: LmsOfflineProfile = {
      ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      id: 'TEST_PROFILE',
      printPolicyRef: 'print/1',
    };
    const priv = mediaHarness({ reps, profile: policy });
    expect(
      (
        await codeOf(
          priv.service.print(actor, MATERIAL, {
            intent_id: INTENT,
            organization_id: SCHOOL,
            include_private_data: true,
          }),
        )
      ).details,
    ).toEqual({ reason: 'private_data_not_covered' });
    const ok = mediaHarness({ reps, profile: policy });
    await expect(
      ok.service.print(actor, MATERIAL, {
        intent_id: INTENT,
        organization_id: SCHOOL,
        include_private_data: false,
      }),
    ).resolves.toEqual({
      material_id: MATERIAL,
      print_policy_ref: 'print/1',
      includes_private_data: false,
      format: 'accessible_text',
      text_alternative_ref: 'transcript/1',
    });
    const denied = mediaHarness({ reps, profile: policy, granted: false });
    expect(
      (
        await codeOf(
          denied.service.print(actor, MATERIAL, {
            intent_id: INTENT,
            organization_id: SCHOOL,
            include_private_data: false,
          }),
        )
      ).code,
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
  });
});

describe('BPB-LMS-OFFLINE-EXPERIENCE rows US-69.4, FR-004, FR-005 and FR-008 (media service)', () => {
  it('FR-004: download is offered only with licensing, privacy, expiry and storage authority', async () => {
    const h = mediaHarness({
      reps: [
        repRow({
          licence_download_allowed: true,
          privacy_download_allowed: true,
          download_expires_at: new Date(Date.now() + 3600_000),
          storage_authority_ref: 'storage/1',
        }),
      ],
    });
    expect(
      (await h.service.representations(actor, MATERIAL, SCHOOL, ['h264']))
        .download_offered,
    ).toBe(true);
  });

  it('FR-005: an undeclared category or a release-1 profile without an envelope refuses before any transfer', async () => {
    const none = transferHarness({ storage: 1000 });
    expect(
      (
        await codeOf(
          none.evaluate(actor, {
            organizationId: SCHOOL,
            category: 'lms_video',
            sizeBytes: 1,
            warningAcknowledged: true,
          }),
        )
      ).code,
    ).toBe(ErrorCode.LMS_OFFLINE_TRANSFER_CATEGORY_UNDECLARED);
    const release1 = transferHarness({
      limit: { limit_bytes: BigInt(1000), resumable_approved: false },
      storage: 1000,
      profile: FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    });
    expect(
      (
        await codeOf(
          release1.evaluate(actor, {
            organizationId: SCHOOL,
            category: 'lms_video',
            sizeBytes: 1,
            warningAcknowledged: true,
          }),
        )
      ).details,
    ).toEqual({
      reason: 'beyond_single_request_envelope',
    });
  });

  it('FR-008: a material outside the tenant and school answers not-found', async () => {
    const h = mediaHarness({ material: null });
    expect(
      (
        await codeOf(
          h.service.representations(actor, MATERIAL, SCHOOL, ['h264']),
        )
      ).code,
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    expect(h.prisma.course_materials.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: SCHOOL, id: MATERIAL },
      select: { id: true },
    });
  });
});
