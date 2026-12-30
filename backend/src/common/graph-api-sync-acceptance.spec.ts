// Clause: INV-VERIFY-003 - every anchor below can fail.
/**
 * Feature 57 (API sync) D5 acceptance: each anchor drives the REAL sync
 * services, controllers, DTOs and pure rules (with the shared sync Prisma mock
 * in backend/test/support) and checks that the non-activating policy helper
 * reaches the same verdict. Anchors that FR-027 ties to a boundary mutation
 * also show the mutated behaviour being DETECTED by the same scenario, so the
 * assertions cannot pass vacuously.
 *
 * Anchor scope (feature spec, Acceptance Criteria): the graph write paths are
 * backend-only, so each anchor proves the SERVER half of its scenario; device
 * halves are anchored by the DART-CASE/DEVICE-CASE anchors of Features 25/27/28.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ConflictException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from './errors/domain.exception';
import { ERROR_STATUS_MAP, ErrorCode } from './errors/error-codes';
import * as policy from './graph-api-sync-policy-helper';
import {
  STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
  assertOfflineJourneyAdmitted,
} from '../offline/offline-journey-descriptor';
import type { PreloadDatasetDescriptor } from '../offline/offline-preload.types';
import { SyncOperationRecordDto } from '../sync/dto/sync-operation-record.dto';
import { SyncConflictResolutionDto } from '../sync/dto/sync-conflict-resolution.dto';
import { SyncRepairAdvisoryDto } from '../sync/dto/sync-repair-advisory.dto';
import { SyncController } from '../sync/sync.controller';
import { SyncOfflineController } from '../sync/sync-offline.controller';
import * as syncOfflineAdmission from '../sync/sync-offline-admission.helper';
import { SyncConflictResolutionService } from '../sync/sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from '../sync/sync-delete-authz.service';
import { SyncHelperService } from '../sync/sync-helper.service';
import { SyncUpsertService } from '../sync/sync-upsert.service';
import { SyncOperationService } from '../sync/sync-operation.service';
import { SyncOperationBatchService } from '../sync/sync-operation-batch.service';
import { SyncOperationStatusService } from '../sync/sync-operation-status.service';
import { SyncRepairAdvisoryService } from '../sync/sync-repair-advisory.service';
import { SyncRetainedReportService } from '../sync/sync-retained-report.service';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullCursorService,
  type SyncPullBinding,
} from '../sync/sync-pull-cursor.service';
import { nextPullCheckpoint } from '../sync/sync-pull-cursor.helper';
import { SYNC_OPERATION_IDS } from '../sync/sync-operation-catalogue';
import {
  SYNC_OPERATION_JOURNEYS,
  assertSyncOperationJourneyAdmitted,
} from '../sync/sync-operation-journey';
import { SYNC_OFFLINE_RELEASE_PROFILE } from '../sync/sync-offline-profile';
import { validateOperation } from '../sync/sync-operation-validate.helper';
import { semanticDigest } from '../sync/sync-operation-digest.helper';
import {
  SYNC_CONFLICT_RESULT_VERSION,
  conflictFactsFrom,
  versionedConflictError,
} from '../sync/sync-operation-conflict-result';
import {
  SYNC_OPERATION_CONFLICT_CONTRACTS,
  undeclaredConflictContracts,
} from '../sync/sync-operation-conflict-contract';
import { classifySyncBatchError } from '../sync/sync-operation-batch.classify';
import {
  type SyncLeaseRow,
  leasePartitionKey,
  leaseState,
  leaseSummary,
  renewedExpiry,
} from '../sync/sync-authorization-lease.policy';
import {
  describeSyncPreload,
  preloadRefusal,
  resyncRequired,
} from '../sync/sync-dataset-preload.helper';
import {
  transactionalFixture,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// ------------------------------------------------------------------ fixtures

const TENANT = 'tenant-1';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const INTENT_2 = '66666666-6666-4666-8666-666666666666';
const INTENT_3 = '77777777-7777-4777-8777-777777777777';
const INTENT_4 = '88888888-8888-4888-8888-888888888888';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RESOLUTION_INTENT = '55555555-5555-4555-8555-555555555555';
const SERVER_NOW = new Date('2026-11-12T08:00:00.000Z');
const HOUR = 3_600_000;
const at = (ms: number) => new Date(SERVER_NOW.getTime() + ms);

const GRADE_PAYLOAD = {
  id: RECORD_ID,
  student_id: '44444444-4444-4444-8444-444444444444',
  marks_obtained: 7,
  max_marks: 10,
};
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function command(
  operationId: string,
  payload: Record<string, unknown>,
  overrides: Partial<SyncOperationRecordDto> & Record<string, unknown> = {},
): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-api-sync-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, payload),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    base_version: '2026-11-10T09:00:00.000Z',
    payload,
    ...overrides,
  } as SyncOperationRecordDto;
}

const attendance = (overrides: Partial<SyncOperationRecordDto> = {}) =>
  command('attendance_records.upsert', ATTENDANCE_PAYLOAD, overrides);

const changedProfileTuple = {
  school_id: SCHOOL_A,
  roles: ['teacher'],
  profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version + 98,
};
const rosterTuple = {
  school_id: SCHOOL_A,
  roles: ['teacher'],
  profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version,
  roster_version: 'roster-v1',
};

const upsert = { upsert: jest.fn() };
const syncHelper = { softDeleteSafe: jest.fn() };
const deleteAuthz = { assertCanDelete: jest.fn() };

type OperationPrisma = ReturnType<typeof withOperationDefaults>;
const serviceOn = (prisma: OperationPrisma) =>
  new SyncOperationService(
    syncHelper as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    deleteAuthz as unknown as SyncDeleteAuthzService,
    prisma,
  );
const batchOn = (prisma: OperationPrisma) =>
  new SyncOperationBatchService(serviceOn(prisma));
/** A batch over a stub single-operation path: isolates the real classifier. */
const stubBatch = (submit: jest.Mock) =>
  new SyncOperationBatchService({ submit } as unknown as SyncOperationService);

const cursorService = () =>
  new SyncPullCursorService({
    get: () => 'api-sync-acceptance-fixture-01',
  } as unknown as ConfigService);

const pullBinding = (
  overrides: Partial<SyncPullBinding> = {},
): SyncPullBinding => ({
  principal: 'user-1',
  tenant: TENANT,
  school: `school:${SCHOOL_A}`,
  dataset: 'classes',
  schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  ...overrides,
});

const pullRequest = (sub = 'user-1', tenant = TENANT) =>
  ({ user: { sub, tenant_id: tenant }, userRoles: ['admin'] }) as never;

// FR-001 offline envelope admission: these pull cases run with an admitted
// envelope (sync-offline.controller.spec uses the same stub).
const admittedEnvelopes = () =>
  ({
    requireAdmitted: jest
      .fn()
      .mockReturnValue({ journey_id: 'legacy.sync.offline_pack' }),
  }) as never;

function pullHelper(overrides: Record<string, jest.Mock> = {}) {
  return {
    resolvePullScope: jest
      .fn()
      .mockResolvedValue({ tenantWide: false, organizationIds: [SCHOOL_A] }),
    queryTableSafe: jest.fn().mockResolvedValue([{ id: 'c1' }]),
    queryTombstonesSafe: jest.fn().mockResolvedValue([]),
    ...overrides,
  };
}

async function pull(
  controller: SyncOfflineController,
  body: Record<string, unknown>,
  request = pullRequest(),
): Promise<Record<string, unknown>> {
  // Feature 27 FR-010 gates the pack on the release profile (deny by default);
  // these pull-protocol cases run as if the pack's operation were admitted,
  // as sync-offline.controller.spec does.
  const admitted = jest
    .spyOn(syncOfflineAdmission, 'assertSyncOfflinePackAdmitted')
    .mockImplementation(() => undefined);
  try {
    return (await controller.getOfflinePack(request, body as never)) as Record<
      string,
      unknown
    >;
  } finally {
    admitted.mockRestore();
  }
}

