import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/**
 * Body for the caller-tenant feature-flag override endpoints:
 *   PATCH /organization/feature-flags/:key
 *   PATCH /organization/feature-flags/:id/toggle
 *
 * Only the desired enabled state is accepted; the tenant is always derived from
 * the JWT in the service, never from the body.
 */
export class ToggleFeatureFlagDto {
  @ApiProperty({ description: 'Desired enabled state for this tenant' })
  @IsBoolean()
  isEnabled!: boolean;
}
