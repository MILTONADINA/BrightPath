import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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

/** One safety check result. The check code is a school-configured name. */
export class MedicationSafetyCheckDto {
  @ApiProperty({ maxLength: 64, description: 'Configured check code' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  check_code!: string;

  @ApiProperty({ description: 'True only when the check was confirmed' })
  @IsBoolean()
  passed!: boolean;
}

/**
 * Record one medication administration against exactly one order version. There is
 * no dose field: the dose is the order's, never the request's. `learner_id` must
 * match the order's learner (wrong patient is refused).
 */
export class RecordMedicationAdministrationDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID the dose is for' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 1000000,
    description: 'Order version the nurse read and is administering',
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  order_version!: number;

  @ApiProperty({ type: [MedicationSafetyCheckDto], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => MedicationSafetyCheckDto)
  checks!: MedicationSafetyCheckDto[];
}
