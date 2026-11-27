import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import {
  COMPETENCY_STATUSES,
  COMPOSITION_EVIDENCE,
  COMPOSITION_OPERATORS,
} from '../institution-rules-shapes.helper';
import {
  DECIMAL_STRING,
  InstitutionRulesVersionWriteDto,
} from './institution-rules-common.dto';

/** FR-006: one competency in an accreditor's own vocabulary. */
export class InstitutionRulesCompetencyDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Length(1, 80)
  code!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @Length(1, 300)
  title!: string;

  @ApiProperty({
    enum: COMPETENCY_STATUSES,
    description:
      'A retired competency stays on old assessments; new ones cannot use it.',
  })
  @IsIn(COMPETENCY_STATUSES)
  status!: (typeof COMPETENCY_STATUSES)[number];
}

/** FR-006: one result term exactly as the accreditor words it. */
export class InstitutionRulesResultTermDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Length(1, 80)
  term!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  label!: string;
}

export class InstitutionRulesVocabularyVersionDto extends InstitutionRulesVersionWriteDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  accreditor_name!: string;

  @ApiProperty({ type: [InstitutionRulesCompetencyDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => InstitutionRulesCompetencyDto)
  competencies!: InstitutionRulesCompetencyDto[];

  @ApiProperty({ type: [InstitutionRulesResultTermDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => InstitutionRulesResultTermDto)
  result_terms!: InstitutionRulesResultTermDto[];
}

/** FR-007: one regulator authority version entered as reviewed data. */
export class InstitutionRulesRegulatorVersionDto extends InstitutionRulesVersionWriteDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  regulator_name!: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2 code.', example: 'ZZ' })
  @Matches(/^[A-Z]{2}$/)
  jurisdiction_country!: string;

  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  effective_from!: string;
}

export class InstitutionRulesCompositionComponentDto {
  @ApiProperty({ enum: COMPOSITION_EVIDENCE })
  @IsIn(COMPOSITION_EVIDENCE)
  evidence!: (typeof COMPOSITION_EVIDENCE)[number];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @Length(1, 80, { each: true })
  satisfying_terms?: string[];

  @ApiPropertyOptional({ description: 'Exact decimal string.' })
  @IsOptional()
  @Matches(DECIMAL_STRING)
  minimum_score?: string;

  @ApiPropertyOptional({ description: 'Exact decimal string.' })
  @IsOptional()
  @Matches(DECIMAL_STRING)
  maximum_score?: string;
}

/** FR-007: the theory/practical composition as data of the authority version. */
export class InstitutionRulesCompositionRuleDto {
  @ApiProperty({ enum: COMPOSITION_OPERATORS })
  @IsIn(COMPOSITION_OPERATORS)
  operator!: (typeof COMPOSITION_OPERATORS)[number];

  @ApiProperty({ type: [InstitutionRulesCompositionComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => InstitutionRulesCompositionComponentDto)
  components!: InstitutionRulesCompositionComponentDto[];

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Length(1, 80)
  award_term!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Length(1, 80)
  not_awarded_term!: string;
}

/**
 * FR-007: bind a programme's certification to the exact regulator authority
 * and accreditor vocabulary versions. The authority ids are optional at the
 * wire level only so an absent selection answers 422
 * INSTITUTION.AUTHORITY.REQUIRED instead of a generic 400.
 */
export class InstitutionRulesCertificationVersionDto extends InstitutionRulesVersionWriteDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  regulator_authority_version_id?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  accreditor_vocabulary_version_id?: string;

  @ApiPropertyOptional({
    type: InstitutionRulesCompositionRuleDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesCompositionRuleDto)
  composition_rule?: InstitutionRulesCompositionRuleDto;
}
