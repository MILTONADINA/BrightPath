import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: feature 45 success-story write bodies. Each returns the
 * stored row (every scalar column of its model); a replay of the same intent
 * returns that same row.
 */

/** alumni_success_stories row (draft). */
export class AlumniStoryResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) subject_alumni_id!: string;
  @ApiProperty({ type: String }) headline!: string;
  @ApiProperty({ type: String }) body!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

/** alumni_story_claim_verifications row. */
export class AlumniStoryClaimVerificationResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) story_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) verifier_id!: string;
  @ApiProperty({ type: String }) evidence_ref!: string;
  @ApiProperty({ type: 'integer' }) story_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) verified_at!: Date;
}

/** alumni_story_subject_authorities row. */
export class AlumniStorySubjectAuthorityResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) story_id!: string;
  @ApiProperty({ type: String }) basis!: string;
  @ApiProperty({ type: String }) receipt_ref!: string;
  @ApiProperty({ type: [String] }) approved_fields!: string[];
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
}

/** withdrawStoryPublications: the story id, the kind and how many publications closed. */
export class AlumniStoryWithdrawalResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, enum: ['WITHDRAWN', 'CORRECTED'] })
  kind!: 'WITHDRAWN' | 'CORRECTED';
  @ApiProperty({ type: 'integer' }) publications_closed!: number;
}

/** alumni_story_publications row. */
export class AlumniStoryPublicationResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) story_id!: string;
  @ApiProperty({ type: String }) audience!: string;
  @ApiProperty({ type: [String] }) fields!: string[];
  @ApiProperty({ type: [String] }) media_object_refs!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({ type: String, format: 'uuid' }) published_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) published_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  withdrawn_by!: string | null;
  @ApiProperty({ type: String, nullable: true })
  withdrawal_kind!: string | null;
}
