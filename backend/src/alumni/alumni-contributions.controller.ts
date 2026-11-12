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
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateContributionDto } from './dto/alumni.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { AlumniContributionReadQueryDto } from './dto/alumni-contribution-read.dto';
import {
  AlumniContributionDonationStatsDto,
  AlumniContributionDonationStatsQueryDto,
} from './dto/alumni-contribution-donation-stats.dto';
import {
  DeprecatedContributionRead,
  legacyContributionList,
  refuseLegacyAcknowledgment,
} from './alumni-contributions-legacy.helper';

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
    private readonly prisma: PrismaService,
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
  @DeprecatedContributionRead('use GET /alumni/contributions (FR-005)')
  findDonations(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniContributionReadQueryDto,
  ) {
    return legacyContributionList(this.prisma, req, query);
  }
  @Get('donations/stats')
  @DeprecatedContributionRead(
    'per-currency totals from finance-ledger settlements only (FR-006, US-44.3)',
    { type: AlumniContributionDonationStatsDto },
  )
  getDonationStats(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniContributionDonationStatsQueryDto,
  ) {
    return this.statsService.getDonationStats(
      requireTenantId(req.user?.tenant_id),
      query.year,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Post('donations/:donationId/thank-you')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'DEPRECATED: refused 422 ALUMNI.CONTRIBUTION.ACKNOWLEDGMENT_MOVED (feature 48 owns acknowledgment)',
    deprecated: true,
  })
  @ApiOkResponse({ description: 'Never returned: the route always refuses' })
  @ApiUnprocessableEntityResponse({ description: 'Always; nothing is written' })
  markThankYouSent(
    @Param('donationId', ParseUUIDPipe) _donationId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return refuseLegacyAcknowledgment(req);
  }
  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Refused 422: use contribution-offers' })
  addContribution(
    @Param('alumniId', ParseUUIDPipe) _alumniId: string,
    @Body() _data: CreateContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    requireTenantId(req.user?.tenant_id);
    throw new UnprocessableEntityException({
      code: 'contribution_family_invalid',
    });
  }
  @Get('contributions/all')
  @DeprecatedContributionRead('use GET /alumni/contributions (FR-005)')
  findContributions(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniContributionReadQueryDto,
  ) {
    return legacyContributionList(this.prisma, req, query);
  }
  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get alumni statistics' })
  getStats(@Req() req: RoleScopedRequest) {
    return this.alumniService.getAlumniStats(
      requireTenantId(req.user?.tenant_id),
      ...alumniRouteScopeArgs(req),
    );
  }
}
