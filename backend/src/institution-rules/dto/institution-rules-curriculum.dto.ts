import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { DURATION_UNITS } from '../institution-rules-shapes.helper';
import {
  DECIMAL_STRING,
  InstitutionRulesVersionWriteDto,
} from './institution-rules-common.dto';

/**
 * FR-008 curriculum rule elements. Inner fields are optional at the wire
 * level so an incomplete rule answers 422 INSTITUTION.RULE.INCOMPLETE naming
 * the missing element; types are still validated (400 on a malformed value).
 * No field has a default.
 */
export class InstitutionRulesDurationDto {
  @ApiPropertyOptional({ description: 'Exact decimal string.', nullable: true })
  @IsOptional()
  @Matches(DECIMAL_STRING)
  value?: string;

  @ApiPropertyOptional({ enum: DURATION_UNITS, nullable: true })
  @IsOptional()
  @IsIn(DURATION_UNITS)
  unit?: (typeof DURATION_UNITS)[number];
}

export class InstitutionRulesCreditDto {
  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  system?: string;

  @ApiPropertyOptional({ description: 'Exact decimal string.', nullable: true })
  @IsOptional()
  @Matches(DECIMAL_STRING)
  total_required?: string;

  @ApiPropertyOptional({ maxLength: 60, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  unit_label?: string;
}

export class InstitutionRulesGradeBandDto {
  @ApiProperty({ maxLength: 40 })
  @IsString()
  @Length(1, 40)
  label!: string;

  @ApiProperty({ description: 'Exact decimal string.' })
  @Matches(DECIMAL_STRING)
  minimum!: string;

  @ApiProperty({ description: 'Exact decimal string.' })
  @Matches(DECIMAL_STRING)
  maximum!: string;

  @ApiProperty()
  @IsBoolean()
  passing!: boolean;
}

export class InstitutionRulesGradingDto {
  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  scale_name?: string;

  @ApiPropertyOptional({ type: [InstitutionRulesGradeBandDto], nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => InstitutionRulesGradeBandDto)
  bands?: InstitutionRulesGradeBandDto[];
}

export class InstitutionRulesPracticalDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional({ minimum: 1, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  minimum_hours?: number;
}

export class InstitutionRulesAttachmentDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional({ minimum: 1, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(520)
  minimum_weeks?: number;
}

export class InstitutionRulesCurriculumVersionDto extends InstitutionRulesVersionWriteDto {
  @ApiPropertyOptional({ type: InstitutionRulesDurationDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesDurationDto)
  duration?: InstitutionRulesDurationDto;

  @ApiPropertyOptional({ type: InstitutionRulesCreditDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesCreditDto)
  credit?: InstitutionRulesCreditDto;

  @ApiPropertyOptional({ type: InstitutionRulesGradingDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesGradingDto)
  grading?: InstitutionRulesGradingDto;

  @ApiPropertyOptional({ type: InstitutionRulesPracticalDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesPracticalDto)
  practical?: InstitutionRulesPracticalDto;

  @ApiPropertyOptional({ type: InstitutionRulesAttachmentDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionRulesAttachmentDto)
  attachment?: InstitutionRulesAttachmentDto;
}
