import { Injectable } from '@nestjs/common';
import { generateBankExport } from './payroll-documents';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  runRef,
} from './payroll-run-context';

/**
 * Sandbox bank-file generation (FR-003, FR-004). Reached through this service
 * only; the profile-enabled export route (V1 FR-010 guard) will call it. It
 * generates bytes and never marks wages paid or starts a provider.
 */
@Injectable()
export class PayrollExportService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  bankFile(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = findVisibleRun(this.store, actor, runId);
    const ref = runRef(run);
    if (!ref || !run.calculation) {
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const outcome = generateBankExport({
      run: { ...ref, currency: run.currency },
      approvals: run.approvals,
      netLines: run.calculation.lines,
      payees: run.members.map((m) => ({
        employeeId: m.employeeId,
        payeeAccountId: m.payeeAccountId,
        accountMask: `****${m.payeeAccountId.slice(-4)}`,
      })),
      members: run.members.map((m) => m.employeeId),
    });
    if (!outcome.ok) throw refuse(409, outcome.code);
    return outcome.export;
  }
}
