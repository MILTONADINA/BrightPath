import { Injectable } from '@nestjs/common';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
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
 */
@Injectable()
export class SyncOperationBatchService {
  constructor(private readonly operations: SyncOperationService) {}

  async submitBatch(
    items: SyncOperationRecordDto[],
    userId: string,
    tenantId: string,
    roles?: string[],
  ): Promise<SyncBatchItemResult[]> {
    const results: SyncBatchItemResult[] = [];
    for (const item of items) {
      results.push(await this.submitOne(item, userId, tenantId, roles));
    }
    return results;
  }

  private async submitOne(
    item: SyncOperationRecordDto,
    userId: string,
    tenantId: string,
    roles?: string[],
  ): Promise<SyncBatchItemResult> {
    try {
      await this.operations.submit(item, userId, tenantId, roles);
      return { intent_id: item.intent_id, status: 'COMMITTED' };
    } catch (err) {
      return { intent_id: item.intent_id, ...classifySyncBatchError(err) };
    }
  }
}
