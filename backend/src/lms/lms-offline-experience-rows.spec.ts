import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  accessibilityFailures,
  boundaryMatrixGaps,
  LMS_BOUNDARY_CASES,
  LMS_ACCESSIBILITY_CHECKS,
  type LmsAccessibilityCheck,
} from '../common/graph-lms-offline-evidence-policy-helper';
import {
  activationBlockers,
  authoritativeRemainingMs,
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  leaseState,
  LMS_OFFLINE_OPERATIONS,
  LMS_OFFLINE_REGISTER_ROWS,
  OFFLINE_QUIZ_PROOF_KINDS,
  reconcileAnswerTiming,
  registerCells,
  type LmsOfflineOperation,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { LmsOfflineChannelService } from './lms-offline-channel.service';
import {
  LmsOfflineClaimsService,
  type LmsRetainedEvidenceSource,
} from './lms-offline-claims.service';
import { LmsOfflineLeaseService } from './lms-offline-lease.service';
import { LmsOfflineMediaService } from './lms-offline-media.service';
import { LmsOfflinePreloadService } from './lms-offline-preload.service';
import { LmsOfflineQuizService } from './lms-offline-quiz.service';
import {
  LMS_OFFLINE_RATE_BUCKET_KEY,
  LmsOfflineRateLimitGuard,
} from './lms-offline-rate-limit.guard';
import {
  LmsOfflineTransferService,
  type LmsStoragePolicySource,
} from './lms-offline-transfer.service';
import type { LmsOfflinePreloadAuthorizeDto } from './dto/lms-offline-experience.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const MATERIAL = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const LEASE = '66666666-6666-4666-8666-666666666666';
const VERSION = new Date('2027-01-01T00:00:00.000Z');
const actor = { tenantId: TENANT, actorId: ACTOR };

const base = FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE;
const audit = () => ({
  log: jest.fn(),
  logAwait: jest.fn().mockResolvedValue(undefined),
});
const cap = (granted = true) => ({ has: jest.fn().mockResolvedValue(granted) });

async function failure(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (err) {
    if (err instanceof DomainException) return err;
    throw err;
  }
  throw new Error('expected a refusal');
}

// ------------------------------------------------------------ preload

const preloadProfile: LmsOfflineProfile = {
  ...base,
  id: 'TEST_PROFILE',
  cacheableDataClasses: ['course_material'],
  partitionByteBound: 10_000,
  maxLeaseSeconds: 7 * 24 * 3600,
};

const preloadDto = (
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
  custody_key_ref: 'custody/k1',
  data_class: 'course_material',
  integrity_hash: 'b'.repeat(64),
  revocation_rule_ref: 'revoke/r1',
  recovery_rule_ref: 'recover/r1',
  ...over,
});

function preloadHarness(
  opts: { granted?: boolean; material?: unknown; activeBytes?: number } = {},
) {
  const tx = {
    lms_offline_authorizations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'auth-1', ...data }),
        ),
    },
    lms_offline_leases: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn().mockResolvedValue({
        _sum: { byte_bound: BigInt(opts.activeBytes ?? 0) },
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
  const service = new LmsOfflinePreloadService(
    prisma as unknown as PrismaService,
    audit() as unknown as AuditService,
    cap(opts.granted) as unknown as LmsOfflineCapabilityService,
    preloadProfile,
  );
  return { service, tx, prisma };
}

// ------------------------------------------------------------ media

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
  reps: unknown[],
  profile: LmsOfflineProfile = base,
  granted = true,
) {
  const prisma = {
    course_materials: {
      findFirst: jest.fn().mockResolvedValue({ id: MATERIAL }),
    },
    lms_media_representations: { findMany: jest.fn().mockResolvedValue(reps) },
  };
  const service = new LmsOfflineMediaService(
    prisma as unknown as PrismaService,
    audit() as unknown as AuditService,
    cap(granted) as unknown as LmsOfflineCapabilityService,
    profile,
  );
  return { service, prisma };
}

