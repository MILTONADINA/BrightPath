import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SyncPushRecordDto } from './sync-push-record.dto';
import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from '../sync-operation-catalogue';

/**
 * One generated, allowlisted offline operation record (FR-008). The table is
 * selected by operation_id from the closed catalogue; no table name or action
 * envelope is accepted from the request.
 */
export class SyncOperationRecordDto {
  @ApiProperty({ enum: SYNC_OPERATION_IDS })
  @IsIn(SYNC_OPERATION_IDS)
  operation_id!: SyncOperationId;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent identity (not a transport request id)',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({
    description: 'Durable idempotency key bound to the intent',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  idempotency_key!: string;

  @ApiProperty({
    description:
      'Lowercase sha256 hex of canonical JSON {operation_id, record_id, payload}',
    minLength: 64,
    maxLength: 64,
  })
  @Matches(/^[a-f0-9]{64}$/)
  semantic_digest!: string;

  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  sequence!: number;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Intent ids this operation depends on (max 100)',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  dependencies!: string[];

  @ApiProperty({
    format: 'uuid',
    description: 'Target record id (client-generated for upserts)',
  })
  @IsUUID('all')
  record_id!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Server updated_at the client authored against (FR-007). An update of an existing record without it is refused with SYNC.BASE_VERSION.REQUIRED; a newer server record refuses the operation with SYNC.BASE_VERSION.STALE before any write.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  base_version?: string;

  @ApiPropertyOptional({ type: SyncPushRecordDto })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SyncPushRecordDto)
  payload?: SyncPushRecordDto;
}
