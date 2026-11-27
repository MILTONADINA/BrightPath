import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
import {
  OFFLINE_RECOVERY_UNAVAILABLE,
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import { ProfileAdmissionPolicy } from '../offline/offline-recovery.helper';
import {
  canReadOfflineTable,
  STUDENT_ROSTER_ROLES,
  STAFF_ROSTER_ROLES,
} from './sync-offline-authz';
import { ALLOWED_SYNC_TABLES } from './sync-helper.service';
import {
  assertSyncOfflinePackAdmitted,
  assertSyncReplayAdmitted,
  syncReplayAdmitted,
  SYNC_RECORD_OPERATION_IDS,
} from './sync-offline-admission.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import { nativeOfflineOperationIds } from '../common/graph-offline-boundaries-journeys.helper';

describe('canReadOfflineTable', () => {
  it('allows non-roster tables for any caller', () => {
    expect(canReadOfflineTable('classes', [])).toBe(true);
    expect(canReadOfflineTable('subjects', ['student'])).toBe(true);
  });

  it('gates the students roster to STUDENT_ROSTER_ROLES', () => {
    for (const role of STUDENT_ROSTER_ROLES) {
      expect(canReadOfflineTable('students', [role])).toBe(true);
    }
    expect(canReadOfflineTable('students', ['student'])).toBe(false);
    expect(canReadOfflineTable('students', ['parent'])).toBe(false);
    expect(canReadOfflineTable('students', [])).toBe(false);
  });

  it('preserves implied teacher access for an assigned class_teacher', () => {
    expect(canReadOfflineTable('students', ['class_teacher'])).toBe(true);
    // Role implication must not widen the admin-only staff directory.
    expect(canReadOfflineTable('staff', ['class_teacher'])).toBe(false);
  });

  it('gates the staff directory to STAFF_ROSTER_ROLES (admin only)', () => {
    for (const role of STAFF_ROSTER_ROLES) {
      expect(canReadOfflineTable('staff', [role])).toBe(true);
    }
    // Teacher can read students but NOT staff.
    expect(canReadOfflineTable('staff', ['teacher'])).toBe(false);
    expect(canReadOfflineTable('staff', ['student'])).toBe(false);
    expect(canReadOfflineTable('staff', [])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Feature 28 D4 journey (features/anchors/BPA-OFFLINE-RECOVERY.json): the
// server-derived profile admission joined with the offline-pack table gate.
// Synthetic Kenyan primary-day cohort fixture; no real cohort exists until
// LB-04-FACTS.

const NOW = new Date('2026-11-10T08:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const KENYA_COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function kenyaInput(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['sync.offline_pack', 'offline.preload', 'sync.replay'],
      evidenceCohortId: KENYA_COHORT.cohortId,
    },
    [KENYA_COHORT],
    new Date('2026-11-01T00:00:00.000Z'),
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: verdict.tuples,
    cohorts: [KENYA_COHORT],
  };
}

/** One tenant (country) with one leaf school (institution type). */
function tenantPrisma(countryCode: string, institutionType: string) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { organization_id: 'org-1', type: institutionType },
        ]),
    },
  };
}

async function offlinePackJourney(
  prisma: ReturnType<typeof tenantPrisma>,
  tenantId: string,
  roles: string[],
): Promise<{ code: string } | { tables: string[] }> {
  try {
    await new ProfileAdmissionPolicy(
      prisma as never,
      kenyaInput(),
      () => NOW,
    ).assertForActor(tenantId, 'user-1', 'sync.offline_pack');
  } catch (error) {
    return { code: (error as { code: string }).code };
  }
  return {
    tables: ['classes', 'subjects', 'students', 'staff'].filter((table) =>
      canReadOfflineTable(table, roles as never),
    ),
  };
}

