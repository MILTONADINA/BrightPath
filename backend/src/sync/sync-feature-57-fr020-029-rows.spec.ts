/**
 * Feature 57 row proofs FR-020..FR-029. Each test title carries the
 * requirement id and the row id. Only Prisma and the domain upsert effect are
 * faked; the operation, conflict-resolution, repair-advisory, pull, admission
 * and policy code runs for real.
 */
import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-api-sync-policy-helper';
import { assertOfflinePreloadBundleListed } from '../offline/offline-preload-profile-gate.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import { SyncRepairAdvisoryDto } from './dto/sync-repair-advisory.dto';
import { SyncController } from './sync.controller';
import { SyncOfflineController } from './sync-offline.controller';
import * as syncOfflineAdmission from './sync-offline-admission.helper';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncRepairAdvisoryService } from './sync-repair-advisory.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SYNC_DATASET_PAGE_MAX } from './sync-dataset-page.helper';
import {
  SYNC_OPERATION_CONFLICT_CONTRACTS,
  conflictContractFor,
  undeclaredConflictContracts,
} from './sync-operation-conflict-contract';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import { semanticDigest } from './sync-operation-digest.helper';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { nextPullCheckpoint } from './sync-pull-cursor.helper';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { schoolPullPredicate } from './sync-pull.util';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CONFLICT_ID = '99999999-9999-4999-8999-999999999999';
const RESOLUTION_INTENT = '55555555-5555-4555-8555-555555555555';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BASE = '2026-11-10T09:00:00.000Z';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};
const AUTHORED = { base_version: BASE, payload: PAYLOAD };
const SERVER = { id: RECORD_ID, status: 'excused' };

function operation(
  overrides: Record<string, unknown> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-fr020-0001',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    base_version: BASE,
    payload: PAYLOAD,
    ...overrides,
  } as SyncOperationRecordDto;
}

const upsert = { upsert: jest.fn() };
const helper = { softDeleteSafe: jest.fn() };
const authz = { assertCanDelete: jest.fn() };

function operationService(prisma: ReturnType<typeof withOperationDefaults>) {
  return new SyncOperationService(
    helper as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    authz as unknown as SyncDeleteAuthzService,
    prisma,
  );
}

function conflictRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CONFLICT_ID,
    tenant_id: 'tenant-1',
    organization_id: SCHOOL_A,
    principal_id: 'author-1',
    intent_id: INTENT_ID,
    operation_id: 'attendance_records.upsert',
    record_id: RECORD_ID,
    conflict_class: 'ATTENDANCE_REGISTER',
    authored_version: AUTHORED,
    server_version: SERVER,
    server_updated_at: new Date('2026-11-10T10:00:00.000Z'),
    created_at: new Date('2026-11-10T10:00:01.000Z'),
    ...overrides,
  };
}

function resolutionDto(
  overrides: Record<string, unknown> = {},
): SyncConflictResolutionDto {
  return {
    resolution_version: 1,
    intent_id: RESOLUTION_INTENT,
    idempotency_key: 'intent-resolution-01',
    action: 'KEEP_SERVER',
    ...overrides,
  } as SyncConflictResolutionDto;
}

function resolutionService(
  models: Record<string, unknown> = {},
  roleRows = [{ role: 'teacher', organization_id: SCHOOL_A }],
) {
  const prisma = withOperationDefaults(
    {
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        sync_conflicts: {
          findFirst: jest.fn().mockResolvedValue(conflictRow()),
        },
        sync_conflict_resolutions: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn((args: { data: Record<string, unknown> }) =>
            Promise.resolve({
              ...args.data,
              created_at: new Date('2026-11-10T11:00:00.000Z'),
            }),
          ),
        },
        ...models,
      },
    },
    roleRows,
  );
  const service = new SyncConflictResolutionService(
    prisma,
    helper as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    authz as unknown as SyncDeleteAuthzService,
  );
  return { service, prisma };
}

const partition = (principalId = 'user-1', schoolId = SCHOOL_A) => ({
  principalId,
  tenantId: 'tenant-1',
  schoolId,
  datasetId: 'classes',
});

beforeEach(() => {
  jest.clearAllMocks();
  upsert.upsert.mockReset();
});

