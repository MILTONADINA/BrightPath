import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Query params for GET /platform/dashboard/tenants. The optional `search`
 * term filters the tenant list by name (case-insensitive).
 */
export class DashboardTenantsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter tenants by name (substring).',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
