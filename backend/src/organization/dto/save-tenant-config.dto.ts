import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

/**
 * Body for POST /organization/:tenantId/config. The portal posts the
 * privacy/localization config envelope `{ config }`; it is persisted under
 * `tenants.settings.config`. Tenant scoping is enforced in the service.
 */
export class SaveTenantConfigDto {
  @ApiProperty({
    description: 'Tenant config object (privacy / localization settings)',
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  config!: Record<string, unknown>;
}
