import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** POST /mentorship/offers: alumnus opt-in (FR-005). */
export class AlumniMentorshipOfferDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  expertise!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  programme?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Stated availability, e.g. "one hour a month"',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  availability!: string;
}

/** POST /mentorship/requests: eligible learner request (disabled, O-45-3). */
export class AlumniMentorshipRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  programme?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;
}

/** POST /mentorship/proposals: explainable proposal for one request/offer pair. */
export class AlumniMentorshipProposalCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  request_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offer_id!: string;
}

export class AlumniMentorshipProposalQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: last proposal id',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class AlumniMentorshipIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

/** POST /mentorship/proposals/{id}/review: human safeguarding decision (FR-005). */
export class AlumniMentorshipReviewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Proposal version (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: ['CLEAR', 'FLAGGED'] })
  @IsIn(['CLEAR', 'FLAGGED'])
  conflict!: 'CLEAR' | 'FLAGGED';

  @ApiProperty({ enum: ['SUITABLE', 'UNSUITABLE'] })
  @IsIn(['SUITABLE', 'UNSUITABLE'])
  suitability!: 'SUITABLE' | 'UNSUITABLE';

  @ApiProperty({ enum: ['COMPLETE', 'INCOMPLETE'] })
  @IsIn(['COMPLETE', 'INCOMPLETE'])
  disclosure!: 'COMPLETE' | 'INCOMPLETE';

  @ApiProperty({ enum: ['CONFIRMED', 'MISSING'] })
  @IsIn(['CONFIRMED', 'MISSING'])
  consent!: 'CONFIRMED' | 'MISSING';

  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description: 'Relationship window end (bounded relationship)',
  })
  @IsDateString()
  window_end!: string;
}

/** POST /mentorship/relationships/{id}/check-ins (FR-006). */
export class AlumniMentorshipCheckInDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['OK', 'CONCERN'] })
  @IsIn(['OK', 'CONCERN'])
  status!: 'OK' | 'CONCERN';

  @ApiProperty()
  @IsDateString()
  occurred_at!: string;
}

/** POST /mentorship/relationships/{id}/complaints: routes to safeguarding (FR-006). */
export class AlumniMentorshipComplaintDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['CONDUCT', 'SAFETY', 'CONTACT', 'OTHER'] })
  @IsIn(['CONDUCT', 'SAFETY', 'CONTACT', 'OTHER'])
  category!: 'CONDUCT' | 'SAFETY' | 'CONTACT' | 'OTHER';

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  summary!: string;
}

/** POST /mentorship/relationships/{id}/exit: withdraw or reassign safely (FR-006). */
export class AlumniMentorshipExitDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['EXIT', 'REASSIGN'] })
  @IsIn(['EXIT', 'REASSIGN'])
  mode!: 'EXIT' | 'REASSIGN';

  @ApiProperty({
    enum: [
      'PARTICIPANT_WITHDREW',
      'CONFLICT_FOUND',
      'ELIGIBILITY_CHANGED',
      'WINDOW_ENDED',
      'OTHER',
    ],
  })
  @IsIn([
    'PARTICIPANT_WITHDREW',
    'CONFLICT_FOUND',
    'ELIGIBILITY_CHANGED',
    'WINDOW_ENDED',
    'OTHER',
  ])
  reason_code!: string;
}
