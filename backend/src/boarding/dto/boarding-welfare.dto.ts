import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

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
