import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ACADEMIC_REASON_MAX } from './academic-publication-common.dto';

export const MODERATION_OUTCOMES = ['CONFIRMED', 'REVISION_REQUESTED'] as const;
export const APPROVAL_DECISIONS = ['APPROVE', 'REJECT'] as const;

/** Record one configured moderation outcome (BP-GRADE-MODERATE-001). */
export class AcademicPublicationModerateGradeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: MODERATION_OUTCOMES })
  @IsIn(MODERATION_OUTCOMES)
  outcome!: (typeof MODERATION_OUTCOMES)[number];

  @ApiProperty({ description: 'Reviewer declares a conflict of interest' })
  @IsBoolean()
  conflict_declared!: boolean;

  @ApiPropertyOptional({ maxLength: ACADEMIC_REASON_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(ACADEMIC_REASON_MAX)
  note?: string;
}

/** Approve or reject one eligible version (BP-GRADE-APPROVE-001). */
export class AcademicPublicationDecideGradeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: APPROVAL_DECISIONS })
  @IsIn(APPROVAL_DECISIONS)
  decision!: (typeof APPROVAL_DECISIONS)[number];

  @ApiProperty({ minLength: 1, maxLength: ACADEMIC_REASON_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  reason!: string;

  @ApiProperty({ description: 'Reviewer declares a conflict of interest' })
  @IsBoolean()
  conflict_declared!: boolean;
}