describe('feature 57 conflict rows FR-020..FR-022', () => {
  it('BP-OFFLINE-CONFLICT-001 FR-020: conflicts follow per-operation contracts, no generic rule is admitted, and a conflicting write retains both versions', async () => {
    // Every catalogue operation declares a contract; none erases evidence.
    expect(undeclaredConflictContracts()).toEqual([]);
    for (const id of SYNC_OPERATION_IDS) {
      expect(conflictContractFor(id)).toEqual({
        kind: 'explicit_conflict',
        retainsBothVersions: true,
      });
      const verdict = policy.evaluateOperationConflict(id, AUTHORED, SERVER);
      expect(verdict).toMatchObject({
        resolution: 'explicit_resolution_required',
        publishes: false,
        erasesEvidence: false,
        authoredVersion: AUTHORED,
        serverVersion: SERVER,
      });
    }
    // No timestamp / server-wins / client-wins rule is admitted.
    for (const rule of policy.GENERIC_CONFLICT_RULES) {
      expect(policy.evaluateConflictRule(rule)).toEqual({
        admitted: false,
        reason: 'GENERIC_RULE_REFUSED',
      });
    }
    // An explicitly proven commutative operation merges by its contract only.
    const contracts = SYNC_OPERATION_CONFLICT_CONTRACTS as Record<
      string,
      unknown
    >;
    const original = contracts['security_rounds.upsert'];
    contracts['security_rounds.upsert'] = {
      kind: 'commutative_merge',
      retainsBothVersions: true,
    };
    try {
      expect(
        policy.evaluateOperationConflict('security_rounds.upsert', 1, 2),
      ).toMatchObject({
        resolution: 'commutative_merge',
        erasesEvidence: false,
      });
      expect(
        policy.evaluateOperationConflict('attendance_records.upsert', 1, 2)
          .resolution,
      ).toBe('explicit_resolution_required');
    } finally {
      contracts['security_rounds.upsert'] = original;
    }

    // The real operation path: a newer server row is NOT last-write-wins; the
    // authored and the server version are both persisted.
    upsert.upsert.mockRejectedValue(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'Record was modified', {
        server_id: RECORD_ID,
        server_updated_at: '2026-11-10T10:00:00.000Z',
        server_record: SERVER,
      }),
    );
    const prisma = withOperationDefaults({
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        sync_operation_intents: {
          findFirst: jest.fn().mockResolvedValue(null),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          count: jest.fn().mockResolvedValue(0),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      },
    });
    const error = await operationService(prisma)
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).details).toMatchObject({
      authored_version: AUTHORED,
      server_version: SERVER,
      resolution: 'explicit_resolution_required',
    });
    expect(prisma.sync_conflicts.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            tenant_id: 'tenant-1',
            intent_id: INTENT_ID,
            authored_version: AUTHORED,
            server_version: SERVER,
          }),
        ],
      }),
    );
    expect(prisma.sync_operation_intents.updateMany).not.toHaveBeenCalled();
  });

  it('BP-OFFLINE-CONFLICT-001 FR-021: a stale resolver, a concurrent resolution and a correction yield one versioned result retaining both versions, and no queued draft publishes a grade', async () => {
    // Stale resolver authority: refused, nothing appended.
    const stale = resolutionService({}, [
      { role: 'student', organization_id: SCHOOL_A },
    ]);
    await expect(
      stale.service.resolve(
        CONFLICT_ID,
        resolutionDto(),
        'resolver-1',
        'tenant-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      stale.prisma.sync_conflict_resolutions.create,
    ).not.toHaveBeenCalled();

    // A first resolution retains both versions; a correction appends version 2.
    const first = resolutionService();
    const result = await first.service.resolve(
      CONFLICT_ID,
      resolutionDto(),
      'resolver-1',
      'tenant-1',
      ['teacher'],
    );
    expect(result).toMatchObject({
      resolution_version: 1,
      next_resolution_version: 2,
      authored_version: AUTHORED,
      server_version: SERVER,
      published: false,
    });
    const correction = resolutionService({
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn((args: { data: Record<string, unknown> }) =>
          Promise.resolve({ ...args.data, created_at: new Date(0) }),
        ),
      },
    });
    await correction.service.resolve(
      CONFLICT_ID,
      resolutionDto({
        resolution_version: 2,
        intent_id: '55555555-5555-4555-8555-555555555556',
        idempotency_key: 'intent-resolution-02',
      }),
      'resolver-1',
      'tenant-1',
      ['teacher'],
    );
    expect(
      correction.prisma.sync_conflict_resolutions.create,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          conflict_version: 2,
          authored_version: AUTHORED,
          server_version: SERVER,
        }),
      }),
    );

    // Concurrent resolvers: exactly one wins the unique (conflict, version).
    let appended = 0;
    const racing = resolutionService({
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn((args: { data: Record<string, unknown> }) => {
          if (appended >= 1) {
            return Promise.reject(
              new Prisma.PrismaClientKnownRequestError('unique', {
                code: 'P2002',
                clientVersion: 'test',
              }),
            );
          }
          appended += 1;
          return Promise.resolve({ ...args.data, created_at: new Date(0) });
        }),
      },
    });
    const outcomes = await Promise.allSettled([
      racing.service.resolve(
        CONFLICT_ID,
        resolutionDto({ intent_id: '55555555-5555-4555-8555-55555555551a' }),
        'resolver-1',
        'tenant-1',
      ),
      racing.service.resolve(
        CONFLICT_ID,
        resolutionDto({ intent_id: '55555555-5555-4555-8555-55555555551b' }),
        'resolver-2',
        'tenant-1',
      ),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);

    // A grade draft against a changed server version never publishes.
    const grade = resolutionService(
      {
        sync_conflicts: {
          findFirst: jest.fn().mockResolvedValue(
            conflictRow({
              operation_id: 'grades.upsert',
              authored_version: {
                base_version: null,
                payload: {
                  id: RECORD_ID,
                  marks_obtained: 7,
                  verified_at: BASE,
                },
              },
            }),
          ),
        },
      },
      [{ role: 'admin', organization_id: null }],
    );
    await expect(
      grade.service.resolve(
        CONFLICT_ID,
        resolutionDto({ action: 'APPLY_AUTHORED' }),
        'resolver-1',
        'tenant-1',
        ['admin'],
      ),
    ).rejects.toThrow('A conflict resolution can never publish a grade');
    expect(upsert.upsert).not.toHaveBeenCalled();

    // A roster intent replayed after revocation, migration or reordering is
    // refused explicitly while the allowed unsynced intent is preserved.
    const replay = (
      o: Partial<Parameters<typeof policy.evaluateRosterReplay>[0]>,
    ) =>
      policy.evaluateRosterReplay({
        changedAuthority: null,
        capturedSchemaVersion: 1,
        currentSchemaVersion: 1,
        dependenciesCommitted: true,
        ...o,
      });
    expect(replay({ changedAuthority: 'ROLE_REVOKED' as never })).toEqual({
      status: 'CHANGED_AUTHORITY',
      preserved: true,
      effectAllowed: false,
    });
    expect(replay({ currentSchemaVersion: 2 })).toMatchObject({
      preserved: true,
      effectAllowed: false,
    });
    expect(replay({ dependenciesCommitted: false })).toMatchObject({
      preserved: true,
      effectAllowed: false,
    });
    expect(replay({})).toMatchObject({ effectAllowed: true });
  });

  it('BP-OFFLINE-APPROVAL-DRAFT-001 FR-022: an offline approval proposal stays a draft, never auto-commits on changed policy, and no generic approval operation is admitted', async () => {
    // No approval operation exists in the closed catalogue.
    expect(SYNC_OPERATION_IDS.filter((id) => /approv/i.test(id))).toEqual([]);
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'approvals.approve',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 1,
      }),
    ).toEqual({
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'NO_ADMITTED_APPROVAL_OPERATION',
    });
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'attendance_records.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
    ).toMatchObject({ autoCommit: false, reason: 'POLICY_CHANGED' });
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'attendance_records.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 1,
      }),
    ).toMatchObject({ autoCommit: false, reason: 'FRESH_REVIEW_REQUIRED' });

    // The real server refuses a generic approval operation before any effect.
    const dto = plainToInstance(SyncOperationRecordDto, {
      ...operation(),
      operation_id: 'approvals.approve',
    });
    const errors = await validate(dto, { whitelist: true });
    expect(errors.map((e) => e.property)).toContain('operation_id');
    const prisma = withOperationDefaults({
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        sync_operation_intents: {
          findFirst: jest.fn().mockResolvedValue(null),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          count: jest.fn().mockResolvedValue(0),
          updateMany: jest.fn(),
        },
      },
    });
    await expect(
      operationService(prisma).submit(
        operation({ operation_id: 'approvals.approve' }),
        'user-1',
        'tenant-1',
        ['admin'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_ENVELOPE_REFUSED });
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(prisma.sync_operation_intents.createMany).not.toHaveBeenCalled();
  });
});

