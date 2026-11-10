import {
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  STANDING_CODES,
  type StandingCode,
} from '../academic-standing-decision.helper';

/** FR-023: a reasoned academic standing decision with its notice and appeal deadline. */
export class CreateStandingDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ enum: STANDING_CODES })
  @IsIn(STANDING_CODES)
  standing_code!: StandingCode;

  @ApiProperty({
    minLength: 1,
    maxLength: 200,
    description: 'Programme rule the decision applies',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  programme_rule_ref!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 500,
    description: 'Reference to the evidence relied on',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  evidence_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When notice of the decision was issued',
  })
  @IsDateString()
  notice_issued_at!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Appeal deadline (after the notice)',
  })
  @IsDateString()
  appeal_deadline!: string;
}
