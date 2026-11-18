import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-007: publishing a course result. The client supplies only its idempotency key;
 * the enrollment is in the path and the publication state is set by the server.
 */
export class PublishEnrollmentDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. Publication is one-way: a retry returns the published row without a second write.',
  })
  @IsUUID('4')
  intent_id!: string;
}
