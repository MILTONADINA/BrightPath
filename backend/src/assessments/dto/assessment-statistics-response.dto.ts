import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

const PASS_NULL =
  'null when the assessment has no passing_marks: the pass threshold is not configured and no pass/fail statistic is reported.';

/** INV-TRUTH-021/026: exact grade cardinalities precede rounded display rates. */
export class AssessmentStatisticsResponseDto {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  declare count: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
    nullable: true,
    description: PASS_NULL,
  })
  @ValidateIf((o: AssessmentStatisticsResponseDto) => o.passed !== null)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  declare passed: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
    nullable: true,
    description: PASS_NULL,
  })
  @ValidateIf((o: AssessmentStatisticsResponseDto) => o.failed !== null)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  declare failed: number | null;

  @ApiProperty({ type: Number })
  @IsNumber()
  declare average: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 100,
    nullable: true,
    description: PASS_NULL,
  })
  @ValidateIf((o: AssessmentStatisticsResponseDto) => o.passRate !== null)
  @IsInt()
  @Min(0)
  @Max(100)
  declare passRate: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 100,
    nullable: true,
    description: PASS_NULL,
  })
  @ValidateIf((o: AssessmentStatisticsResponseDto) => o.failRate !== null)
  @IsInt()
  @Min(0)
  @Max(100)
  declare failRate: number | null;

  @ApiProperty({ type: Number })
  @IsNumber()
  declare highest: number;

  @ApiProperty({ type: Number })
  @IsNumber()
  declare lowest: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'The assessment passing_marks used for passed/failed; null when not configured.',
  })
  @ValidateIf((o: AssessmentStatisticsResponseDto) => o.passThreshold !== null)
  @IsNumber()
  declare passThreshold: number | null;

  @ApiProperty({ type: Boolean })
  @IsBoolean()
  declare passThresholdConfigured: boolean;
}
