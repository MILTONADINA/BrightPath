/**
 * BPB-LMS-OFFLINE-EXPERIENCE D5 acceptance (backend part). The portal and
 * Playwright anchors (0672, 0675, 0679) live in apps/portal/e2e and are not
 * part of this file. Every case here joins the D2 verdicts with the D3
 * services over in-memory fakes; nothing here enables an operation.
 */
import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { LmsOfflineChannelService } from '../lms/lms-offline-channel.service';
import { LmsOfflineClaimsService } from '../lms/lms-offline-claims.service';
import type { LmsOfflineCapabilityService } from '../lms/lms-offline-capability.service';
import { LmsOfflineExperienceController } from '../lms/lms-offline-experience.controller';
import { LmsOfflineMediaService } from '../lms/lms-offline-media.service';
import { LmsOfflineProfileGuard } from '../lms/lms-offline-profile.guard';
import { LmsOfflineTransferService } from '../lms/lms-offline-transfer.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { smsPayloadLeaks } from './graph-lms-offline-channel-policy-helper';
import {
  boundaryMatrixGaps,
  evaluateJourneyMeasurement,
  LMS_BOUNDARY_CASES,
  NON_RELEASE_EVIDENCE,
} from './graph-lms-offline-evidence-policy-helper';
import {
  authoritativeRemainingMs,
  containsProtectedQuizData,
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_OPERATIONS,
  leaseState,
  type LmsOfflineProfile,
} from './graph-lms-offline-experience-policy-helper';
import { essentialContentReachable } from './graph-lms-offline-media-policy-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const MATERIAL = '44444444-4444-4444-8444-444444444444';
const actor = { tenantId: TENANT, actorId: ACTOR };
const granted = {
  has: jest.fn().mockResolvedValue(true),
} as unknown as LmsOfflineCapabilityService;
const audit = {
  log: jest.fn(),
  logAwait: jest.fn().mockResolvedValue(undefined),
} as unknown as AuditService;

const cohort = {
  deviceModel: 'named-low-end-phone',
  maxDeviceRamMb: 3072,
  networkProfile: 'slow-4g',
  maxDownlinkKbps: 1600,
  minRttMs: 150,
};

