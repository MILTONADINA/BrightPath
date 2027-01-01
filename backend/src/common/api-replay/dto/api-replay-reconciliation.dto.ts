import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Keyset page over indeterminate effects, at most 100 per page. */
export class ApiReplayIndeterminateListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9_-]+$/)
  cursor?: string;
}

export class ApiReplayIntentStatusDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({
    enum: [
      'PENDING',
      'COMPLETED',
      'INDETERMINATE',
      'RECONCILED',
      'RESERVED',
      'CONFIRMED',
      'FAILED',
    ],
  })
  state!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  effect_id?: string | null;

  @ApiProperty()
  catalogue_operation_id!: string;
}

export class ApiReplayIndeterminateItemDto {
  @ApiProperty({ format: 'uuid' })
  effect_id!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty()
  catalogue_operation_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class ApiReplayIndeterminatePageDto {
  @ApiProperty({ type: [ApiReplayIndeterminateItemDto], maxItems: 100 })
  items!: ApiReplayIndeterminateItemDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class ApiReplayReconcileDto {
  @ApiProperty({
    format: 'uuid',
    description: 'One intent per effect; another use of it is refused',
  })
  @IsUUID()
  intent_id!: string;
}

export class ApiReplayReconcileResultDto {
  @ApiProperty({ enum: ['INDETERMINATE', 'CONFIRMED', 'FAILED', 'RESERVED'] })
  state!: string;
}
