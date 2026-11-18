import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/** POST /university/exams/registrations/:id/slips (FR-013). */
export class IssueExamSlipDto {
  @ApiProperty({
    description: 'Client idempotency key; a replay returns the original slip',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/registrations/:id/arrangements (FR-013). */
export class RequestExamArrangementDto {
  @ApiProperty({
    description:
      'Special arrangement requested; recording a request does not approve it',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description:
      'Client idempotency key; a replay returns the original request',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
