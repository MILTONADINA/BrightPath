import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';

/** Body for POST /university/research/:id/submissions (FR-011 / US-77.6). */
export class SubmitThesisDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'SHA-256 hex digest of the exact submitted bytes',
    example: 'a'.repeat(64),
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  content_digest!: string;
}
