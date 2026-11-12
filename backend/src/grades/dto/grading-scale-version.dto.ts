import {
  ArrayMaxSize,
  ArrayMinSize,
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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const DECIMAL = /^-?(0|[1-9][0-9]*)(\.[0-9]{1,4})?$/;

/** FR-003: one band over the declared input unit; endpoints are explicit. */
export class GradingScaleBandDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  @MaxLength(64)
  label!: string;

  @ApiProperty({ example: '70', description: 'Exact decimal lower endpoint' })
  @IsString()
  @Matches(DECIMAL)
  lower!: string;

  @ApiProperty({ example: '100', description: 'Exact decimal upper endpoint' })
  @IsString()
  @Matches(DECIMAL)
  upper!: string;

  @ApiProperty({ description: 'true = lower endpoint belongs to the band' })
  @IsBoolean()
  lower_inclusive!: boolean;

  @ApiProperty({ description: 'true = upper endpoint belongs to the band' })
  @IsBoolean()
  upper_inclusive!: boolean;

  @ApiProperty({ example: '4', description: 'Exact decimal grade points' })
  @IsString()
  @Matches(DECIMAL)
  points!: string;
}

/** FR-003: a declared rounding stage; the only change allowed before banding. */
export class GradingScaleRoundingDto {
  @ApiProperty({ enum: ['before_banding'] })
  @IsIn(['before_banding'])
  stage!: 'before_banding';

  @ApiProperty({ minimum: 0, maximum: 4 })
  @IsInt()
  @Min(0)
  @Max(4)
  places!: number;

  @ApiProperty({ enum: ['half_up'] })
  @IsIn(['half_up'])
  mode!: 'half_up';
}

/**
 * FR-003 / US-90.2: an activated grading scale version. The service refuses a
 * scale with a gap or overlap for any representable input (422) before writing.
 */
export class ActivateGradingScaleDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client idempotency key. A retry returns the same version.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ example: 'percent', description: 'Declared input unit' })
  @IsString()
  @MaxLength(32)
  input_unit!: string;

  @ApiProperty({
    minimum: 0,
    maximum: 4,
    description: 'Input grid decimal places',
  })
  @IsInt()
  @Min(0)
  @Max(4)
  resolution_places!: number;

  @ApiProperty({ example: '0' })
  @IsString()
  @Matches(DECIMAL)
  domain_min!: string;

  @ApiProperty({ example: '100' })
  @IsString()
  @Matches(DECIMAL)
  domain_max!: string;

  @ApiPropertyOptional({ type: GradingScaleRoundingDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => GradingScaleRoundingDto)
  rounding?: GradingScaleRoundingDto | null;

  @ApiProperty({ type: [GradingScaleBandDto] })
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @Type(() => GradingScaleBandDto)
  bands!: GradingScaleBandDto[];
}

/** FR-003 / FR-005: look up the band for one input under the scale in force. */
export class GradingScaleBandQueryDto {
  @ApiProperty({ example: '69.5', description: 'Exact decimal input' })
  @IsString()
  @Matches(DECIMAL)
  value!: string;

  @ApiProperty({ example: 'percent', description: 'Must equal the scale unit' })
  @IsString()
  @MaxLength(32)
  unit!: string;
}
