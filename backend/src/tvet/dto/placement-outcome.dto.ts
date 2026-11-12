import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const PLACEMENT_OUTCOME_KINDS = [
  'completed',
  'incomplete',
  'suspended',
  'terminated',
] as const;
export type PlacementOutcomeKind = (typeof PLACEMENT_OUTCOME_KINDS)[number];

/** A reference to evidence that already exists for the placement (feature-92 FR-012). */
export class PlacementOutcomeEvidenceRefDto {
  @ApiProperty({ enum: ['log_entry', 'assessment_component'] })
  @IsIn(['log_entry', 'assessment_component'])
  kind!: 'log_entry' | 'assessment_component';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

/** POST /tvet/attachments/:id/outcomes body (feature-92 FR-012). */
export class PlacementOutcomeDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-outcome-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The placement version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    enum: PLACEMENT_OUTCOME_KINDS,
    description:
      'completed is only accepted when the approved assessment schema rule is met; no date ever implies it',
  })
  @IsIn(PLACEMENT_OUTCOME_KINDS)
  outcome_kind!: PlacementOutcomeKind;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;

  @ApiProperty({
    type: [PlacementOutcomeEvidenceRefDto],
    description:
      'Log entries or assessment components of this placement the decision rests on; required for completed',
  })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PlacementOutcomeEvidenceRefDto)
  evidence_refs!: PlacementOutcomeEvidenceRefDto[];
}
