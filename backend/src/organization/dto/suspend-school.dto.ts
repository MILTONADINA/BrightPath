import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsObject } from 'class-validator';

/**
 * Body for PUT /organization/schools/:id — suspend/reactivate a school (an
 * `organizations` row) in the caller's tenant. `active` maps to the `is_active`
 * column; suspension audit fields are merged into the org `settings` JSON.
 * tenant_id is never accepted here — it is derived from the JWT in the service.
 */
export class SuspendSchoolDto {
  @ApiPropertyOptional({ description: 'Whether the school is active' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    description: 'Suspension audit metadata stored in settings',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
