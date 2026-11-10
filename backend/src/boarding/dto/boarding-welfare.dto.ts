import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const WELFARE_EVENT_CATEGORIES = [
  'WELFARE_SUPPORT',
  'COUNSELLING_SUPPORT',
  'HEALTH_SUPPORT',
] as const;

/**
 * Records a welfare support event for a learner (BP-BOARDING-WELFARE-001). There
 * is deliberately no field that could grant disciplinary or clinical authority:
 * the whitelist validation rejects unknown properties, and the table forbids
 * any authority flag.
 */
export class RecordWelfareEventDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this welfare event',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Learner the support is recorded for',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    description: 'Closed support category',
    enum: WELFARE_EVENT_CATEGORIES,
  })
  @IsIn(WELFARE_EVENT_CATEGORIES)
  category!: (typeof WELFARE_EVENT_CATEGORIES)[number];

  @ApiProperty({
    description: 'Support detail; visible only to the purpose-limited audience',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  detail!: string;
}

/** Query for the welfare read: one learner, keyset cursor, at most 100 per page. */
export class ListWelfareEventsQueryDto {
  @ApiProperty({
    description: 'Learner whose welfare events are read',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiPropertyOptional({
    description: 'Page size (1-100, default 100)',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  after?: string;
}
