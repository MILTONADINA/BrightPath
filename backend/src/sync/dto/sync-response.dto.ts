import { ApiProperty } from '@nestjs/swagger';
import { SYNC_BATCH_ITEM_STATUSES } from '../sync-operation-batch.classify';

/**
 * Response shapes of the sync conflict, intent and repair-advisory routes
 * (INV-CONTRACT-023). Each class mirrors the mapper or typed result its
 * service returns (named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

const VIEW_VERSION = ['FR-021.v1'];

/** One appended resolution of `conflictView` (sync-conflict-view.helper.ts). */
export class SyncConflictResolutionEntryView {
  @ApiProperty({ type: 'integer' }) resolution_version!: number;
  @ApiProperty({ type: String }) action!: string;
  @ApiProperty({ type: String, format: 'uuid' }) resolver_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  authored_version!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  server_version!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time' }) resolved_at!: string;
}

/** `conflictView` (sync-conflict-view.helper.ts): both retained versions. */
export class SyncConflictView {
  @ApiProperty({ type: String, enum: VIEW_VERSION }) conflict_version!: string;
  @ApiProperty({ type: String, format: 'uuid' }) conflict_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) operation_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) record_id!: string;
  @ApiProperty({ type: String }) conflict_class!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  authored_version!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  server_version!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  server_updated_at!: string | null;
  @ApiProperty({ type: String, enum: ['OPEN', 'RESOLVED'] }) state!: string;
  @ApiProperty({ type: 'integer' }) resolution_version!: number;
  @ApiProperty({ type: [SyncConflictResolutionEntryView] })
  resolutions!: SyncConflictResolutionEntryView[];
}

/** `resolutionResult` (sync-conflict-view.helper.ts): first append and replay. */
export class SyncConflictResolutionView {
  @ApiProperty({ type: String, enum: VIEW_VERSION }) conflict_version!: string;
  @ApiProperty({ type: String, format: 'uuid' }) conflict_id!: string;
  @ApiProperty({ type: 'integer' }) resolution_version!: number;
  @ApiProperty({ type: 'integer' }) next_resolution_version!: number;
  @ApiProperty({ type: String }) action!: string;
  @ApiProperty({ type: String, format: 'uuid' }) resolver_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  authored_version!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  server_version!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time' }) resolved_at!: string;
  @ApiProperty({
    type: Boolean,
    enum: [false],
    description: 'A resolution never publishes a grade',
  })
  published!: boolean;
}

/** `SyncBatchItemResult` (sync-operation-batch.service.ts), one per submitted item. */
export class SyncBatchItemView {
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, enum: [...SYNC_BATCH_ITEM_STATUSES] })
  status!: string;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Stable error code of a refused item',
  })
  code?: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Refused for a stored record: its id',
  })
  server_id?: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    required: false,
    description: 'Refused for a stored record: its current server version',
  })
  server_updated_at?: string;
}

/**
 * `SyncOperationResult` (sync-operation-commit.helper.ts) of POST
 * /sync/intents: an applied upsert carries `SyncUpsertResult` (record id,
 * server version, whether it was created); a delete, a committed-intent replay
 * or a resolved stored conflict answers `{ success: true }` alone.
 */
export class SyncOperationResultView {
  @ApiProperty({ type: Boolean, enum: [true] }) success!: boolean;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Upsert only: the written record id',
  })
  id?: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    required: false,
    description: 'Upsert only: the server version after the write',
  })
  server_updated_at?: string;
  @ApiProperty({
    type: Boolean,
    required: false,
    description: 'Upsert only: true when the record was created',
  })
  created?: boolean;
}

/** `SyncIntentStatusResult` (sync-operation-status.service.ts). */
export class SyncIntentStatusView {
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({
    type: String,
    enum: ['COMMITTED', 'PENDING', 'CONFLICTED', 'CHANGED_AUTHORITY'],
  })
  status!: string;
  @ApiProperty({ type: String }) operation_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) record_id!: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Present only when status is CONFLICTED',
  })
  conflict_id?: string;
}

/** `SyncRepairAdvisoryResult` (sync-repair-advisory.service.ts). */
export class SyncRepairAdvisoryView {
  @ApiProperty({ type: String, format: 'uuid' }) advisory_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) repair_kind!: string;
  @ApiProperty({ type: 'integer' }) unsynced_count!: number;
  @ApiProperty({ type: String }) disclosed_rpo!: string;
  @ApiProperty({ type: String, format: 'date-time' }) acknowledged_at!: string;
  @ApiProperty({ type: String, enum: ['NOT_CLAIMED'] })
  recovery_of_lost_bytes!: string;
}
