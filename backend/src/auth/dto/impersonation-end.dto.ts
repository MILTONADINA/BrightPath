import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body of POST /auth/impersonation/:sessionId/end. Feature 53 FR-003: the
 * free-text note is bounded like the start `reason` (2000 code units); an
 * over-limit note is rejected by the validation pipe, never truncated.
 */
export class EndImpersonationDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