async function refusal(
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

describe('graph-lms-offline-experience acceptance', () => {
  it('BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi', async () => {
    const profile: LmsOfflineProfile = {
      ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      id: 'TEST_PROFILE',
      cohort,
      journeyThresholds: {
        'lms.quiz': {
          version: 'v1',
          maxBytes: 10,
          maxLatencyMs: 10,
          maxMemoryMb: 10,
          maxBatteryPct: 1,
          degradationRef: 'lms.quiz.online_only',
        },
      },
    };
    const row = {
      journey: 'lms.quiz',
      artifact_hash: 'a1',
      device_model: 'flagship',
      device_ram_mb: 12288,
      network_profile: 'wifi',
      downlink_kbps: 200000,
      rtt_ms: 4,
      bytes: BigInt(1),
      latency_ms: 1,
      memory_mb: 1,
      battery_pct: { toString: () => '0.10' },
      accessibility_mode: true,
      thresholds_version: 'v1',
    };
    const prisma = {
      lms_measurement_evidence: {
        findMany: jest.fn().mockResolvedValue([row]),
      },
    };
    const claims = new LmsOfflineClaimsService(
      prisma as unknown as PrismaService,
      audit,
      granted,
      profile,
      {
        forProfile: () => Promise.resolve([]),
      },
    );
    const out = await claims.claims(actor, SCHOOL);
    expect(out.journeys).toEqual([
      { journey: 'lms.quiz', verified: false, failures: ['cohort_mismatch'] },
    ]);
    // A breach on the named cohort fails the journey and names its degradation path.
    const breach = evaluateJourneyMeasurement({
      journey: 'lms.quiz',
      artifactHash: 'a1',
      cohort,
      thresholds: profile.journeyThresholds['lms.quiz'],
      evidence: [
        {
          journey: 'lms.quiz',
          artifactHash: 'a1',
          deviceModel: cohort.deviceModel,
          deviceRamMb: 2048,
          networkProfile: 'slow-4g',
          downlinkKbps: 1600,
          rttMs: 150,
          bytes: 50,
          latencyMs: 1,
          memoryMb: 1,
          batteryPct: 0.1,
          accessibilityMode: true,
          thresholdsVersion: 'v1',
        },
      ],
    });
    expect(breach).toMatchObject({
      verified: false,
      degradationRef: 'lms.quiz.online_only',
      breachSignal: true,
    });
  });

  it('BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device', async () => {
    const rows = [
      {
        id: 'hevc',
        codec: 'hevc',
        container: 'mp4',
        measured_compatible: true,
        decode_cost_ok: true,
        byte_size: BigInt(400),
        licence_download_allowed: true,
        privacy_download_allowed: true,
        download_expires_at: new Date(Date.now() + 3600_000),
        storage_authority_ref: 'storage/1',
        alternative_ref: 'transcript/1',
      },
      {
        id: 'h264',
        codec: 'h264',
        container: 'mp4',
        measured_compatible: true,
        decode_cost_ok: true,
        byte_size: BigInt(800),
        licence_download_allowed: false,
        privacy_download_allowed: true,
        download_expires_at: null,
        storage_authority_ref: null,
        alternative_ref: null,
      },
    ];
    const prisma = {
      course_materials: {
        findFirst: jest.fn().mockResolvedValue({ id: MATERIAL }),
      },
      lms_media_representations: {
        findMany: jest.fn().mockResolvedValue(rows),
      },
    };
    const media = new LmsOfflineMediaService(
      prisma as unknown as PrismaService,
      audit,
      granted,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    const out = await media.representations(actor, MATERIAL, SCHOOL, ['h264']);
    expect(out).toMatchObject({
      chosen_id: 'h264',
      download_offered: false,
      text_alternative_ref: 'transcript/1',
    });
    const noVideo = await media.representations(actor, MATERIAL, SCHOOL, []);
    expect(noVideo).toMatchObject({
      chosen_id: null,
      text_alternative_ref: 'transcript/1',
    });
  });

  it('BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved', async () => {
    const profile = {
      ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      id: 'TEST_PROFILE',
      singleRequestEnvelopeBytes: 2000,
    };
    const prisma = {
      lms_transfer_limits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            limit_bytes: BigInt(2000),
            resumable_approved: false,
          }),
      },
    };
    const transfer = new LmsOfflineTransferService(
      prisma as unknown as PrismaService,
      granted,
      profile,
      {
        maxBytesFor: () => Promise.resolve(2000),
      },
    );
    expect(
      (
        await refusal(
          transfer.evaluate(actor, {
            organizationId: SCHOOL,
            category: 'lms_video',
            sizeBytes: 2001,
            warningAcknowledged: true,
          }),
        )
      ).details,
    ).toEqual({ reason: 'limit_exceeded' });
    await expect(
      transfer.evaluate(actor, {
        organizationId: SCHOOL,
        category: 'lms_video',
        sizeBytes: 1500,
        warningAcknowledged: false,
      }),
    ).resolves.toMatchObject({ status: 'warning_required' });
    await expect(
      transfer.evaluate(actor, {
        organizationId: SCHOOL,
        category: 'lms_video',
        sizeBytes: 1500,
        warningAcknowledged: true,
      }),
    ).resolves.toEqual({
      status: 'reservable',
      resumable: false,
      warningKey: 'lms.offline.transfer.data_cost_warning',
    });
  });

  it('BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades', async () => {
    const profile = {
      ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      id: 'TEST_PROFILE',
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: null,
      },
    };
    const prisma = {
      lms_channel_authorizations: {
        findFirst: jest.fn().mockResolvedValue({
          channel: 'sms_assignment_notice',
          identity_binding_ref: 'identity/1',
          disclosure_class: null,
          provider_ref: 'sandbox-sms',
          consent_ref: 'consent/1',
          revoked_at: null,
        }),
      },
    };
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      principalId: ACTOR,
    };
    const channels = new LmsOfflineChannelService(
      prisma as unknown as PrismaService,
      profile,
    );
    expect(smsPayloadLeaks(await channels.smsAssignmentNotice(scope))).toBe(
      false,
    );
    expect((await refusal(channels.admitUssdGradeSession(scope))).code).toBe(
      ErrorCode.LMS_OFFLINE_CHANNEL_DENIED,
    );
    const release1 = new LmsOfflineChannelService(
      prisma as unknown as PrismaService,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    expect((await refusal(release1.smsAssignmentNotice(scope))).code).toBe(
      ErrorCode.LMS_OFFLINE_CHANNEL_DENIED,
    );
  });

  it('BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy', async () => {
    expect(
      essentialContentReachable({
        isVideo: true,
        textAlternativeRef: 'text/1',
      }),
    ).toBe(true);
    const prisma = {
      course_materials: {
        findFirst: jest.fn().mockResolvedValue({ id: MATERIAL }),
      },
      lms_media_representations: {
        findMany: jest.fn().mockResolvedValue([{ alternative_ref: 'text/1' }]),
      },
    };
    const release1 = new LmsOfflineMediaService(
      prisma as unknown as PrismaService,
      audit,
      granted,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    const dto = {
      intent_id: '99999999-9999-4999-8999-999999999999',
      organization_id: SCHOOL,
      include_private_data: true,
    };
    expect(
      (await refusal(release1.print(actor, MATERIAL, dto))).details,
    ).toEqual({ reason: 'print_policy_missing' });
    const covered = new LmsOfflineMediaService(
      prisma as unknown as PrismaService,
      audit,
      granted,
      {
        ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
        printPolicyRef: 'print/1',
        printPolicyCoversPrivateData: true,
      },
    );
    await expect(covered.print(actor, MATERIAL, dto)).resolves.toMatchObject({
      format: 'accessible_text',
      includes_private_data: true,
    });
  });

  it('BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data', async () => {
    const prisma = {
      lms_measurement_evidence: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const synthetic = LMS_OFFLINE_OPERATIONS.map((operation) => ({
      kind: 'synthetic_render' as const,
      operation,
      retained: true,
    }));
    const claims = new LmsOfflineClaimsService(
      prisma as unknown as PrismaService,
      audit,
      granted,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      {
        forProfile: () => Promise.resolve(synthetic),
      },
    );
    const out = await claims.claims(actor, SCHOOL);
    expect(
      out.claims.every(
        (c) => !c.verified && !c.enabled && c.production_ready === false,
      ),
    ).toBe(true);
    expect(NON_RELEASE_EVIDENCE).toEqual(
      expect.arrayContaining([
        'synthetic_render',
        'upload_success',
        'page_render',
        'provider_receipt',
      ]),
    );
  });

  it('BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure', () => {
    // Every adverse case has a result, a non-sensitive signal, containment and recovery.
    expect(boundaryMatrixGaps(LMS_BOUNDARY_CASES)).toEqual([]);
    // Disabled routes deny before any domain read (scope boundary at the edge).
    const guard = new LmsOfflineProfileGuard(
      new Reflector(),
      audit,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    const ctx = {
      getHandler: () => LmsOfflineExperienceController.prototype.authorize,
      getClass: () => LmsOfflineExperienceController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: ACTOR, tenant_id: TENANT } }),
      }),
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx)).toThrow(NotFoundException);
    // Timed attempt: crash, clock tamper and key leak are contained.
    const deadline = new Date('2027-03-01T09:00:00.000Z');
    expect(
      authoritativeRemainingMs(deadline, new Date('2027-03-01T09:30:00.000Z')),
    ).toBe(0);
    expect(containsProtectedQuizData({ q: [{ scoring_key: 'x' }] })).toBe(true);
    // Revoked cache grant and lost device: the partition is locked on contact.
    expect(
      leaseState(
        {
          expiresAt: new Date('2099-01-01'),
          revokedAt: new Date(),
          supersededAt: null,
        },
        new Date(),
      ),
    ).toBe('revoked');
    for (const id of [
      'cached_revocation',
      'device_loss',
      'provider_outage',
      'recording_withdrawal',
      'scoring_correction_race',
    ]) {
      expect(LMS_BOUNDARY_CASES.find((b) => b.id === id)).toBeDefined();
    }
  });
});
