import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SyncOperationRecordDto } from './sync-operation-record.dto';
import { SyncOperationBatchItemDto } from './sync-operation-batch-item.dto';

/**
 * POST /sync/intents/batch body: at most 100 generated operation records
 * (FR-012). The envelope (an array, 1..100 items, every other field of every
 * item) is still refused with one 400; only an operation that is not in the
 * catalogue is answered per item (SyncOperationBatchItemDto).
 */
export class SyncOperationBatchDto {
  @ApiProperty({
    type: [SyncOperationRecordDto],
    minItems: 1,
    maxItems: 100,
    description:
      'Generated operation records, processed independently. An item whose operation_id is not in the catalogue gets UNSUPPORTED_VERSION alone; its neighbours are processed',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SyncOperationBatchItemDto)
  items!: SyncOperationBatchItemDto[];
}
