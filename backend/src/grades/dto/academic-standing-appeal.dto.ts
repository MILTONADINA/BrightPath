import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** FR-028: file an appeal against a standing decision. A reason is required only after the deadline. */
export class FileStandingAppealDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description:
      'Recorded exception reason; required when filed after the appeal deadline',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  deadline_exception_reason?: string;
}

/** FR-028: the reasoned, immutable outcome of an appeal. */
export class DecideStandingAppealDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: ['upheld', 'overturned'] })
  @IsIn(['upheld', 'overturned'])
  outcome!: 'upheld' | 'overturned';

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}