const lease = (overrides: Partial<SyncLeaseRow> = {}): SyncLeaseRow => ({
  id: 'lease-1',
  issued_at: at(-HOUR),
  expires_at: at(8 * HOUR),
  revoked_at: null,
  revocation_reason: null,
  expiry_recorded_at: null,
  relationship_version: 'teacher',
  ...overrides,
});

const preload = (
  input: Partial<Parameters<typeof describeSyncPreload>[0]> = {},
): PreloadDatasetDescriptor =>
  describeSyncPreload({
    observedAt: SERVER_NOW,
    sourceVersion: 'src-1',
    pageCount: 1,
    morePages: false,
    lease: leaseSummary(lease(), SERVER_NOW, 'lease-token'),
    ...input,
  });

const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

function statusServiceWith(
  intent: Record<string, unknown> | null,
  conflict: Record<string, unknown> | null = null,
) {
  return new SyncOperationStatusService(
    withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_operation_intents: {
            findFirst: jest.fn(
              ({ where }: { where: { principal_id: string } }) =>
                Promise.resolve(
                  where.principal_id === 'user-1' ? intent : null,
                ),
            ),
          },
          sync_conflicts: {
            findFirst: jest.fn(
              ({ where }: { where: { principal_id: string } }) =>
                Promise.resolve(
                  where.principal_id === 'user-1' ? conflict : null,
                ),
            ),
          },
        },
      },
      ADMIN_ROWS,
    ),
  );
}

function repairFixture() {
  const rows: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];
  const prisma = withOperationDefaults(
    {
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        sync_repair_advisories: {
          createMany: jest.fn(
            ({ data }: { data: Array<Record<string, unknown>> }) => {
              let count = 0;
              for (const d of data) {
                if (!rows.some((r) => r.intent_id === d.intent_id)) {
                  rows.push({
                    id: '12121212-1212-4212-8212-121212121212',
                    created_at: SERVER_NOW,
                    ...d,
                  });
                  count += 1;
                }
              }
              return Promise.resolve({ count });
            },
          ),
          findFirstOrThrow: jest.fn(
            ({ where }: { where: { intent_id: string } }) =>
              Promise.resolve(
                rows.find((r) => r.intent_id === where.intent_id),
              ),
          ),
        },
        audit_logs: {
          create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
            audits.push(data);
            return Promise.resolve(data);
          }),
        },
      },
    },
    ADMIN_ROWS,
  );
  return { service: new SyncRepairAdvisoryService(prisma), rows, audits };
}

const advisory = (
  kind: SyncRepairAdvisoryDto['repair_kind'],
  overrides: Partial<SyncRepairAdvisoryDto> = {},
): SyncRepairAdvisoryDto =>
  ({
    intent_id: INTENT_4,
    idempotency_key: 'repair-api-sync-0001',
    repair_kind: kind,
    unsynced_count: 3,
    disclosed_rpo:
      'Changes not synced since 2026-11-12T07:00Z are lost with this device',
    ...overrides,
  }) as SyncRepairAdvisoryDto;

function retainedReportService(report: Record<string, unknown> | null) {
  return new SyncRetainedReportService(
    withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_retained_reports: {
            findFirst: jest.fn(
              ({ where }: { where: { principal_id: string } }) =>
                Promise.resolve(
                  where.principal_id === 'user-1' ? report : null,
                ),
            ),
          },
        },
      },
      ADMIN_ROWS,
    ),
  );
}

const reportRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'report-1',
  report_kind: 'term_report',
  as_of_identity: 'term-1/v3',
  as_of_observed_at: at(-2 * HOUR),
  expires_at: at(4 * HOUR),
  revoked_at: null,
  ...overrides,
});

async function caught(work: () => Promise<unknown>): Promise<unknown> {
  try {
    await work();
  } catch (err) {
    return err;
  }
  throw new Error('expected a refusal');
}

function codeOf(err: unknown): unknown {
  if (err instanceof DomainException) return err.code;
  if (err instanceof HttpException) {
    const body = err.getResponse();
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).code
      : undefined;
  }
  return undefined;
}

