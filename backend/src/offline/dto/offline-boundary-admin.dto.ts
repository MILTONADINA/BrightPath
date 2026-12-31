import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  OFFLINE_NAMEABLE_OPERATION_IDS,
  type OfflineNameableOperationId,
} from '../offline-nameable-operations';

/** A publication names one listed operation; the server fixes everything else. */
export class OfflineBoundaryCreateDto {
  @ApiProperty({ enum: OFFLINE_NAMEABLE_OPERATION_IDS })
  @IsIn(OFFLINE_NAMEABLE_OPERATION_IDS)
  catalogue_operation_id!: OfflineNameableOperationId;
}

export class OfflineBoundaryListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
