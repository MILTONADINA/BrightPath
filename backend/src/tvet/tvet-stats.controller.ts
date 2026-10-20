import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TVET_HOD_DASHBOARD_ROLES,
  TVET_LIAISON_DASHBOARD_ROLES,
  TVET_PRINCIPAL_DASHBOARD_ROLES,
  TVET_WORKSHOP_DASHBOARD_ROLES,
} from './tvet-dashboard-access';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetStatsController {
  constructor(private readonly industry: TvetIndustryFacade) {}

  @Get('stats')
  @Roles(...TVET_PRINCIPAL_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get TVET statistics overview' })
  getStats(@Req() req: Request) {
    return this.industry.getTvetStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('stats/principal')
  @Roles(...TVET_PRINCIPAL_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get principal-level TVET stats' })
  getPrincipalStats(@Req() req: Request) {
    return this.industry.getPrincipalStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('stats/liaison')
  @Roles(...TVET_LIAISON_DASHBOARD_ROLES)
  getLiaisonStats(@Req() req: Request) {
    return this.industry.getLiaisonStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('stats/hod')
  @Roles(...TVET_HOD_DASHBOARD_ROLES)
  getHodStats(@Req() req: Request) {
    return this.industry.getHodStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('stats/workshop')
  @Roles(...TVET_WORKSHOP_DASHBOARD_ROLES)
  getWorkshopStats(@Req() req: Request) {
    return this.industry.getWorkshopStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('stats/pass-rates')
  @Roles(...TVET_HOD_DASHBOARD_ROLES)
  getPassRates(@Req() req: Request) {
    return this.industry.getCompetencyPassRates(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
