import { Injectable } from '@nestjs/common';
import { PayrollAcceptanceDto, PayrollReturnDto } from '../dto/payroll.dto';
import { PayrollInitiationDto } from '../dto/payroll-initiation.dto';
import { derivePaymentState, employeeSafeRecovery } from './payroll-payment';
import { recordBatchAcceptance } from './payroll-batch-acceptance';
import { recordEvidencedFact } from './payroll-payment-record';
import { summarizePayments } from './payroll-payment-summary.helper';
import { PAYROLL_APPROVAL_STALE } from './payroll-approval';
import { PayrollProfileService } from './payroll-profile';
import { verifySandboxEvidence } from './payroll-evidence';
import { PayrollInitiationAdapter } from './payroll-initiation.adapter';
import { initiateRun } from './payroll-initiation-run.helper';
import { refuseAppliedReturn, returnReference } from './payroll-return';
import {
  findVisibleRun,
  hasCurrentApproval,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  requireFreshStepUp,
} from './payroll-run-context';

/**
 * Per-employee payment instructions and batch acceptance (FR-029, FR-030).
 * Instructions exist only for an approved run with a current approval. Batch
 * acceptance is authenticated sandbox evidence and never settles value; the
 * summary keeps accepted and settled amounts apart.
 */
@Injectable()
export class PayrollPaymentService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly initiation: PayrollInitiationAdapter,
  ) {}

  async createInstructions(
    actor: PayrollActor,
    runId: string,
    dto: PayrollInitiationDto,
  ) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    // FR-015: initiation is an admitted sandbox operation only; no live provider.
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    if (!run.calculation || !hasCurrentApproval(run)) {
      throw refuse(409, PAYROLL_APPROVAL_STALE);
    }
    // FR-016: one intent per run; a different intent never reaches the provider.
    if (run.initiationIntentId && run.initiationIntentId !== dto.intentId) {
      throw refuse(409, 'payroll.initiation_intent_conflict');
    }
    // ZERO_OR_ONE: durable pre-attempt record, then at most one provider call each.
    const { created, ledgers } = await initiateRun({
      store: this.store,
      run,
      intentId: dto.intentId,
      adapter: this.initiation,
      environment: profile.providerEnvironment,
      actorId: actor.principalId,
    });
    return { created, instructions: ledgers.length };
  }

  async acceptBatch(
    actor: PayrollActor,
    runId: string,
    dto: PayrollAcceptanceDto,
  ) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    const run = await findVisibleRun(this.store, actor, runId);
    if (run.ledgers.length === 0)
      throw refuse(409, 'payroll.run_state_invalid');
    const evidence = verifySandboxEvidence(dto, process.env);
    const outcome = recordBatchAcceptance(
      run.ledgers,
      {
        batchId: dto.batchId,
        evidence,
        acceptedInstructionIds: dto.acceptedInstructionIds,
      },
      profile.providerEnvironment,
    );
    if (!outcome.ok) throw refuse(422, outcome.code);
    const saved = await this.store.put(
      { ...run, ledgers: outcome.ledgers },
      actor.principalId,
    );
    return summarizePayments(saved);
  }

  /**
   * FR-019 / FR-020: an authenticated return is a new fact on the instruction's
   * own ledger. Earlier initiation and acceptance history stays; the amount and
   * payee are the instruction's, never another payee's. It applies once
   * (D29-RETURN-BOUND).
   */
  async recordReturn(
    actor: PayrollActor,
    runId: string,
    dto: PayrollReturnDto,
  ) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    const run = await findVisibleRun(this.store, actor, runId);
    const known = run.ledgers.find(
      (l) => l.instruction.id === dto.instructionId,
    );
    if (!known) throw refuse(422, 'payroll.instruction_unknown');
    await refuseAppliedReturn(this.store, run, known, dto.returnId);
    // A return always carries the instruction's own amount and currency.
    const { ledger, replay } = await recordEvidencedFact(
      this.store,
      run,
      profile,
      dto.instructionId,
      {
        factId: dto.returnId,
        kind: 'RETURN',
        amount: known.instruction.amount,
        currency: known.instruction.currency,
        // The signed reference names this instruction, employee and amount.
        statementBatchId: returnReference(dto.returnId, known.instruction),
        evidenceRef: dto.evidenceRef,
        environment: dto.environment,
        signature: dto.signature,
      },
      actor.principalId,
    );
    return {
      instructionId: ledger.instruction.id,
      replay,
      state: derivePaymentState(ledger),
      facts: ledger.facts.length,
      recovery: employeeSafeRecovery(ledger),
    };
  }

  /** Accepted and settled value are reported separately, per currency. */
  async summary(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    return summarizePayments(run);
  }
}
