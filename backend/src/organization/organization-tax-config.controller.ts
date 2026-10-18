import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationTaxConfigService } from './organization-tax-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { SaveTaxConfigDto } from './dto/save-tax-config.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

/**
 * Owner billing invoice tax-configuration read/write. Tenant is always derived
 * from the JWT (never the body); persisted under `tenants.settings.taxConfig`.
 * Kept in its own controller to stay within the 150-line controller god-file
 * limit (the billing controller is already near its cap).
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization/tax-config')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationTaxConfigController {
  constructor(private readonly taxConfig: OrganizationTaxConfigService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: "Get the caller tenant's invoice tax configuration",
  })
  @ApiResponse({ status: 200, description: 'Tax configuration returned' })
  getTaxConfig(@CurrentUser() user: AuthUser) {
    this.requireTenant(user);
    return this.taxConfig.getTaxConfig(user.sub, user.tenant_id);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: "Persist the caller tenant's invoice tax configuration",
  })
  @ApiResponse({ status: 200, description: 'Tax configuration saved' })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  async saveTaxConfig(
    @CurrentUser() user: AuthUser,
    @Body() dto: SaveTaxConfigDto,
  ) {
    this.requireTenant(user);
    const saved = await this.taxConfig.saveTaxConfig(
      user.sub,
      {
        enabled: dto.enabled,
        type: dto.type,
        rate: dto.rate,
        includedInPrice: dto.includedInPrice,
        taxNumber: dto.taxNumber ?? '',
        displayOnInvoice: dto.displayOnInvoice,
      },
      user.tenant_id,
    );
    if (!saved) {
      throw new NotFoundException('Tenant not found');
    }
    return saved;
  }

  private requireTenant(user: AuthUser): void {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
  }
}
