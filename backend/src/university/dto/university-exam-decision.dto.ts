import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { REGISTRATION_DECISION_STATUSES } from '../university-exam-decision.helper';
import type { RegistrationDecisionStatus } from '../university-exam-decision.helper';

/** POST /university/exams/registrations/:id/decisions (FR-004). */
export class RecordRegistrationDecisionDto {
  @ApiProperty({
    description: 'Target decision state',
    enum: REGISTRATION_DECISION_STATUSES,
  })
  @IsEnum(REGISTRATION_DECISION_STATUSES)
  to_status!: RegistrationDecisionStatus;

  @ApiProperty({
    description: 'Reason recorded with the decision',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description:
      'Client idempotency key; a replay returns the original decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
