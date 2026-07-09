import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { VerifyGradesDto } from './dto/verify-grades.dto';
import { CreateHodAnnouncementDto } from './dto/create-announcement.dto';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodDelegationsController {
  constructor(private readonly hodService: HodService) {}

  @Get('department/:id/delegations')
  @ApiOperation({ summary: 'List all delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDelegations(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findDelegations(id, tenantId, {
      userId: req.user?.sub ?? '',
      roles: req.userRoles,
    });
  }

  @Get('department/:id/delegations/active')
  @ApiOperation({ summary: 'List active delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findActiveDelegations(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findActiveDelegations(id, tenantId, {
      userId: req.user?.sub ?? '',
      roles: req.userRoles,
    });
  }

  @Post('department/:id/delegations')
  @ApiOperation({ summary: 'Create a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createDelegation(
    @Param('id', ParseUUIDPipe) departmentId: string,
    @Body() dto: CreateDelegationDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const delegatorId = req.user?.sub ?? '';
    return this.hodService.createDelegation(
      {
        tenant_id: tenantId,
        department_id: departmentId,
        delegator_id: delegatorId,
        delegate_id: dto.delegate_id,
        permission_scope: dto.permission_scope,
        start_date: dto.start_date ? new Date(dto.start_date) : undefined,
        end_date: dto.end_date ? new Date(dto.end_date) : undefined,
        reason: dto.reason,
        is_active: true,
      },
      { userId: delegatorId, roles: req.userRoles },
    );
  }

  @Patch('delegations/:id/revoke')
  @ApiOperation({ summary: 'Revoke a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  revokeDelegation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.revokeDelegation(id, tenantId, {
      userId: req.user?.sub ?? '',
      roles: req.userRoles,
    });
  }

  @Get('department/:id/grades/pending')
  @ApiOperation({ summary: 'Find pending grades for department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findPendingGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.hodService.findPendingGrades(id, tenantId, {
      userId: req.user?.sub ?? '',
      roles: req.userRoles,
    });
  }

  @Post('grades/verify')
  @ApiOperation({ summary: 'Verify grades' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  verifyGrades(@Body() dto: VerifyGradesDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const verifierId = req.user?.sub ?? '';
    return this.hodService.verifyGrades(
      dto.gradeIds,
      verifierId,
      tenantId,
      req.userRoles,
    );
  }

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
