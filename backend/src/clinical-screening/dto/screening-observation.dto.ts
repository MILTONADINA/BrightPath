import { ApiProperty, OmitType } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Record a screening observation. There is no diagnosis, exclusion or outcome
 * field: a screening result is never a diagnosis (BP-HEALTH-SCREENING-001).
 */
export class RecordScreeningObservationDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 64, description: 'Approved protocol identifier' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  protocol_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Approved protocol version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  protocol_version!: number;

  @ApiProperty({ description: 'Measured screening value' })
  @IsNumber({ maxDecimalPlaces: 4 })
  @Max(999999999)
  measured_value!: number;

  @ApiProperty({ maxLength: 32, description: 'Unit of the measured value' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  measured_unit!: string;
}

/**
 * Correct a screening observation: appends the next version of the group. The
 * learner is not re-supplied; the correction stays bound to its observation group.
 */
export class CorrectScreeningObservationDto extends OmitType(
  RecordScreeningObservationDto,
  ['learner_id'] as const,
) {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the correction is based on',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;
}
