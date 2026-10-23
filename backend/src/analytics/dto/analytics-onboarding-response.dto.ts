import { ApiProperty } from '@nestjs/swagger';

/** `GET analytics/onboarding/stats`. */
export class OnboardingStatsDto {
  @ApiProperty({ type: 'integer' }) totalProfiles!: number;
  @ApiProperty({ type: 'integer' }) completedProfiles!: number;
  @ApiProperty({ type: 'integer' }) pendingVerification!: number;
  @ApiProperty({ type: 'integer', description: 'Percent, 0-100' })
  completionRate!: number;
}

/** One row of `GET analytics/signups/recent`. */
export class RecentSignupDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
}

/** Stored onboarding progress; step arrays are integer indices, as sent. */
export class OnboardingStateDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;
  @ApiProperty() persona!: string;
  @ApiProperty({ type: 'integer', nullable: true }) current_step!:
    number | null;
  @ApiProperty({ type: 'integer', nullable: true }) total_steps!: number | null;
  @ApiProperty({ type: 'array', items: { type: 'integer' } })
  completed_steps!: number[];
  @ApiProperty({ type: 'array', items: { type: 'integer' } })
  skipped_steps!: number[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  correlation_id!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true })
  metadata!: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  started_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completed_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_updated_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
}
