import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Patch payload for an integration_settings row. Only the connection-state
 * toggle is patchable here; credentials are rotated via the dedicated
 * POST /integrations/credentials endpoint (which encrypts them).
 */
export class UpdateIntegrationDto {
  @ApiPropertyOptional({
    description: 'Enable or disable the integration',
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
