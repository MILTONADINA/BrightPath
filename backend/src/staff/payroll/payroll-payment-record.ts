import {
  appendPaymentFact,
  PaymentFactKind,
  PaymentLedger,
} from './payroll-payment';
import { verifySandboxEvidence } from './payroll-evidence';
import { PayrollRuntimeProfile } from './payroll-profile';
import {
  PayrollSandboxStore,
  refuse,
  StoredPayrollRun,
} from './payroll-run-context';

/**
 * Shared path for authenticated provider facts on one instruction (FR-019,
 * FR-021, FR-022). The evidence statement is verified first; the fact is then
 * appended to that instruction's own ledger only. A replay leaves the run
 * unchanged.
 */
export interface EvidencedFactInput {
  factId: string;
  kind: Extract<PaymentFactKind, 'RETURN' | 'SETTLEMENT'>;
  amount: string;
  currency: string;
  /** The exact string the provider signed, e.g. `return:<id>` or a settlement statement. */
  statementBatchId: string;
  evidenceRef: string;
  environment: 'SANDBOX' | 'LIVE';
  signature: string;
}

export async function recordEvidencedFact(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
  profile: PayrollRuntimeProfile,
  instructionId: string,
  input: EvidencedFactInput,
  actorId: string,
): Promise<{ ledger: PaymentLedger; replay: boolean }> {
  if (profile.providerEnvironment !== 'SANDBOX') {
    throw refuse(403, 'payroll.provider_environment_not_admitted');
  }
  const index = run.ledgers.findIndex(
    (l) => l.instruction.id === instructionId,
  );
  if (index < 0) throw refuse(422, 'payroll.instruction_unknown');
  const ledger = run.ledgers[index];
  const evidence = verifySandboxEvidence(
    {
      batchId: input.statementBatchId,
      evidenceRef: input.evidenceRef,
      environment: input.environment,
      signature: input.signature,
    },
    process.env,
  );
  const outcome = appendPaymentFact(
    ledger,
    {
      id: input.factId,
      kind: input.kind,
      instructionId: ledger.instruction.id,
      employeeId: ledger.instruction.employeeId,
      amount: input.amount,
      currency: input.currency,
      evidence,
    },
    profile.providerEnvironment,
  );
  if (!outcome.ok) throw refuse(422, outcome.code);
  if (!outcome.replay) {
    await store.put(
      {
        ...run,
        ledgers: run.ledgers.map((l, i) => (i === index ? outcome.ledger : l)),
      },
      actorId,
    );
  }
  return { ledger: outcome.ledger, replay: outcome.replay };
}
