import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class TertiaryRequestExcuseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() session_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved EXCUSE policy version',
  })
  @IsUUID()
  policy_rule_id!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'A reason category of the approved policy',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  reason_category!: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Minimum (non-clinical) evidence reference',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  minimum_evidence?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 5,
    description:
      'Restricted health-evidence references; stored quarantined until scanned',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  health_evidence_refs?: string[];
}

export const TERTIARY_EXCUSE_OUTCOMES = ['APPROVED', 'REJECTED'] as const;

export class TertiaryDecideExcuseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: TERTIARY_EXCUSE_OUTCOMES })
  @IsIn(TERTIARY_EXCUSE_OUTCOMES as unknown as string[])
  outcome!: (typeof TERTIARY_EXCUSE_OUTCOMES)[number];

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'A denominator effect of the approved policy',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  denominator_effect?: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Current decision version (0 when undecided)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

/** The operational outcome: all an ordinary lecturer ever receives. */
export class TertiaryExcuseOutcomeViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: ['REQUESTED', 'APPROVED', 'REJECTED'] })
  outcome!: string;
  @ApiProperty({ type: String, nullable: true }) denominator_effect!:
    string | null;
  @ApiProperty() decision_version!: number;
}

export class TertiaryExcuseEvidenceItemDto {
  @ApiProperty({ enum: ['QUARANTINED', 'CLEAN'] }) scan_state!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null while quarantined: grants no authority',
  })
  reference!: string | null;
}

export class TertiaryExcuseEvidenceViewDto extends TertiaryExcuseOutcomeViewDto {
  @ApiProperty({ type: [TertiaryExcuseEvidenceItemDto] })
  evidence!: TertiaryExcuseEvidenceItemDto[];
}
