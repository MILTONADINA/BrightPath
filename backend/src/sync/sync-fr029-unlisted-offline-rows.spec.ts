/**
 * Feature 57 FR-029 (features/feature-57-api-sync.md): "the server MUST refuse
 * offline operations that the signed profile does not list". One test per
 * requirement id of the FR-029 row; each drives the real validation, admission
 * and policy code through the facet of that requirement. The portal queue /
 * service-worker purge half of FR-029 lives in apps/portal and is not provable
 * from the backend mount; only the server refusal half is asserted here.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-api-sync-policy-helper';
import { assertOfflinePreloadBundleListed } from '../offline/offline-preload-profile-gate.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncOperationService } from './sync-operation.service';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
} from './sync-offline-profile';
import { validateOperation } from './sync-operation-validate.helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const TENANT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: 'class-1',
  date: '2026-11-12',
  status: 'submitted',
};
const NOT_LISTED = {
  ...SYNC_OFFLINE_RELEASE_PROFILE,
  operations: [],
} as SyncOfflineProfile;

function record(operationId: string, extra: object = {}) {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-fr029-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
    ...extra,
  };
}

function codeOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    return (e as DomainException).code ?? (e as DomainException).getResponse();
  }
  throw new Error('expected a refusal');
}

describe('feature 57 FR-029 NOT_PROVEN (see the inner titles; the apps/portal purge half is not provable from the backend mount) unlisted offline operations are refused', () => {
  it('BP-OFFLINE-JOURNEY-ADMISSION-001 FR-029 NOT_PROVEN (fixer reported unproven): a route or operation absent from the profile, or without a journey descriptor, enables no offline behaviour', () => {
    const dto = record(
      'attendance_records.upsert',
    ) as unknown as SyncOperationRecordDto;
    expect(() =>
      validateOperation(
        dto,
        SYNC_OFFLINE_RELEASE_PROFILE,
        SYNC_OPERATION_JOURNEYS,
      ),
    ).not.toThrow();
    // Not in the profile: refused before any write.
    expect(
      codeOf(() => validateOperation(dto, NOT_LISTED, SYNC_OPERATION_JOURNEYS)),
    ).toBe(ErrorCode.SYNC_OPERATION_NOT_LISTED);
    // Listed but no descriptor: still refused.
    expect(() =>
      validateOperation(dto, SYNC_OFFLINE_RELEASE_PROFILE, {}),
    ).toThrow();
    // The portal surface is never an admitted offline surface.
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'portal'),
    ).toMatchObject({
      admitted: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'native', {
        profile: NOT_LISTED,
      }),
    ).toMatchObject({
      admitted: false,
      reason: 'NOT_LISTED',
    });
  });

  it('BP-OFFLINE-INTENT-001 FR-029 NOT_PROVEN (fixer reported unproven): an intent for an unlisted operation or from the portal is never retained as saved', () => {
    const req = record('attendance_records.upsert');
    expect(policy.evaluateQueueRequest(req, 'native')).toMatchObject({
      outcome: 'RETAIN',
      saved: true,
    });
    expect(policy.evaluateQueueRequest(req, 'portal')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    expect(
      policy.evaluateQueueRequest(req, 'native', { profile: NOT_LISTED }),
    ).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'NOT_LISTED',
    });
    // A generic table envelope is refused whatever the profile lists.
    expect(
      policy.evaluateQueueRequest(
        { table: 'grades', action: 'upsert', data: {} },
        'native',
      ),
    ).toMatchObject({
      outcome: 'REFUSED',
      reason: 'TABLE_ENVELOPE',
    });
  });

  it('BP-OFFLINE-CONFLICT-001 FR-029 NOT_PROVEN (fixer reported unproven): an unlisted operation is refused by the real service before any read, so no conflict is ever created or resolved by it', async () => {
    const calls: string[] = [];
    const prisma = new Proxy(
      {},
      {
        get: (_t, name) => {
          calls.push(String(name));
          return () => Promise.reject(new Error('no Prisma access expected'));
        },
      },
    );
    const service = new SyncOperationService(
      {} as never,
      {} as never,
      {} as never,
      prisma as never,
    );
    const dto = record('attendance_records.upsert', {
      base_version: '2020-01-01T00:00:00.000Z',
    });
    const refusal = await service
      .submit(
        dto as unknown as SyncOperationRecordDto,
        USER,
        TENANT,
        ['teacher'],
        NOT_LISTED,
      )
      .catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.SYNC_OPERATION_NOT_LISTED,
    );
    expect(calls).toEqual([]);
  });

  it('BP-OFFLINE-APPROVAL-DRAFT-001 FR-029 NOT_PROVEN (fixer reported unproven): an offline approval operation is outside the catalogue and profile, refused, and only ever a draft', () => {
    expect(policy.admitOfflineOperation('approvals.approve', 'native')).toEqual(
      {
        admitted: false,
        reason: 'NOT_IN_CATALOGUE',
        missing: [],
      },
    );
    expect(
      codeOf(() =>
        validateOperation(
          record('approvals.approve') as unknown as SyncOperationRecordDto,
          SYNC_OFFLINE_RELEASE_PROFILE,
          SYNC_OPERATION_JOURNEYS,
        ),
      ),
    ).toBe(ErrorCode.SYNC_ENVELOPE_REFUSED);
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'approvals.approve',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
    ).toEqual({
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'NO_ADMITTED_APPROVAL_OPERATION',
    });
  });

  it('BP-OFFLINE-DOCUMENT-CUSTODY-001 FR-029 NOT_PROVEN (fixer reported unproven): the unlisted legacy offline bundle is disabled and a retained report never renews read authority', () => {
    expect(() => assertOfflinePreloadBundleListed()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(SYNC_OFFLINE_RELEASE_PROFILE.datasets).not.toContain(
      'legacy_offline_preload_bundle',
    );
    const asOf = new Date('2026-11-20T08:00:00Z');
    const base = {
      reportIdentity: 'report-1',
      asOf,
      expiresAt: new Date('2026-11-20T10:00:00Z'),
      revokedAt: null,
    };
    const open = policy.evaluateRetainedReport({
      ...base,
      observation: { serverNow: asOf, monotonicElapsedMs: 1000 },
    } as never);
    expect(open).toMatchObject({
      access: 'OPEN',
      renewsReadAuthority: false,
      impliesCurrent: false,
    });
    const locked = policy.evaluateRetainedReport({
      ...base,
      observation: { serverNow: asOf, monotonicElapsedMs: 3 * 3600 * 1000 },
    } as never);
    expect(locked.access).toBe('LOCKED');
    const purged = policy.evaluateRetainedReport({
      ...base,
      revokedAt: new Date('2026-11-20T08:30:00Z'),
      observation: { serverNow: asOf, monotonicElapsedMs: 1000 },
    } as never);
    expect(purged.access).toBe('PURGE');
  });

  it('BP-OFFLINE-FOREGROUND-RECOVERY-001 FR-029 NOT_PROVEN (fixer reported unproven): on foreground resume a queued intent the profile no longer lists is refused, not replayed', () => {
    expect(policy.shouldReconcile('foreground_resume', false)).toBe(true);
    expect(policy.shouldReconcile('app_start', false)).toBe(true);
    // Background work is never assumed.
    expect(policy.shouldReconcile('background_task', false)).toBe(false);
    const queued = record('grades.upsert');
    expect(policy.evaluateQueueRequest(queued, 'native')).toMatchObject({
      outcome: 'RETAIN',
    });
    // After the profile drops the operation, the resumed replay gate refuses it.
    const shrunk = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: SYNC_OFFLINE_RELEASE_PROFILE.operations.filter(
        (o) => o !== 'grades.upsert',
      ),
    } as SyncOfflineProfile;
    expect(
      codeOf(() =>
        validateOperation(
          queued as unknown as SyncOperationRecordDto,
          shrunk,
          SYNC_OPERATION_JOURNEYS,
        ),
      ),
    ).toBe(ErrorCode.SYNC_OPERATION_NOT_LISTED);
  });
});
