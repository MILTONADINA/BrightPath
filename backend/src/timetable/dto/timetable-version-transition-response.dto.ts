import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: the bodies of the reasoned clash exception and withdraw
 * routes. Each mirrors the view its service builds (named on each class); the
 * `*.response-shape.spec.ts` of each controller proves the property sets.
 */

/** `TimetableExceptionView` (`viewOf`, timetable-version-exception.helper.ts). */
export class TimetableExceptionViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) version_id!: string;
  @ApiProperty({ type: 'integer' }) slot_no_a!: number;
  @ApiProperty({ type: 'integer' }) slot_no_b!: number;
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'The excused cohort (resource_id)',
  })
  cohort_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) reviewer_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: 'integer' }) accommodation_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
}

/** `TimetableWithdrawalView` (TimetableVersionWithdrawService.withdraw). */
export class TimetableWithdrawalViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) fact_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) version_id!: string;
  @ApiProperty({ type: String, enum: ['withdraw'] }) kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_at!: string;
  @ApiProperty({ type: String, nullable: true })
  notice_message!: string | null;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({
    type: Boolean,
    description: 'Whether the version is withdrawn as of this answer',
  })
  applied!: boolean;
  @ApiProperty({
    type: Boolean,
    description: 'Whether the draft that produced the version still exists',
  })
  draft_retained!: boolean;
}
