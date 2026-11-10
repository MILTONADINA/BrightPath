import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EntitlementsService, Entitlement } from './entitlements.service';
import { TenantOfferAvailabilityDto } from './dto/tenant-offer-availability.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';

@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@Controller('entitlements')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Get all entitlements for the current tenant
   */
  @Get()
  // Tenant-scoped, non-sensitive plan/quota read consumed by useEntitlements on
  // EVERY page for every role. Auth still required; service scopes to the
  // caller's own tenant (req.user.tenant_id) so there is no cross-tenant leak.
  @SkipRoles()
  @ApiOperation({ summary: 'Get all entitlements for the current tenant' })
  async getTenantEntitlements(@Req() req: Request): Promise<Entitlement[]> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return [];
    }
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }

  /**
   * FR-009 (BP-SAAS-CATALOG-001): approved offers for the current tenant, or
   * the explicit `unavailable` state when none is approved.
   */
  @Get('offers')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Get approved commercial offers for the current tenant (explicit unavailable when none)',
  })
  @ApiOkResponse({ type: TenantOfferAvailabilityDto })
  async getCommercialOffers(
    @Req() req: Request,
  ): Promise<TenantOfferAvailabilityDto> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { state: 'unavailable', offers: [] };
    }
    return this.entitlementsService.getCommercialOffers(tenantId);
  }

  /**
   * Get entitlements for a specific tenant (admin use)
   */
  @Get('tenant/:tenantId')
  // Same as above — any authenticated user may read their OWN tenant's plan
  // limits (the guard below rejects any other tenantId, so no IDOR).
  @SkipRoles()
  @ApiOperation({ summary: 'Get entitlements for a specific tenant' })
  async getEntitlementsForTenant(
    @Req() req: Request,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<Entitlement[]> {
    // A caller may only read their OWN tenant's entitlements.
    if (req.user?.tenant_id !== tenantId) {
      throw new ForbiddenException('Cannot access another tenant');
    }
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }
}
