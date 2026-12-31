import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationService } from './sync-operation.service';
import type { IntentDispatch } from './sync-operation-commit.helper';
import {
  SyncOperationBatchItemDto,
  isSyncOperationId,
} from './dto/sync-operation-batch-item.dto';
import {
  SyncBatchItemOutcome,
  classifySyncBatchError,
} from './sync-operation-batch.classify';

export interface SyncBatchItemResult extends SyncBatchItemOutcome {
  intent_id: string;
}

/**
 * Runs each item of a batch through the single-operation path (FR-012). Items
 * are independent: one refusal or indeterminate failure never stops the rest,
 * and every item gets a typed result, so the client can resolve each intent.
 * An operation outside the closed catalogue (an old client's removed
 * students.delete / classes.delete) is refused here before any read, with the
 * SYNC.ENVELOPE.REFUSED the single path's catalogue lookup answers, typed
 * UNSUPPORTED_VERSION (non-retryable; feature 57 line 155).
 */
@Injectable()
export class SyncOperationBatchService {
  constructor(private readonly operations: SyncOperationService) {}

  async submitBatch(
    items: SyncOperationBatchItemDto[],
    userId: string,
    tenantId: string,
    roles?: string[],
    // A per-item refusal decided from the request (an impersonated session,
    // sync-impersonation.helper): typed per item, never one opaque status.
    refuse: (item: SyncOperationBatchItemDto) => Error | null = () => null,
    // The replay dispatch of the item at this position (INV-AUTHZ-597).
    dispatchAt?: (index: number) => IntentDispatch | undefined,
    captureSchool?: string,
  ): Promise<SyncBatchItemResult[]> {
    const results: SyncBatchItemResult[] = [];
    for (const [index, item] of items.entries()) {
      const refusal = refuse(item);
      results.push(
        refusal
          ? { intent_id: item.intent_id, ...classifySyncBatchError(refusal) }
          : await this.submitOne(
              item,
              userId,
              tenantId,
              roles,
              dispatchAt?.(index),
              captureSchool,
            ),
      );
    }
    return results;
  }

  private async submitOne(
    item: SyncOperationBatchItemDto,
    userId: string,
    tenantId: string,
    roles?: string[],
    dispatch?: IntentDispatch,
    captureSchool?: string,
  ): Promise<SyncBatchItemResult> {
    const operationId = item.operation_id;
    try {
      if (!isSyncOperationId(operationId)) {
        throw new DomainException(
          ErrorCode.SYNC_ENVELOPE_REFUSED,
          'Operation is not in the sync catalogue',
        );
      }
      const record = { ...item, operation_id: operationId };
      await this.operations.submit(
        record,
        userId,
        tenantId,
        roles,
        undefined,
        undefined,
        dispatch,
        ...(captureSchool ? [captureSchool] : []),
      );
      return { intent_id: item.intent_id, status: 'COMMITTED' };
    } catch (err) {
      return { intent_id: item.intent_id, ...classifySyncBatchError(err) };
    }
  }
}
