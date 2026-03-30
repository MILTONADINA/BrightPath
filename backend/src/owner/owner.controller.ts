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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { AssignPrincipalDto } from './dto/assign-principal.dto';
import { InvitePrincipalDto } from './dto/invite-principal.dto';
import { CreateInstitutionDto } from './dto/create-institution.dto';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerController {
  constructor(private readonly ownerService: OwnerService) {}

  // ========== ORGANIZATION ==========

  @ApiOperation({ summary: 'List organizations for owner' })
  @ApiResponse({ status: 200, description: 'List organizations for owner' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('organizations')
  @ApiOperation({ summary: 'List organizations' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganizations(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findOrganizations(tenantId);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get organization by ID' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganization(@Param('id', ParseUUIDPipe) id: string) {
    return this.ownerService.findOrganization(id);
  }

  @Get('organizations/:id/schools')
  @ApiOperation({ summary: 'List schools under an organization' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findOrganizationSchools(@Param('id', ParseUUIDPipe) organizationId: string) {
    return this.ownerService.findOrganizationSchools(organizationId);
  }

  @Post('organizations/:id/schools')
  @ApiOperation({ summary: 'Create a school under an organization' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  createSchool(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateSchoolDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.createSchool(organizationId, tenantId, dto);
  }

  @Get('organizations/:id/available-principals')
  @ApiOperation({ summary: 'Get available principals for an organization' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getAvailablePrincipals(@Param('id', ParseUUIDPipe) organizationId: string) {
    return this.ownerService.getAvailablePrincipals(organizationId);
  }

  // ========== NETWORK STATS ==========

  @Get('network/stats')
  @ApiOperation({ summary: 'Get network statistics' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getNetworkStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkStats(tenantId);
  }

  @Get('network/subscription')
  @ApiOperation({ summary: 'Get network subscription details' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getNetworkSubscription(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getNetworkSubscription(tenantId);
  }

  @Get('network/metrics')
  @ApiOperation({ summary: 'Get aggregated network metrics' })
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
  @ApiOperation({ summary: 'Search schools directory' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findSchoolsDirectory(@Query('search') search?: string, @Req() req?: Request) {
    const tenantId = req?.user?.tenant_id ?? '';
    return this.ownerService.findSchoolsDirectory(tenantId, search);
  }

  @Get('schools/with-principals')
  @ApiOperation({ summary: 'Get schools with assigned principals' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getSchoolsWithPrincipals(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getSchoolsWithPrincipals(tenantId);
  }

  @Get('schools/:id')
  @ApiOperation({ summary: 'Get school by ID' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  findSchool(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.findSchoolById(id, tenantId);
  }

  @Patch('schools/:id')
  @ApiOperation({ summary: 'Update a school' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  updateSchool(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSchoolDto,
  ) {
    return this.ownerService.updateSchool(id, dto);
  }

  @Delete('schools/:id')
  @ApiOperation({ summary: 'Delete a school' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  deleteSchool(@Param('id', ParseUUIDPipe) id: string) {
    return this.ownerService.deleteSchool(id);
  }

  @Post('schools/:id/assign-principal')
  @ApiOperation({ summary: 'Assign a principal to a school' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  assignPrincipal(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignPrincipalDto) {
    return this.ownerService.assignPrincipal(id, dto.userId);
  }

  @Post('schools/:id/invite-principal')
  @ApiOperation({ summary: 'Invite a principal to a school' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  invitePrincipal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InvitePrincipalDto,
  ) {
    return this.ownerService.invitePrincipal(id, dto.email, dto.name);
  }

  // ========== INSTITUTIONS ==========

  @Get('institutions')
  @ApiOperation({ summary: 'List institutions' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getInstitutions(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getInstitutions(tenantId);
  }

  @Post('institutions')
  @ApiOperation({ summary: 'Create an institution' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  createInstitution(
    @Body() dto: CreateInstitutionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.createInstitution(dto, tenantId);
  }

  // ========== OWNER CONTEXT ==========

  @Get('context')
  @ApiOperation({ summary: 'Get owner context for the current user' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getOwnerContext(@Req() req: Request) {
    const user = req.user as { sub?: string; userId?: string } | undefined;
    const userId = user?.sub ?? user?.userId ?? '';
    return this.ownerService.getOwnerContext(userId);
  }

  // ========== DASHBOARD ==========

  @Get('dashboard/schools')
  @ApiOperation({ summary: 'Get schools for the owner dashboard' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getDashboardSchools(@Query('search') search?: string, @Req() req?: Request) {
    const tenantId = req?.user?.tenant_id ?? '';
    return this.ownerService.getDashboardSchools(tenantId, search);
  }

  @Get('dashboard/metrics')
  @ApiOperation({ summary: 'Get dashboard metrics' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getDashboardMetrics(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getDashboardMetrics(tenantId);
  }

  // ========== ANALYTICS ==========

  @Get('analytics/aggregated-report')
  @ApiOperation({ summary: 'Get aggregated analytics report' })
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
  @ApiOperation({ summary: 'Get school comparison analytics' })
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
  @ApiOperation({ summary: 'Get shared resources across the network' })
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  getSharedResources(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getSharedResources(tenantId);
  }
}