function transferService(
  limit: unknown,
  storage: number | null,
  envelope: number | null = 1000,
) {
  const prisma = {
    lms_transfer_limits: { findFirst: jest.fn().mockResolvedValue(limit) },
  };
  const policy: LmsStoragePolicySource = {
    maxBytesFor: () => Promise.resolve(storage),
  };
  const service = new LmsOfflineTransferService(
    prisma as unknown as PrismaService,
    cap() as unknown as LmsOfflineCapabilityService,
    { ...base, id: 'TEST_PROFILE', singleRequestEnvelopeBytes: envelope },
    policy,
  );
  return { service, prisma };
}

const transferInput = (sizeBytes: number, warningAcknowledged = true) => ({
  organizationId: SCHOOL,
  category: 'lms_video',
  sizeBytes,
  warningAcknowledged,
});

// ------------------------------------------------------------ claims

const cohortProfile: LmsOfflineProfile = {
  ...base,
  id: 'TEST_PROFILE',
  enabledOperations: new Set<LmsOfflineOperation>([
    'lms.offline.preload.authorize',
  ]),
  cohort: {
    deviceModel: 'low-end-1',
    maxDeviceRamMb: 3072,
    networkProfile: 'slow-4g',
    maxDownlinkKbps: 1600,
    minRttMs: 150,
  },
  journeyThresholds: {
    'lms.forum': {
      version: 'v1',
      maxBytes: 1000,
      maxLatencyMs: 1000,
      maxMemoryMb: 1000,
      maxBatteryPct: 5,
      degradationRef: 'lms.forum.degraded',
    },
  },
};

const evidenceRow = (over: Record<string, unknown> = {}) => ({
  journey: 'lms.forum',
  artifact_hash: 'artifact-1',
  device_model: 'low-end-1',
  device_ram_mb: 3072,
  network_profile: 'slow-4g',
  downlink_kbps: 1600,
  rtt_ms: 150,
  bytes: BigInt(100),
  latency_ms: 100,
  memory_mb: 100,
  battery_pct: { toString: () => '1.00' },
  accessibility_mode: true,
  thresholds_version: 'v1',
  ...over,
});

function claimsService(
  profile: LmsOfflineProfile,
  rows: unknown[],
  retained: LmsRetainedEvidenceSource = {
    forProfile: () => Promise.resolve([]),
  },
) {
  const prisma = {
    lms_measurement_evidence: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  const service = new LmsOfflineClaimsService(
    prisma as unknown as PrismaService,
    audit() as unknown as AuditService,
    cap() as unknown as LmsOfflineCapabilityService,
    profile,
    retained,
  );
  return { service, prisma };
}

// ------------------------------------------------------------ quiz

const quizProfile: LmsOfflineProfile = {
  ...base,
  id: 'TEST_PROFILE',
  offlineQuizProofKinds: [...OFFLINE_QUIZ_PROOF_KINDS],
};

function quizService(
  profile: LmsOfflineProfile,
  proofs: string[],
  projection: Record<string, unknown> | null,
) {
  const prisma = {
    lms_offline_quiz_proofs: {
      findMany: jest
        .fn()
        .mockResolvedValue(proofs.map((proof_kind) => ({ proof_kind }))),
    },
  };
  const source = {
    learnerProjection: jest.fn().mockResolvedValue(projection),
  };
  const service = new LmsOfflineQuizService(
    prisma as unknown as PrismaService,
    audit() as unknown as AuditService,
    cap() as unknown as LmsOfflineCapabilityService,
    profile,
    source,
  );
  return { service, prisma, source };
}

// ------------------------------------------------------------ rate limit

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
  } as unknown as ExecutionContext;
  return { ctx, header };
}

function throttler() {
  const hits = new Map<string, number>();
  const increment = jest.fn((key: string, ttl: number, limit: number) => {
    const n = (hits.get(key) ?? 0) + 1;
    hits.set(key, n);
    return Promise.resolve({
      totalHits: n,
      timeToExpire: ttl,
      isBlocked: n > limit,
      timeToBlockExpire: 0,
    });
  });
  return {
    increment,
    guard: new LmsOfflineRateLimitGuard(new Reflector(), {
      increment,
    } as unknown as PostgresThrottlerStorage),
  };
}

