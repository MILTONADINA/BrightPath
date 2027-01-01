import { RetiredSchoolRename } from '../tenancy-lifecycle/retired-school-write.guard';
import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { OwnerOrganizationService } from './owner-organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { toValidDate } from '../common/date-query.helper';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import {
  OwnerNetworkMetricsResponse,
  OwnerNetworkStatsResponse,
} from './owner-money.swagger';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.findOrganizations(tenantId);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get organization by ID' })
  @Roles(UserRole.OWNER)
  findOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.findOrganization(id, tenantId);
  }

  @Patch('organizations/:id')
  @UseGuards(RetiredSchoolRename)
  @ApiOperation({ summary: 'Update an organization profile' })
  @Roles(UserRole.OWNER)
  updateOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.organizationService.updateOrganization(id, tenantId, dto);
  }

  @Get('network/stats')
  @OwnerNetworkStatsResponse()
  @Roles(UserRole.OWNER)
  getNetworkStats(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getNetworkStats(tenantId);
  }

  @Get('network/subscription')
  @ApiOperation({ summary: 'Get network subscription details' })
  @Roles(UserRole.OWNER)
  getNetworkSubscription(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getNetworkSubscription(tenantId);
  }

  @Get('network/metrics')
  @OwnerNetworkMetricsResponse()
  @Roles(UserRole.OWNER)
  getAggregatedMetrics(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = requireTenantId(req?.user?.tenant_id);
    // 400 a malformed start/end instead of 500ing when it hits a Prisma date
    // filter (validate; the service consumes the original ISO strings).
    toValidDate(start, 'start');
    toValidDate(end, 'end');
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedMetrics(tenantId, dateRange);
  }

  @Get('context')
  @ApiOperation({ summary: 'Get owner context for the current user' })
  @Roles(UserRole.OWNER)
  getOwnerContext(@Req() req: Request) {
    const user = req.user as
      { sub?: string; userId?: string; tenant_id?: string } | undefined;
    const userId = requireActorId(user?.sub ?? user?.userId);
    // Tenant is optional here: the service falls back to profiles.tenant_id
    // and refuses (403) when neither source has one.
    return this.ownerService.getOwnerContext(
      userId,
      user?.tenant_id || undefined,
    );
  }
}
