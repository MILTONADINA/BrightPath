import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import { RejectLeaveRequestDto } from './dto/reject-leave-request.dto';
import { DenyLeaveRequestDto } from './dto/deny-leave-request.dto';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';

@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
export class LeaveController {
  constructor(
    private readonly leaveService: LeaveService,
    private readonly selfStaff: LeaveSelfStaffHelper,
  ) {}

  @Post('requests')
  @SkipRoles() // Any authenticated staff member can submit their OWN request
  @ApiOperation({ summary: 'Create a leave request' })
  createRequest(@Body() createDto: CreateLeaveRequestDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    const callerUserId = req.user?.sub;
    if (!tenantId || !callerUserId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    // R6-22: never trust the body staff_id — the service proves it is the
    // caller's own staff row, in-tenant, before filing the request.
    createDto.tenant_id = tenantId;
    return this.leaveService.createRequest(createDto, callerUserId);
  }

  @Get('requests')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'List all leave requests' })
  findAll(@Query('status') status: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.findAll(tenantId, status as LeaveStatus);
  }

  @Get('requests/staff/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get leave requests for a staff member' })
  async findByStaff(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: Request & { userRoles?: AppRole[] },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // Object-level authz: a non-manager (TEACHER) reads only their OWN row.
    await this.selfStaff.assertManagerOrSelf(req, staffId);
    return this.leaveService.findByStaff(staffId, tenantId);
  }

  @Post('requests/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Approve a leave request' })
  approve(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.approve(id, tenantId, approverId);
  }

  @Post('requests/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject a leave request' })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLeaveRequestDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.reject(id, tenantId, approverId, dto.reason);
  }

  @Post('requests/:id/deny')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Deny a leave request (reason optional)' })
  deny(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DenyLeaveRequestDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.reject(
      id,
      tenantId,
      approverId,
      dto.reason ?? 'Denied by approver',
    );
  }

  @Post('requests/:id/cancel')
  @SkipRoles() // Any authenticated staff member can cancel their own request
  @ApiOperation({ summary: 'Cancel a leave request' })
  async cancel(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    // R39-01: the cancel ownership filter is staff_leave_requests.staff_id (the
    // staff PK), NOT the JWT subject (== staff.user_id / profile_id). Resolve
    // the caller's own staff.id from their sub first (mirrors the create path's
    // assertSelf), or the legitimate owner's cancel always misses and 404s.
    const staffId = await this.selfStaff.resolveSelfStaffId(
      req.user!.sub,
      tenantId,
    );
    return this.leaveService.cancel(id, tenantId, staffId);
  }

  @Get('balance/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get leave balance for a staff member' })
  async getBalance(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: Request & { userRoles?: AppRole[] },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // Same object-level authz as findByStaff: non-managers see only self.
    await this.selfStaff.assertManagerOrSelf(req, staffId);
    return this.leaveService.getBalance(staffId, tenantId);
  }
}
