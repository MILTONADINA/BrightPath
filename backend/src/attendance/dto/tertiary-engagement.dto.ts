import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import {
  TertiaryPageMetaDto,
  TertiaryAttendanceDecisionPageQueryDto,
} from './tertiary-attendance-decisions.dto';

export class TertiaryEngagementQueryDto extends TertiaryAttendanceDecisionPageQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Approved ENGAGEMENT_MODEL rule version',
  })
  @IsUUID()
  model_rule_id!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cohort_key?: string;
}

export class TertiaryEngagementItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() cohort_key!: string;
  @ApiProperty() cohort_size!: number;
  @ApiProperty() source_complete!: boolean;
  @ApiProperty({
    description:
      'False when suppressed; then indicator and interpretation are null',
  })
  published!: boolean;
  @ApiProperty({ nullable: true, type: 'object', additionalProperties: true })
  indicator!: Record<string, unknown> | null;
  @ApiProperty({ type: String, nullable: true }) interpretation!: string | null;
  @ApiProperty({ type: String, nullable: true }) suppression!: string | null;
  @ApiProperty() human_review!: boolean;
  @ApiProperty() contestation_state!: string;
}

export class TertiaryComputeEngagementDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'ENGAGEMENT_MODEL rule version in force',
  })
  @IsUUID()
  model_rule_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Course offering of the school' })
  @IsUUID()
  offering_id!: string;
}

export class TertiaryEngagementComputationDto {
  @ApiProperty({ enum: ['AVAILABLE', 'NOT_AVAILABLE'] })
  availability!: 'AVAILABLE' | 'NOT_AVAILABLE';
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  indicator_id!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    enum: ['NOT_RECORDED', 'GROUP_TOO_SMALL', 'MODEL_SUPPRESSED'],
  })
  reason!: string | null;
}

export class TertiaryEngagementPageDto {
  @ApiProperty({
    enum: ['AVAILABLE', 'NOT_AVAILABLE'],
    description: 'NOT_AVAILABLE when this page publishes no figure',
  })
  availability!: 'AVAILABLE' | 'NOT_AVAILABLE';
  @ApiProperty({
    description:
      'Model version and purpose the outputs rest on; null when unapproved',
  })
  model!: { model_version: string; purpose: string } | null;
  @ApiProperty({ type: [TertiaryEngagementItemDto] })
  data!: TertiaryEngagementItemDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
  @ApiProperty({
    description:
      'Fixed statement: an indicator prompts human review and never decides an academic consequence',
  })
  decides_academic_consequence!: false;
}
