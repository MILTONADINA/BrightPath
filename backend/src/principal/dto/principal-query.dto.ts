import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Query params shared by the principal dashboard read endpoints. All values are
 * client-supplied hints only — the effective tenant is always resolved from the
 * JWT (`req.user.sub` -> profiles.tenant_id), never from these params.
 */
export class PrincipalTenantQueryDto {
  @ApiPropertyOptional({
    description: 'Tenant id hint (ignored for isolation)',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    description: 'Tenant id hint, snake_case (ignored for isolation)',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({ description: 'School/organization id hint' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;
}

/**
 * Query params for the per-category approval count endpoints. `status` lets the
 * caller scope by workflow status (defaults to pending where applicable).
 */
export class PrincipalApprovalCountQueryDto {
  @ApiPropertyOptional({
    description: 'Tenant id hint (ignored for isolation)',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({ description: 'School/organization id hint' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Status filter (e.g. pending)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}
