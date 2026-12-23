import { Injectable, NotFoundException } from '@nestjs/common';
import { payslipFor } from './payroll-documents';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  hasCurrentApproval,
  PayrollActor,
  requireEnabled,
  runRef,
  PayrollSandboxStore,
} from './payroll-run-context';
import { PayrollRunAuthority } from './payroll-run-authority';

/**
 * Payslip read (FR-023, FR-024). Only an approved run with a current approval
 * issues a payslip. The viewer must be the employee concerned or hold an
 * explicit payroll grant; anyone else gets the same non-disclosing 404.
 */
@Injectable()
export class PayrollPayslipService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly authority: PayrollRunAuthority,
  ) {}

  async payslip(actor: PayrollActor, runId: string, employeeId: string) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    const ref = runRef(run);
    if (!ref || !run.calculation || !hasCurrentApproval(run)) {
      throw new NotFoundException({ code: 'NOT_FOUND' });
    }
    const slip = payslipFor({
      status: run.status,
      run: { ...ref, currency: run.currency },
      lines: run.calculation.lines,
      employeeId,
      viewer: {
        principalId: actor.principalId,
        ownEmployeeId:
          run.members.find((m) => m.userId === actor.principalId)?.employeeId ??
          null,
        capabilities: await this.authority.capabilitiesOf(actor, run),
      },
    });
    if (!slip) throw new NotFoundException({ code: 'NOT_FOUND' });
    return slip;
  }
}
