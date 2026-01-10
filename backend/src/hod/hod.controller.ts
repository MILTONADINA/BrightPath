import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  // Query removed - not used
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
// Prisma import removed - not directly used in controller

@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodController {
  constructor(private readonly hodService: HodService) {}

  // ========== DEPARTMENT ==========

  @Get('department')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findMyDepartment(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const staffId = req.user?.sub ?? '';
    return this.hodService.findHodDepartment(staffId, tenantId);
  }

  @Get('department/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentById(id, tenantId);
  }

  @Get('department/:id/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  getStats(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.getStats(id, tenantId);
  }

  // ========== STAFF ==========

  @Get('department/:id/staff')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentStaff(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentStaff(id, tenantId);
  }

  @Get('department/:id/staff/count')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  countDepartmentStaff(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.countDepartmentStaff(id, tenantId);
  }

  // ========== SUBJECTS ==========

  @Get('department/:id/subjects')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentSubjects(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentSubjects(id, tenantId);
  }

  // ========== DELEGATIONS ==========

  @Get('department/:id/delegations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDelegations(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDelegations(id, tenantId);
  }

  @Get('department/:id/delegations/active')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findActiveDelegations(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findActiveDelegations(id, tenantId);
  }

  @Post('department/:id/delegations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createDelegation(
    @Param('id') departmentId: string,
    @Body()
    data: {
      delegate_id: string;
      permission_scope: object;
      start_date?: string;
      end_date?: string;
      reason?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const delegatorId = req.user?.sub ?? '';
    return this.hodService.createDelegation({
      tenant_id: tenantId,
      department_id: departmentId,
      delegator_id: delegatorId,
      delegate_id: data.delegate_id,
      permission_scope: data.permission_scope,
      start_date: data.start_date ? new Date(data.start_date) : undefined,
      end_date: data.end_date ? new Date(data.end_date) : undefined,
      reason: data.reason,
      is_active: true,
    });
  }

  @Patch('delegations/:id/revoke')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  revokeDelegation(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.revokeDelegation(id, tenantId);
  }

  // ========== GRADES ==========

  @Get('department/:id/grades/pending')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findPendingGrades(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findPendingGrades(id, tenantId);
  }

  @Post('grades/verify')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  verifyGrades(@Body() body: { gradeIds: string[] }, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const verifierId = req.user?.sub ?? '';
    return this.hodService.verifyGrades(body.gradeIds, verifierId, tenantId);
  }

  // ========== ANNOUNCEMENTS ==========

  @Get('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findAnnouncements(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.findDepartmentAnnouncements(authorId, tenantId);
  }

  @Post('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createAnnouncement(
    @Body()
    data: {
      title: string;
      content: string;
      target_audience: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.createAnnouncement({
      tenant_id: tenantId,
      author_id: authorId,
      title: data.title,
      content: data.content,
      target_audience: data.target_audience,
      publish_at: new Date(),
    });
  }
}
