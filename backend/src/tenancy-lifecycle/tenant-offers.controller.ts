import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { CommercialOfferService } from './commercial-offer.service';
import { TenantOffersView } from './dto/tenancy-lifecycle-response.dto';

/**
 * BP-SAAS-CATALOG-001 tenant read (feature 36 FR-009): the caller's own tenant
 * (server-derived) sees only live offers addressed to it, or "unavailable".
 */
@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('entitlements/offers')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class TenantOffersController {
  constructor(private readonly offers: CommercialOfferService) {}

  @Get()
  @ApiOperation({
    summary: 'Approved offers for this tenant, or status "unavailable"',
  })
  @ApiResponse({
    status: 200,
    type: TenantOffersView,
    description: '{ status: "unavailable" } or { status: "available", offers }',
  })
  getOffers(@Req() req: Request) {
    return this.offers.offersForTenant(requireTenantId(req.user?.tenant_id));
  }
}
