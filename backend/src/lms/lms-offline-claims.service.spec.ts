import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_OPERATIONS,
  type LmsOfflineOperation,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import {
  LmsOfflineClaimsService,
  type LmsRetainedEvidenceSource,
} from './lms-offline-claims.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const actor = { tenantId: TENANT, actorId: ACTOR };

const evidenceRow = (over: Record<string, unknown> = {}) => ({
  journey: 'lms.forum',
  artifact_hash: 'artifact-1',
  device_model: 'named-low-end-phone',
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

const measuredProfile: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  enabledOperations: new Set<LmsOfflineOperation>([
    'lms.offline.preload.authorize',
  ]),
  cohort: {
    deviceModel: 'named-low-end-phone',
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

function harness(
  opts: {
    profile?: LmsOfflineProfile;
    rows?: unknown[];
    retained?: LmsRetainedEvidenceSource;
    granted?: boolean;
  } = {},
) {
  const prisma = {
    lms_measurement_evidence: {
      findMany: jest.fn().mockResolvedValue(opts.rows ?? []),
    },
  };
  const audit = { log: jest.fn() };
  const capability = { has: jest.fn().mockResolvedValue(opts.granted ?? true) };
  const service = new LmsOfflineClaimsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as LmsOfflineCapabilityService,
    opts.profile ?? FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    opts.retained ?? { forProfile: () => Promise.resolve([]) },
  );
  return { service, prisma };
}

describe('BPB-LMS-OFFLINE-EXPERIENCE rows US-69.3, US-69.6, FR-003, FR-006 and FR-009 (claims service)', () => {
  it('FR-009: release 1 reports every LMS operation unverified, disabled and not production-ready', async () => {
    const out = await harness().service.claims(actor, SCHOOL);
    expect(out.profile_id).toBe('FIRST_SCHOOL_PORTAL_V1');
    expect(out.claims).toHaveLength(LMS_OFFLINE_OPERATIONS.length);
    for (const claim of out.claims) {
      expect(claim).toMatchObject({
        verified: false,
        enabled: false,
        production_ready: false,
      });
      expect(claim.blockers).toEqual(
        expect.arrayContaining([
          'scope_not_approved',
          'conformance_evidence_missing',
          'profile_not_admitted',
        ]),
      );
    }
  });

  it('US-69.6: synthetic render evidence never verifies; retained conformance evidence does, PENDING cells still block', async () => {
    const synthetic = harness({
      profile: measuredProfile,
      retained: {
        forProfile: () =>
          Promise.resolve([
            {
              kind: 'synthetic_render' as const,
              operation: 'lms.offline.preload.authorize',
              retained: true,
            },
          ]),
      },
    });
    const preloadClaim = (
      await synthetic.service.claims(actor, SCHOOL)
    ).claims.find((c) => c.operation === 'lms.offline.preload.authorize');
    expect(preloadClaim).toMatchObject({ verified: false, enabled: false });
    const conformant = harness({
      profile: measuredProfile,
      retained: {
        forProfile: () =>
          Promise.resolve([
            {
              kind: 'conformance_test' as const,
              operation: 'lms.offline.preload.authorize',
              retained: true,
            },
          ]),
      },
    });
    const proved = (await conformant.service.claims(actor, SCHOOL)).claims.find(
      (c) => c.operation === 'lms.offline.preload.authorize',
    );
    expect(proved).toMatchObject({
      verified: true,
      enabled: false,
      production_ready: false,
    });
    expect(proved?.blockers).toContain('register_BP_GLOBAL_AC_001_pending');
  });

  it('FR-003: a high-end Wi-Fi record leaves the journey unverified; the named cohort record verifies it', async () => {
    const highEnd = harness({
      profile: measuredProfile,
      rows: [
        evidenceRow({
          device_model: 'flagship',
          device_ram_mb: 12288,
          network_profile: 'wifi',
          downlink_kbps: 100000,
          rtt_ms: 5,
        }),
      ],
    });
    expect((await highEnd.service.claims(actor, SCHOOL)).journeys).toEqual([
      { journey: 'lms.forum', verified: false, failures: ['cohort_mismatch'] },
    ]);
    const cohort = harness({ profile: measuredProfile, rows: [evidenceRow()] });
    expect((await cohort.service.claims(actor, SCHOOL)).journeys).toEqual([
      { journey: 'lms.forum', verified: true, failures: [] },
    ]);
    expect(
      cohort.prisma.lms_measurement_evidence.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile_id: 'TEST_PROFILE' },
        take: 100,
      }),
    );
  });

  it('US-69.3 / FR-006: a record without accessibility mode fails the journey', async () => {
    const h = harness({
      profile: measuredProfile,
      rows: [evidenceRow({ accessibility_mode: false })],
    });
    expect((await h.service.claims(actor, SCHOOL)).journeys[0]).toMatchObject({
      verified: false,
      failures: ['accessibility_mode_missing'],
    });
  });

  it('FR-009: without the read capability the claims answer not-found and read nothing', async () => {
    const h = harness({ granted: false });
    await expect(h.service.claims(actor, SCHOOL)).rejects.toBeInstanceOf(
      DomainException,
    );
    await h.service.claims(actor, SCHOOL).catch((err: DomainException) => {
      expect(err.code).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    });
    expect(h.prisma.lms_measurement_evidence.findMany).not.toHaveBeenCalled();
  });
});
