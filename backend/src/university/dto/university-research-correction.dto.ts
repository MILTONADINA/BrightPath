import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, IsUUID, Matches, Max, Min } from 'class-validator';

/** Body for POST /university/research/:id/corrections (FR-015 / US-77.8). */
export class ResubmitCorrectionDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'The examined version this correction is made against',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    description: 'SHA-256 hex digest of the corrected bytes',
    example: 'a'.repeat(64),
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  content_digest!: string;
}
