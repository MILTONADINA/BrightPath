import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

/**
 * POST /tvet/attachments/:id/plan-obligations body (feature-92 FR-006). The
 * values are the plan's own: no default is supplied for any of them.
 */
export class PublishPlanObligationsDto {
  @ApiProperty({
    maxLength: 128,
    description:
      'Client intent identity; a retry with the same value replays the stored version',
    example: 'intent-plan-obligations-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Next obligations version (current + 1)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({
    minimum: 1,
    description: 'Approved placement duration in days',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  duration_days!: number;

  @ApiProperty({
    minimum: 0,
    maximum: 100,
    description: 'Minimum attendance percentage',
  })
  @IsInt()
  @Min(0)
  @Max(100)
  attendance_min_percent!: number;

  @ApiProperty({ minimum: 1, description: 'Log-entry frequency in days' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  log_frequency_days!: number;

  @ApiProperty({
    minimum: 1,
    description: 'Minimum verified evidence items per log period',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  min_evidence_items!: number;

  @ApiProperty({
    type: [String],
    description: 'Further evidence obligations, as plan-owned text',
    maxItems: 20,
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  evidence_obligations!: string[];
}

/** POST /tvet/attachments/:id/start body (feature-92 FR-005). */
export class StartAttachmentDto {
  @ApiProperty({
    maxLength: 128,
    description:
      'Client intent identity; a retry with the same value returns the stored start',
    example: 'intent-placement-start-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}