describe('BPB-LMS-OFFLINE-EXPERIENCE feature 69 row proofs', () => {
  it('BP-BLUEPRINT-0672-001 FR-001: preload refuses an incomplete or out-of-scope declaration and stores only the tenant/school-scoped bounded projection', async () => {
    const zero = preloadHarness();
    expect(
      (
        await failure(
          zero.service.authorize(actor, preloadDto({ item_bound: 0 })),
        )
      ).code,
    ).toBe(ErrorCode.LMS_OFFLINE_PRELOAD_BOUND_MISSING);
    expect(zero.prisma.$transaction).not.toHaveBeenCalled();
    const wrongSchool = preloadHarness({ material: null });
    expect(
      (await failure(wrongSchool.service.authorize(actor, preloadDto()))).code,
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    expect(
      wrongSchool.tx.lms_offline_authorizations.create,
    ).not.toHaveBeenCalled();
    const tooBig = preloadHarness({
      material: {
        id: MATERIAL,
        file_size_bytes: BigInt(5000),
        updated_at: VERSION,
      },
    });
    expect(
      (await failure(tooBig.service.authorize(actor, preloadDto()))).details,
    ).toEqual({ reason: 'projection_exceeds_bound' });
    expect(tooBig.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    const stale = preloadHarness({
      material: {
        id: MATERIAL,
        file_size_bytes: BigInt(800),
        updated_at: new Date('2027-02-02T00:00:00.000Z'),
      },
    });
    expect(
      (await failure(stale.service.authorize(actor, preloadDto()))).details,
    ).toEqual({ reason: 'resource_version_stale' });
    expect(stale.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    const ok = preloadHarness();
    await ok.service.authorize(actor, preloadDto());
    const data = ok.tx.lms_offline_authorizations.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: ACTOR,
      byte_bound: BigInt(1000),
    });
  });

  it('BP-BLUEPRINT-0675-001 FR-002: an offline quiz stays online-only with a connected recovery path until every proof exists, and a leaking package is contained', async () => {
    const none = quizService(quizProfile, [], { id: 'q1' });
    const refused = await failure(
      none.service.offlinePackage(actor, 'q1', SCHOOL),
    );
    expect(refused.code).toBe(ErrorCode.LMS_OFFLINE_QUIZ_UNAVAILABLE);
    expect(refused.details).toMatchObject({
      recovery: 'continue_online_when_connected',
      reason: 'proofs_missing',
    });
    expect(none.source.learnerProjection).not.toHaveBeenCalled();
    const partial = quizService(quizProfile, OFFLINE_PROOFS_MINUS_LAST(), {
      id: 'q1',
    });
    await failure(partial.service.offlinePackage(actor, 'q1', SCHOOL));
    expect(partial.source.learnerProjection).not.toHaveBeenCalled();
    const leaking = quizService(quizProfile, [...OFFLINE_QUIZ_PROOF_KINDS], {
      id: 'q1',
      questions: [{ correct_answer: 'b' }],
    });
    expect(
      (await failure(leaking.service.offlinePackage(actor, 'q1', SCHOOL)))
        .details,
    ).toMatchObject({ reason: 'package_contained' });
    const clean = quizService(quizProfile, [...OFFLINE_QUIZ_PROOF_KINDS], {
      id: 'q1',
      questions: [{ prompt: 'p' }],
    });
    await expect(
      clean.service.offlinePackage(actor, 'q1', SCHOOL),
    ).resolves.toEqual({ id: 'q1', questions: [{ prompt: 'p' }] });
    expect(clean.prisma.lms_offline_quiz_proofs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
    // Authoritative timing never pauses on disconnection or a device clock.
    const deadline = new Date('2027-01-01T10:00:00.000Z');
    expect(
      authoritativeRemainingMs(deadline, new Date('2027-01-01T09:59:00.000Z')),
    ).toBe(60_000);
    expect(
      authoritativeRemainingMs(deadline, new Date('2027-01-01T10:05:00.000Z')),
    ).toBe(0);
    expect(
      reconcileAnswerTiming(deadline, new Date('2027-01-01T10:05:00.000Z')),
    ).toBe('after_deadline_preserved');
  });

  it('BP-BLUEPRINT-0676-001 FR-003: a missing threshold, a breached budget or a high-end run fails the journey and exposes its degradation path', async () => {
    const noThreshold = claimsService(
      { ...cohortProfile, journeyThresholds: {} },
      [evidenceRow()],
    );
    expect((await noThreshold.service.claims(actor, SCHOOL)).journeys).toEqual([
      {
        journey: 'lms.forum',
        verified: false,
        failures: ['thresholds_missing'],
      },
    ]);
    const breach = claimsService(cohortProfile, [
      evidenceRow({ bytes: BigInt(5000) }),
    ]);
    const out = await breach.service.claims(actor, SCHOOL);
    expect(out.journeys[0]).toMatchObject({
      journey: 'lms.forum',
      verified: false,
      failures: ['budget_breach'],
    });
    const noBattery = claimsService(cohortProfile, [
      evidenceRow({ battery_pct: null }),
    ]);
    expect(
      (await noBattery.service.claims(actor, SCHOOL)).journeys[0],
    ).toMatchObject({ verified: false, failures: ['metric_missing'] });
    const fastWifi = claimsService(cohortProfile, [
      evidenceRow({ network_profile: 'wifi', downlink_kbps: 100000 }),
    ]);
    expect(
      (await fastWifi.service.claims(actor, SCHOOL)).journeys[0].failures,
    ).toEqual(['cohort_mismatch']);
    expect(
      fastWifi.prisma.lms_measurement_evidence.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ where: { profile_id: 'TEST_PROFILE' } }),
    );
  });

  it('BP-BLUEPRINT-0677-001 FR-004: HEVC is never assumed, streaming is not mandatory and download needs licence, privacy, expiry and storage authority', async () => {
    const hevcOnly = mediaHarness([
      repRow({ id: 'hevc', codec: 'hevc', byte_size: BigInt(500) }),
    ]);
    const none = await hevcOnly.service.representations(
      actor,
      MATERIAL,
      SCHOOL,
      ['h264'],
    );
    expect(none).toMatchObject({
      chosen_id: null,
      download_offered: false,
      text_alternative_ref: 'transcript/1',
    });
    const partialAuth = mediaHarness([
      repRow({
        licence_download_allowed: true,
        privacy_download_allowed: true,
        download_expires_at: new Date(Date.now() - 1000),
        storage_authority_ref: 'storage/1',
      }),
    ]);
    expect(
      (
        await partialAuth.service.representations(actor, MATERIAL, SCHOOL, [
          'h264',
        ])
      ).download_offered,
    ).toBe(false);
    const noPrivacy = mediaHarness([
      repRow({
        licence_download_allowed: true,
        privacy_download_allowed: false,
        download_expires_at: new Date(Date.now() + 3600_000),
        storage_authority_ref: 'storage/1',
      }),
    ]);
    expect(
      (
        await noPrivacy.service.representations(actor, MATERIAL, SCHOOL, [
          'h264',
        ])
      ).download_offered,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0678-001 FR-005: the limit is exact, parity with the storage policy is required and resumability is never promised', async () => {
    const limit = { limit_bytes: BigInt(1000), resumable_approved: false };
    const { service, prisma } = transferService(limit, 1000, 5000);
    const atLimit = await service.evaluate(actor, transferInput(1000, false));
    expect(atLimit).toMatchObject({
      status: 'warning_required',
      warningKey: 'lms.offline.transfer.data_cost_warning',
    });
    const reservable = await service.evaluate(actor, transferInput(1000));
    expect(reservable).toMatchObject({
      status: 'reservable',
      resumable: false,
    });
    const over = await failure(service.evaluate(actor, transferInput(1001)));
    expect(over.code).toBe(ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED);
    expect(over.details).toEqual({ reason: 'limit_exceeded' });
    expect(prisma.lms_transfer_limits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          category: 'lms_video',
        }),
      }),
    );
    const drift = transferService(limit, 2000);
    expect(
      (await failure(drift.service.evaluate(actor, transferInput(10)))).details,
    ).toEqual({ reason: 'storage_policy_mismatch' });
    const beyondEnvelope = transferService(
      { limit_bytes: BigInt(5000), resumable_approved: false },
      5000,
      1000,
    );
    expect(
      (
        await failure(
          beyondEnvelope.service.evaluate(actor, transferInput(2000)),
        )
      ).details,
    ).toEqual({ reason: 'beyond_single_request_envelope' });
  });

  it('BP-BLUEPRINT-0679-001 FR-006: any unreachable timing, validation or recovery control, or a small touch target, fails the journey', () => {
    const allPass = Object.fromEntries(
      LMS_ACCESSIBILITY_CHECKS.map((c) => [c, 'pass']),
    ) as Record<LmsAccessibilityCheck, 'pass'>;
    const input = {
      results: allPass,
      hasMedia: true,
      hasAssessment: true,
      minTouchTargetPx: 48,
      touchTargetExceptionRef: null,
    };
    expect(accessibilityFailures(input)).toEqual([]);
    for (const control of [
      'timing_controls_reachable',
      'validation_controls_reachable',
      'recovery_controls_reachable',
    ] as const) {
      expect(
        accessibilityFailures({
          ...input,
          results: { ...allPass, [control]: 'fail' },
        }),
      ).toEqual([control]);
    }
    expect(accessibilityFailures({ ...input, minTouchTargetPx: 40 })).toEqual([
      'touch_targets',
    ]);
    const missing: Partial<Record<LmsAccessibilityCheck, 'pass'>> = {
      ...allPass,
    };
    delete missing.screen_reader;
    expect(accessibilityFailures({ ...input, results: missing })).toEqual([
      'screen_reader',
    ]);
  });

  it('BP-BLUEPRINT-0680-001 FR-007: an SMS grant never admits USSD grades and release 1 denies both channels', async () => {
    const grant = {
      channel: 'sms_assignment_notice',
      identity_binding_ref: 'identity/1',
      disclosure_class: null,
      provider_ref: 'sandbox-sms',
      consent_ref: 'consent/1',
      revoked_at: null,
    };
    const prisma = {
      lms_channel_authorizations: {
        findFirst: jest.fn(({ where }: { where: { channel: string } }) =>
          Promise.resolve(
            where.channel === 'sms_assignment_notice' ? grant : null,
          ),
        ),
      },
    };
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      principalId: ACTOR,
    };
    const smsProfile: LmsOfflineProfile = {
      ...base,
      id: 'TEST_PROFILE',
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: null,
      },
    };
    const svc = new LmsOfflineChannelService(
      prisma as unknown as PrismaService,
      smsProfile,
    );
    await expect(svc.smsAssignmentNotice(scope)).resolves.toBeDefined();
    const denied = await failure(svc.admitUssdGradeSession(scope));
    expect(denied.code).toBe(ErrorCode.LMS_OFFLINE_CHANNEL_DENIED);
    expect(
      prisma.lms_channel_authorizations.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: ACTOR,
        channel: 'ussd_grades',
      },
    });
    const release1 = new LmsOfflineChannelService(
      prisma as unknown as PrismaService,
      base,
    );
    await failure(release1.smsAssignmentNotice(scope));
    await failure(release1.admitUssdGradeSession(scope));
  });

  it('BP-BLUEPRINT-0681-001 FR-008: essential content stays reachable without video and a print needs a covering policy plus the capability', async () => {
    const reps = [repRow({ id: 'h264' })];
    const input = {
      intent_id: INTENT,
      organization_id: SCHOOL,
      include_private_data: false,
    };
    const none = mediaHarness(reps);
    expect(
      (await failure(none.service.print(actor, MATERIAL, input))).details,
    ).toEqual({ reason: 'print_policy_missing' });
    expect(
      (await none.service.representations(actor, MATERIAL, SCHOOL, []))
        .text_alternative_ref,
    ).toBe('transcript/1');
    const policy: LmsOfflineProfile = {
      ...base,
      id: 'TEST_PROFILE',
      printPolicyRef: 'print/1',
    };
    const priv = mediaHarness(reps, policy);
    expect(
      (
        await failure(
          priv.service.print(actor, MATERIAL, {
            ...input,
            include_private_data: true,
          }),
        )
      ).details,
    ).toEqual({ reason: 'private_data_not_covered' });
    const ungranted = mediaHarness(reps, policy, false);
    expect(
      (await failure(ungranted.service.print(actor, MATERIAL, input))).code,
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    const noAlt = mediaHarness(
      [repRow({ id: 'h264', alternative_ref: null })],
      policy,
    );
    expect(
      (await failure(noAlt.service.print(actor, MATERIAL, input))).details,
    ).toEqual({ reason: 'accessible_output_unavailable' });
  });

  it('BP-BLUEPRINT-0682-001 FR-009: no render, upload or provider receipt makes any LMS operation verified, enabled or production-ready', async () => {
    const kinds = [
      'synthetic_render',
      'page_render',
      'upload_success',
      'provider_receipt',
    ] as const;
    const retained: LmsRetainedEvidenceSource = {
      forProfile: () =>
        Promise.resolve(
          LMS_OFFLINE_OPERATIONS.flatMap((operation) =>
            kinds.map((kind) => ({ kind, operation, retained: true })),
          ),
        ),
    };
    const h = claimsService(cohortProfile, [], retained);
    const out = await h.service.claims(actor, SCHOOL);
    expect(out.claims).toHaveLength(LMS_OFFLINE_OPERATIONS.length);
    for (const claim of out.claims) {
      expect(claim).toMatchObject({
        verified: false,
        enabled: false,
        production_ready: false,
      });
      expect(claim.blockers).toContain('conformance_evidence_missing');
    }
  });

  it('BP-BLUEPRINT-0683-001 FR-010: every boundary category defines result, signal, containment and recovery, and a revoked lease or a renewal from another device is refused', async () => {
    expect(boundaryMatrixGaps(LMS_BOUNDARY_CASES)).toEqual([]);
    for (const b of LMS_BOUNDARY_CASES) {
      for (const v of [b.result, b.signal, b.containment, b.recovery]) {
        expect(v.trim()).not.toBe('');
      }
    }
    const withoutRecovery = LMS_BOUNDARY_CASES.map((b) =>
      b.category === 'key' ? { ...b, recovery: ' ' } : b,
    );
    expect(boundaryMatrixGaps(withoutRecovery)).toEqual(['key']);
    const now = new Date('2027-01-01T00:00:00.000Z');
    expect(
      leaseState(
        {
          expiresAt: new Date('2027-01-02T00:00:00.000Z'),
          revokedAt: now,
          supersededAt: null,
        },
        now,
      ),
    ).toBe('revoked');
    // Cached-data revocation: only the lease's own principal on its device.
    const tx = {
      lms_offline_leases: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(null),
      },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const svc = new LmsOfflineLeaseService(
      prisma as unknown as PrismaService,
      audit() as unknown as AuditService,
      cap() as unknown as LmsOfflineCapabilityService,
      { ...base, id: 'TEST_PROFILE', maxLeaseSeconds: 3600 },
    );
    const gone = await failure(
      svc.renew(actor, LEASE, {
        intent_id: INTENT,
        device_id: 'device-9',
      } as never),
    );
    expect(gone.code).toBe(ErrorCode.LMS_OFFLINE_LEASE_NOT_FOUND);
    expect(tx.lms_offline_leases.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        id: LEASE,
        principal_id: ACTOR,
        device_id: 'device-9',
      },
    });
  });

  it('BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0683-001 FR-011: all ten rows carry 001..012 PENDING and 013 APPLIES, and PENDING blocks activation', () => {
    expect(LMS_OFFLINE_REGISTER_ROWS).toHaveLength(10);
    expect(LMS_OFFLINE_REGISTER_ROWS[0]).toBe('BP-BLUEPRINT-0672-001');
    expect(LMS_OFFLINE_REGISTER_ROWS[9]).toBe('BP-BLUEPRINT-0683-001');
    const cells = registerCells();
    expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
    expect(activationBlockers(cells)).toHaveLength(12);
    expect(
      activationBlockers({ ...cells, BP_GLOBAL_AC_001: 'N/A:' }),
    ).toContain('BP_GLOBAL_AC_001');
    const decided = Object.fromEntries(
      Object.keys(cells).map((k) => [
        k,
        k === 'BP_GLOBAL_AC_013' ? 'APPLIES' : 'N/A:receipt-1',
      ]),
    ) as ReturnType<typeof registerCells>;
    expect(activationBlockers(decided)).toEqual([]);
  });

  it('BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (transfer reservation has no device-bound route yet, so its per-device bucket is unexercised; see the NOT_PROVEN title in feature-69-fr-012.preload-rate-partition-bound.row-proof.spec.ts): preload and renewal are rate-limited per principal and device and partition bytes cannot exceed the bound', async () => {
    const t = throttler();
    const first = rateContext('preload', { device_id: 'device-1' });
    for (let i = 0; i < 10; i += 1) {
      await expect(t.guard.canActivate(first.ctx)).resolves.toBe(true);
    }
    const eleventh = await t.guard.canActivate(first.ctx).catch((e) => e);
    expect(eleventh).toBeInstanceOf(HttpException);
    expect((eleventh as HttpException).getStatus()).toBe(429);
    expect(first.header).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
    expect(t.increment).toHaveBeenCalledWith(
      `lms-offline:preload:principal:${TENANT}:${ACTOR}`,
      3_600_000,
      10,
      0,
      'lms-offline',
    );
    expect(t.increment).toHaveBeenCalledWith(
      `lms-offline:preload:device:${TENANT}:device-1`,
      3_600_000,
      10,
      0,
      'lms-offline',
    );
    // Another device of the same principal shares the principal counter.
    const second = rateContext('preload', { device_id: 'device-2' });
    await expect(t.guard.canActivate(second.ctx)).rejects.toBeInstanceOf(
      HttpException,
    );
    // A different principal on a saturated device is blocked by the device counter.
    const other = rateContext(
      'preload',
      { device_id: 'device-1' },
      'other-sub',
    );
    await expect(t.guard.canActivate(other.ctx)).rejects.toBeInstanceOf(
      HttpException,
    );
    expect(other.header).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
    // Renewals use their own 30-per-hour bucket.
    const renew = rateContext('renew', { device_id: 'device-1' });
    for (let i = 0; i < 30; i += 1) await t.guard.canActivate(renew.ctx);
    await expect(t.guard.canActivate(renew.ctx)).rejects.toBeInstanceOf(
      HttpException,
    );
    const none = rateContext(undefined, {});
    await expect(t.guard.canActivate(none.ctx)).resolves.toBe(true);
    // Authorized bytes per principal and device never exceed the partition bound.
    const full = preloadHarness({ activeBytes: 9_500 });
    await failure(full.service.authorize(actor, preloadDto()));
    expect(full.tx.lms_offline_authorizations.create).not.toHaveBeenCalled();
    const room = preloadHarness({ activeBytes: 9_000 });
    await room.service.authorize(actor, preloadDto());
    expect(room.tx.lms_offline_authorizations.create).toHaveBeenCalled();
  });
});

function OFFLINE_PROOFS_MINUS_LAST(): string[] {
  return OFFLINE_QUIZ_PROOF_KINDS.slice(0, -1);
}
