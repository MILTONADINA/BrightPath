import { Injectable } from '@nestjs/common';
import { PayrollSettlementDto } from '../dto/payroll.dto';
import { derivePaymentState } from './payroll-payment';
import { recordEvidencedFact } from './payroll-payment-record';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
} from './payroll-run-context';

/**
 * Per-instruction settlement results from authenticated sandbox evidence
 * (FR-021, FR-022). The result is recorded as a SETTLEMENT fact on the one
 * instruction it names. Whether it is exact decides SETTLED; anything else
 * (partial, wrong currency, a second result) is UNRESOLVED and stays visible.
 */
@Injectable()
export class PayrollSettlementService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  recordSettlement(
    actor: PayrollActor,
    runId: string,
    dto: PayrollSettlementDto,
  ) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    const run = findVisibleRun(this.store, actor, runId);
    const known = run.ledgers.some(
      (l) => l.instruction.id === dto.instructionId,
    );
    if (!known) throw refuse(422, 'payroll.instruction_unknown');
    const statementBatchId = `settlement|${dto.settlementId}|${dto.instructionId}|${dto.amount}|${dto.currency}`;
    const { ledger, replay } = recordEvidencedFact(
      this.store,
      run,
      profile,
      dto.instructionId,
      {
        factId: dto.settlementId,
        kind: 'SETTLEMENT',
        amount: dto.amount,
        currency: dto.currency,
        statementBatchId,
        evidenceRef: dto.evidenceRef,
        environment: dto.environment,
        signature: dto.signature,
      },
    );
    return {
      instructionId: ledger.instruction.id,
      replay,
      state: derivePaymentState(ledger),
      facts: ledger.facts.length,
    };
  }
}
