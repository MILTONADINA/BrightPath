import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const DECISION_OUTCOMES = ['ADMIT', 'REJECT'] as const;

/**
 * The versions the decision-maker read; a mismatch with the current state is
 * stale. Capacity and policy are named by the exact version row the packet
 * showed, so a capacity or policy change after the packet was read (a newer
 * version for the same programme/period or policy kind) invalidates the basis.
 */
export class DecisionBaseVersionsDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Application version read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  application_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'admission_capacity_versions row the decision packet showed',
  })
  @IsUUID()
  capacity_version_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'admission_policy_versions row the decision packet showed',
  })
  @IsUUID()
  policy_version_id!: string;
}

/**
 * A transparent score shown to the decider. It is stored labelled
 * EVIDENCE_ONLY and is never read to derive the outcome (FR-004).
 */
export class AdmissionsDecisionScoreEvidenceDto {
  @ApiProperty({ minimum: 0, maximum: 1000000, description: 'Score value' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1000000)
  value!: number;

  @ApiProperty({ minimum: 1, maximum: 1000000, description: 'Scale maximum' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1)
  @Max(1000000)
  scale_max!: number;

  @ApiProperty({
    maxLength: 120,
    description: 'Opaque reference of the scoring source and its version',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  source_ref!: string;
}

/**
 * BP-ADMISSION-DECIDE-001 body. `reasons` is required (at least one) and must
 * contain a human reason that does not rest on a score. `conflict_declaration`
 * must be false: a decider who declares a conflict is refused (403) and nothing
 * is written. A client redirect, fee or payment field has no place here.
 */
export class RecordDecisionDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: DECISION_OUTCOMES })
  @IsIn(DECISION_OUTCOMES)
  outcome!: (typeof DECISION_OUTCOMES)[number];

  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 10,
    description: 'Source-linked human reasons for the decision (required)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  reasons!: string[];

  @ApiProperty({ type: () => DecisionBaseVersionsDto })
  @ValidateNested()
  @Type(() => DecisionBaseVersionsDto)
  base_versions!: DecisionBaseVersionsDto;

  @ApiProperty({
    description: 'True when the decider has a declared conflict (refused, 403)',
  })
  @IsBoolean()
  conflict_declaration!: boolean;

  @ApiPropertyOptional({
    type: () => AdmissionsDecisionScoreEvidenceDto,
    nullable: true,
    description: 'Transparent score shown as evidence only; never the basis',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AdmissionsDecisionScoreEvidenceDto)
  score_evidence?: AdmissionsDecisionScoreEvidenceDto | null;
}

/** Duplicate/shared-contact candidate evaluation attached to a decision. */
export class AdmissionsDecisionCandidateWarningDto {
  @ApiProperty({
    description:
      'False when no reviewed candidate source exists; nothing was guessed',
  })
  evaluated!: boolean;

  @ApiProperty({
    enum: ['NO_CANDIDATE_SOURCE', 'NO_CANDIDATES', 'CANDIDATES_PRESENT'],
  })
  status!: 'NO_CANDIDATE_SOURCE' | 'NO_CANDIDATES' | 'CANDIDATES_PRESENT';

  @ApiProperty({
    type: [String],
    description: 'Candidate application ids only; never merged or linked',
  })
  candidate_application_ids!: string[];
}

/** Score stored with a decision, always labelled EVIDENCE_ONLY. */
export class AdmissionsDecisionScoreEvidenceViewDto {
  @ApiProperty({ enum: ['EVIDENCE_ONLY'] })
  label!: 'EVIDENCE_ONLY';

  @ApiProperty()
  value!: number;

  @ApiProperty()
  scale_max!: number;

  @ApiProperty()
  source_ref!: string;
}

/** BP-ADMISSION-DECIDE-001 2xx body (DecisionDto v1). */
export class AdmissionsDecisionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: DECISION_OUTCOMES })
  outcome!: string;

  @ApiProperty({ type: [String] })
  reasons!: string[];

  @ApiProperty()
  decision_version!: number;

  @ApiProperty({ enum: ['PENDING', 'DELIVERED', 'FAILED'] })
  notice_state!: string;

  @ApiProperty()
  intent_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({
    type: () => AdmissionsDecisionScoreEvidenceViewDto,
    nullable: true,
  })
  score_evidence!: AdmissionsDecisionScoreEvidenceViewDto | null;

  @ApiProperty({ type: () => AdmissionsDecisionCandidateWarningDto })
  candidate_warning!: AdmissionsDecisionCandidateWarningDto;
}
