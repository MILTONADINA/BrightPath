import { Body, Controller, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LeaveService } from './leave.service';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { RejectLeaveRequestDto } from './dto/reject-leave-request.dto';
import { DenyLeaveRequestDto } from './dto/deny-leave-request.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Id, Op, Wl, type WlActor } from '../dto/work-and-leave.dto';
import * as D from '../dto/work-and-leave.dto';

/**
 * Leave on the append-only ledger (feature 43). The caller is always the
 * verified principal (@Wl); approve, reject and deny are deprecated aliases of
 * the one decision pipeline behind `decisions`.
 */
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
export class LeaveController {
  constructor(
    private readonly leaveService: LeaveService,
    private readonly selfStaff: LeaveSelfStaffHelper,
  ) {}

  @Op('POST requests', 'Create a leave request (self)')
  async createRequest(@Body() dto: CreateLeaveRequestDto, @Wl() a: WlActor) {
    // R6-22: never trust the body staff_id; the caller's own staff id and the
    // tenant are stamped server-side AFTER validation.
    dto.tenant_id = a.tenantId;
    dto.staff_id = await this.selfStaff.resolveSelfStaffId(
      a.userId,
      a.tenantId,
    );
    return this.leaveService.createRequest(dto, a);
  }

  @Op('GET requests', 'Leave queue: category and dates', 'MANAGER')
  findAll(@Query() query: LeaveRequestQueryDto, @Wl() a: WlActor) {
    return this.leaveService.findAll(a, query);
  }

  @Op('GET requests/staff/:staffId', 'Requests of a staff member')
  async findByStaff(
    @Id('staffId') sid: string,
    @Query() q: LeaveRequestQueryDto,
    @Wl() a: WlActor,
  ) {
    await this.selfStaff.assertManagerOrSelf(a, sid);
    return this.leaveService.findByStaff(a, sid, q);
  }

  @Op('POST requests/:id/decisions', 'Decide a leave request', 'MANAGER')
  decide(@Id() id: string, @Body() dto: D.LeaveDecisionDto, @Wl() a: WlActor) {
    return this.leaveService.decide(a, id, dto);
  }

  @Op('POST requests/:id/approve', 'Approve (deprecated)', 'MANAGER', true)
  approve(@Id() id: string, @Wl() a: WlActor) {
    return this.leaveService.approve(a, id);
  }

  @Op('POST requests/:id/reject', 'Reject (deprecated)', 'MANAGER', true)
  reject(
    @Id() id: string,
    @Body() dto: RejectLeaveRequestDto,
    @Wl() a: WlActor,
  ) {
    return this.leaveService.reject(a, id, dto.reason);
  }

  @Op('POST requests/:id/deny', 'Deny (deprecated)', 'MANAGER', true)
  deny(@Id() id: string, @Body() dto: DenyLeaveRequestDto, @Wl() a: WlActor) {
    return this.leaveService.reject(a, id, dto.reason ?? 'Denied by approver');
  }

  @Op('POST requests/:id/cancel', 'Cancel (owner or decider)')
  cancel(@Id() id: string, @Wl() a: WlActor) {
    return this.leaveService.cancel(a, id);
  }

  @Op('GET balance/:staffId', 'Exact balance from the ledger')
  async getBalance(@Id('staffId') sid: string, @Wl() a: WlActor) {
    await this.selfStaff.assertManagerOrSelf(a, sid);
    return this.leaveService.getBalance(a, sid);
  }

  @Op('GET requests/:id/evidence', 'Confidential evidence (audited)')
  evidence(@Id() id: string, @Wl() a: WlActor) {
    return this.leaveService.readEvidence(a, id);
  }

  @Op('POST policies', 'Publish an employer leave policy', 'HR')
  policy(@Body() dto: D.LeavePolicyDto, @Wl() a: WlActor) {
    return this.leaveService.publishPolicy(a, dto);
  }

  @Op('POST balance/:staffId/entries', 'Post a ledger entry', 'HR')
  entry(
    @Id('staffId') sid: string,
    @Body() dto: D.LedgerEntryDto,
    @Wl() a: WlActor,
  ) {
    return this.leaveService.postEntry(a, sid, dto);
  }

  @Op('POST emergency-records', 'Record the paper procedure', 'HR')
  emergency(@Body() dto: D.EmergencyRecordDto, @Wl() a: WlActor) {
    return this.leaveService.recordEmergency(a, dto);
  }

  @Op('POST emergency-records/:id/reconcile', 'Reconcile once', 'HR')
  reconcile(@Id() id: string, @Body() _dto: D.ReconcileDto, @Wl() a: WlActor) {
    return this.leaveService.reconcileEmergency(a, id);
  }
}
