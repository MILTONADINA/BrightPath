import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for subject-initiated data erasure (POST /gdpr/me/data-erasure).
 * No userId field — the subject is derived from the authenticated JWT so a
 * data subject can only request erasure of their OWN data.
 */
export class SelfDataErasureDto {
  @ApiPropertyOptional({
    description: 'Reason for data erasure request',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
