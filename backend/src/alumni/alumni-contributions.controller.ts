import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateContributionDto } from './dto/alumni.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionsController {
  constructor(
    private readonly alumniService: AlumniService,
    private readonly statsService: AlumniStatsService,
  ) {}
  @Get('statistics')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Alumni statistics (total/recent/byDecade)' })
  getStatistics(@Req() req: RoleScopedRequest) {
    return this.statsService.getStatistics(
      requireTenantId(req.user?.tenant_id),
      ...alumniRouteScopeArgs(req),
    );
  }
  @Get('donations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List alumni donations (contributions)' })
  findDonations(
    @Req() req: RoleScopedRequest,
    @Query('alumniId') alumniId?: string,
    @Query('year') year?: string,
  ) {
    const y = year ? parseInt(year, 10) : undefined;
    return this.alumniService.findContributions(
      requireTenantId(req.user?.tenant_id),
      {
        alumniId,
        fromDate: y ? new Date(`${y}-01-01T00:00:00Z`) : undefined,
        toDate: y ? new Date(`${y}-12-31T00:00:00Z`) : undefined,
      },
      ...alumniRouteScopeArgs(req),
    );
  }
  @Get('donations/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Alumni donation statistics by type' })
  getDonationStats(
    @Req() req: RoleScopedRequest,
    @Query('year') year?: string,
  ) {
    const y = year ? parseInt(year, 10) : undefined;
    return this.statsService.getDonationStats(
      requireTenantId(req.user?.tenant_id),
      y && !Number.isNaN(y) ? y : undefined,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Post('donations/:donationId/thank-you')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: "Mark a donation's thank-you (acknowledgment) sent",
  })
  markThankYouSent(
    @Param('donationId', ParseUUIDPipe) donationId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.markContributionAcknowledged(
      donationId,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a contribution from alumni' })
  addContribution(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.addContribution(
      { ...data, alumni_id: alumniId, tenant_id: tenantId },
      ...alumniRouteScopeArgs(req),
    );
  }

  @Get('contributions/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all contributions' })
  findContributions(
    @Req() req: RoleScopedRequest,
    @Query('alumniId') alumniId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.findContributions(
      tenantId,
      {
        alumniId,
        type,
        fromDate: fromDate ? new Date(fromDate) : undefined,
        toDate: toDate ? new Date(toDate) : undefined,
      },
      ...alumniRouteScopeArgs(req),
    );
  }

  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get alumni statistics' })
  getStats(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.getAlumniStats(
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
}
