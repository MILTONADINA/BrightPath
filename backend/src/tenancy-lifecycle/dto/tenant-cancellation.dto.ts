import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** The cancellation already scheduled for the caller's own tenant. */
export class OwnerScheduledCancellationDto {
  @ApiProperty() policy_version!: number;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty({ format: 'date-time' }) notice_ends_at!: string;
  @ApiProperty({ format: 'date-time' }) appeal_ends_at!: string;
  @ApiProperty({ format: 'date-time' }) reactivation_eligible_until!: string;
  @ApiProperty({ type: [String] }) retained_paths!: string[];
  @ApiProperty({ enum: ['pending', 'stopped', 'indeterminate'] })
  billing_stop_state!: string;
}

export class OwnerCancellationReviewDto {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  subscription_id!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  policy_version!: number | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  earliest_effective_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  notice_ends_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  appeal_ends_at!: string | null;

  @ApiProperty({ type: [String] })
  retained_paths!: string[];

  @ApiProperty({ type: OwnerScheduledCancellationDto, nullable: true })
  scheduled!: OwnerScheduledCancellationDto | null;
}

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

/**
 * BP-TENANT-CANCEL-001 (feature 36 FR-018): cancel commercial service, which
 * is distinct from deletion. Notice, appeal and reactivation periods come only
 * from the approved, versioned cancellation policy row (O-36-1, counsel); the
 * request names the version the operator reviewed and never supplies periods.
 */
export class TenancyLifecycleCancelServiceDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The tenant subscription being cancelled',
  })
  @IsUUID()
  subscription_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Approved cancellation policy version reviewed',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  policy_version!: number;

  @ApiProperty({
    format: 'date-time',
    description:
      'Requested effective time. The recorded time is never earlier than the end of the policy notice period.',
  })
  @IsDateString({ strict: true })
  requested_effective_at!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}

/** Recorded cancellation (control-plane fact; nothing is deleted). */
export class TenancyLifecycleCancellationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) subscription_id!: string;
  @ApiProperty({ format: 'uuid' }) policy_id!: string;
  @ApiProperty() policy_version!: number;
  @ApiProperty({ enum: ['scheduled', 'withdrawn'] }) state!: string;
  @ApiProperty({ format: 'date-time' }) requested_at!: Date;
  @ApiProperty({ format: 'date-time' }) notice_ends_at!: Date;
  @ApiProperty({ format: 'date-time' }) appeal_ends_at!: Date;
  @ApiProperty({ format: 'date-time' }) effective_at!: Date;
  @ApiProperty({ format: 'date-time' }) reactivation_eligible_until!: Date;
  @ApiProperty({
    type: [String],
    description: 'Retained path classes under the policy',
  })
  retained_paths!: string[];
  @ApiProperty({ enum: ['pending', 'stopped', 'indeterminate'] })
  billing_stop_state!: string;
  @ApiProperty({ format: 'uuid' }) billing_stop_effect_id!: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  billing_stop_ref!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}
