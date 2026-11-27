import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
} from './academic-publication-common.dto';

export const APPEAL_OUTCOMES = ['CONFIRM', 'REMAND', 'CORRECT'] as const;

/** File one grade appeal (BP-GRADE-APPEAL-001). */
export class AcademicPublicationFileAppealDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  grounds!: string;

  @ApiProperty({
    type: [String],
    description:
      'Evidence references (document ids); count checked against policy',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  evidence_refs!: string[];
}

/** Decide one appeal: confirm, remand or correct (BP-GRADE-APPEAL-001). */
export class AcademicPublicationResolveAppealDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: APPEAL_OUTCOMES })
  @IsIn(APPEAL_OUTCOMES)
  outcome!: (typeof APPEAL_OUTCOMES)[number];

  @ApiProperty({ minLength: 1, maxLength: ACADEMIC_REASON_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  reason!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: ACADEMIC_REASON_MAX,
    description: 'Notice of the next review path',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  next_review_notice!: string;

  @ApiPropertyOptional({ description: 'Required when outcome is CORRECT' })
  @IsOptional()
  @IsString()
  @Matches(ACADEMIC_DECIMAL_PATTERN)
  corrected_value?: string;

  @ApiProperty({ description: 'Reviewer declares a conflict of interest' })
  @IsBoolean()
  conflict_declared!: boolean;
}
