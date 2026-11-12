import { requireActorId } from '../../common/require-actor-id';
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
import {
  ApiTags,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import { RejectLeaveRequestDto } from './dto/reject-leave-request.dto';
import { DenyLeaveRequestDto } from './dto/deny-leave-request.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { HrPrototypeContained } from '../hr-prototype-containment.guard';
/** Express request carrying the RolesGuard-attached normalized tenant roles. */
type LeaveAuthReq = Request & { userRoles?: AppRole[] };
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
export class LeaveController {
  constructor(
    private readonly leaveService: LeaveService,
    private readonly selfStaff: LeaveSelfStaffHelper,
  ) {}
  @Post('requests')
  @SkipRoles() // Any authenticated staff member can submit their OWN request
  @HrPrototypeContained('staff.leave.request.create')
  async createRequest(@Body() dto: CreateLeaveRequestDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    const callerUserId = req.user?.sub;
    if (!tenantId || !callerUserId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    // R6-22: never trust the body staff_id. The client has no valid staff PK
    // (the JWT subject is staff.user_id/profile_id, a different column), so the
    // endpoint is self-authoritative: resolve the caller's own staff.id and
    // stamp both ids server-side AFTER validation.
    dto.tenant_id = tenantId;
    dto.staff_id = await this.selfStaff.resolveSelfStaffId(callerUserId, tenantId); // prettier-ignore
    return this.leaveService.createRequest(dto, callerUserId);
  }
  @Get('requests')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @HrPrototypeContained('staff.leave.request.list')
  findAll(@Query() query: LeaveRequestQueryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.leaveService.findAll(tenantId, query);
  }
  @Get('requests/staff/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @HrPrototypeContained('staff.leave.request.listByStaff')
  async findByStaff(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Query() query: PaginationQueryDto,
    @Req() req: Request & { userRoles?: AppRole[] },
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Object-level authz: a non-manager (TEACHER) reads only their OWN row.
    await this.selfStaff.assertManagerOrSelf(req, staffId);
    return this.leaveService.findByStaff(staffId, tenantId, query);
  }
  @Post('requests/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @HrPrototypeContained('staff.leave.request.approve')
  approve(@Param('id', ParseUUIDPipe) id: string, @Req() req: LeaveAuthReq) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const approverId = requireActorId(req.user?.sub);
    // Pass caller roles so the service can bar a HOD self-approving (SoD).
    return this.leaveService.approve(id, tenantId, approverId, req.userRoles);
  }

  @Post('requests/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @HrPrototypeContained('staff.leave.request.reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLeaveRequestDto,
    @Req() req: LeaveAuthReq,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const approverId = requireActorId(req.user?.sub);
    return this.leaveService.reject(id, tenantId, approverId, dto.reason, req.userRoles); // prettier-ignore
  }

  @Post('requests/:id/deny')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @HrPrototypeContained('staff.leave.request.deny')
  deny(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DenyLeaveRequestDto,
    @Req() req: LeaveAuthReq,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const approverId = requireActorId(req.user?.sub);
    const reason = dto.reason ?? 'Denied by approver';
    return this.leaveService.reject(id, tenantId, approverId, reason, req.userRoles); // prettier-ignore
  }

  @Post('requests/:id/cancel')
  @SkipRoles() // Any authenticated staff member can cancel their own request
  @HrPrototypeContained('staff.leave.request.cancel')
  async cancel(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // R39-01: the cancel ownership filter is staff_leave_requests.staff_id (the
    // staff PK), NOT the JWT subject (== staff.user_id / profile_id). Resolve
    // the caller's own staff.id from their sub first (mirrors the create path's
    // assertSelf), or the legitimate owner's cancel always misses and 404s.
    const staffId = await this.selfStaff.resolveSelfStaffId(
      requireActorId(req.user?.sub),
      tenantId,
    );
    return this.leaveService.cancel(id, tenantId, staffId);
  }

  @Get('balance/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @HrPrototypeContained('staff.leave.balance.read')
  async getBalance(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: Request & { userRoles?: AppRole[] },
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Same object-level authz as findByStaff: non-managers see only self.
    await this.selfStaff.assertManagerOrSelf(req, staffId);
    return this.leaveService.getBalance(staffId, tenantId);
  }
}
