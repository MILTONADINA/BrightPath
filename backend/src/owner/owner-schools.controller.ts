import {
  RetiredSchoolRename,
  RetiredSchoolDeletion,
} from '../tenancy-lifecycle/retired-school-write.guard';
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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { AssignPrincipalDto } from './dto/assign-principal.dto';
import { InvitePrincipalDto } from './dto/invite-principal.dto';
import { CreateInstitutionDto } from './dto/create-institution.dto';
import { OwnerDashboardQueryDto } from './dto/owner-dashboard-query.dto';
import { ownerDashboardSchoolArgs } from './owner-dashboard-query.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerSchoolsController {
  constructor(private readonly ownerService: OwnerService) {}
  @Get('schools')
  @ApiOperation({ summary: 'Search schools directory' })
  @Roles(UserRole.OWNER)
  findSchoolsDirectory(@Query('search') search?: string, @Req() req?: Request) {
    const tenantId = requireTenantId(req?.user?.tenant_id);
    return this.ownerService.findSchoolsDirectory(tenantId, search);
  }
  @Get('schools/with-principals')
  @ApiOperation({ summary: 'Get schools with assigned principals' })
  @Roles(UserRole.OWNER)
  getSchoolsWithPrincipals(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getSchoolsWithPrincipals(tenantId);
  }
  @Get('schools/:id')
  @ApiOperation({ summary: 'Get school by ID' })
  @Roles(UserRole.OWNER)
  findSchool(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.findSchoolById(id, tenantId);
  }
  @Patch('schools/:id')
  @UseGuards(RetiredSchoolRename)
  @ApiOperation({ summary: 'Update a school' })
  @Roles(UserRole.OWNER)
  updateSchool(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSchoolDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.updateSchool(id, dto, tenantId);
  }
  @Delete('schools/:id')
  @UseGuards(RetiredSchoolDeletion)
  @ApiOperation({ summary: 'Delete a school' })
  @Roles(UserRole.OWNER)
  deleteSchool(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.deleteSchool(id, tenantId);
  }
  @Post('schools/:id/assign-principal')
  @ApiOperation({ summary: 'Assign a principal to a school' })
  @Roles(UserRole.OWNER)
  assignPrincipal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignPrincipalDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.assignPrincipal(id, dto.userId, tenantId);
  }
  @Post('schools/:id/invite-principal')
  @ApiOperation({ summary: 'Invite a principal to a school' })
  @Roles(UserRole.OWNER)
  invitePrincipal(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InvitePrincipalDto,
  ) {
    return this.ownerService.invitePrincipal(
      id,
      dto.email,
      dto.name,
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
    );
  }
  @Get('institutions')
  @ApiOperation({ summary: 'List institutions' })
  @Roles(UserRole.OWNER)
  getInstitutions(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getInstitutions(tenantId);
  }
  @Post('institutions')
  @ApiOperation({ summary: 'Create an institution' })
  @Roles(UserRole.OWNER)
  createInstitution(@Body() dto: CreateInstitutionDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.createInstitution(dto, tenantId);
  }

  @Get('dashboard/schools')
  @ApiOperation({ summary: 'Get schools for the owner dashboard' })
  // Owner/org-admin/admin reads remain actor- and tenant-scoped in the service.
  @Roles(UserRole.OWNER, UserRole.ORG_ADMIN, UserRole.ADMIN)
  getDashboardSchools(
    @Query() query: OwnerDashboardQueryDto,
    @Req() req?: Request,
  ) {
    return this.ownerService.getDashboardSchools(
      ...ownerDashboardSchoolArgs(query, req),
    );
  }
  @Get('dashboard/metrics')
  @ApiOperation({ summary: 'Get dashboard metrics' })
  @Roles(UserRole.OWNER)
  getDashboardMetrics(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getDashboardMetrics(tenantId);
  }
}
