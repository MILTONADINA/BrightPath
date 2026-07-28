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
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateContributionDto } from './dto/alumni.dto';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionsController {
  constructor(
    private readonly alumniService: AlumniService,
    private readonly statsService: AlumniStatsService,
  ) {}

  // Static routes below are declared before alumni/:id (in AlumniController)
  // via module ordering, so they are not captured by the :id param route.

  @Get('statistics')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Alumni statistics (total/recent/byDecade)' })
  getStatistics(@Req() req: Request) {
    return this.statsService.getStatistics(req.user?.tenant_id ?? '');
  }

  @Get('donations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List alumni donations (contributions)' })
  findDonations(
    @Req() req: Request,
    @Query('alumniId') alumniId?: string,
    @Query('year') year?: string,
  ) {
    const y = year ? parseInt(year, 10) : undefined;
    return this.alumniService.findContributions(req.user?.tenant_id ?? '', {
      alumniId,
      fromDate: y ? new Date(`${y}-01-01T00:00:00Z`) : undefined,
      // Dec 31, NOT the next Jan 1: findContributions applies toDate with `lte`
      // (correctly — the /contributions/all endpoint takes a user-supplied
      // toDate that must include the named day). Passing the next Jan 1 made a
      // gift dated Jan 1 match BOTH ?year=y and ?year=y+1, so the two annual
      // lists overlapped and the same donation was counted in each.
      toDate: y ? new Date(`${y}-12-31T00:00:00Z`) : undefined,
    });
  }

  @Get('donations/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Alumni donation statistics by type' })
  getDonationStats(@Req() req: Request, @Query('year') year?: string) {
    const y = year ? parseInt(year, 10) : undefined;
    return this.statsService.getDonationStats(
      req.user?.tenant_id ?? '',
      y && !Number.isNaN(y) ? y : undefined,
    );
  }

  @Post('donations/:donationId/thank-you')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: "Mark a donation's thank-you (acknowledgment) sent",
  })
  @ApiParam({ name: 'donationId', type: 'string', format: 'uuid' })
  markThankYouSent(
    @Param('donationId', ParseUUIDPipe) donationId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.markContributionAcknowledged(
      donationId,
      tenantId,
    );
  }

  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a contribution from alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Contribution added' })
  addContribution(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateContributionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.addContribution({
      ...data,
      alumni_id: alumniId,
      tenant_id: tenantId,
    });
  }

  @Get('contributions/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all contributions' })
  @ApiResponse({ status: 200, description: 'List of contributions' })
  findContributions(
    @Req() req: Request,
    @Query('alumniId') alumniId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findContributions(tenantId, {
      alumniId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get alumni statistics' })
  @ApiResponse({ status: 200, description: 'Alumni statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.getAlumniStats(tenantId);
  }
}
