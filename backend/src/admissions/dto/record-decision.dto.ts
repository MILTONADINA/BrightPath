import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const DECISION_OUTCOMES = ['ADMIT', 'REJECT'] as const;

/** The versions the decision-maker read; a mismatch with the current state is stale. */
export class DecisionBaseVersionsDto {
  @ApiProperty({ minimum: 1, description: 'Application version read' })
  @IsInt()
  @Min(1)
  application_version!: number;
}

/**
 * BP-ADMISSION-DECIDE-001 body. `reasons` is required (at least one). A score
 * or client redirect has no field here and cannot be the decision basis.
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
    description: 'Reasons for the decision (required)',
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
}
