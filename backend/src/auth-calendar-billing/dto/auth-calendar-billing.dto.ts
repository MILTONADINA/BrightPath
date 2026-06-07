import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Query DTO for the data-health endpoint.
 *
 * The portal passes a `tenantId` query param for telemetry, but the backend
 * NEVER trusts it for scoping — the authoritative tenant is resolved from the
 * JWT. The param is accepted and validated only so requests are not rejected.
 */
export class DataHealthQueryDto {
  @ApiPropertyOptional({
    description:
      'Tenant id supplied by the client (ignored for scoping; tenant is resolved from the JWT)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
