import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ATTEMPT_KINDS } from '../university-exam-attempt.helper';
import type { AttemptKind } from '../university-exam-attempt.helper';

/** POST /university/exams/registrations/:id/attempts (FR-006). */
export class RecordExamAttemptDto {
  @ApiProperty({ description: 'Attempt kind', enum: ATTEMPT_KINDS })
  @IsEnum(ATTEMPT_KINDS)
  attempt_kind!: AttemptKind;

  @ApiProperty({
    description: 'Reason for the additional attempt',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
