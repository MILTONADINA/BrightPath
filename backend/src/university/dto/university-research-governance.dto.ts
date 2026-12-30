import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RESEARCH_FAMILY_CANDIDATES } from '../research-authority.helper';

const NOT_BLANK = /\S/;
export const RESEARCH_FAMILIES = Object.keys(RESEARCH_FAMILY_CANDIDATES);

export class PublishDecisionVocabularyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(50)
  version!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(NOT_BLANK, { each: true })
  @MaxLength(100, { each: true })
  labels!: string[];
}

export class PublishExaminerRuleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1000000)
  version!: number;

  @ApiProperty({ description: 'Stated by the programme; no default' })
  @IsBoolean()
  external_examiner_required!: boolean;

  @ApiProperty({ description: 'Stated by the programme; no default' })
  @IsBoolean()
  viva_required!: boolean;
}

export class ActivateResearchFamilyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: RESEARCH_FAMILIES })
  @IsIn(RESEARCH_FAMILIES)
  family!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @Matches(NOT_BLANK)
  @MaxLength(100)
  profile_version!: string;
}

export class ResearchGovernanceListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programme_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

class GovernedRecordView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}

export class DecisionVocabularyView extends GovernedRecordView {
  @ApiProperty({ format: 'uuid' })
  programme_id!: string;

  @ApiProperty()
  version!: string;

  @ApiProperty({ type: [String] })
  labels!: string[];

  @ApiProperty({ format: 'date-time' })
  valid_from!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
}

export class ExaminerRuleView extends GovernedRecordView {
  @ApiProperty({ format: 'uuid' })
  programme_id!: string;

  @ApiProperty()
  version!: number;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  external_examiner_required!: boolean | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  viva_required!: boolean | null;

  @ApiProperty({ format: 'date-time' })
  valid_from!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
}

export class ResearchFamilyActivationView extends GovernedRecordView {
  @ApiProperty()
  family!: string;

  @ApiProperty()
  profile_version!: string;

  @ApiProperty({ format: 'date-time' })
  activated_at!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
}

export class GovernancePageMeta {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class DecisionVocabularyPage {
  @ApiProperty({ type: [DecisionVocabularyView] })
  data!: DecisionVocabularyView[];

  @ApiProperty({ type: GovernancePageMeta })
  meta!: GovernancePageMeta;
}

export class ExaminerRulePage {
  @ApiProperty({ type: [ExaminerRuleView] })
  data!: ExaminerRuleView[];

  @ApiProperty({ type: GovernancePageMeta })
  meta!: GovernancePageMeta;
}

export class ResearchFamilyActivationPage {
  @ApiProperty({ type: [ResearchFamilyActivationView] })
  data!: ResearchFamilyActivationView[];

  @ApiProperty({ type: GovernancePageMeta })
  meta!: GovernancePageMeta;
}
