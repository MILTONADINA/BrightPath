import { Injectable } from '@nestjs/common';
import { FeatureFlagsService } from '../../feature-flags/feature-flags.service';
import {
  EmergencyRecordDto,
  LeavePolicyDto,
  LedgerEntryDto,
  assertHrAdmitted,
  translateWorkLeaveError,
  type WlActor,
} from '../dto/work-and-leave.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveBalanceService } from './leave-balance.service';
import { type DecideRequest } from './leave-cancel.helper';

/**
 * Leave facade. The caller is always the verified principal. The newer
 * operations (decisions, evidence, policy, ledger postings, outage records) are
 * absent unless the server-side `staff.hr.enabled` flag is on for the tenant;
 * the re-pointed legacy operations keep working on the ledger.
 */
@Injectable()
export class LeaveService {
  constructor(
    private readonly requestsService: LeaveRequestsService,
    private readonly balanceService: LeaveBalanceService,
    private readonly flags: FeatureFlagsService,
  ) {}

  private admit(a: WlActor) {
    return assertHrAdmitted(this.flags, a.tenantId);
  }

  /** Policy refusals and database refusals leave this facade as the HTTP contract. */
  private async guard<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      throw translateWorkLeaveError(error);
    }
  }

  createRequest(dto: CreateLeaveRequestDto, a: WlActor) {
    return this.guard(() => this.requestsService.createRequest(dto, a.userId));
  }

  findAll(a: WlActor, query: LeaveRequestQueryDto) {
    return this.requestsService.findAll(a.tenantId, query, a.userId);
  }

  findByStaff(a: WlActor, staffId: string, query: LeaveRequestQueryDto) {
    return this.requestsService.findByStaff(
      staffId,
      a.tenantId,
      query,
      a.userId,
    );
  }

  async decide(a: WlActor, id: string, dto: DecideRequest) {
    await this.admit(a);
    return this.guard(() =>
      this.requestsService.decide(id, a.tenantId, a.userId, dto),
    );
  }

  approve(a: WlActor, id: string) {
    return this.guard(() =>
      this.requestsService.approve(id, a.tenantId, a.userId),
    );
  }

  reject(a: WlActor, id: string, reason: string) {
    return this.guard(() =>
      this.requestsService.reject(id, a.tenantId, a.userId, reason),
    );
  }

  cancel(a: WlActor, id: string) {
    return this.guard(() =>
      this.requestsService.cancel(id, a.tenantId, a.userId),
    );
  }

  async readEvidence(a: WlActor, id: string) {
    await this.admit(a);
    return this.requestsService.readEvidence(id, a.tenantId, a.userId);
  }

  getBalance(a: WlActor, staffId: string) {
    return this.balanceService.getBalance(staffId, a.tenantId);
  }

  async publishPolicy(a: WlActor, dto: LeavePolicyDto) {
    await this.admit(a);
    return this.guard(() =>
      this.balanceService.publishPolicy(a.tenantId, a.userId, dto),
    );
  }

  async postEntry(a: WlActor, staffId: string, dto: LedgerEntryDto) {
    await this.admit(a);
    return this.guard(() =>
      this.balanceService.postEntry(a.tenantId, staffId, a.userId, dto),
    );
  }

  async recordEmergency(a: WlActor, dto: EmergencyRecordDto) {
    await this.admit(a);
    return this.guard(() =>
      this.balanceService.recordEmergency(a.tenantId, a.userId, dto),
    );
  }

  async reconcileEmergency(a: WlActor, recordId: string) {
    await this.admit(a);
    return this.guard(() =>
      this.balanceService.reconcileEmergency(a.tenantId, recordId, a.userId),
    );
  }
}
