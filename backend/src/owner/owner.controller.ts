import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerController {
  constructor(private readonly ownerService: OwnerService) {}

  // ========== ORGANIZATION ==========

  @Get('organizations')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganizations(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findOrganizations(tenantId);
  }

  @Get('organizations/:id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganization(@Param('id') id: string) {
    return this.ownerService.findOrganization(id);
  }

  @Get('organizations/:id/schools')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganizationSchools(@Param('id') organizationId: string) {
    return this.ownerService.findOrganizationSchools(organizationId);
  }

  @Post('organizations/:id/schools')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  createSchool(
    @Param('id') organizationId: string,
    @Body()
    body: {
      name: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.createSchool(organizationId, tenantId, body);
  }

  @Get('organizations/:id/available-principals')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getAvailablePrincipals(@Param('id') organizationId: string) {
    return this.ownerService.getAvailablePrincipals(organizationId);
  }

  // ========== NETWORK STATS ==========

  @Get('network/stats')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getNetworkStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkStats(tenantId);
  }

  @Get('network/subscription')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getNetworkSubscription(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkSubscription(tenantId);
  }

  @Get('network/metrics')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getAggregatedMetrics(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedMetrics(tenantId, dateRange);
  }

  // ========== SCHOOLS DIRECTORY ==========

  @Get('schools')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findSchoolsDirectory(@Query('search') search?: string, @Req() req?: Request) {
    const tenantId = req?.user?.tenant_id ?? '';
    return this.ownerService.findSchoolsDirectory(tenantId, search);
  }

  @Get('schools/with-principals')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getSchoolsWithPrincipals(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getSchoolsWithPrincipals(tenantId);
  }

  @Get('schools/:id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findSchool(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findSchoolById(id, tenantId);
  }

  @Patch('schools/:id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  updateSchool(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
      is_active?: boolean;
    },
  ) {
    return this.ownerService.updateSchool(id, body);
  }

  @Delete('schools/:id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  deleteSchool(@Param('id') id: string) {
    return this.ownerService.deleteSchool(id);
  }

  @Post('schools/:id/assign-principal')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  assignPrincipal(@Param('id') id: string, @Body() body: { userId: string }) {
    return this.ownerService.assignPrincipal(id, body.userId);
  }

  @Post('schools/:id/invite-principal')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  invitePrincipal(
    @Param('id') id: string,
    @Body() body: { email: string; name: string },
  ) {
    return this.ownerService.invitePrincipal(id, body.email, body.name);
  }

  // ========== INSTITUTIONS ==========

  @Get('institutions')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getInstitutions(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getInstitutions(tenantId);
  }

  @Post('institutions')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  createInstitution(
    @Body()
    body: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.createInstitution(body, tenantId);
  }

  // ========== OWNER CONTEXT ==========

  @Get('context')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getOwnerContext(@Req() req: Request) {
    const user = req.user as { sub?: string; userId?: string } | undefined;
    const userId = user?.sub ?? user?.userId ?? '';
    return this.ownerService.getOwnerContext(userId);
  }

  // ========== DASHBOARD ==========

  @Get('dashboard/schools')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getDashboardSchools(@Query('search') search?: string, @Req() req?: Request) {
    const tenantId = req?.user?.tenant_id ?? '';
    return this.ownerService.getDashboardSchools(tenantId, search);
  }

  @Get('dashboard/metrics')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getDashboardMetrics(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getDashboardMetrics(tenantId);
  }

  // ========== ANALYTICS ==========

  @Get('analytics/aggregated-report')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getAggregatedReport(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedReport(tenantId, dateRange);
  }

  @Get('analytics/school-comparison')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getSchoolComparison(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getSchoolComparison(tenantId, dateRange);
  }

  @Get('shared-resources')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getSharedResources(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getSharedResources(tenantId);
  }
}