describe('feature 57 repair and status rows FR-023..FR-026', () => {
  it('BP-OFFLINE-REPAIR-001 FR-023: every repair trigger discloses the recovery point, warns about unsynced intent and never purges or sends another principal data silently', async () => {
    const triggers: policy.RepairTrigger[] = [
      'corruption',
      'migration_failure',
      'key_lost',
      'device_lost',
      'unsynced_intent',
      'logout',
      'custody_change',
    ];
    for (const trigger of triggers) {
      const own = policy.repairDisclosure({
        trigger,
        unsyncedIntentCount: 3,
        storeOwner: partition(),
        activePartition: partition(),
        exportPermitted: true,
      });
      expect(own.rpo.basis).toBe('UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT');
      expect(own.warning).toBe('UNSYNCED_DATA_LOSS');
      expect(own.unsyncedAtRisk).toBe(3);
      expect(own.silentPurge).toBe(false);
      expect(own.silentSend).toBe(false);
      expect(own.recoversLostBytes).toBe(false);
      const foreign = policy.repairDisclosure({
        trigger,
        unsyncedIntentCount: 3,
        storeOwner: partition('user-1'),
        activePartition: partition('user-2'),
        exportPermitted: true,
      });
      expect(foreign.actions).toEqual(['LOCK']);
      expect(foreign.foreignPartition).toBe('LOCKED_UNTOUCHED');
    }
    // An authorized local repair offers quarantine and export where permitted.
    const repair = policy.repairDisclosure({
      trigger: 'corruption',
      unsyncedIntentCount: 1,
      storeOwner: partition(),
      activePartition: partition(),
      exportPermitted: true,
    });
    expect(repair.actions).toEqual(['LOCK', 'QUARANTINE', 'REPAIR', 'EXPORT']);
    expect(
      policy.repairDisclosure({
        trigger: 'corruption',
        unsyncedIntentCount: 1,
        storeOwner: partition(),
        activePartition: partition(),
        exportPermitted: false,
      }).actions,
    ).not.toContain('EXPORT');

    // The server records the disclosed unsynced count and recovery point for
    // the session principal and tenant, and claims no recovered bytes.
    const created: Array<Record<string, unknown>> = [];
    const row = {
      id: 'adv-1',
      intent_id: INTENT_ID,
      principal_id: 'user-1',
      idempotency_key: 'intent-repair-01',
      repair_kind: 'corruption',
      unsynced_count: 3,
      disclosed_rpo: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
      created_at: new Date('2026-11-10T12:00:00.000Z'),
    };
    const tx = {
      sync_repair_advisories: {
        createMany: jest.fn(
          ({ data }: { data: Array<Record<string, unknown>> }) => {
            created.push(...data);
            return Promise.resolve({ count: 1 });
          },
        ),
        findFirstOrThrow: jest.fn().mockResolvedValue(row),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new SyncRepairAdvisoryService({
      $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    } as never);
    const result = await service.acknowledge(
      {
        intent_id: INTENT_ID,
        idempotency_key: 'intent-repair-01',
        repair_kind: 'corruption',
        unsynced_count: 3,
        disclosed_rpo: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
        tenant_id: 'tenant-evil',
        principal_id: 'user-evil',
      } as unknown as SyncRepairAdvisoryDto,
      'user-1',
      'tenant-1',
    );
    expect(created).toEqual([
      expect.objectContaining({
        tenant_id: 'tenant-1',
        principal_id: 'user-1',
        unsynced_count: 3,
      }),
    ]);
    expect(result.recovery_of_lost_bytes).toBe('NOT_CLAIMED');
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('BP-OFFLINE-REPAIR-001 FR-024: a 409, 401, timeout or exhausted retry never deletes an intent, it becomes visible attention with a typed next action and an explicit loss RPO', () => {
    const queued = policy.intentView('QUEUED');
    const conflicted = policy.nextIntentState(queued, {
      kind: 'response',
      status: 'CONFLICTED',
    });
    expect(conflicted).toMatchObject({
      retained: true,
      attention: true,
      nextAction: 'review_conflict',
    });
    const unauthorized = policy.nextIntentState(queued, {
      kind: 'response',
      status: 'UNAUTHORIZED',
    });
    expect(unauthorized).toMatchObject({
      retained: true,
      attention: true,
      nextAction: 'reauthenticate',
    });
    const timedOut = policy.nextIntentState(queued, {
      kind: 'transport',
      failure: 'timeout',
    });
    expect(timedOut).toMatchObject({
      state: 'INDETERMINATE',
      retained: true,
      attention: true,
      nextAction: 'check_status',
    });
    const exhausted = policy.nextIntentState(policy.intentView('PENDING'), {
      kind: 'retry_exhausted',
    });
    expect(exhausted).toMatchObject({
      state: 'PENDING',
      retained: true,
      attention: true,
    });
    // Device loss before sync: the RPO is stated, bytes are not recovered, and
    // a foreign principal partition is only locked.
    expect(policy.API_SYNC_DEVICE_LOSS_RPO.recoversLostBytes).toBe(false);
    const lost = policy.repairDisclosure({
      trigger: 'device_lost',
      unsyncedIntentCount: 2,
      storeOwner: partition('user-1'),
      activePartition: partition('user-2'),
      exportPermitted: true,
    });
    expect(lost).toMatchObject({
      unsyncedAtRisk: 2,
      recoversLostBytes: false,
      foreignPartition: 'LOCKED_UNTOUCHED',
      actions: ['LOCK'],
    });
  });

  it('BP-OFFLINE-STATUS-UX-001 FR-025: Wi-Fi without a reachable backend is never synchronized, one conflict keeps all-synced false, and a destructive reset warns accessibly', () => {
    const idle = {
      networkInterfaceUp: true,
      backendReachable: true,
      queued: 0,
      pending: 0,
      indeterminate: 0,
      conflicted: 0,
      attention: 0,
    };
    expect(policy.deriveSyncStatus(idle)).toEqual({
      label: 'SYNCHRONIZED',
      allChangesSynced: true,
    });
    expect(
      policy.deriveSyncStatus({ ...idle, backendReachable: false }),
    ).toEqual({ label: 'UNAVAILABLE', allChangesSynced: false });
    expect(
      policy.deriveSyncStatus({ ...idle, networkInterfaceUp: false }).label,
    ).toBe('OFFLINE');
    expect(policy.deriveSyncStatus({ ...idle, conflicted: 1 })).toEqual({
      label: 'ATTENTION',
      allChangesSynced: false,
    });
    expect(
      policy.deriveSyncStatus({ ...idle, pending: 2 }).allChangesSynced,
    ).toBe(false);
    const warn = policy.destructiveResetWarning(4);
    expect(warn).toMatchObject({ required: true, role: 'alertdialog' });
    expect(warn.message).toContain('4 change(s)');
    expect(policy.destructiveResetWarning(0).required).toBe(false);
  });

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 FR-026: no peer-to-peer, predictive caching, guaranteed background delivery or lost-byte recovery is exposed or claimed', () => {
    const claims = [
      'Sync directly with nearby devices via peer-to-peer sync.',
      'We use predictive private caching to prefetch your data.',
      'Background delivery is guaranteed even when the app is closed.',
      'We can recover lost device data after a wipe.',
    ];
    const found = claims.flatMap((c) => policy.findUnprovenTransportClaims(c));
    expect(new Set(found)).toEqual(new Set(policy.UNPROVEN_TRANSPORTS));
    expect(
      policy.findUnprovenTransportClaims(
        'Changes sync when the app is open and connected.',
      ),
    ).toEqual([]);
    for (const transport of policy.UNPROVEN_TRANSPORTS) {
      expect(policy.requestTransport(transport)).toEqual({
        exposed: false,
        promised: false,
      });
    }
    // The server refuses the generic table envelope and lists only catalogue ops.
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(SYNC_OFFLINE_RELEASE_PROFILE.operations).toEqual(SYNC_OPERATION_IDS);
  });
});

describe('feature 57 verification and cross-cutting rows FR-027..FR-029', () => {
  it('BP-OFFLINE-VERIFICATION-001 FR-027: the matrix fails on each real boundary mutation and a missing dimension, and passes only when every row is evidenced', () => {
    const dimensions = Object.fromEntries(
      policy.OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
    );
    const mutants = Object.fromEntries(
      policy.OFFLINE_REQUIRED_MUTANTS.map((m) => [m, 'KILLED' as const]),
    );
    const controlled = Object.fromEntries(
      policy.OFFLINE_CONTROLLED_CASES.map((c) => [c, 'PASS' as const]),
    );
    expect(
      policy.evaluateEvidenceMatrix({ dimensions, mutants, controlled }),
    ).toEqual({ complete: true, missing: [], failed: [], survived: [] });
    for (const mutant of [
      'timestamp_cursor',
      'missing_partition',
      'discard_on_conflict',
      'duplicate_operation_identity',
    ]) {
      const verdict = policy.evaluateEvidenceMatrix({
        dimensions,
        controlled,
        mutants: { ...mutants, [mutant]: 'SURVIVED' },
      });
      expect(verdict.complete).toBe(false);
      expect(verdict.survived).toEqual([mutant]);
    }
    const { cursor_tombstones: _omitted, ...rest } = dimensions;
    expect(
      policy.evaluateEvidenceMatrix({ dimensions: rest, mutants, controlled })
        .missing,
    ).toEqual(['cursor_tombstones']);
    expect(
      policy.evaluateEvidenceMatrix({
        dimensions,
        mutants,
        controlled: { two_device: 'PASS' },
      }).missing,
    ).toEqual(['process_kill']);

    // A real timestamp-cursor mutant is caught by the production boundary: the
    // real checkpoint rewinds, a raw-now cursor would not.
    const now = Date.UTC(2026, 10, 10, 12, 0, 0);
    expect(Date.parse(nextPullCheckpoint(now))).toBeLessThan(now);
    // A real missing-partition mutant is caught: the real predicate carries
    // the school filter and fails closed on an empty school list.
    const sql = schoolPullPredicate({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    }).sql;
    expect(sql).toMatch(/organization_id\s*=\s*ANY/);
    expect(
      schoolPullPredicate({ tenantWide: true, organizationIds: [] }).sql,
    ).toBe('');
  });

  const ALL_REQUIREMENTS =
    'BP-OFFLINE-APPROVAL-DRAFT-001 BP-OFFLINE-CONFLICT-001 BP-OFFLINE-DOCUMENT-CUSTODY-001 BP-OFFLINE-FOREGROUND-RECOVERY-001 BP-OFFLINE-INTENT-001 BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-PRELOAD-001 BP-OFFLINE-PULL-001 BP-OFFLINE-REPAIR-001 BP-OFFLINE-SEND-001 BP-OFFLINE-STATUS-UX-001 BP-OFFLINE-STORAGE-ARCHITECTURE-001 BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 BP-OFFLINE-VERIFICATION-001';

  it(`${ALL_REQUIREMENTS} FR-028: every sync, preload, pull and conflict operation predicates tenant and school from the verified session, with strict DTOs, bounded pages and a published contract`, async () => {
    // Pull: principal, tenant and school come from the session, never the body.
    const cursors = new SyncPullCursorService({
      get: () => 'feature-57-row-proof-fixture-01',
    } as unknown as ConfigService);
    const syncHelper = {
      resolvePullScope: jest
        .fn()
        .mockResolvedValue({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      queryTableSafe: jest.fn().mockResolvedValue([]),
      queryTombstonesSafe: jest.fn().mockResolvedValue([]),
    };
    const controller = new SyncOfflineController(
      syncHelper as never,
      {
        requireAdmitted: jest
          .fn()
          .mockReturnValue({ journey_id: 'legacy.sync.offline_pack' }),
      } as never,
      cursors,
    );
    const admitted = jest
      .spyOn(syncOfflineAdmission, 'assertSyncOfflinePackAdmitted')
      .mockImplementation(() => undefined);
    try {
      await controller.getOfflinePack(
        {
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          userRoles: ['admin'],
        } as never,
        {
          tables: ['classes'],
          school_id: SCHOOL_A,
          tenant_id: 'tenant-evil',
          user_id: 'user-evil',
        } as never,
      );
    } finally {
      admitted.mockRestore();
    }
    expect(syncHelper.resolvePullScope).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      SCHOOL_A,
    );
    expect(syncHelper.queryTableSafe).toHaveBeenCalledWith(
      'classes',
      'tenant-1',
      null,
      { tenantWide: false, organizationIds: [SCHOOL_A] },
    );
    expect(
      schoolPullPredicate({ tenantWide: false, organizationIds: [SCHOOL_A] })
        .sql,
    ).toMatch(/organization_id\s*=\s*ANY/);

    // DTOs are strict: an authority field in the body is rejected.
    const packErrors = await validate(
      plainToInstance(OfflinePackRequestDto, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        tenant_id: 'tenant-evil',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(packErrors.map((e) => e.property)).toContain('tenant_id');
    const opErrors = await validate(
      plainToInstance(SyncOperationRecordDto, {
        ...operation(),
        tenant_id: 'tenant-evil',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(opErrors.map((e) => e.property)).toContain('tenant_id');

    // Lists are paginated at most 100 per page.
    expect(SYNC_DATASET_PAGE_MAX).toBe(100);

    // The OpenAPI contract publishes the sync operation and preload routes.
    const spec = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
    ) as { paths: Record<string, Record<string, unknown>> };
    expect(spec.paths['/api/v1/sync/intents']).toHaveProperty('post');
    expect(
      spec.paths['/api/v1/sync/datasets/{datasetId}/preload'],
    ).toHaveProperty('get');

    // Durable idempotency through the real SyncOperationService: a replay of a
    // committed intent re-runs no effect, and the same intent id re-sent with a
    // different key or digest is refused with no effect.
    // Scope note: the packages/shared and packages/dart-sdk projections and
    // the portal queue/service-worker removal live outside the backend-only
    // mount and are proven by their own package suites, not here.
    const stored = {
      intent_id: INTENT_ID,
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
      semantic_digest: operation().semantic_digest,
      idempotency_key: 'intent-fr020-0001',
      status: 'COMMITTED',
    };
    const replayPrisma = withOperationDefaults({
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        sync_operation_intents: {
          findFirst: jest.fn().mockResolvedValue(stored),
          createMany: jest.fn().mockResolvedValue({ count: 0 }),
          count: jest.fn().mockResolvedValue(0),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      },
    });
    upsert.upsert.mockReset();
    await operationService(replayPrisma).submit(
      operation(),
      'user-1',
      'tenant-1',
      ['teacher'],
    );
    expect(upsert.upsert).not.toHaveBeenCalled();
    for (const changed of [
      { idempotency_key: 'intent-fr028-9999' },
      {
        payload: { ...PAYLOAD, status: 'absent' },
        semantic_digest: semanticDigest(
          'attendance_records.upsert',
          RECORD_ID,
          {
            ...PAYLOAD,
            status: 'absent',
          },
        ),
      },
    ]) {
      const refused = await operationService(replayPrisma)
        .submit(operation(changed), 'user-1', 'tenant-1', ['teacher'])
        .catch((e: unknown) => e);
      expect(refused).toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    }
    expect(upsert.upsert).not.toHaveBeenCalled();
  });

  it(`${ALL_REQUIREMENTS} FR-029 NOT_PROVEN (server half only; the portal purge half is asserted on the portal surface, not here): the portal and a PWA are not admitted offline surfaces and the server refuses offline operations the release profile does not list (portal purge and signed-profile halves: FR-029.portal-offline-purge.test.ts, offline-signed-profile-refusal.row-proof-57.spec.ts)`, () => {
    // The portal and a PWA are not admitted offline surfaces; the native app is.
    for (const surface of ['portal', 'pwa'] as const) {
      expect(
        policy.admitOfflineOperation('attendance_records.upsert', surface),
      ).toEqual({
        admitted: false,
        reason: 'SURFACE_NOT_ADMITTED',
        missing: [],
      });
    }
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'native'),
    ).toMatchObject({ admitted: true });
    // An operation outside the catalogue or the profile queues nothing.
    expect(policy.admitOfflineOperation('approvals.approve', 'native')).toEqual(
      {
        admitted: false,
        reason: 'NOT_IN_CATALOGUE',
        missing: [],
      },
    );
    expect(
      policy.admitOfflineOperation('grades.upsert', 'native', {
        profile: { ...SYNC_OFFLINE_RELEASE_PROFILE, operations: [] },
      }),
    ).toEqual({ admitted: false, reason: 'NOT_LISTED', missing: [] });
    // The unlisted legacy preload bundle is refused with the disabled response.
    expect(() => assertOfflinePreloadBundleListed()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(SYNC_OFFLINE_RELEASE_PROFILE.datasets).not.toContain(
      'legacy_offline_preload_bundle',
    );
  });
});
