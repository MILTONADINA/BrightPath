import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MENTORSHIP_MEASURE_KINDS } from '../../common/graph-alumni-directory-mentorship-policy-helper';

/**
 * INV-CONTRACT-023: feature 45 mentorship bodies that published no schema.
 * Each write returns the stored row (every scalar column of its model), and a
 * replay of the same intent returns that same row.
 */

/** mentorship_event_inventories row (approveInventory). */
export class AlumniMentorshipInventoryResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: [String] }) measure_kinds!: string[];
  @ApiProperty({ type: String }) denominator_rule!: string;
  @ApiProperty({ type: String }) nonresponse_rule!: string;
  @ApiProperty({ type: String }) retention_rule!: string;
  @ApiProperty({ type: Boolean }) kill_switch!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** mentorship_measures row. */
export class AlumniMentorshipMeasureRowResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) inventory_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) relationship_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: Boolean }) observed!: boolean;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: Date;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** recordMeasure: `{ collected: true, measure }` or `{ collected: false, status: NOT_COLLECTED }`. */
export class AlumniMentorshipMeasureResultResponseDto {
  @ApiProperty({ type: Boolean }) collected!: boolean;
  @ApiPropertyOptional({
    type: AlumniMentorshipMeasureRowResponseDto,
    description: 'Present only when collected',
  })
  measure?: AlumniMentorshipMeasureRowResponseDto;
  @ApiPropertyOptional({
    type: String,
    enum: ['NOT_COLLECTED'],
    description: 'Present only when not collected',
  })
  status?: 'NOT_COLLECTED';
}

/** One programme-report measure: counts only when COLLECTED. */
export class AlumniMentorshipReportMeasureResponseDto {
  @ApiProperty({ type: String, enum: [...MENTORSHIP_MEASURE_KINDS] })
  kind!: string;
  @ApiProperty({
    type: String,
    enum: ['NOT_COLLECTED', 'SUPPRESSED', 'COLLECTED'],
  })
  status!: 'NOT_COLLECTED' | 'SUPPRESSED' | 'COLLECTED';
  @ApiPropertyOptional({ type: 'integer' }) observed?: number;
  @ApiPropertyOptional({ type: 'integer' }) denominator?: number;
  @ApiPropertyOptional({ type: 'integer' }) missing?: number;
  @ApiPropertyOptional({
    type: Number,
    description: 'observed / denominator (0 when the denominator is 0)',
  })
  completeness?: number;
}

/** report: programme measures with explicit completeness. */
export class AlumniMentorshipProgrammeReportResponseDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  inventoryId!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) generatedAt!: string;
  @ApiProperty({ type: [AlumniMentorshipReportMeasureResponseDto] })
  measures!: AlumniMentorshipReportMeasureResponseDto[];
}

/** mentorship_check_ins row. */
export class AlumniMentorshipCheckInResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) relationship_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: Date;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** mentor_offers row. */
export class AlumniMentorOfferResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) alumni_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) mentor_user_id!: string;
  @ApiProperty({ type: String }) expertise!: string;
  @ApiProperty({ type: String, nullable: true }) programme!: string | null;
  @ApiProperty({ type: String, nullable: true }) industry!: string | null;
  @ApiProperty({ type: String }) availability!: string;
  @ApiProperty({ type: String }) purpose_grant_ref!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

/** mentorship_requests row. */
export class AlumniMentorshipRequestResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_user_id!: string;
  @ApiProperty({ type: String, nullable: true }) programme!: string | null;
  @ApiProperty({ type: String, nullable: true }) industry!: string | null;
  @ApiProperty({ type: String }) eligibility_basis!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  guardian_consent_id!: string | null;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** explainableFactors: an allowlist, no ranking score. */
export class AlumniMentorshipProposalFactorsResponseDto {
  @ApiProperty({ type: String, enum: ['MATCH', 'NO_MATCH'] })
  programme!: 'MATCH' | 'NO_MATCH';
  @ApiProperty({ type: String, enum: ['MATCH', 'NO_MATCH'] })
  industry!: 'MATCH' | 'NO_MATCH';
  @ApiProperty({ type: String, enum: ['STATED', 'NOT_STATED'] })
  availability!: 'STATED' | 'NOT_STATED';
}

/** mentorship_proposals row. */
export class AlumniMentorshipProposalResponseDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) request_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: AlumniMentorshipProposalFactorsResponseDto })
  factors!: AlumniMentorshipProposalFactorsResponseDto;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** listProposals: oldest first, keyset by (created_at, id). */
export class AlumniMentorshipProposalPageResponseDto {
  @ApiProperty({ type: [AlumniMentorshipProposalResponseDto] })
  data!: AlumniMentorshipProposalResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}
