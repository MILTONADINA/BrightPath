import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EXCUSED_TREATMENTS } from '../tertiary-policy-rules.helper';
import {
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryPageMetaDto,
} from './tertiary-attendance-decisions.dto';
import {
  TertiaryEngagementItemDto,
  TertiaryEngagementPageDto,
} from './tertiary-engagement.dto';

/** The marks a programme rule may count. Excused has its own treatment. */
export const COUNTABLE_STATUSES = ['present', 'late', 'half_day'] as const;
export const LIFECYCLE_KINDS = ['ELIGIBILITY', 'ENGAGEMENT_MODEL'] as const;
export type LifecycleKind = (typeof LIFECYCLE_KINDS)[number];

/** LB-08-SUPPRESSION: staff-internal learner aggregates never go below five. */
export const ENGAGEMENT_COHORT_FLOOR = 5;

const NOT_BLANK = /\S/;

class SchoolIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Must be the acting school' })
  @IsUUID()
  organization_id!: string;
}

export class TertiaryDraftProgrammeRuleDto extends SchoolIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty()
  @IsBoolean()
  requires_attendance!: boolean;

  @ApiProperty({ enum: COUNTABLE_STATUSES, isArray: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(COUNTABLE_STATUSES, { each: true })
  counted_statuses!: string[];

  @ApiProperty({
    minimum: 1,
    maximum: 100,
    description: 'Shown to the person deciding; it decides nothing by itself',
  })
  @IsInt()
  @Min(1)
  @Max(100)
  minimum_share_percent!: number;

  @ApiProperty({ enum: EXCUSED_TREATMENTS })
  @IsIn(EXCUSED_TREATMENTS)
  excused_treatment!: string;
}

export class TertiaryDraftEngagementRuleDto extends SchoolIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  purpose!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(1000)
  interpretation!: string;

  @ApiProperty({ minimum: ENGAGEMENT_COHORT_FLOOR, maximum: 1000 })
  @IsInt()
  @Min(ENGAGEMENT_COHORT_FLOOR)
  @Max(1000)
  minimum_cohort!: number;

  @ApiProperty()
  @IsBoolean()
  purpose_withdrawn!: boolean;

  @ApiProperty()
  @IsBoolean()
  bias_evidence_valid!: boolean;
}

export class TertiaryPublishRuleDto extends SchoolIntentDto {
  @ApiProperty({ minimum: 1, description: 'The version number reviewed' })
  @IsInt()
  @Min(1)
  version_no!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class TertiarySchoolPageQueryDto extends TertiaryAttendanceDecisionPageQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Must be the acting school' })
  @IsUUID()
  organization_id!: string;
}

export class TertiaryRuleListQueryDto extends TertiarySchoolPageQueryDto {
  @ApiProperty({ enum: LIFECYCLE_KINDS })
  @IsIn(LIFECYCLE_KINDS)
  kind!: LifecycleKind;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programme_id?: string;
}

export class TertiaryEngagementFiguresQueryDto extends TertiarySchoolPageQueryDto {
  @ApiProperty({ format: 'uuid', description: 'A published definition' })
  @IsUUID()
  model_rule_id!: string;
}

export class TertiaryRuleViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ type: String, nullable: true }) programme_id!: string | null;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['DRAFT', 'APPROVED', 'RETIRED'] }) status!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  rule!: Record<string, unknown>;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drafted_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_from!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;
  @ApiProperty({
    description: 'True for a draft only the reader did not write and is newest',
  })
  can_publish!: boolean;
}

export class TertiaryRulePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TertiaryRuleViewDto], maxItems: 100 })
  data!: TertiaryRuleViewDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
}

export class TertiaryRuleProgrammeDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}

export class TertiaryRuleProgrammePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TertiaryRuleProgrammeDto], maxItems: 100 })
  data!: TertiaryRuleProgrammeDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
}

export class TertiaryRuleEngagementPageDto extends TertiaryEngagementPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TertiaryEngagementItemDto], maxItems: 100 })
  declare data: TertiaryEngagementItemDto[];
}