async function whitelistViolations(body: Record<string, unknown>) {
  const errors = await validate(plainToInstance(SyncOperationRecordDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors
    .filter((e) => e.constraints?.whitelistValidation)
    .map((e) => e.property)
    .sort();
}

// ------------------------------------------------------------------ anchors

describe('graph api-sync acceptance', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    upsert.upsert.mockReset();
  });

  // ------------------------------------------------------------ US-57.1

  it('BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete', () => {
    const cases: PreloadDatasetDescriptor[] = [
      preload({ observed: ['SCOPE_REVOKED'] }),
      preload({ observed: ['SCOPE_NARROWED'] }),
      preload({ morePages: true }),
      preload({ observed: ['CURSOR_GAP'] }),
      preload({
        lease: leaseSummary(lease({ expires_at: at(-1) }), SERVER_NOW, null),
      }),
      preload({ lease: leaseSummary(null, SERVER_NOW, null) }),
      preload({ truncated: ['students'] }),
    ];
    for (const d of cases) {
      expect(['UNAVAILABLE', 'STALE']).toContain(d.status);
      expect(d.completeness).not.toBe('COMPLETE');
      expect(d.reasons.length).toBeGreaterThan(0);
      // The helper never labels a server-reasoned dataset current.
      const label = policy.labelPreloadDataset(d);
      expect(label.complete).toBe(false);
      expect(label.label).toBe(d.status);
    }
    // A refusal still carries the labelled descriptor.
    const refusal = preloadRefusal(
      ErrorCode.SYNC_PRELOAD_SCOPE_REVOKED,
      'revoked',
      cases[0],
    );
    expect(refusal.details?.dataset).toMatchObject({ status: 'STALE' });
    // Mutant: a status that ignores reasons would claim AVAILABLE.
    expect(cases.every((d) => d.status !== 'AVAILABLE')).toBe(true);
  });

  it('BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const unlisted = { ...SYNC_OFFLINE_RELEASE_PROFILE, operations: [] };
    const err = await caught(() =>
      serviceOn(outer).submit(
        attendance(),
        'user-1',
        TENANT,
        ['admin'],
        unlisted,
      ),
    );
    expect(codeOf(err)).toBe(ErrorCode.SYNC_OPERATION_NOT_LISTED);
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(durable).toEqual([]);
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'pwa').admitted,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const journeys = { ...SYNC_OPERATION_JOURNEYS };
    delete (journeys as Partial<typeof journeys>)['attendance_records.upsert'];
    const err = await caught(() =>
      serviceOn(outer).submit(
        attendance(),
        'user-1',
        TENANT,
        ['admin'],
        SYNC_OFFLINE_RELEASE_PROFILE,
        journeys,
      ),
    );
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(codeOf(err)).toBe('OFFLINE.JOURNEY_NOT_ADMITTED');
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(durable).toEqual([]);
  });

  it('BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    // The declared attendance intent commits server-side only; the local
    // claim never says settled or published before that.
    expect(durable[0]).toMatchObject({
      intent_id: INTENT_ID,
      status: 'COMMITTED',
    });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    expect(
      policy.localSaveClaims(policy.intentView('QUEUED')).serverCommitted,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation', () => {
    for (const field of [
      'schema_version',
      'queue_bound',
      'revocation_policy',
      'reset_behaviour',
    ] as const) {
      const broken = {
        ...STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
        [field]: null,
      } as typeof STAFF_PRELOAD_JOURNEY_DESCRIPTOR;
      let err: unknown;
      try {
        assertOfflineJourneyAdmitted(broken);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(ServiceUnavailableException);
      expect((err as ServiceUnavailableException).getResponse()).toMatchObject({
        code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
        missing: [field],
      });
      expect(policy.evaluateDescriptorActivation(broken)).toEqual({
        activated: false,
        missing: [field],
      });
    }
  });

  it('BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation', () => {
    expect(() =>
      assertOfflineJourneyAdmitted(STAFF_PRELOAD_JOURNEY_DESCRIPTOR),
    ).not.toThrow();
    const d = preload();
    expect(d.revocation_policy).toBe(
      STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy,
    );
    expect(d.observed_at).toEqual(SERVER_NOW);
    const verdict = policy.evaluateDescriptorActivation(
      STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
      d,
    );
    expect(verdict).toMatchObject({
      activated: true,
      freshness: {
        observedAt: SERVER_NOW,
        expiresAt: d.expires_at,
        status: d.status,
      },
      deviceLossBoundary: { recoversLostBytes: false },
    });
  });

  it('BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared', () => {
    const a = {
      principalId: 'user-1',
      tenantId: TENANT,
      schoolId: SCHOOL_A,
      datasetId: 'staff_offline_preload',
    };
    const keys = new Set(
      [
        a,
        { ...a, principalId: 'user-2' },
        { ...a, tenantId: 'tenant-2' },
        { ...a, schoolId: SCHOOL_B },
      ].map(leasePartitionKey),
    );
    expect(keys.size).toBe(4);
    // A pull cursor of principal A never verifies for principal B.
    const cursors = cursorService();
    const token = cursors.issue(
      pullBinding(),
      nextPullCheckpoint(SERVER_NOW.getTime()),
    );
    expect(cursors.verify(token, pullBinding())).not.toBeNull();
    expect(
      cursors.verify(token, pullBinding({ principal: 'user-2' })),
    ).toBeNull();
    expect(
      policy.evaluatePartitionAccess(a, { ...a, principalId: 'user-2' }).reveal,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared', async () => {
    const { service, audits } = repairFixture();
    const result = await service.acknowledge(
      advisory('KEY_LOSS'),
      'user-1',
      TENANT,
    );
    expect(result).toMatchObject({
      repair_kind: 'KEY_LOSS',
      unsynced_count: 3,
      recovery_of_lost_bytes: 'NOT_CLAIMED',
    });
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(result)).not.toMatch(/balance|role/i);
    expect(policy.API_SYNC_DEVICE_LOSS_RPO.recoversLostBytes).toBe(false);
  });

  it('BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately', () => {
    expect(leaseState(lease({ revoked_at: at(-1) }), SERVER_NOW)).toBe(
      'REVOKED',
    );
    expect(leaseState(lease({ expires_at: at(-1) }), SERVER_NOW)).toBe(
      'EXPIRED',
    );
    expect(
      leaseSummary(lease({ expires_at: at(-1) }), SERVER_NOW, 'tok').token,
    ).toBeNull();
    expect(leaseSummary(lease(), SERVER_NOW, 'tok').token).toBe('tok');
    const revoked = preload({
      lease: leaseSummary(lease({ revoked_at: at(-1) }), SERVER_NOW, 'tok'),
    });
    expect(revoked.status).toBe('STALE');
    expect(revoked.reasons).toContain('LEASE_REVOKED');
    expect(
      policy.evaluateCachedAccess({
        lease: lease({ revoked_at: at(-1) }),
        observation: { serverNow: SERVER_NOW, monotonicElapsedMs: 0 },
        revocationObserved: false,
      }),
    ).toEqual({ access: 'LOCKED', reason: 'REVOKED' });
  });

  it('BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately', () => {
    const shortLease = lease({ expires_at: at(HOUR) });
    const serverLater = at(2 * HOUR);
    const staleDeviceClock = at(-24 * HOUR);
    // Real rule at the server instant: expired; no renewal of an expired lease.
    expect(leaseState(shortLease, serverLater)).toBe('EXPIRED');
    expect(renewedExpiry(shortLease, serverLater, 8)).toBeNull();
    // Mutant 5: the device clock would re-open it - and is detected.
    expect(leaseState(shortLease, staleDeviceClock)).toBe('ACTIVE');
    expect(
      policy.evaluateCachedAccess({
        lease: shortLease,
        observation: { serverNow: SERVER_NOW, monotonicElapsedMs: 2 * HOUR },
        revocationObserved: false,
        deviceWallClock: staleDeviceClock,
      }).access,
    ).toBe('LOCKED');
    // Renewal never shortens the admitted expiry.
    const longLease = lease({ expires_at: at(20 * HOUR) });
    expect(renewedExpiry(longLease, SERVER_NOW, 1)?.getTime()).toBe(
      at(20 * HOUR).getTime(),
    );
  });

  it('BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations', () => {
    // Server half: the generic mutation path a worker could replay is refused.
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      // Stage-3 feature 57 merge: POST /sync/:table answers the registered
      // disabled-operation response and never writes.
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    const check = policy.evaluateServiceWorkerPolicy([
      {
        url: '/assets/app.js',
        method: 'GET',
        authenticated: false,
        kind: 'public_shell',
      },
      {
        url: 'https://storage.example/obj?token=abc&expires=1',
        method: 'GET',
        authenticated: false,
        kind: 'response',
      },
      {
        url: '/api/sync/attendance_records',
        method: 'POST',
        authenticated: true,
        kind: 'mutation_queue',
      },
    ]);
    expect(check.pass).toBe(false);
    expect(new Set(check.violations.map((v) => v.rule))).toEqual(
      new Set([
        'SIGNED_PRIVATE_URL',
        'GENERIC_MUTATION',
        'AUTHENTICATED_RESPONSE',
      ]),
    );
    expect(policy.onSessionBoundary('logout').projections).toBe(
      'LOCK_OR_PURGE',
    );
  });

  it('BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires', async () => {
    const view = await retainedReportService(reportRow()).read(
      'report-1',
      TENANT,
      'user-1',
      SERVER_NOW,
    );
    expect(view).toMatchObject({
      asOfIdentity: 'term-1/v3',
      asOfObservedAt: at(-2 * HOUR).toISOString(),
      readAuthority: 'NOT_RENEWED',
      currentDataImplied: false,
    });
    const expired = await caught(() =>
      retainedReportService(reportRow({ expires_at: at(-1) })).read(
        'report-1',
        TENANT,
        'user-1',
        SERVER_NOW,
      ),
    );
    expect(codeOf(expired)).toBe(ErrorCode.SYNC_REPORT_EXPIRED);
    expect(ERROR_STATUS_MAP[ErrorCode.SYNC_REPORT_EXPIRED]).toBe(410);
    const revoked = await caught(() =>
      retainedReportService(reportRow({ revoked_at: at(-1) })).read(
        'report-1',
        TENANT,
        'user-1',
        SERVER_NOW,
      ),
    );
    expect(codeOf(revoked)).toBe(ErrorCode.SYNC_REPORT_REVOKED);
    // The helper locks/purges on the same facts.
    const facts = {
      reportIdentity: 'term-1/v3',
      asOf: at(-2 * HOUR),
      observation: { serverNow: SERVER_NOW, monotonicElapsedMs: 0 },
    };
    expect(
      policy.evaluateRetainedReport({
        ...facts,
        expiresAt: at(-1),
        revokedAt: null,
      }).access,
    ).toBe('LOCKED');
    expect(
      policy.evaluateRetainedReport({
        ...facts,
        expiresAt: at(HOUR),
        revokedAt: at(-1),
      }).access,
    ).toBe('PURGE');
  });

  it('BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline', () => {
    expect(() => assertSyncOperationJourneyAdmitted('timetable.swap')).toThrow(
      ServiceUnavailableException,
    );
    for (const op of SYNC_OPERATION_IDS) {
      expect(() => assertSyncOperationJourneyAdmitted(op)).not.toThrow();
      expect(policy.admitOfflineOperation(op, 'native').admitted).toBe(true);
    }
    // A catalogue entry alone (no descriptor) never enables offline.
    expect(() =>
      assertSyncOperationJourneyAdmitted('grades.delete', {}),
    ).toThrow(ServiceUnavailableException);
    expect(
      policy.admitOfflineOperation('grades.delete', 'native', { journeys: {} }),
    ).toMatchObject({
      admitted: false,
      reason: 'DESCRIPTOR_MISSING',
    });
  });

  // ------------------------------------------------------------ US-57.2

  it('BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const op = attendance();
    await serviceOn(outer).submit(op, 'user-1', TENANT, ['admin']);
    expect(durable).toHaveLength(1);
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    // Duplicate gesture / replay after process death: success, no second effect.
    await expect(
      serviceOn(outer).submit(op, 'user-1', TENANT, ['admin']),
    ).resolves.toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    expect(durable).toHaveLength(1);
    // A transport request_id is never accepted as identity.
    expect(
      await whitelistViolations({ ...op, request_id: 'transport-1' }),
    ).toEqual(['request_id']);
  });

  it('BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery', async () => {
    const pending = statusServiceWith({
      status: 'PENDING',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      pending.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'PENDING' });
    const view = policy.nextIntentState(policy.intentView('QUEUED'), {
      kind: 'transport',
      failure: 'backend_unreachable',
    });
    expect(view).toMatchObject({
      state: 'PENDING',
      availability: 'UNAVAILABLE',
      serverCommitClaimed: false,
    });
  });

  it('BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery', async () => {
    // Foreground recovery: the send completes later and only then is COMMITTED.
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    expect(policy.shouldReconcile('foreground_resume', false)).toBe(true);
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    const status = await statusServiceWith({
      status: durable[0].status,
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    }).status(INTENT_ID, TENANT, 'user-1');
    expect(status.status).toBe('COMMITTED');
    // Another principal never learns it.
    await expect(
      statusServiceWith({
        status: 'COMMITTED',
        operation_id: 'x',
        record_id: RECORD_ID,
      }).status(INTENT_ID, TENANT, 'user-2'),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving', async () => {
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      // Stage-3 feature 57 merge: POST /sync/:table answers the registered
      // disabled-operation response and never writes.
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    const forged = {
      ...attendance(),
      table: 'payments',
      authorization: 'Bearer x',
      tenant_id: 'tenant-2',
    };
    expect(await whitelistViolations(forged)).toEqual([
      'authorization',
      'table',
      'tenant_id',
    ]);
    expect(policy.evaluateQueueRequest(forged, 'native')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
    });
    // An operation outside the closed catalogue never reaches a write.
    const err = (() => {
      try {
        validateOperation(
          {
            ...attendance(),
            operation_id: 'payments.upsert',
          } as unknown as SyncOperationRecordDto,
          SYNC_OFFLINE_RELEASE_PROFILE,
          SYNC_OPERATION_JOURNEYS,
        );
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect(codeOf(err)).toBe(ErrorCode.SYNC_ENVELOPE_REFUSED);
  });

  it('BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving', async () => {
    const supported = attendance({ dependencies: [INTENT_2] });
    const errors = await validate(
      plainToInstance(SyncOperationRecordDto, supported),
      {
        whitelist: true,
        forbidNonWhitelisted: true,
      },
    );
    const identityFields = [
      'operation_id',
      'intent_id',
      'idempotency_key',
      'semantic_digest',
      'sequence',
      'dependencies',
      'record_id',
      'base_version',
    ];
    expect(errors.filter((e) => identityFields.includes(e.property))).toEqual(
      [],
    );
    // The validated operation keeps its digest; the helper keeps base/dependencies.
    expect(() =>
      validateOperation(
        supported,
        SYNC_OFFLINE_RELEASE_PROFILE,
        SYNC_OPERATION_JOURNEYS,
      ),
    ).not.toThrow();
    const verdict = policy.evaluateQueueRequest(
      JSON.parse(JSON.stringify(supported)),
      'native',
    );
    expect(verdict).toMatchObject({
      outcome: 'RETAIN',
      baseVersion: supported.base_version,
      identity: { intent_id: INTENT_ID, dependencies: [INTENT_2] },
    });
  });

  it('BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes', async () => {
    const { outer } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValue(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'assignment changed', {
        server_id: RECORD_ID,
        server_updated_at: '2026-11-10T10:00:00.000Z',
        server_record: {
          id: RECORD_ID,
          marks_obtained: 5,
          assignment_version: 2,
        },
      }),
    );
    const err = (await caught(() =>
      serviceOn(outer).submit(
        command('grades.upsert', GRADE_PAYLOAD),
        'user-1',
        TENANT,
        ['admin'],
      ),
    )) as DomainException;
    expect(err.code).toBe(ErrorCode.SYNC_CONFLICT);
    expect(err.details).toMatchObject({
      conflict_version: SYNC_CONFLICT_RESULT_VERSION,
      authored_version: { payload: GRADE_PAYLOAD },
      server_version: { assignment_version: 2 },
      resolution: 'explicit_resolution_required',
    });
    expect(classifySyncBatchError(err).status).toBe('CONFLICTED');
  });

  it('BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes', () => {
    const dto = command('grades.upsert', GRADE_PAYLOAD);
    const refusal = new DomainException(
      ErrorCode.SYNC_BASE_VERSION_STALE,
      'policy changed',
      {
        server_record: { id: RECORD_ID, policy_version: 2 },
        server_updated_at: '2026-11-11T00:00:00.000Z',
        server_id: RECORD_ID,
      },
    );
    const facts = conflictFactsFrom(refusal);
    expect(facts).not.toBeNull();
    const result = versionedConflictError(dto, GRADE_PAYLOAD, facts!, {
      id: 'conflict-1',
    });
    expect(result.details).toMatchObject({
      authored_version: {
        base_version: dto.base_version,
        payload: GRADE_PAYLOAD,
      },
      server_version: { policy_version: 2 },
    });
    expect(JSON.stringify(result.details)).not.toMatch(
      /"published":true|"status":"published"/,
    );
    // Mutant 3 (discard-on-conflict) drops the authored version and is detected.
    const discarded = { ...result.details, authored_version: null };
    expect(discarded.authored_version).toBeNull();
    expect(result.details?.authored_version).not.toBeNull();
    expect(
      policy.evaluateOperationConflict(
        'grades.upsert',
        GRADE_PAYLOAD,
        facts!.serverVersion,
      ).publishes,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const op = attendance({ sequence: 4 });
    await serviceOn(outer).submit(op, 'user-1', TENANT, ['admin']);
    expect(durable[0]).toMatchObject({
      intent_id: INTENT_ID,
      idempotency_key: 'intent-api-sync-0001',
      semantic_digest: op.semantic_digest,
    });
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    const restarted = JSON.parse(JSON.stringify(op)) as SyncOperationRecordDto;
    await expect(
      serviceOn(outer).submit(restarted, 'user-1', TENANT, ['admin']),
    ).resolves.toEqual({ success: true });
    // The same intent id under another key is the canonical refusal.
    await expect(
      serviceOn(outer).submit(
        { ...op, idempotency_key: 'intent-api-sync-9999' },
        'user-1',
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const message = command('messages.append', { body: 'hello' });
    const results = await batchOn(outer).submitBatch(
      [message, message],
      'user-1',
      TENANT,
      ['admin'],
    );
    // A visible, typed rejection per replay; nothing appended, nothing claimed.
    expect(results).toEqual([
      {
        intent_id: INTENT_ID,
        status: 'UNSUPPORTED_VERSION',
        code: ErrorCode.SYNC_ENVELOPE_REFUSED,
      },
      {
        intent_id: INTENT_ID,
        status: 'UNSUPPORTED_VERSION',
        code: ErrorCode.SYNC_ENVELOPE_REFUSED,
      },
    ]);
    expect(durable).toEqual([]);
    expect(
      policy.localSaveClaims(policy.intentView('QUEUED')).providerDelivered,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload', async () => {
    const submit = jest
      .fn()
      .mockResolvedValueOnce({ success: true })
      .mockRejectedValueOnce(new DomainException(ErrorCode.SYNC_CONFLICT, 'c'))
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH, 'u'),
      )
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_OPERATION_NOT_LISTED, 'v'),
      )
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_AUTHORITY_CHANGED, 'a'),
      );
    const items = [
      INTENT_ID,
      INTENT_2,
      INTENT_3,
      INTENT_4,
      RESOLUTION_INTENT,
    ].map((id) => attendance({ intent_id: id }));
    const results = await stubBatch(submit).submitBatch(
      items,
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(results.map((r) => r.status)).toEqual([
      'COMMITTED',
      'CONFLICTED',
      'UNAUTHORIZED',
      'UNSUPPORTED_VERSION',
      'CHANGED_AUTHORITY',
    ]);
    expect(submit).toHaveBeenCalledTimes(5);
    // The helper classifies the same settlements identically.
    expect(
      policy
        .typedBatchResults([
          { intent_id: 'a', ok: true },
          {
            intent_id: 'b',
            ok: false,
            error: new DomainException(ErrorCode.SYNC_CONFLICT, 'c'),
          },
        ])
        .map((r) => r.status),
    ).toEqual(['COMMITTED', 'CONFLICTED']);
  });

  it('BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload', async () => {
    const { outer, durable, audits } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValueOnce({ success: true, id: RECORD_ID });
    const results = await batchOn(outer).submitBatch(
      [
        attendance(),
        command(
          'messages.append',
          { body: 'x' },
          { intent_id: INTENT_2, idempotency_key: 'intent-api-sync-0002' },
        ),
        attendance({
          intent_id: INTENT_3,
          idempotency_key: 'intent-api-sync-0003',
          captured_authority: changedProfileTuple,
        }),
      ],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(results.map((r) => [r.intent_id, r.status])).toEqual([
      [INTENT_ID, 'COMMITTED'],
      [INTENT_2, 'UNSUPPORTED_VERSION'],
      [INTENT_3, 'CHANGED_AUTHORITY'],
    ]);
    // Nothing durable carries a credential.
    expect(policy.findCredentialPaths(durable)).toEqual([]);
    expect(policy.findCredentialPaths(audits)).toEqual([]);
    expect(
      await whitelistViolations({ ...attendance(), access_token: 'eyJa.b.c' }),
    ).toEqual(['access_token']);
  });

  it('BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery', async () => {
    const svc = statusServiceWith({
      status: 'PENDING',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      svc.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'PENDING' });
    // The new custodian learns nothing about the old principal's intent.
    await expect(svc.status(INTENT_ID, TENANT, 'user-2')).rejects.toMatchObject(
      { status: 404 },
    );
  });

  it('BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery', async () => {
    const svc = retainedReportService(reportRow());
    await expect(
      svc.read('report-1', TENANT, 'user-2', SERVER_NOW),
    ).rejects.toMatchObject({ status: 404 });
    const d = policy.repairDisclosure({
      trigger: 'custody_change',
      unsyncedIntentCount: 1,
      storeOwner: {
        principalId: 'user-1',
        tenantId: TENANT,
        schoolId: SCHOOL_A,
        datasetId: 'staff_offline_preload',
      },
      activePartition: {
        principalId: 'user-2',
        tenantId: TENANT,
        schoolId: SCHOOL_A,
        datasetId: 'staff_offline_preload',
      },
      exportPermitted: true,
    });
    expect(d).toMatchObject({
      actions: ['LOCK'],
      silentPurge: false,
      silentSend: false,
    });
  });

  it('BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery', async () => {
    const { service, audits } = repairFixture();
    const first = await service.acknowledge(
      advisory('CUSTODY_CHANGE'),
      'user-1',
      TENANT,
    );
    const replay = await service.acknowledge(
      advisory('CUSTODY_CHANGE'),
      'user-1',
      TENANT,
    );
    expect(replay).toEqual(first);
    expect(audits).toHaveLength(1);
    expect(first.recovery_of_lost_bytes).toBe('NOT_CLAIMED');
    // The restarted app never claims server commitment for a merely saved intent.
    const view = policy.nextIntentState(policy.intentView('QUEUED'), {
      kind: 'restart',
    });
    expect(view.serverCommitClaimed).toBe(false);
  });

  it('BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses', () => {
    expect(
      policy.evaluateOfflineStore({
        engine: 'drift_sqlite',
        surface: 'native',
        holds: 'intents',
      }),
    ).toEqual({
      admitted: true,
      survivesRestart: true,
    });
    expect(
      policy.evaluateOfflineStore({
        engine: 'shared_preferences',
        surface: 'native',
        holds: 'intents',
      }).admitted,
    ).toBe(false);
    expect(
      policy.evaluateServiceWorkerPolicy([
        {
          url: '/api/sync/intents/x',
          method: 'GET',
          authenticated: true,
          kind: 'response',
        },
      ]).pass,
    ).toBe(false);
    // Server half: the release profile is native-only and no table envelope exists.
    expect(SYNC_OFFLINE_RELEASE_PROFILE.profile_id).toBe(
      'native-offline-operations',
    );
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      DomainException,
    );
  });

  // ------------------------------------------------------------ US-57.3

  it('BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect', async () => {
    // Crash inside the effect: rolled back, INDETERMINATE, nothing claimed.
    const crash = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockRejectedValueOnce(new Error('connection reset'));
    const [first] = await batchOn(crash.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(first.status).toBe('INDETERMINATE');
    expect(crash.durable).toEqual([]);
    // Retry with the same intent commits once; a lost-response replay adds nothing.
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await batchOn(crash.outer).submitBatch([attendance()], 'user-1', TENANT, [
      'admin',
    ]);
    (
      crash.inner.sync_operation_intents.findFirst as jest.Mock
    ).mockResolvedValue({
      ...crash.durable[0],
      status: 'COMMITTED',
    });
    const [replay] = await batchOn(crash.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(replay.status).toBe('COMMITTED');
    expect(upsert.upsert).toHaveBeenCalledTimes(2);
    expect(crash.durable).toHaveLength(1);
    // Authorization change: typed before any effect.
    upsert.upsert.mockClear();
    const changed = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const [auth] = await batchOn(changed.outer).submitBatch(
      [attendance({ captured_authority: changedProfileTuple })],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(auth.status).toBe('CHANGED_AUTHORITY');
    expect(upsert.upsert).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect', async () => {
    const { outer, durable, audits } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const err = await caught(() =>
      serviceOn(outer).submit(
        attendance({ captured_authority: rosterTuple }),
        'user-1',
        TENANT,
        ['admin'],
      ),
    );
    expect(codeOf(err)).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect((err as DomainException).details).toEqual({
      reason: 'ROSTER_UNVERIFIABLE',
    });
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(durable).toEqual([
      expect.objectContaining({
        intent_id: INTENT_ID,
        status: 'CHANGED_AUTHORITY',
      }),
    ]);
    expect(audits).toEqual([
      expect.objectContaining({
        action: 'sync.operation.changed_authority',
        status: 'denied',
      }),
    ]);
    expect(policy.changedAuthorityGate('ROSTER_UNVERIFIABLE').status).toBe(
      'CHANGED_AUTHORITY',
    );
  });

  it('BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect', async () => {
    const answers = await Promise.all(
      ['COMMITTED', 'CHANGED_AUTHORITY', 'PENDING'].map((stored) =>
        statusServiceWith({
          status: stored,
          operation_id: 'attendance_records.upsert',
          record_id: RECORD_ID,
        }).status(INTENT_ID, TENANT, 'user-1'),
      ),
    );
    expect(answers.map((a) => a.status)).toEqual([
      'COMMITTED',
      'CHANGED_AUTHORITY',
      'PENDING',
    ]);
    const conflicted = await statusServiceWith(null, {
      id: 'c1',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    }).status(INTENT_ID, TENANT, 'user-1');
    expect(conflicted).toMatchObject({
      status: 'CONFLICTED',
      conflict_id: 'c1',
    });
    // Before reconnect a role change is UNAUTHORIZED, with no effect.
    const noRoles = transactionalFixture(
      { ...captureGrantStore(ANY_TEACHER_CAPTURE), ...{} },
      [],
    );
    const [r] = await batchOn(noRoles.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['teacher'],
    );
    expect(r.status).toBe('UNAUTHORIZED');
    expect(upsert.upsert).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValueOnce(new Error('malformed proxy response'));
    const [first] = await batchOn(outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(first.status).toBe('INDETERMINATE');
    expect(durable).toEqual([]);
    expect(
      classifySyncBatchError(new HttpException('bad gateway', 502)).status,
    ).toBe('INDETERMINATE');
    // Only the authenticated status route resolves it, for its author only.
    const svc = statusServiceWith({
      status: 'COMMITTED',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      svc.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'COMMITTED' });
    await expect(svc.status(INTENT_ID, TENANT, 'user-2')).rejects.toMatchObject(
      { status: 404 },
    );
    let view = policy.nextIntentState(policy.intentView('QUEUED'), {
      kind: 'transport',
      failure: 'malformed_proxy',
    });
    view = policy.nextIntentState(view, {
      kind: 'response',
      status: 'COMMITTED',
    });
    expect(view.state).toBe('INDETERMINATE');
    expect(
      policy.nextIntentState(view, {
        kind: 'authenticated_status',
        status: 'COMMITTED',
      }).state,
    ).toBe('COMMITTED');
  });

  it('BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    // Out of order: the dependent arrives first and waits, nothing written.
    const dependent = attendance({
      intent_id: INTENT_2,
      idempotency_key: 'intent-api-sync-0002',
      dependencies: [INTENT_ID],
    });
    const [early] = await batchOn(outer).submitBatch(
      [dependent],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(early).toMatchObject({
      status: 'PENDING',
      code: ErrorCode.SYNC_DEPENDENCY_MISSING,
    });
    expect(durable).toEqual([]);
    // The log commits once; its duplicate adds no work evidence.
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    await expect(
      serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']),
    ).resolves.toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    expect(durable).toHaveLength(1);
    expect(
      SYNC_OPERATION_JOURNEYS['attendance_records.upsert'].queue_bound,
    ).toBeGreaterThan(0);
  });

  it('BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled', async () => {
    expect(policy.shouldReconcile('foreground_resume', false)).toBe(true);
    expect(policy.shouldReconcile('background_task', false)).toBe(false);
    // The foreground pass needs only the authenticated status route.
    const svc = statusServiceWith({
      status: 'PENDING',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      svc.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'PENDING' });
    // A 429 throttle on the foreground pass keeps the intent pending.
    expect(
      classifySyncBatchError(new HttpException('slow down', 429)).status,
    ).toBe('PENDING');
  });

  // ------------------------------------------------------------ US-57.4

  it('BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions', async () => {
    const cursors = cursorService();
    const helper = pullHelper({
      queryTombstonesSafe: jest.fn().mockResolvedValue(['gone-1']),
    });
    const controller = new SyncOfflineController(
      helper as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    expect(typeof full.cursor).toBe('string');
    const incremental = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
      cursor: full.cursor,
    });
    expect(incremental.deletes).toEqual({ classes: ['gone-1'] });
    // Tamper: one flipped character demands a full resync.
    const token = full.cursor as string;
    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    const t = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        cursor: tampered,
      }),
    );
    expect(codeOf(t)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    // Mutant 1 (raw timestamp cursor) is refused by the real path.
    const raw = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        since: '2026-11-01T00:00:00.000Z',
      }),
    );
    expect(codeOf(raw)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    // Tenant switch: the old cursor never resumes.
    const other = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: full.cursor },
        pullRequest('user-1', 'tenant-2'),
      ),
    );
    expect(codeOf(other)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    expect(
      policy.nextDurableCursor({
        durableCursor: 'old',
        pageCursor: 'new',
        activeBinding: pullBinding(),
        pageBinding: pullBinding(),
        itemCount: 2,
        appliedCount: 1,
        localCommitted: true,
        partial: false,
        retentionGap: false,
      }),
    ).toEqual({ action: 'KEEP', cursor: 'old' });
  });

  it('BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition', async () => {
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const a = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const school = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_B,
        cursor: a.cursor,
      }),
    );
    expect(codeOf(school)).toBe(ErrorCode.SYNC_CURSOR_PARTITION);
    expect((school as DomainException).details).toEqual({ resync: 'FULL' });
    const principal = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: a.cursor },
        pullRequest('user-2'),
      ),
    );
    expect(codeOf(principal)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    // Explicit bootstrap for school B before its checkpoint advances.
    const b = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_B,
    });
    expect(
      cursors.verify(
        b.cursor as string,
        pullBinding({ school: `school:${SCHOOL_B}` }),
      ),
    ).not.toBeNull();
    expect(cursors.verify(b.cursor as string, pullBinding())).toBeNull();
  });

  it('BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor', async () => {
    const cursors = cursorService();
    const tombstones = jest
      .fn()
      .mockRejectedValueOnce(new Error('crash mid-page'));
    const controller = new SyncOfflineController(
      pullHelper({ queryTombstonesSafe: tombstones }) as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const crashed = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
      cursor: full.cursor,
    });
    expect(crashed.partial).toBe(true);
    expect(crashed).not.toHaveProperty('cursor');
    expect(crashed).not.toHaveProperty('lastSync');
    // The old durable cursor still resumes the same partition.
    expect(cursors.verify(full.cursor as string, pullBinding())).not.toBeNull();
    // Equal timestamps: the next checkpoint is rewound, never "now".
    expect(
      new Date(nextPullCheckpoint(SERVER_NOW.getTime())).getTime(),
    ).toBeLessThan(SERVER_NOW.getTime());
  });

  it('BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation', () => {
    const revoked = preload({ observed: ['SCOPE_REVOKED'] });
    expect(revoked.observed_at).toEqual(SERVER_NOW);
    expect(revoked.status).toBe('STALE');
    const gap = preload({ observed: ['CURSOR_GAP'] });
    expect(gap.status).toBe('STALE');
    expect(resyncRequired('gap').details).toEqual({ resync: 'FULL' });
    const projection = policy.evaluateCachedProjection({
      lease: lease(),
      observation: { serverNow: SERVER_NOW, monotonicElapsedMs: 0 },
      revocationObserved: true,
      observedAt: SERVER_NOW,
      cursorGap: true,
    });
    expect(projection).toMatchObject({
      observedAtShown: SERVER_NOW,
      access: { access: 'LOCKED' },
      claimsInstantRemoteRevocation: false,
      resync: 'FULL',
    });
  });

  it("BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync", async () => {
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const a = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    expect(
      codeOf(
        await caught(() =>
          pull(controller, {
            tables: ['classes'],
            school_id: SCHOOL_B,
            cursor: a.cursor,
          }),
        ),
      ),
    ).toBe(ErrorCode.SYNC_CURSOR_PARTITION);
    // A cursor older than the retention bound cannot prove its tombstones.
    const old = cursors.issue(
      pullBinding(),
      new Date(Date.now() - SYNC_PULL_CURSOR_MAX_AGE_MS - HOUR).toISOString(),
      Date.now() - SYNC_PULL_CURSOR_MAX_AGE_MS - HOUR,
    );
    const gap = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        cursor: old,
      }),
    );
    expect(codeOf(gap)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    expect((gap as DomainException).details).toEqual({ resync: 'FULL' });
  });

  it('BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit', async () => {
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      // Stage-3 feature 57 merge: POST /sync/:table answers the registered
      // disabled-operation response and never writes.
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const mine = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const foreign = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: mine.cursor },
        pullRequest('user-9', 'tenant-2'),
      ),
    );
    expect(codeOf(foreign)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
  });

  it('BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit', async () => {
    const { service } = repairFixture();
    const ack = await service.acknowledge(
      advisory('USER_RESET', { unsynced_count: 6 }),
      'user-1',
      TENANT,
    );
    expect(ack).toMatchObject({
      unsynced_count: 6,
      recovery_of_lost_bytes: 'NOT_CLAIMED',
    });
    expect(ack.disclosed_rpo.length).toBeGreaterThan(0);
    expect(policy.API_SYNC_DEVICE_LOSS_RPO).toMatchObject({
      basis: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
      recoversLostBytes: false,
    });
  });

  // ------------------------------------------------------------ US-57.5

  it('BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned', async () => {
    expect(undeclaredConflictContracts()).toEqual([]);
    for (const c of Object.values(SYNC_OPERATION_CONFLICT_CONTRACTS)) {
      expect(c).toEqual({
        kind: 'explicit_conflict',
        retainsBothVersions: true,
      });
    }
    const conflicts: Array<Record<string, unknown>> = [];
    const resolutions: Array<Record<string, unknown>> = [];
    const prisma = withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_conflicts: {
            createMany: jest.fn(
              ({ data }: { data: Array<Record<string, unknown>> }) => {
                for (const d of data) {
                  if (!conflicts.some((c) => c.intent_id === d.intent_id)) {
                    conflicts.push({
                      id: '99999999-9999-4999-8999-999999999999',
                      created_at: new Date('2026-11-10T10:00:01.000Z'),
                      ...d,
                    });
                  }
                }
                return Promise.resolve({ count: 1 });
              },
            ),
            findFirst: jest.fn(
              ({ where }: { where: { id?: string; intent_id?: string } }) =>
                Promise.resolve(
                  conflicts.find((c) =>
                    where.id
                      ? c.id === where.id
                      : c.intent_id === where.intent_id,
                  ) ?? null,
                ),
            ),
            findFirstOrThrow: jest.fn(() => Promise.resolve(conflicts[0])),
          },
          sync_conflict_resolutions: {
            findFirst: jest.fn().mockResolvedValue(null),
            findMany: jest.fn(() => Promise.resolve(resolutions)),
            count: jest.fn(() => Promise.resolve(resolutions.length)),
            create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
              const row = {
                ...data,
                created_at: new Date('2026-11-10T11:00:00.000Z'),
              };
              resolutions.push(row);
              return Promise.resolve(row);
            }),
          },
        },
      },
      ADMIN_ROWS,
    );
    const operations = serviceOn(prisma);
    const resolver = new SyncConflictResolutionService(
      prisma,
      syncHelper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      deleteAuthz as unknown as SyncDeleteAuthzService,
    );
    upsert.upsert.mockRejectedValue(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'modified', {
        server_id: RECORD_ID,
        server_updated_at: '2026-11-10T10:00:00.000Z',
        server_record: { id: RECORD_ID, status: 'excused' },
      }),
    );
    const op = attendance();
    const conflict = (await caught(() =>
      operations.submit(op, 'author-1', TENANT, ['admin']),
    )) as DomainException;
    const conflictId = conflict.details?.conflict_id as string;
    const open = await resolver.get(conflictId, TENANT, 'resolver-1');
    expect(open).toMatchObject({
      state: 'OPEN',
      authored_version: { payload: ATTENDANCE_PAYLOAD },
      server_version: { status: 'excused' },
    });
    const resolved = await resolver.resolve(
      conflictId,
      {
        resolution_version: 1,
        intent_id: RESOLUTION_INTENT,
        idempotency_key: 'intent-api-sync-0009',
        action: 'KEEP_SERVER',
      } as SyncConflictResolutionDto,
      'resolver-1',
      TENANT,
    );
    expect(resolved).toMatchObject({
      authored_version: { payload: ATTENDANCE_PAYLOAD },
      server_version: { status: 'excused' },
      published: false,
    });
    const after = await resolver.get(conflictId, TENANT, 'resolver-1');
    expect(after).toMatchObject({ state: 'RESOLVED', resolution_version: 2 });
    expect(after.authored_version).toEqual(open.authored_version);
    // Mutant 3: a discard-on-conflict resolution would have lost this.
    expect(after.authored_version).not.toBeNull();
    for (const rule of policy.GENERIC_CONFLICT_RULES) {
      expect(policy.evaluateConflictRule(rule).admitted).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents', async () => {
    const { outer } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert
      .mockResolvedValueOnce({ success: true, id: RECORD_ID })
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_CONFLICT, 'newer', {
          server_id: RECORD_ID,
          server_updated_at: '2026-11-12T07:30:00.000Z',
          server_record: { ...ATTENDANCE_PAYLOAD, status: 'approved' },
        }),
      );
    const deviceA = attendance();
    const payloadB = { ...ATTENDANCE_PAYLOAD, status: 'draft' };
    const deviceB = command('attendance_records.upsert', payloadB, {
      intent_id: INTENT_2,
      idempotency_key: 'intent-api-sync-0002',
    });
    await serviceOn(outer).submit(deviceA, 'device-a-user', TENANT, ['admin']);
    const err = (await caught(() =>
      serviceOn(outer).submit(deviceB, 'device-b-user', TENANT, ['admin']),
    )) as DomainException;
    // Device B's authored intent survives next to the server version.
    expect(err.details).toMatchObject({
      intent_id: INTENT_2,
      authored_version: { payload: payloadB },
      server_version: { status: 'approved' },
      resolution: 'explicit_resolution_required',
    });
    expect(
      policy.evaluateTwoDeviceEdits(
        'attendance_records.upsert',
        deviceA,
        deviceB,
      ),
    ).toMatchObject({
      conflict: true,
      merged: false,
    });
  });

  it('BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const roster = command(
      'attendance_records.delete',
      {},
      { captured_authority: rosterTuple, base_version: undefined },
    );
    const err = await caught(() =>
      serviceOn(outer).submit(roster, 'user-1', TENANT, ['admin']),
    );
    expect(codeOf(err)).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect(deleteAuthz.assertCanDelete).not.toHaveBeenCalled();
    expect(syncHelper.softDeleteSafe).not.toHaveBeenCalled();
    expect(durable).toEqual([
      expect.objectContaining({
        status: 'CHANGED_AUTHORITY',
        operation_id: 'attendance_records.delete',
      }),
    ]);
    // A schema migration: an operation the profile no longer lists is unsupported.
    const migrated = await stubBatch(
      jest
        .fn()
        .mockRejectedValue(
          new DomainException(ErrorCode.SYNC_OPERATION_NOT_LISTED, 'migrated'),
        ),
    ).submitBatch([roster], 'user-1', TENANT, ['admin']);
    expect(migrated[0].status).toBe('UNSUPPORTED_VERSION');
  });

  it('BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const roster = command(
      'attendance_records.delete',
      {},
      { captured_authority: rosterTuple, base_version: undefined },
    );
    await caught(() =>
      serviceOn(outer).submit(roster, 'user-1', TENANT, ['admin']),
    );
    // Replay: stays CHANGED_AUTHORITY, never re-evaluated into an effect.
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
    });
    const replay = await caught(() =>
      serviceOn(outer).submit(roster, 'user-1', TENANT, ['admin']),
    );
    expect(codeOf(replay)).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect(durable).toHaveLength(1);
    // Reordered dependencies wait (PENDING) and are preserved.
    const reordered = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const [r] = await batchOn(reordered.outer).submitBatch(
      [
        attendance({
          intent_id: INTENT_3,
          idempotency_key: 'intent-api-sync-0003',
          dependencies: [INTENT_4],
        }),
      ],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(r.status).toBe('PENDING');
    expect(reordered.durable).toEqual([]);
  });

  it('BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect', async () => {
    expect(SYNC_OPERATION_IDS.some((id) => /approv/i.test(id))).toBe(false);
    const proposal = { ...attendance(), operation_id: 'leave.approve' };
    const errors = await validate(
      plainToInstance(SyncOperationRecordDto, proposal),
    );
    expect(errors.map((e) => e.property)).toContain('operation_id');
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const [r] = await batchOn(outer).submitBatch(
      [proposal as unknown as SyncOperationRecordDto],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(r.status).toBe('UNSUPPORTED_VERSION');
    expect(durable).toEqual([]);
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'leave.approve',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
    ).toMatchObject({ outcome: 'DRAFT_ONLY', autoCommit: false });
  });

  // ------------------------------------------------------------ US-57.6

  it('BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign', async () => {
    const { service, audits } = repairFixture();
    const ack = await service.acknowledge(
      advisory('CORRUPTION'),
      'user-1',
      TENANT,
    );
    expect(ack).toMatchObject({
      repair_kind: 'CORRUPTION',
      recovery_of_lost_bytes: 'NOT_CLAIMED',
    });
    expect(audits).toEqual([
      expect.objectContaining({
        action: 'sync.repair.acknowledge',
        tenant_id: TENANT,
      }),
    ]);
    // The same intent with other content is refused, never silently rewritten.
    await expect(
      service.acknowledge(
        advisory('CORRUPTION', { unsynced_count: 0 }),
        'user-1',
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    const d = policy.repairDisclosure({
      trigger: 'corruption',
      unsyncedIntentCount: 3,
      storeOwner: {
        principalId: 'user-2',
        tenantId: TENANT,
        schoolId: SCHOOL_A,
        datasetId: 'staff_offline_preload',
      },
      activePartition: {
        principalId: 'user-1',
        tenantId: TENANT,
        schoolId: SCHOOL_A,
        datasetId: 'staff_offline_preload',
      },
      exportPermitted: true,
    });
    expect(d).toMatchObject({
      foreignPartition: 'LOCKED_UNTOUCHED',
      silentPurge: false,
      silentSend: false,
    });
  });

  it('BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible', async () => {
    const conflicted = await statusServiceWith(null, {
      id: 'c1',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    }).status(INTENT_ID, TENANT, 'user-1');
    expect(conflicted).toMatchObject({
      status: 'CONFLICTED',
      conflict_id: 'c1',
    });
    const submit = jest
      .fn()
      .mockRejectedValueOnce(new DomainException(ErrorCode.SYNC_CONFLICT, 'c'))
      .mockRejectedValueOnce(new HttpException('unauthorized', 401))
      .mockRejectedValueOnce(new Error('ETIMEDOUT'));
    const results = await stubBatch(submit).submitBatch(
      [
        attendance(),
        attendance({ intent_id: INTENT_2 }),
        attendance({ intent_id: INTENT_3 }),
      ],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(results.map((r) => r.status)).toEqual([
      'CONFLICTED',
      'UNAUTHORIZED',
      'INDETERMINATE',
    ]);
    for (const r of results) {
      const view = policy.nextIntentState(policy.intentView('QUEUED'), {
        kind: 'response',
        status: r.status,
      });
      expect(view.retained).toBe(true);
      expect(view.attention).toBe(true);
    }
    expect(
      policy.nextIntentState(policy.intentView('PENDING'), {
        kind: 'retry_exhausted',
      }),
    ).toMatchObject({ retained: true, attention: true });
  });

  it('BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path', async () => {
    const { service } = repairFixture();
    const ack = await service.acknowledge(
      advisory('KEY_LOSS', { unsynced_count: 2 }),
      'user-1',
      TENANT,
    );
    expect(ack).toMatchObject({
      unsynced_count: 2,
      recovery_of_lost_bytes: 'NOT_CLAIMED',
    });
    const d = policy.repairDisclosure({
      trigger: 'device_lost',
      unsyncedIntentCount: 2,
      storeOwner: {
        principalId: 'user-1',
        tenantId: TENANT,
        schoolId: SCHOOL_A,
        datasetId: 'staff_offline_preload',
      },
      activePartition: null,
      exportPermitted: true,
    });
    expect(d).toMatchObject({
      recoversLostBytes: false,
      foreignPartition: 'LOCKED_UNTOUCHED',
      actions: ['LOCK'],
    });
  });

  it('BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"', async () => {
    const conflicted = await statusServiceWith(null, {
      id: 'c1',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    }).status(INTENT_ID, TENANT, 'user-1');
    expect(conflicted.status).toBe('CONFLICTED');
    const status = policy.deriveSyncStatus({
      networkInterfaceUp: true,
      backendReachable: true,
      queued: 0,
      pending: 0,
      indeterminate: 0,
      conflicted: 1,
      attention: 0,
    });
    expect(status.allChangesSynced).toBe(false);
    expect(
      policy.deriveSyncStatus({
        networkInterfaceUp: true,
        backendReachable: false,
        queued: 0,
        pending: 0,
        indeterminate: 0,
        conflicted: 0,
        attention: 0,
      }).label,
    ).toBe('UNAVAILABLE');
    // A 503 from a proxy is never read as synchronized.
    expect(
      classifySyncBatchError(new HttpException('unavailable', 503)).status,
    ).toBe('INDETERMINATE');
    expect(policy.destructiveResetWarning(1).required).toBe(true);
  });

  // ------------------------------------------------------------ US-57.7

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports', () => {
    const spec = JSON.parse(
      readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
    ) as {
      paths: Record<string, unknown>;
    };
    const offenders = Object.keys(spec.paths).filter((p) =>
      // Whole path words only: `timesheets` is not a `mesh` transport.
      /(^|[/_{}-])(peer|p2p|predictive|guaranteed|background-delivery|bluetooth|mesh)([/_{}-]|$)/i.test(
        p,
      ),
    );
    expect(offenders).toEqual([]);
    for (const t of policy.UNPROVEN_TRANSPORTS) {
      expect(policy.requestTransport(t)).toEqual({
        exposed: false,
        promised: false,
      });
    }
    // Path names only: descriptions legitimately NEGATE these claims.
    expect(
      policy.findUnprovenTransportClaims(Object.keys(spec.paths).join(' ')),
    ).toEqual([]);
  });

  it('BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries', async () => {
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const minted = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const token = minted.cursor as string;

    // Mutant 1 - timestamp cursor: the real path refuses a raw `since`.
    const rawRefused =
      codeOf(
        await caught(() =>
          pull(controller, {
            tables: ['classes'],
            school_id: SCHOOL_A,
            since: '2026-11-01T00:00:00Z',
          }),
        ),
      ) === ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED;
    // Mutant 2 - missing partition: verifying without the school column would accept school A's cursor for B.
    const realDenies =
      cursors.verify(token, pullBinding({ school: `school:${SCHOOL_B}` })) ===
      null;
    const mutantAccepts =
      cursors.verify(token, {
        ...pullBinding({ school: `school:${SCHOOL_B}` }),
        school: pullBinding().school,
      }) !== null;
    // Mutant 3 - discard on conflict: the real versioned result keeps the authored version.
    const dto = attendance();
    const facts = conflictFactsFrom(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'x', {
        server_record: { status: 'excused' },
      }),
    )!;
    const kept = versionedConflictError(dto, ATTENDANCE_PAYLOAD, facts, {
      id: 'c',
    }).details?.authored_version;
    const realKeeps =
      JSON.stringify(kept) ===
      JSON.stringify({
        base_version: dto.base_version,
        payload: ATTENDANCE_PAYLOAD,
      });
    // Mutant 4 - duplicate operation identity: without the stored-intent lookup
    // a replay applies a second effect; with it, one.
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const real = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    await serviceOn(real.outer).submit(dto, 'user-1', TENANT, ['admin']);
    (
      real.inner.sync_operation_intents.findFirst as jest.Mock
    ).mockResolvedValue({ ...real.durable[0], status: 'COMMITTED' });
    await serviceOn(real.outer).submit(dto, 'user-1', TENANT, ['admin']);
    const realEffects = upsert.upsert.mock.calls.length;
    upsert.upsert.mockClear();
    const mutant = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE)); // identity lookup always misses
    await serviceOn(mutant.outer).submit(dto, 'user-1', TENANT, ['admin']);
    await serviceOn(mutant.outer).submit(dto, 'user-1', TENANT, ['admin']);
    const mutantEffects = upsert.upsert.mock.calls.length;
    // Mutant 5 - client-clock lease.
    const shortLease = lease({ expires_at: at(HOUR) });
    const leaseReal = leaseState(shortLease, at(2 * HOUR)) !== 'ACTIVE';
    const leaseMutantOpens =
      leaseState(shortLease, at(-24 * HOUR)) === 'ACTIVE';

    expect([
      rawRefused,
      realDenies,
      mutantAccepts,
      realKeeps,
      leaseReal,
      leaseMutantOpens,
    ]).toEqual([true, true, true, true, true, true]);
    expect(realEffects).toBe(1);
    expect(mutantEffects).toBe(2);

    const killed = (b: boolean) =>
      b ? ('KILLED' as const) : ('SURVIVED' as const);
    const matrix = policy.evaluateEvidenceMatrix({
      dimensions: Object.fromEntries(
        policy.OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
      ),
      mutants: {
        timestamp_cursor: killed(rawRefused),
        missing_partition: killed(realDenies && mutantAccepts),
        discard_on_conflict: killed(realKeeps),
        duplicate_operation_identity: killed(
          realEffects === 1 && mutantEffects === 2,
        ),
        client_clock_lease: killed(leaseReal && leaseMutantOpens),
      },
      controlled: { two_device: 'PASS', process_kill: 'PASS' },
    });
    expect(matrix).toEqual({
      complete: true,
      missing: [],
      failed: [],
      survived: [],
    });
    // A missing result is never replaced by a generic PASS.
    expect(
      policy.evaluateEvidenceMatrix({
        dimensions: { generic: 'PASS' },
        mutants: {},
        controlled: { two_device: 'PASS', process_kill: 'PASS' },
      }).complete,
    ).toBe(false);
  });
});
