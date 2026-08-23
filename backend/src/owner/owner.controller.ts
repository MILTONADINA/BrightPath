import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { OwnerOrganizationService } from './owner-organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { toValidDate } from '../common/date-query.helper';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerController {
  constructor(
    private readonly ownerService: OwnerService,
    private readonly organizationService: OwnerOrganizationService,
  ) {}

  @Get('organizations')
  @ApiOperation({ summary: 'List organizations' })
  @Roles(UserRole.OWNER)
  findOrganizations(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findOrganizations(tenantId);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get organization by ID' })
  @Roles(UserRole.OWNER)
  findOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findOrganization(id, tenantId);
  }

  @Patch('organizations/:id')
  @ApiOperation({ summary: 'Update an organization profile' })
  @Roles(UserRole.OWNER)
  updateOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.organizationService.updateOrganization(id, tenantId, dto);
  }

  @Get('organizations/:id/schools')
  @ApiOperation({ summary: 'List schools under an organization' })
  @Roles(UserRole.OWNER)
  findOrganizationSchools(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findOrganizationSchools(organizationId, tenantId);
  }

  @Post('organizations/:id/schools')
  @ApiOperation({ summary: 'Create a school under an organization' })
  @Roles(UserRole.OWNER)
  createSchool(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateSchoolDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.createSchool(
      organizationId,
      tenantId,
      dto,
      req.user?.sub ?? '',
    );
  }

  @Get('organizations/:id/available-principals')
  @ApiOperation({ summary: 'Get available principals for an organization' })
  @Roles(UserRole.OWNER)
  getAvailablePrincipals(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getAvailablePrincipals(organizationId, tenantId);
  }

  // ========== NETWORK STATS ==========

  @Get('network/stats')
  @ApiOperation({ summary: 'Get network statistics' })
  @Roles(UserRole.OWNER)
  getNetworkStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkStats(tenantId);
  }

  @Get('network/subscription')
  @ApiOperation({ summary: 'Get network subscription details' })
  @Roles(UserRole.OWNER)
  getNetworkSubscription(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkSubscription(tenantId);
  }

  @Get('network/metrics')
  @ApiOperation({ summary: 'Get aggregated network metrics' })
  @Roles(UserRole.OWNER)
  getAggregatedMetrics(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    // 400 a malformed start/end instead of 500ing when it hits a Prisma date
    // filter (validate; the service consumes the original ISO strings).
    toValidDate(start, 'start');
    toValidDate(end, 'end');
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedMetrics(tenantId, dateRange);
  }

  // ========== OWNER CONTEXT ==========

  @Get('context')
  @ApiOperation({ summary: 'Get owner context for the current user' })
  @Roles(UserRole.OWNER)
  getOwnerContext(@Req() req: Request) {
    const user = req.user as
      { sub?: string; userId?: string; tenant_id?: string } | undefined;
    const userId = user?.sub ?? user?.userId ?? '';
    return this.ownerService.getOwnerContext(userId, user?.tenant_id ?? '');
  }
}
