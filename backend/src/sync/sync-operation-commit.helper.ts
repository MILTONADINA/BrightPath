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
import { assertOperationBaseCurrent } from './sync-operation-base.helper';
import { assertOperationTargetInScope } from './sync-operation-school.helper';
import {
  assertDependenciesCommitted,
  assertIntentMatches,
  auditOperationCommit,
  claimOperationIntent,
  findOperationIntent,
  markOperationIntentCommitted,
} from './sync-operation-intent.helper';

export type SyncOperationResult = SyncUpsertResult | { success: true };

export interface OperationCommitDeps {
  helper: SyncHelperService;
  upsertService: SyncUpsertService;
  deleteAuthz: SyncDeleteAuthzService;
}

export interface Run extends ValidatedOperation {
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
 * intent commit and audit row. Authorization and the school predicate run
 * before any base-version check, so neither answer is an oracle.
 */
export async function commitOperation(
  deps: OperationCommitDeps,
  tx: JoinableDbClient,
  run: Run,
): Promise<SyncOperationResult> {
  const { dto, descriptor, userId, tenantId } = run;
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
    // FR-007 / CTO 09:18: an update of an existing record must carry a
    // current base_version (missing -> REQUIRED, stale -> STALE).
    await assertOperationBaseCurrent(
      tx,
      descriptor.table,
      dto.record_id,
      tenantId,
      dto.base_version,
      descriptor.action !== 'delete',
    );
    const author = {
      principalId: userId,
      organizationId: target.organizationId,
    };
    if (!(await claimOperationIntent(tx, tenantId, dto, author))) {
      throw new DomainException(
        ErrorCode.SYNC_INTENT_CONFLICT,
        'Intent was claimed by a concurrent request',
      );
    }
  }
  const result = await dispatchOperation(deps, tx, run);
  await markOperationIntentCommitted(tx, tenantId, dto.intent_id);
  await auditOperationCommit(
    tx,
    tenantId,
    { principalId: userId, organizationId: run.organizationId },
    dto,
  );
  return result;
}

async function dispatchOperation(
  deps: OperationCommitDeps,
  tx: JoinableDbClient,
  run: Run,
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
  );
}
