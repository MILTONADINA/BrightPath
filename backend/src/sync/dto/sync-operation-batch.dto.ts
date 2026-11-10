import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SyncOperationRecordDto } from './sync-operation-record.dto';

/** POST /sync/operations/batch body: at most 100 generated operation records (FR-012). */
export class SyncOperationBatchDto {
  @ApiProperty({
    type: [SyncOperationRecordDto],
    minItems: 1,
    maxItems: 100,
    description: 'Generated operation records, processed independently',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SyncOperationRecordDto)
  items!: SyncOperationRecordDto[];
}
