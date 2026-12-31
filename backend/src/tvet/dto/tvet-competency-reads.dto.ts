import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { TvetCompetencySchoolQueryDto } from './tvet-competency-versions.dto';
import {
  TvetCompetencyAttemptView,
  TvetCompetencyAwardDecisionView,
} from './tvet-competency-response.dto';

export class TvetCompetencyReadQueryDto extends PickType(
  TvetCompetencySchoolQueryDto,
  ['organization_id'] as const,
) {}

/** Keyset paging: `after` is the `next_cursor` of the previous page. */
class TvetCompetencyKeysetQueryDto extends TvetCompetencyReadQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class TvetCompetencyAttemptListQueryDto extends TvetCompetencyKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  unit_version_id!: string;
}

export class TvetCompetencyAwardDecisionListQueryDto extends TvetCompetencyKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  program_id!: string;
}

class TvetCompetencyKeysetPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: 'integer', maximum: 100 }) limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class TvetCompetencyAttemptPageView extends TvetCompetencyKeysetPageView {
  @ApiProperty({ type: [TvetCompetencyAttemptView], maxItems: 100 })
  data!: TvetCompetencyAttemptView[];
}

export class TvetCompetencyAwardDecisionPageView extends TvetCompetencyKeysetPageView {
  @ApiProperty({ type: [TvetCompetencyAwardDecisionView], maxItems: 100 })
  data!: TvetCompetencyAwardDecisionView[];
}

class TvetCompetencyVocabularyView {
  @ApiProperty({ type: [String] }) competent!: string[];
  @ApiProperty({ type: [String] }) notYetCompetent!: string[];
}

class TvetCompetencyComponentView {
  @ApiProperty({ type: String }) key!: string;
  @ApiProperty({ type: [String] }) evidenceForms!: string[];
}

class TvetCompetencyCompositionView {
  @ApiProperty({ enum: ['all', 'any', 'at_least'] }) kind!: string;
  @ApiProperty({ type: [String] }) components!: string[];
  @ApiProperty({ type: 'integer', required: false }) n?: number;
}

class TvetCompetencyAccommodationRuleView {
  @ApiProperty({ type: String }) key!: string;
  @ApiProperty({ type: String }) componentKey!: string;
  @ApiProperty({ type: String }) evidenceForm!: string;
}

class TvetCompetencyAssessorAuthorityView {
  @ApiProperty({ type: Boolean }) requireQualification!: boolean;
  @ApiProperty({ type: Boolean }) requireIndependence!: boolean;
  @ApiProperty({ type: Boolean }) requireSecondAssessor!: boolean;
}

class TvetCompetencyAttemptPolicyView {
  @ApiProperty({ type: 'integer' }) maxAttempts!: number;
  @ApiProperty({ type: 'integer', nullable: true }) windowDays!: number | null;
  @ApiProperty({ type: 'integer', nullable: true })
  minIntervalDays!: number | null;
  @ApiProperty({ type: Boolean }) costRequired!: boolean;
  @ApiProperty({ type: [String] }) safetyPreconditions!: string[];
  @ApiProperty({ type: String }) appealRoute!: string;
  @ApiProperty({ type: String, nullable: true })
  remedialSupport!: string | null;
}

class TvetCompetencyAwardRuleView {
  @ApiProperty({ type: [String] }) requiredUnitKeys!: string[];
}

/** `parseTvetCompetencyRule` of one approved stored version. */
export class TvetCompetencyRuleVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: TvetCompetencyVocabularyView })
  vocabulary!: TvetCompetencyVocabularyView;
  @ApiProperty({ type: [TvetCompetencyComponentView] })
  components!: TvetCompetencyComponentView[];
  @ApiProperty({ type: TvetCompetencyCompositionView })
  composition!: TvetCompetencyCompositionView;
  @ApiProperty({ type: [TvetCompetencyAccommodationRuleView] })
  accommodations!: TvetCompetencyAccommodationRuleView[];
  @ApiProperty({ type: TvetCompetencyAssessorAuthorityView })
  assessorAuthority!: TvetCompetencyAssessorAuthorityView;
  @ApiProperty({ type: TvetCompetencyAttemptPolicyView, nullable: true })
  attemptPolicy!: TvetCompetencyAttemptPolicyView | null;
  @ApiProperty({ type: TvetCompetencyAwardRuleView, nullable: true })
  awardRule!: TvetCompetencyAwardRuleView | null;
}
