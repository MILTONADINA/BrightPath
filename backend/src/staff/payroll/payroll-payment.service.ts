import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PayrollAcceptanceDto, PayrollReturnDto } from '../dto/payroll.dto';
import { PayrollInitiationDto } from '../dto/payroll-initiation.dto';
import {
  derivePaymentState,
  employeeSafeRecovery,
  PaymentLedger,
} from './payroll-payment';
import { recordBatchAcceptance } from './payroll-batch-acceptance';
import { recordEvidencedFact } from './payroll-payment-record';
import { formatMinorUnits } from './payroll-money';
import { PAYROLL_APPROVAL_STALE } from './payroll-approval';
import { PayrollProfileService } from './payroll-profile';
import { verifySandboxEvidence } from './payroll-evidence';
import { PayrollInitiationAdapter } from './payroll-initiation.adapter';
import { attemptInitiation, issueEffectId } from './payroll-initiation';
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

  createInstructions(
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
    const run = findVisibleRun(this.store, actor, runId);
    if (!run.calculation || !hasCurrentApproval(run)) {
      throw refuse(409, PAYROLL_APPROVAL_STALE);
    }
    // FR-016: one intent per run; a different intent never reaches the provider.
    if (run.initiationIntentId && run.initiationIntentId !== dto.intentId) {
      throw refuse(409, 'payroll.initiation_intent_conflict');
    }
    const known = new Set(run.ledgers.map((l) => l.instruction.id));
    const added: PaymentLedger[] = run.calculation.lines
      .filter((l) => l.kind === 'NET')
      .map((l) => ({
        instruction: {
          id: `${run.id}:${l.employeeId}`,
          effectId: issueEffectId(),
          employeeId: l.employeeId,
          amount: l.amount,
          currency: l.currency,
        },
        facts: [],
      }))
      .filter((l) => !known.has(l.instruction.id));
    const environment = profile.providerEnvironment;
    // ZERO_OR_ONE: each instruction is attempted at most once (payroll-initiation).
    const ledgers = [...run.ledgers, ...added].map((l) =>
      attemptInitiation(l, this.initiation, environment),
    );
    this.store.put({ ...run, ledgers, initiationIntentId: dto.intentId });
    return { created: added.length, instructions: ledgers.length };
  }

  acceptBatch(actor: PayrollActor, runId: string, dto: PayrollAcceptanceDto) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    const run = findVisibleRun(this.store, actor, runId);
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
    this.store.put({ ...run, ledgers: outcome.ledgers });
    return this.summary(actor, runId);
  }

  /**
   * FR-019 / FR-020: an authenticated return is a new fact on the instruction's
   * own ledger. Earlier initiation and acceptance history stays; the amount and
   * payee are the instruction's, never another payee's. A replay is a no-op.
   */
  recordReturn(actor: PayrollActor, runId: string, dto: PayrollReturnDto) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    const run = findVisibleRun(this.store, actor, runId);
    const known = run.ledgers.find(
      (l) => l.instruction.id === dto.instructionId,
    );
    if (!known) throw refuse(422, 'payroll.instruction_unknown');
    // A return always carries the instruction's own amount and currency.
    const { ledger, replay } = recordEvidencedFact(
      this.store,
      run,
      profile,
      dto.instructionId,
      {
        factId: dto.returnId,
        kind: 'RETURN',
        amount: known.instruction.amount,
        currency: known.instruction.currency,
        statementBatchId: `return:${dto.returnId}`,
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
      recovery: employeeSafeRecovery(ledger),
    };
  }

  /** Accepted and settled value are reported separately, per currency. */
  summary(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = findVisibleRun(this.store, actor, runId);
    const totals = new Map<
      string,
      {
        instructed: Prisma.Decimal;
        accepted: Prisma.Decimal;
        settled: Prisma.Decimal;
      }
    >();
    const unresolved = new Map<string, Prisma.Decimal>();
    const instructions = run.ledgers.map((ledger) => {
      const state = derivePaymentState(ledger);
      const { currency, amount, employeeId } = ledger.instruction;
      const t = totals.get(currency) ?? {
        instructed: new Prisma.Decimal(0),
        accepted: new Prisma.Decimal(0),
        settled: new Prisma.Decimal(0),
      };
      const value = new Prisma.Decimal(amount);
      t.instructed = t.instructed.plus(value);
      if (state === 'ACCEPTED') t.accepted = t.accepted.plus(value);
      if (state === 'SETTLED') t.settled = t.settled.plus(value);
      // FR-022: an instruction whose results conflict stays visible as unresolved value.
      if (state === 'UNRESOLVED') {
        unresolved.set(
          currency,
          (unresolved.get(currency) ?? new Prisma.Decimal(0)).plus(value),
        );
      }
      totals.set(currency, t);
      return { employeeId, state, amount, currency };
    });
    return {
      currencies: [...totals.entries()].map(([currency, t]) => ({
        currency,
        instructed: formatMinorUnits(t.instructed, currency),
        accepted: formatMinorUnits(t.accepted, currency),
        settled: formatMinorUnits(t.settled, currency),
      })),
      unresolved: [...unresolved.entries()].map(([currency, amount]) => ({
        currency,
        amount: formatMinorUnits(amount, currency),
      })),
      instructions,
    };
  }
}
