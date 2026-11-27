import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TypedOperationRecord,
  boundIdempotencyKey,
  validateTypedOperationRecord,
} from '../common/graph-typed-offline-policy-helper';
import { TypedOfflineOperationResultDto } from './dto/typed-operation.dto';
import {
  TypedOperationHandler,
  TypedOperationRegistry,
  TypedOperationScope,
  boundRefusals,
  classifyIntakeRefusals,
} from './typed-operation-intake.helper';

/** O-53-4: one byte-identical body for every unregistered/unadmitted id. */
export const DISABLED_MESSAGE = 'This operation is not available.';

/** FR-003: the header key must be exactly `<catalogue_operation_id>:<intent_id>`. */
export function assertBoundHeader(
  record: TypedOperationRecord,
  header: string | undefined,
): void {
  const bound = boundIdempotencyKey(
    record.catalogue_operation_id,
    record.intent_id,
  );
  if (header !== bound || record.idempotency_key !== bound) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Idempotency-Key must be bound to the operation and intent.',
      {
        refusals: ['IDEMPOTENCY_NOT_BOUND'],
      },
    );
  }
}

export function admittedHandler(
  registry: TypedOperationRegistry,
  record: TypedOperationRecord,
): TypedOperationHandler {
  const refusals = [
    ...validateTypedOperationRecord(record, registry.allowlist()),
    ...boundRefusals(record),
  ];
  const verdict = classifyIntakeRefusals(refusals);
  if (verdict.kind === 'REFUSE_SHAPE') {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The typed operation record was refused.',
      {
        refusals: verdict.refusals,
      },
    );
  }
  const handler = registry.get(record.catalogue_operation_id);
  if (verdict.kind === 'DISABLED' || !handler) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      DISABLED_MESSAGE,
    );
  }
  return handler;
}

/** FR-009: resolve ONLY the original effect; a new effect is never started. */
export async function reconcile(
  handler: TypedOperationHandler,
  scope: TypedOperationScope,
  record: TypedOperationRecord,
  effectId: string,
  claimedEffectId: string | undefined,
): Promise<TypedOfflineOperationResultDto> {
  if (claimedEffectId !== undefined && claimedEffectId !== effectId) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Effect not found.',
    );
  }
  if (!handler.reconcile) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'The operation is no longer permitted.',
    );
  }
  const resolved = await handler.reconcile(scope, record, effectId);
  return result(record, 'RECONCILED', effectId, resolved.result);
}

export function result(
  record: TypedOperationRecord,
  outcome: TypedOfflineOperationResultDto['outcome'],
  effectId: string | null,
  result: Record<string, unknown> | null,
): TypedOfflineOperationResultDto {
  return {
    intent_id: record.intent_id,
    catalogue_operation_id: record.catalogue_operation_id,
    outcome,
    effect_id: effectId,
    result,
  };
}
