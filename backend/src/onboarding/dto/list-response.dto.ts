import { ApiProperty } from '@nestjs/swagger';

/** Cursor-page metadata shared by the onboarding list envelopes. */
export class OnboardingPageMetaDto {
  @ApiProperty({ type: 'integer', description: 'Rows matching the filter' })
  total!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** One invitation row; the acceptance token is never serialised. */
export class InvitationRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ format: 'uuid' }) invited_by!: string;
  @ApiProperty() username!: string;
  @ApiProperty() display_name!: string;
  @ApiProperty({ type: String, nullable: true }) email!: string | null;
  @ApiProperty({ type: String, nullable: true }) phone!: string | null;
  @ApiProperty() role!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  department_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_id!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  accepted_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) tenant_note!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
  @ApiProperty({
    description:
      'Feature 96 compare-and-set version; send as base_version to revoke or re-issue',
  })
  version!: string;
}

export class InvitationListResponseDto {
  @ApiProperty({ type: [InvitationRowResponseDto] })
  data!: InvitationRowResponseDto[];

  @ApiProperty({ type: OnboardingPageMetaDto })
  meta!: OnboardingPageMetaDto;
}

/** One persisted onboarding_state row. */
export class OnboardingStateRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;
  @ApiProperty() persona!: string;
  @ApiProperty({ type: 'integer', nullable: true }) current_step!:
    number | null;
  @ApiProperty({ type: 'integer', nullable: true }) total_steps!: number | null;
  @ApiProperty({ type: [String] }) completed_steps!: string[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  correlation_id!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  metadata!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  started_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completed_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_updated_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
  @ApiProperty({ type: 'array', items: {}, nullable: true })
  skipped_steps!: unknown[] | null;
}

export class OnboardingStateListResponseDto {
  @ApiProperty({ type: [OnboardingStateRowResponseDto] })
  data!: OnboardingStateRowResponseDto[];

  @ApiProperty({ type: OnboardingPageMetaDto })
  meta!: OnboardingPageMetaDto;
}
