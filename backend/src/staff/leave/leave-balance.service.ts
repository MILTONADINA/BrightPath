import { Injectable, Logger } from '@nestjs/common';
import {
  formatDays,
  leaveDivergenceSignal,
} from '../../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EmergencyRecordDto,
  LeavePolicyDto,
  LedgerEntryDto,
} from '../dto/work-and-leave.dto';
import {
  LeaveBalanceTxHelper,
  postLeaveEntry,
  publishLeavePolicy,
  reconcileEmergencyLeave,
  recordEmergencyLeave,
  type LeaveDeps,
} from './leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';

@Injectable()
export class LeaveBalanceService {
  private readonly logger = new Logger(LeaveBalanceService.name);
  private readonly deps: LeaveDeps;

  constructor(
    private prisma: PrismaService,
    private ledger: LeaveBalanceTxHelper,
    selfStaff: LeaveSelfStaffHelper,
  ) {
    this.deps = { prisma, ledger, selfStaff };
  }

  /**
   * Exact balances per leave type: the SUM of the append-only ledger. A type
   * with no ledger entries has none — there are no code default entitlements —
   * and legacy openings are reported as not confirmed by a policy.
   */
  async getBalance(staffId: string, tenantId: string, organizationId: string) {
    const rows = await this.ledger.balances(
      this.prisma,
      tenantId,
      organizationId,
      staffId,
    );
    // Every balance read reconciles the ledger with the decisions behind it; a
    // divergence emits the `leave balance/conflict/cutoff mismatch` signal
    // (opaque ids and a count only) and never changes what is returned.
    const signal = leaveDivergenceSignal(
      await this.ledger.divergence(
        this.prisma,
        tenantId,
        organizationId,
        staffId,
      ),
    );
    if (signal) {
      this.logger.warn(JSON.stringify({ signal, staff_id: staffId }));
    }
    return rows.map((r) => ({
      staff_id: staffId,
      leave_type: r.leaveType,
      total_days: formatDays(r.credited),
      used_days: formatDays(r.used),
      remaining_days: formatDays(r.remaining),
      policy_confirmed: r.policyConfirmed,
    }));
  }

  publishPolicy(tenantId: string, actorUserId: string, dto: LeavePolicyDto) {
    return publishLeavePolicy(this.deps, tenantId, actorUserId, dto);
  }

  postEntry(
    tenantId: string,
    staffId: string,
    actorUserId: string,
    dto: LedgerEntryDto,
  ) {
    return postLeaveEntry(this.deps, tenantId, staffId, actorUserId, dto);
  }

  recordEmergency(
    tenantId: string,
    actorUserId: string,
    dto: EmergencyRecordDto,
  ) {
    return recordEmergencyLeave(this.deps, tenantId, actorUserId, dto);
  }

  reconcileEmergency(
    tenantId: string,
    recordId: string,
    actorUserId: string,
    intentId: string,
  ) {
    return reconcileEmergencyLeave(
      this.deps,
      tenantId,
      recordId,
      actorUserId,
      intentId,
    );
  }
}
