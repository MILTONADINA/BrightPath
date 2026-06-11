import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BillingCatalogService } from './billing-catalog.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const CATALOG_ROLES = [
  UserRole.OWNER,
  UserRole.PLATFORM_ADMIN,
  UserRole.VENDOR,
];

/**
 * Global plan-builder catalog reads for the owner CustomPlanBuilder. These are
 * platform-level reference tables with no tenant_id, so the routes carry no
 * tenant prefix and are restricted to owner / platform roles.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingCatalogController {
  constructor(private readonly catalog: BillingCatalogService) {}

  @Get('feature-catalog')
  @Roles(...CATALOG_ROLES)
  @ApiOperation({ summary: 'List active plan feature options' })
  features() {
    return this.catalog.listFeatures();
  }

  @Get('parameter-catalog')
  @Roles(...CATALOG_ROLES)
  @ApiOperation({ summary: 'List active plan numeric parameters' })
  parameters() {
    return this.catalog.listParameters();
  }

  @Get('addon-catalog')
  @Roles(...CATALOG_ROLES)
  @ApiOperation({ summary: 'List active plan addon options' })
  addons() {
    return this.catalog.listAddons();
  }

  @Get('pricing-rules')
  @Roles(...CATALOG_ROLES)
  @ApiOperation({ summary: 'List active plan pricing rules' })
  pricingRules() {
    return this.catalog.listPricingRules();
  }
}
