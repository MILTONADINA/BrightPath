import { Injectable } from '@nestjs/common';
import { PayrollRunListQueryDto } from '../dto/payroll-runs-read.dto';
import {
  decodePayrollCursor,
  omitSeq,
  pageOf,
  payrollPageLimit,
} from './payroll-page.helper';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  hasCurrentApproval,
  PayrollActor,
  payrollReadScope,
  PayrollSandboxStore,
  requireEnabled,
} from './payroll-run-context';
import { summarizeRun } from './payroll-run-view';

/**
 * Run list and detail reads (spec API table: GET /payroll/runs and
 * GET /payroll/runs/:id). Both stay behind the profile gate. The list is a
 * keyset page inside the caller's explicit leaf schools; the detail is a
 * non-disclosing 404 outside them. Neither returns money or payee data.
 */
@Injectable()
export class PayrollRunReadService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  async list(actor: PayrollActor, query: PayrollRunListQueryDto) {
    requireEnabled(this.profiles.current());
    const scope = payrollReadScope(actor);
    const organizationIds = query.organizationId
      ? scope.organizationIds.filter((id) => id === query.organizationId)
      : scope.organizationIds;
    const limit = payrollPageLimit(query.limit);
    const before = decodePayrollCursor(query.cursor);
    if (organizationIds.length === 0) return { items: [], nextCursor: null };
    const rows = await this.store.repository.listRuns(
      { tenantId: actor.tenantId, organizationIds },
      { before, limit: limit + 1 },
    );
    const page = pageOf(rows, limit);
    return {
      items: page.items.map(omitSeq),
      nextCursor: page.nextCursor,
    };
  }

  async get(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    return {
      ...summarizeRun(run),
      organizationId: run.organizationId,
      periodStart: run.snapshot.periodStart,
      periodEnd: run.snapshot.periodEnd,
      parentRunId: run.snapshot.parentRunId,
      currency: run.currency,
      approvalCurrent: hasCurrentApproval(run),
      approvals: run.approvals.map((a) => ({
        approverId: a.approverId,
        runVersion: a.runVersion,
        cohortDigest: a.cohortDigest,
        calculationDigest: a.calculationDigest,
        approvedAt: a.approvedAt,
        status: a.status,
      })),
      exports: run.exports.map((e) => ({
        exportId: e.exportId,
        purpose: e.purpose,
        contentDigest: e.contentDigest,
        employeeCount: e.employeeCount,
      })),
      instructionCount: run.ledgers.length,
      correctionVersionCount: run.versions?.length ?? 0,
    };
  }
}
