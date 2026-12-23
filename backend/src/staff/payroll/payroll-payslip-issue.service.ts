import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PayrollPayslipIssueDto,
  PayrollPayslipListQueryDto,
} from '../dto/payroll-documents.dto';
import { PAYROLL_CAPABILITY_MISSING } from './payroll-approval';
import { payslipFor } from './payroll-documents';
import { payrollPayslipNotIssuable } from './payroll-errors';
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
  refuse,
  requireEnabled,
  requireFreshStepUp,
  runRef,
} from './payroll-run-context';
import { PayrollRunAuthority } from './payroll-run-authority';

/** FR-024: a payslip never claims bank initiation or settlement. */
export const PAYROLL_PAYSLIP_NOTICE =
  'This payslip records approved pay figures only. It is not proof that a bank instruction was sent or that wages were paid.';

const ISSUE_CAPABILITY = 'payroll.export';
const PAYROLL_ROLE_CAPABILITIES = ['payroll.approve', 'payroll.export'];

/**
 * Durable payslip issue and read (FR-009, FR-023, FR-024, US-29.4). Issue is a
 * separate payroll.export operation over the approved snapshot only; read is
 * relationship-scoped (the employee concerned) or a run payroll grant; anyone
 * else, and any payslip whose approval is no longer current, gets the same
 * non-disclosing 404.
 */
@Injectable()
export class PayrollPayslipIssueService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly authority: PayrollRunAuthority,
  ) {}

  async issue(actor: PayrollActor, runId: string, dto: PayrollPayslipIssueDto) {
    requireEnabled(this.profiles.current());
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    if (
      !(await this.authority.capabilitiesOf(actor, run)).includes(
        ISSUE_CAPABILITY,
      )
    ) {
      throw refuse(403, PAYROLL_CAPABILITY_MISSING);
    }
    const ref = runRef(run);
    if (!ref || !run.calculation || !hasCurrentApproval(run)) {
      throw payrollPayslipNotIssuable();
    }
    const viewer = {
      principalId: actor.principalId,
      ownEmployeeId: null,
      capabilities: [ISSUE_CAPABILITY],
    };
    const slips = run.members.map((m) => {
      const slip = payslipFor({
        status: run.status,
        run: { ...ref, currency: run.currency },
        lines: run.calculation?.lines ?? [],
        employeeId: m.employeeId,
        viewer,
      });
      if (!slip) throw payrollPayslipNotIssuable();
      return { ...slip, userId: m.userId };
    });
    const records = await this.store.payslips.issue(
      run,
      slips,
      dto.intentId,
      actor.principalId,
    );
    return {
      runId: run.id,
      runVersion: ref.version,
      issued: records.filter((r) => !r.replay).length,
      payslips: records.map((r) => ({
        payslipId: r.payslipId,
        employeeId: r.employeeId,
        contentDigest: r.contentDigest,
        replay: r.replay,
      })),
      notice: PAYROLL_PAYSLIP_NOTICE,
    };
  }

  async read(actor: PayrollActor, payslipId: string) {
    requireEnabled(this.profiles.current());
    const found = await this.store.payslips.find(
      payrollReadScope(actor),
      payslipId,
    );
    if (!found) throw new NotFoundException({ code: 'NOT_FOUND' });
    const run = await findVisibleRun(this.store, actor, found.record.runId);
    const isSelf =
      found.record.userId !== null && found.record.userId === actor.principalId;
    const isRole = (await this.authority.capabilitiesOf(actor, run)).some((c) =>
      PAYROLL_ROLE_CAPABILITIES.includes(c),
    );
    const current =
      hasCurrentApproval(run) &&
      run.calculation?.contentDigest === found.record.calculationDigest;
    if (!current || (!isSelf && !isRole)) {
      throw new NotFoundException({ code: 'NOT_FOUND' });
    }
    await this.store.repository.recordRead(run, actor.principalId, {
      action: 'payroll.payslip.read',
      details: { payslipId, self: isSelf },
    });
    return {
      payslipId,
      ...found.document,
      notice: PAYROLL_PAYSLIP_NOTICE,
    };
  }

  /** "My payslips": own approved payslips only, newest first, no amounts. */
  async listMine(actor: PayrollActor, query: PayrollPayslipListQueryDto) {
    requireEnabled(this.profiles.current());
    const scope = payrollReadScope(actor);
    if (scope.organizationIds.length === 0) {
      return { items: [], nextCursor: null };
    }
    const limit = payrollPageLimit(query.limit);
    const rows = await this.store.payslips.listOwn(scope, actor.principalId, {
      before: decodePayrollCursor(query.cursor),
      limit: limit + 1,
    });
    const page = pageOf(rows, limit);
    const current = await this.store.repository.currentApprovalKeys(scope, [
      ...new Set(page.items.map((r) => r.runId)),
    ]);
    return {
      items: page.items
        .filter((r) => current.has(`${r.runId}|${r.calculationDigest}`))
        .map(omitSeq),
      nextCursor: page.nextCursor,
      notice: PAYROLL_PAYSLIP_NOTICE,
    };
  }
}