describe('offline pack profile admission journey (feature 28)', () => {
  it('journey: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant', async () => {
    // Kenyan primary-day teacher: admitted, and admission narrows only; the
    // role table gate still withholds the admin-only staff directory.
    const kenya = tenantPrisma('KE', 'primary_day');
    await expect(
      offlinePackJourney(kenya, 't-ke', ['teacher']),
    ).resolves.toEqual({
      tables: ['classes', 'subjects', 'students'],
    });

    // Second country and university variant, in separate tenants, with the
    // same roles: the typed unavailable outcome, whatever role they hold.
    for (const [prisma, tenantId] of [
      [tenantPrisma('UG', 'primary_day'), 't-ug'],
      [tenantPrisma('KE', 'university'), 't-uni'],
    ] as const) {
      for (const roles of [['teacher'], ['admin']]) {
        await expect(
          offlinePackJourney(prisma, tenantId, roles),
        ).resolves.toEqual({ code: OFFLINE_RECOVERY_UNAVAILABLE.code });
      }
      // The profile was derived from the tenant and school records.
      expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: tenantId },
        select: { country_code: true },
      });
    }

    // The Kenyan claim stays valid and unchanged after the refusals.
    await expect(offlinePackJourney(kenya, 't-ke', ['admin'])).resolves.toEqual(
      {
        tables: ['classes', 'subjects', 'students', 'staff'],
      },
    );
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render', () => {
    const states = [
      F25ErrorCode.AUTH_SESSION_EXPIRED,
      F25ErrorCode.AUTH_ACCESS_REVOKED,
      F25ErrorCode.RELEASE_OPERATION_DISABLED,
      F25ErrorCode.APP_VERSION_UNSUPPORTED,
      F25ErrorCode.PROVIDER_SERVICE_DEGRADED,
    ].map((code) =>
      f25Policy.sideStateFor(
        f25Classify(f25Filter(new F25DomainException(code, 'x'))),
      ),
    );
    expect(new Set(states).size).toBe(5);
    expect(states).not.toContain(null);
  });
});

describe('feature 27 FR-003/FR-005: native offline admission of sync record types', () => {
  const disabled = (fn: () => void): string | undefined => {
    try {
      fn();
      return undefined;
    } catch (e) {
      return (e as { response?: { code?: string } }).response?.code;
    }
  };

  it('primitive: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route', () => {
    // Installed app, compiled FIRST_SCHOOL_PORTAL_V1 profile: no native
    // operation is admitted, so no allowlisted record type replays and the
    // offline pack is unavailable. Installing a client is not an input here.
    const v1 = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY;
    expect(nativeOfflineOperationIds(v1)).toEqual([]);
    for (const table of ALLOWED_SYNC_TABLES) {
      expect(syncReplayAdmitted(table, v1)).toBe(false);
      expect(disabled(() => assertSyncReplayAdmitted(table, v1))).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
    expect(disabled(() => assertSyncOfflinePackAdmitted(v1))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );

    // A profile whose exact evidence proves attendance capture/commit offline
    // and admits a payment settlement separately (online, provider effect).
    const attendanceOnly: OfflineBoundaryProfile = {
      ...v1,
      nativeOperations: [
        {
          catalogueOperationId: 'attendance.capture.commit',
          offline: true,
          effectfulProvider: false,
        },
        {
          catalogueOperationId: 'payment.settlement.initiate',
          offline: false,
          effectfulProvider: true,
        },
      ],
    };
    // Attendance queues an allowlisted operation record...
    expect(syncReplayAdmitted('attendance_records', attendanceOnly)).toBe(true);
    expect(() =>
      assertSyncReplayAdmitted('attendance_records', attendanceOnly),
    ).not.toThrow();
    // ...and installing the app enables no other offline route.
    const enabled = ALLOWED_SYNC_TABLES.filter((t) =>
      syncReplayAdmitted(t, attendanceOnly),
    );
    expect(enabled).toEqual(['attendance_records']);
    // The settlement operation is never an offline replay target: no record
    // type maps to it and it is not in the offline operation set.
    expect(Object.values(SYNC_RECORD_OPERATION_IDS)).not.toContain(
      'payment.settlement.initiate',
    );
    expect(nativeOfflineOperationIds(attendanceOnly)).toEqual([
      'attendance.capture.commit',
    ]);

    // Attendance admitted online only (no offline evidence) is not queued.
    const onlineOnly: OfflineBoundaryProfile = {
      ...v1,
      nativeOperations: [
        {
          catalogueOperationId: 'attendance.capture.commit',
          offline: false,
          effectfulProvider: false,
        },
      ],
    };
    expect(syncReplayAdmitted('attendance_records', onlineOnly)).toBe(false);
    // Unmapped or prototype-key record types are never admitted.
    for (const t of [
      'messages',
      'payments',
      'constructor',
      '__proto__',
      'hasOwnProperty',
    ]) {
      expect(syncReplayAdmitted(t, attendanceOnly)).toBe(false);
    }
  });
});
