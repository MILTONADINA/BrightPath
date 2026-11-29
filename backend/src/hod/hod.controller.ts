import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { HodService, HodCaller } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { gradeVerifierPrincipalId } from './hod-grade-verify-capability.helper';
import { ApiAssessmentReadUnavailable } from '../assessments/assessment-delete-responses.decorator';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodController {
  constructor(private readonly hodService: HodService) {}

  // ========== DEPARTMENT ==========

  @Get('department')
  @ApiOperation({ summary: 'Find current HOD department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  findMyDepartment(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    return req.authorizedRoleRows === undefined
      ? this.hodService.findHodDepartment(userId, tenantId, req.userRoles)
      : this.hodService.findHodDepartment(
          userId,
          tenantId,
          req.userRoles,
          req.authorizedRoleRows,
        );
  }

  @Get('capabilities')
  @ApiOperation({ summary: 'Resolve delegated HOD capabilities' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  async capabilities(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Grant-derived: never read the impersonated user's grants.
    const userId = gradeVerifierPrincipalId(req);
    return req.authorizedRoleRows === undefined
      ? this.hodService.getCapabilities(userId, tenantId)
      : this.hodService.getCapabilities(
          userId,
          tenantId,
          req.authorizedRoleRows,
        );
  }

  @Get('department/:id')
  @ApiOperation({ summary: 'Get department by ID' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.findDepartmentById(id, tenantId, this.caller(req));
  }

  @Get('department/:id/stats')
  @ApiAssessmentReadUnavailable()
  @ApiOperation({ summary: 'Get department statistics' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  getStats(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.getStats(id, tenantId, this.caller(req));
  }

  // ========== STAFF ==========

  @Get('department/:id/staff')
  @ApiOperation({ summary: 'List department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.findDepartmentStaff(id, tenantId, this.caller(req));
  }

  @Get('department/:id/staff/count')
  @ApiOperation({ summary: 'Count department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  countDepartmentStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.countDepartmentStaff(id, tenantId, this.caller(req));
  }

  // ========== SUBJECTS ==========

  @Get('department/:id/subjects')
  @ApiOperation({ summary: 'List department subjects' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentSubjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.findDepartmentSubjects(
      id,
      tenantId,
      this.caller(req),
    );
  }

  /**
   * Build the object-level-auth caller from the JWT. ADMIN/PRINCIPAL keep
   * school-wide scope; a plain HOD is confined to the department they head.
   */
  private caller(req: RoleScopedRequest): HodCaller {
    const caller: HodCaller = {
      userId: requireActorId(req.user?.sub),
      roles: req.userRoles,
    };
    if (req.authorizedRoleRows !== undefined) {
      caller.roleRows = req.authorizedRoleRows;
    }
    return caller;
  }
}
