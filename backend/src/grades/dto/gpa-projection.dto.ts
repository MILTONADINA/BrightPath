import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-009 / FR-010: the client supplies only its idempotency key. The student is in the
 * path; the GPA, credits, content address and rule version are derived by the server
 * from the frozen results and the rule in force. Any other field is rejected by the
 * global whitelist.
 */
export class GpaProjectionDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry returns the same projection version.',
  })
  @IsUUID('4')
  intent_id!: string;
}
