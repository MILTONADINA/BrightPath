import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-015 / FR-013: a versioned conduct policy for one school. The appeal window
 * is a configured value; no default is supplied when it is omitted.
 */
export class CreateConductPolicyVersionDto {
  @ApiProperty({
    description:
      'Client intent; it identifies the version written, so a repeat writes nothing',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) the policy governs',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Competent jurisdiction', maxLength: 60 })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  jurisdiction!: string;

  @ApiProperty({
    description: 'Instant this version takes effect',
    format: 'date-time',
  })
  @IsDateString()
  effective_from!: string;

  @ApiPropertyOptional({
    description: 'Instant this version expires',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString()
  effective_until?: string;

  @ApiPropertyOptional({
    description: 'Approved proof standard for allegation decisions',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  proof_standard?: string;

  @ApiPropertyOptional({
    description: 'Appeal window in days',
    minimum: 1,
    maximum: 365,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  appeal_window_days?: number;

  @ApiPropertyOptional({
    description:
      'Minimum aggregate cell size; no default, aggregates refuse until configured',
    minimum: 1,
    maximum: 1000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  aggregate_min_cell_size?: number;

  @ApiPropertyOptional({
    description:
      'Sanction types the school policy permits; no default, sanctions refuse until configured',
    type: [String],
    maxItems: 20,
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  allowed_outcome_types?: string[];
}

/** FR-013: one appeal of a substantiated, final hearing finding. */
export class ConductFileAppealDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay yields one appeal',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Whether the appeal channel is available to the learner',
  })
  @IsBoolean()
  channel_available!: boolean;

  @ApiPropertyOptional({
    description: 'Approved late-filing exception id',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  deadline_exception_id?: string;

  @ApiPropertyOptional({
    description: 'Approved accessibility or outage exception id',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  channel_exception_id?: string;
}

/** FR-013: a reasoned appeal decision that upholds or overturns the finding. */
export class DecideAppealDto {
  @ApiProperty({ description: 'Client-generated intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['upheld', 'overturned'] })
  @IsIn(['upheld', 'overturned'])
  outcome!: 'upheld' | 'overturned';

  @ApiProperty({ description: 'Reasons for the decision', maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reasons!: string;
}
