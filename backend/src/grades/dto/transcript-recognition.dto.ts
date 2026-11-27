import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** FR-025 / US-90.13: record an award decision with the learner's consent state. */
export class RecordAwardDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ maxLength: 100, description: 'Award identifier' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  award_code!: string;

  @ApiProperty({ enum: ['approved', 'pending', 'withdrawn'] })
  @IsIn(['approved', 'pending', 'withdrawn'])
  status!: 'approved' | 'pending' | 'withdrawn';

  @ApiProperty({
    enum: ['granted', 'not_recorded', 'withdrawn'],
    description:
      'Learner consent for disclosure. Completing a programme never implies granted.',
  })
  @IsIn(['granted', 'not_recorded', 'withdrawn'])
  consent!: 'granted' | 'not_recorded' | 'withdrawn';

  @ApiProperty({
    format: 'uuid',
    required: false,
    description:
      'FR-022: the award decision this row corrects. The original row is kept; this row is the new current state for the award.',
  })
  @IsOptional()
  @IsUUID()
  corrects_decision_id?: string;
}

/** FR-025 / US-90.13: approve the recognition fields one issuer may disclose. */
export class ApproveDisclosurePolicyDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({
    type: [String],
    description: 'Award codes this issuer may publish on a transcript.',
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  disclosed_recognition_fields!: string[];
}

/** FR-025 / US-90.13: read the recognition fields a transcript for an issuer may carry. */
export class RecognitionFieldsQueryDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;
}
