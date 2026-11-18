import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export const TENANT_RESTRICTION_KINDS = ['restrict', 'suspend'] as const;
export type TenantRestrictionKind = (typeof TENANT_RESTRICTION_KINDS)[number];

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

/** BP-TENANT-RESTRICT-001: restrict or suspend at an explicit effective time. */
export class TenancyLifecycleRestrictTenantDto {
  @ApiProperty({ enum: TENANT_RESTRICTION_KINDS })
  @IsIn(TENANT_RESTRICTION_KINDS)
  kind!: TenantRestrictionKind;

  @ApiProperty({
    format: 'date-time',
    description:
      'Explicit effective time. A past time is recorded as the server commit time (never backdated).',
  })
  @IsDateString({ strict: true })
  effective_at!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}

/** BP-TENANT-RESTRICT-001: lift a restriction at an explicit effective time. */
export class TenancyLifecycleLiftRestrictionDto {
  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  effective_at!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}
