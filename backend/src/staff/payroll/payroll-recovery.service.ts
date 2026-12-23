import { Injectable, NotFoundException } from '@nestjs/common';
import { derivePaymentState } from './payroll-payment';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
} from './payroll-run-context';
import { PayrollRunAuthority } from './payroll-run-authority';

/** Run-scoped grant that outlives the profile switch and staff access (FR-018). */
export const PAYROLL_RECOVERY_CAPABILITY = 'payroll.recovery';

/**
 * Restricted recovery authority (FR-018). It reads the state of instructions
 * that were already initiated so they can be reconciled. It deliberately does
 * not consult the profile gate, so a profile disable cannot strand a payment
 * in flight. It never approves, exports, instructs or settles anything.
 */
@Injectable()
export class PayrollRecoveryService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly authority: PayrollRunAuthority,
  ) {}

  async instructionStates(actor: PayrollActor, runId: string) {
    const run = await findVisibleRun(this.store, actor, runId);
    if (
      !(await this.authority.capabilitiesOf(actor, run)).includes(
        PAYROLL_RECOVERY_CAPABILITY,
      )
    ) {
      throw new NotFoundException({ code: 'NOT_FOUND' });
    }
    return {
      runId: run.id,
      instructions: run.ledgers.map((ledger) => ({
        instructionId: ledger.instruction.id,
        employeeId: ledger.instruction.employeeId,
        amount: ledger.instruction.amount,
        currency: ledger.instruction.currency,
        state: derivePaymentState(ledger),
      })),
    };
  }
}
