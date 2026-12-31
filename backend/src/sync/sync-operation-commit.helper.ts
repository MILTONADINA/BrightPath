import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertResult, SyncUpsertService } from './sync-upsert.service';
import { conflictContractFor } from './sync-operation-conflict-contract';
import { ValidatedOperation } from './sync-operation-validate.helper';
import {
  assertBaseCurrentAgainst,
  assertDeleteBaseIsStoredVersion,
  readRecordUpdatedAt,
} from './sync-operation-base.helper';
import { assertOperationTargetInScope } from './sync-operation-school.helper';
import { NO_TARGET_ANSWER, SyncTargetAdmitted } from './sync-target-admitted';
import {
  assertDependenciesCommitted,
  assertIntentMatches,
  auditOperationCommit,
  claimOperationIntent,
  findOperationIntent,
  markOperationIntentCommitted,
} from './sync-operation-intent.helper';

export type SyncOperationResult = SyncUpsertResult | { success: true };

/** Runs one intent's commit in the transaction that records its replay. */
export type IntentDispatch = (
  effect: (tx: JoinableDbClient) => Promise<SyncOperationResult>,
) => Promise<SyncOperationResult>;

export interface OperationCommitDeps {
  helper: SyncHelperService;
  upsertService: SyncUpsertService;
  deleteAuthz: SyncDeleteAuthzService;
}

export interface Run extends ValidatedOperation {
  captureSchool?: string;
  dto: SyncOperationRecordDto;
  userId: string;
  tenantId: string;
  roles?: string[];
  scope: ActorOrganizationScope;
  /** Leaf school of the target, captured for the intent and conflict rows. */
  organizationId: string | null;
}

/**
 * The single transaction of one operation (FR-011): intent claim, domain write,
 * intent commit and audit row. The school predicate and the table's own
 * record authorization run before any base-version check, so neither answer
 * is an existence oracle.
 */
export async function commitOperation(
  deps: OperationCommitDeps,
  tx: JoinableDbClient,
  run: Run,
): Promise<SyncOperationResult> {
  const { dto, descriptor, userId, tenantId } = run;
  let admitted: SyncTargetAdmitted = NO_TARGET_ANSWER;
  const stored = await findOperationIntent(tx, tenantId, dto.intent_id);
  if (stored) {
    assertIntentMatches(stored, dto);
    // A committed intent is a replay: answer success, never a second effect.
    if (stored.status === 'COMMITTED') return { success: true };
  } else {
    const target = await assertOperationTargetInScope(
      tx,
      descriptor.table,
      dto.record_id,
      run.payload,
      tenantId,
      run.scope,
    );
    run.organizationId = target.organizationId;
    // FR-013: the captured school must be the target record's leaf school.
    // Thrown inside the transaction, so nothing is claimed or written.
    const captured = dto.captured_authority;
    if (captured && target.organizationId !== captured.school_id) {
      throw new DomainException(
        ErrorCode.SYNC_AUTHORITY_CHANGED,
        'Authority changed since the intent was captured',
        { reason: 'SCHOOL' },
      );
    }
    await assertDependenciesCommitted(tx, tenantId, dto.dependencies);
    // FR-007 / FR-032: an update or delete of an existing record must carry a
    // current base_version (missing -> REQUIRED, stale -> STALE). Both
    // answers depend on whether the record exists, so they, and the intent
    // claim after them, run only once the table's own authorization has
    // admitted the caller for this target (the runner or delete authz calls
    // `admitted` before any write): an unauthorized caller gets the same
    // refusal for an existing and a fresh id, and nothing is claimed.
    const author = {
      principalId: userId,
      organizationId: target.organizationId,
    };
    // Read now (no answer yet), so the answer is about the record as it was
    // before this unit wrote anything.
    const serverUpdatedAt = await readRecordUpdatedAt(
      tx,
      descriptor.table,
      dto.record_id,
      tenantId,
    );
    admitted = async () => {
      assertBaseCurrentAgainst(
        serverUpdatedAt,
        dto.record_id,
        dto.base_version,
        true, // FR-032: a delete follows the update rule
      );
      if (descriptor.action === 'delete') {
        assertDeleteBaseIsStoredVersion(
          serverUpdatedAt,
          dto.record_id,
          dto.base_version,
        );
      }
      if (!(await claimOperationIntent(tx, tenantId, dto, author))) {
        throw new DomainException(
          ErrorCode.SYNC_INTENT_CONFLICT,
          'Intent was claimed by a concurrent request',
        );
      }
    };
  }
  const result = await dispatchAdmitted(deps, tx, run, admitted);
  await markOperationIntentCommitted(tx, tenantId, dto.intent_id);
  await auditOperationCommit(
    tx,
    tenantId,
    { principalId: userId, organizationId: run.organizationId },
    dto,
  );
  return result;
}

/**
 * Runs the dispatch with `admitted` called exactly once. Every runner and the
 * delete path call it at their authorization point, before any write; a
 * dispatch that returned without calling it still gets it afterwards, inside
 * the same transaction, so no commit can skip the base check or the claim
 * (a refusal there rolls the whole unit back).
 */
async function dispatchAdmitted(
  deps: OperationCommitDeps,
  tx: JoinableDbClient,
  run: Run,
  admitted: SyncTargetAdmitted,
): Promise<SyncOperationResult> {
  let calls = 0;
  const once: SyncTargetAdmitted = async () => {
    calls += 1;
    if (calls === 1) await admitted();
  };
  const result = await dispatchOperation(deps, tx, run, once);
  await once();
  return result;
}

async function dispatchOperation(
  deps: OperationCommitDeps,
  tx: JoinableDbClient,
  run: Run,
  admitted: SyncTargetAdmitted,
): Promise<SyncOperationResult> {
  const { dto, descriptor, payload, userId, tenantId, roles } = run;
  // FR-020: fail closed unless the operation declares its conflict contract.
  conflictContractFor(dto.operation_id);
  if (descriptor.action === 'delete') {
    await deps.deleteAuthz.assertCanDelete(
      descriptor.table,
      dto.record_id,
      tenantId,
      userId,
      roles,
    );
    await admitted();
    await deps.helper.softDeleteSafe(
      descriptor.table,
      dto.record_id,
      tenantId,
      userId,
      tx,
    );
    return { success: true };
  }
  // FR-020: the operation's base_version is the only base the server honours;
  // a payload-supplied _base_updated_at never drives the timestamp rule.
  return deps.upsertService.upsert(
    descriptor.table,
    { ...payload, id: dto.record_id, _base_updated_at: dto.base_version },
    userId,
    tenantId,
    roles,
    tx,
    admitted,
    ...(run.captureSchool ? [run.captureSchool] : []),
  );
}
