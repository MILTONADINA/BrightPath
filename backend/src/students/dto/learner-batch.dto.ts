import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/** BP-LEARNER-ONBOARD-BATCH-001 bound (K14 ruling; O-22-5): at most 1,500 items. */
export const LEARNER_ONBOARDING_BATCH_MAX_ITEMS = 1500;

/** One learner in an onboarding batch. Minimum data only; no guardian, no enrolment. */
export class LearnerOnboardingRowDto {
  @ApiProperty({
    description:
      'Client-generated UUID for this learner. Resend the same value to restart a batch without creating a duplicate learner.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Learner first name', example: 'Amina' })
  @IsString()
  @Matches(/\S/, { message: 'first_name must not be blank' })
  @MaxLength(100)
  first_name!: string;

  @ApiProperty({ description: 'Learner last name', example: 'Okafor' })
  @IsString()
  @Matches(/\S/, { message: 'last_name must not be blank' })
  @MaxLength(100)
  last_name!: string;

  @ApiProperty({
    description: 'School admission number',
    example: 'ADM-2026-001',
  })
  @IsString()
  @Matches(/\S/, { message: 'admission_number must not be blank' })
  @MaxLength(100)
  admission_number!: string;

  @ApiProperty({
    description: 'Date of birth (ISO 8601)',
    example: '2012-03-15',
  })
  @IsDateString()
  date_of_birth!: string;

  @ApiProperty({
    description: 'Gender',
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
  })
  @IsIn(['male', 'female', 'other', 'prefer_not_to_say'])
  gender!: string;
}

/** Learner onboarding batch: validated as a whole, then committed in bounded chunks. */
export class CreateLearnerOnboardingBatchDto {
  @ApiProperty({
    description: `Learners to onboard (1 to ${LEARNER_ONBOARDING_BATCH_MAX_ITEMS})`,
    type: [LearnerOnboardingRowDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(LEARNER_ONBOARDING_BATCH_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => LearnerOnboardingRowDto)
  learners!: LearnerOnboardingRowDto[];
}
