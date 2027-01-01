import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const ENTITLEMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{0,99}$/;

/**
 * BP-SAAS-SUSPEND-001 (feature 36 FR-010): suspend the dependent entitlements
 * of one subscription at an explicit effective time. Only the operations the
 * approved entitlement-operation map version resolves for these keys stop.
 */
export class TenancyLifecycleSuspendEntitlementsDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 50,
    description: 'Entitlement keys whose mapped operations stop',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @Matches(ENTITLEMENT_KEY_PATTERN, { each: true })
  entitlement_keys!: string[];

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'Approved entitlement-operation map version the operator reviewed',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  map_version!: number;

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

/** BP-SAAS-SUSPEND-001: lift a suspension at an explicit effective time. */
export class TenancyLifecycleLiftSuspensionDto {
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

/** Recorded suspension window (control-plane fact; no school content). */
export class TenancyLifecycleSuspensionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ enum: ['in_force', 'lifted', 'cancelled'] }) state!: string;
  @ApiProperty({ type: [String] }) entitlement_keys!: string[];
  @ApiProperty({ type: [String] }) mapped_operations!: string[];
  @ApiProperty() map_version!: number;
  @ApiProperty({ format: 'date-time' }) effective_at!: Date;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) suspended_by!: string;
  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  lift_effective_at!: Date | null;
  @ApiPropertyOptional({ nullable: true, type: String }) lift_reason!:
    string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  lifted_by!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

/** One suspension in force, as the lift control offers it (FR-008b AC1). */
export class TenancyLifecycleSuspensionChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: [String] }) entitlement_keys!: string[];
  @ApiProperty({ format: 'date-time' }) effective_at!: Date;
  @ApiProperty() reason!: string;
  @ApiProperty({ description: 'False for the operator who suspended' })
  lift_allowed!: boolean;
}

export class TenancyLifecycleSuspensionChoicesDto {
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';
  @ApiProperty({ type: [TenancyLifecycleSuspensionChoiceDto] })
  items!: TenancyLifecycleSuspensionChoiceDto[];
  @ApiProperty() truncated!: boolean;
}
