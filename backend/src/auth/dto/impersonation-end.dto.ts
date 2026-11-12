import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Body of POST /auth/impersonation/:sessionId/end. The class name is kept
 * because it is the published OpenAPI schema name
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
