import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from '../sync-operation-catalogue';
import { SyncOperationRecordDto } from './sync-operation-record.dto';

/**
 * One item of POST /sync/intents/batch. Every field is validated exactly as on
 * POST /sync/intents except `operation_id`, which is checked here only for
 * shape: an operation that is not (or no longer) in the closed sync catalogue
 * is answered for that item alone with the typed, non-retryable
 * UNSUPPORTED_VERSION (feature 57 line 155: "A batch of 100 intents with one
 * unsupported version: the other 99 are processed; the one item gets
 * `UNSUPPORTED_VERSION`"), so an old client's queued `students.delete` never
 * refuses its attendance neighbours. It is never executed: the batch service
 * refuses it before the single-operation path (sync-operation-batch.service).
 */
export class SyncOperationBatchItemDto extends OmitType(
  SyncOperationRecordDto,
  ['operation_id'] as const,
) {
  @ApiProperty({
    enum: SYNC_OPERATION_IDS,
    description:
      'An operation outside this list is answered for this item only: UNSUPPORTED_VERSION, never applied',
  })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  operation_id!: string;
}

/** Narrows a batch item's operation to the closed catalogue (FR-008). */
export function isSyncOperationId(value: string): value is SyncOperationId {
  return (SYNC_OPERATION_IDS as readonly string[]).includes(value);
}
