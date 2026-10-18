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
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { type DecideRequest } from './leave-cancel.helper';

/**
 * Leave facade. Every operation is absent (a byte-identical 404) unless the
 * server-side `staff.hr.enabled` flag is on for the tenant, and that check runs
 * before any domain read. The caller is always the verified principal; policy
 * refusals and database refusals leave this facade as the HTTP contract.
 */
@Injectable()
export class LeaveService {
  constructor(
    private readonly requestsService: LeaveRequestsService,
    private readonly balanceService: LeaveBalanceService,
    private readonly selfStaff: LeaveSelfStaffHelper,
    private readonly flags: FeatureFlagsService,
  ) {}

  private async run<T>(a: WlActor, fn: () => Promise<T>): Promise<T> {
    await assertHrAdmitted(this.flags, a.tenantId);
    try {
      return await fn();
    } catch (error) {
      throw translateWorkLeaveError(error);
    }
  }

  createRequest(dto: CreateLeaveRequestDto, a: WlActor) {
    return this.run(a, async () => {
      // R6-22: never trust the body; the tenant and the caller's own staff id
      // are stamped server-side AFTER validation.
      dto.tenant_id = a.tenantId;
      dto.staff_id = await this.selfStaff.resolveSelfStaffId(
        a.userId,
        a.tenantId,
      );
      return this.requestsService.createRequest(dto, a.userId);
    });
  }

  findAll(a: WlActor, query: LeaveRequestQueryDto) {
    return this.run(a, () =>
      this.requestsService.findAll(a.tenantId, query, a.userId),
    );
  }

  findAllRequests(a: WlActor, query: LeaveRequestQueryDto) {
    return this.findAll(a, query);
  }

  findByStaff(a: WlActor, staffId: string, query: LeaveRequestQueryDto) {
    return this.run(a, async () => {
      const organizationId = await this.selfStaff.assertManagerOrSelf(
        a,
        staffId,
      );
      return this.requestsService.findByStaff(
        staffId,
        a.tenantId,
        organizationId,
        query,
        a.userId,
      );
    });
  }

  decide(a: WlActor, id: string, dto: DecideRequest) {
    return this.run(a, () =>
      this.requestsService.decide(id, a.tenantId, a.userId, dto),
    );
  }

  approve(a: WlActor, id: string, intentId: string) {
    return this.run(a, () =>
      this.requestsService.approve(id, a.tenantId, a.userId, intentId),
    );
  }

  reject(a: WlActor, id: string, reason: string, intentId: string) {
    return this.run(a, () =>
      this.requestsService.reject(id, a.tenantId, a.userId, reason, intentId),
    );
  }

  cancel(a: WlActor, id: string, intentId: string) {
    return this.run(a, () =>
      this.requestsService.cancel(id, a.tenantId, a.userId, intentId),
    );
  }

  readEvidence(a: WlActor, id: string) {
    return this.run(a, () =>
      this.requestsService.readEvidence(id, a.tenantId, a.userId),
    );
  }

  getBalance(a: WlActor, staffId: string) {
    return this.run(a, async () => {
      const organizationId = await this.selfStaff.assertManagerOrSelf(
        a,
        staffId,
      );
      return this.balanceService.getBalance(
        staffId,
        a.tenantId,
        organizationId,
      );
    });
  }

  publishPolicy(a: WlActor, dto: LeavePolicyDto) {
    return this.run(a, () =>
      this.balanceService.publishPolicy(a.tenantId, a.userId, dto),
    );
  }

  postEntry(a: WlActor, staffId: string, dto: LedgerEntryDto) {
    return this.run(a, () =>
      this.balanceService.postEntry(a.tenantId, staffId, a.userId, dto),
    );
  }

  recordEmergency(a: WlActor, dto: EmergencyRecordDto) {
    return this.run(a, () =>
      this.balanceService.recordEmergency(a.tenantId, a.userId, dto),
    );
  }

  reconcileEmergency(a: WlActor, recordId: string, intentId: string) {
    return this.run(a, () =>
      this.balanceService.reconcileEmergency(
        a.tenantId,
        recordId,
        a.userId,
        intentId,
      ),
    );
  }
}
