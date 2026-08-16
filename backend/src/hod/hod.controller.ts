import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { HodService, HodCaller } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodController {
  constructor(private readonly hodService: HodService) {}

  // ========== DEPARTMENT ==========

  @Get('department')
  @ApiOperation({ summary: 'Find current HOD department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  findMyDepartment(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.hodService.findHodDepartment(userId, tenantId, req.userRoles);
  }

  @Get('capabilities')
  @ApiOperation({ summary: 'Resolve delegated HOD capabilities' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  async capabilities(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.hodService.getCapabilities(userId, tenantId);
  }

  @Get('department/:id')
  @ApiOperation({ summary: 'Get department by ID' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentById(id, tenantId, this.caller(req));
  }

  @Get('department/:id/stats')
  @ApiOperation({ summary: 'Get department statistics' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  getStats(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.getStats(id, tenantId, this.caller(req));
  }

  // ========== STAFF ==========

  @Get('department/:id/staff')
  @ApiOperation({ summary: 'List department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentStaff(id, tenantId, this.caller(req));
  }

  @Get('department/:id/staff/count')
  @ApiOperation({ summary: 'Count department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  countDepartmentStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.countDepartmentStaff(id, tenantId, this.caller(req));
  }

  // ========== SUBJECTS ==========

  @Get('department/:id/subjects')
  @ApiOperation({ summary: 'List department subjects' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentSubjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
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
  private caller(req: Request): HodCaller {
    return { userId: req.user?.sub ?? '', roles: req.userRoles };
  }
}
