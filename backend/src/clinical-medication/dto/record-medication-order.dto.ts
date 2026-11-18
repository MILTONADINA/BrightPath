import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Record a medication order version. There is no dose field: the software never
 * invents a dosage. The order carries references to the medication, the
 * prescriber's approved dosing statement and the reviewed safety input
 * (BP-HEALTH-MEDICATION-ORDER-001). The prescriber is the authenticated actor.
 */
export class RecordMedicationOrderDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 64, description: 'Medication catalogue reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  medication_ref!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Reference to the prescriber approved dosing statement',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  dose_instruction_ref!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Reference to the reviewed safety input for this order',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  safety_review_ref!: string;
}
