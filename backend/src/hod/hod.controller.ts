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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { VerifyGradesDto } from './dto/verify-grades.dto';
import { CreateHodAnnouncementDto } from './dto/create-announcement.dto';
// Prisma import removed - not directly used in controller

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodController {
  constructor(private readonly hodService: HodService) {}

  // ========== DEPARTMENT ==========

  @ApiOperation({ summary: 'Get department details for HOD' })
  @ApiResponse({ status: 200, description: 'Get department details for HOD' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('department')
  @ApiOperation({ summary: 'Find current HOD department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findMyDepartment(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const staffId = req.user?.sub ?? '';
    return this.hodService.findHodDepartment(staffId, tenantId);
  }

  @Get('department/:id')
  @ApiOperation({ summary: 'Get department by ID' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentById(id, tenantId);
  }

  @Get('department/:id/stats')
  @ApiOperation({ summary: 'Get department statistics' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  getStats(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.getStats(id, tenantId);
  }

  // ========== STAFF ==========

  @Get('department/:id/staff')
  @ApiOperation({ summary: 'List department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentStaff(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentStaff(id, tenantId);
  }

  @Get('department/:id/staff/count')
  @ApiOperation({ summary: 'Count department staff members' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  countDepartmentStaff(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.countDepartmentStaff(id, tenantId);
  }

  // ========== SUBJECTS ==========

  @Get('department/:id/subjects')
  @ApiOperation({ summary: 'List department subjects' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDepartmentSubjects(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDepartmentSubjects(id, tenantId);
  }

  // ========== DELEGATIONS ==========

  @Get('department/:id/delegations')
  @ApiOperation({ summary: 'List all delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDelegations(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDelegations(id, tenantId);
  }

  @Get('department/:id/delegations/active')
  @ApiOperation({ summary: 'List active delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findActiveDelegations(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findActiveDelegations(id, tenantId);
  }

  @Post('department/:id/delegations')
  @ApiOperation({ summary: 'Create a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createDelegation(
    @Param('id') departmentId: string,
    @Body() dto: CreateDelegationDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const delegatorId = req.user?.sub ?? '';
    return this.hodService.createDelegation({
      tenant_id: tenantId,
      department_id: departmentId,
      delegator_id: delegatorId,
      delegate_id: dto.delegate_id,
      permission_scope: dto.permission_scope,
      start_date: dto.start_date ? new Date(dto.start_date) : undefined,
      end_date: dto.end_date ? new Date(dto.end_date) : undefined,
      reason: dto.reason,
      is_active: true,
    });
  }

  @Patch('delegations/:id/revoke')
  @ApiOperation({ summary: 'Revoke a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  revokeDelegation(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.revokeDelegation(id, tenantId);
  }

  // ========== GRADES ==========

  @Get('department/:id/grades/pending')
  @ApiOperation({ summary: 'Find pending grades for department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findPendingGrades(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findPendingGrades(id, tenantId);
  }

  @Post('grades/verify')
  @ApiOperation({ summary: 'Verify grades' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  verifyGrades(@Body() dto: VerifyGradesDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const verifierId = req.user?.sub ?? '';
    return this.hodService.verifyGrades(dto.gradeIds, verifierId, tenantId);
  }

  // ========== ANNOUNCEMENTS ==========

  @Get('announcements')
  @ApiOperation({ summary: 'List department announcements' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findAnnouncements(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.findDepartmentAnnouncements(authorId, tenantId);
  }

  @Post('announcements')
  @ApiOperation({ summary: 'Create a department announcement' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createAnnouncement(
    @Body() dto: CreateHodAnnouncementDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.createAnnouncement({
      tenant_id: tenantId,
      author_id: authorId,
      title: dto.title,
      content: dto.content,
      target_audience: dto.target_audience,
      publish_at: new Date(),
    });
  }
}
