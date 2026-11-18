import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Body of POST /auth/impersonation/:sessionId/end. Feature 53 FR-003: the
 * free-text note is bounded like the start `reason` (2000 code units); an
 * over-limit note is rejected by the validation pipe, never truncated. The
 * class name is kept because it is the published OpenAPI schema name
 * (openapi-r124-contract-fidelity.spec.ts pins `EndImpersonationDto`).
 */
export class EndImpersonationDto {
  @ApiPropertyOptional({ maxLength: 2000, nullable: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiProperty({
    description:
      'Client intent id (UUID v4); equals the Idempotency-Key header and is reused on retry (feature 82 FR-011)',
    format: 'uuid',
    nullable: false,
  })
  @IsUUID('4')
  intent_id!: string;
}
