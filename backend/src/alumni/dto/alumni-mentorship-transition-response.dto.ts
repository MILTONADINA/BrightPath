import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: the 201 bodies of the feature 45 mentorship transitions
 * (inventory kill, proposal review, relationship exit). Each mirrors the
 * object its service returns: the whole stored row (every scalar column of
 * its `backend/prisma/schema.prisma` model) or the literal object the helper
 * builds; timestamptz columns are sent as ISO date-times. The
 * `*.response-shape.spec.ts` of each controller proves it.
 */

/** `killMentorshipInventory`: the literal `{ id, kill_switch: true }`. */
export class AlumniMentorshipInventoryKillResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: Boolean, description: 'Always true once killed' })
  kill_switch!: boolean;
}

/** mentorship_reviews row. */
export class AlumniMentorshipReviewRowResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) proposal_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) reviewer_id!: string;
  @ApiProperty({ type: String }) conflict_result!: string;
  @ApiProperty({ type: String }) suitability!: string;
  @ApiProperty({ type: String }) disclosure!: string;
  @ApiProperty({ type: String }) consent!: string;
  @ApiProperty({ type: String }) decision!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** mentorship_relationships row. */
export class AlumniMentorshipRelationshipRowResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) request_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) review_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) mentor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) mentee_user_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) window_start!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) window_end!: Date;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

/**
 * `AlumniMentorshipReviewService.review` (first write and intent replay): the
 * review row, and the relationship it created only when approved.
 */
export class AlumniMentorshipReviewResultResponseDto {
  @ApiProperty({ type: AlumniMentorshipReviewRowResponseDto })
  review!: AlumniMentorshipReviewRowResponseDto;
  @ApiProperty({
    type: AlumniMentorshipRelationshipRowResponseDto,
    nullable: true,
  })
  relationship!: AlumniMentorshipRelationshipRowResponseDto | null;
}

/** `complaintView`: a raised complaint, first write and intent replay (no summary). */
export class AlumniMentorshipComplaintResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({
    type: String,
    description: 'Routing target (database default SAFEGUARDING)',
  })
  routed_to!: string;
  @ApiProperty({ type: String }) state!: string;
}

/** mentorship_relationship_exits row (`endMentorshipRelationship`, replay). */
export class AlumniMentorshipExitResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) relationship_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String }) mode!: string;
  @ApiProperty({ type: String }) reason_code!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}
