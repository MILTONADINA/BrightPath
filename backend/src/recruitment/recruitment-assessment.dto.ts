import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { IsScoreMap } from './recruitment-field-shape.validators';

/**
 * Record one interviewer's scorecard against the approved criterion revision
 * (FR-005). `scores` keys must be exactly the requisition's essential criteria;
 * `notes` is minimised free text kept on the scorecard only.
 */
export class RecordRecruitmentAssessmentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same scorecard.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The approved requisition revision whose criteria are scored.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  criterion_version!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: 'One numeric score per essential criterion.',
  })
  @IsObject()
  @IsScoreMap()
  scores!: Record<string, number>;

  @ApiProperty({
    required: false,
    maxLength: 500,
    description: 'Minimised interview notes (no accommodation details).',
  })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  notes?: string;
}

/**
 * Record a reasonable accommodation for an application (FR-005). Kept in its own
 * table with its own audience; it is never part of a scorecard or decision packet.
 */
export class RecordRecruitmentAccommodationDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id; a replay returns the same accommodation record.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 500,
    description: 'The accommodation requested or agreed.',
  })
  @IsString()
  @Length(1, 500)
  note!: string;
}
