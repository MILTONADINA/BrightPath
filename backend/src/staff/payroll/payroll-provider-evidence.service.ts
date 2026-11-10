import { Injectable } from '@nestjs/common';
import { SandboxEvidenceStatement } from './payroll-evidence';
import { appendProviderEvidence } from './payroll-provider-evidence';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
} from './payroll-run-context';

export interface SandboxEvidenceIngest {
  evidenceId: string;
  instructionId: string;
  kind: 'SETTLEMENT' | 'RETURN';
  amount: string;
  currency: string;
  evidenceRef: string;
  environment: 'SANDBOX' | 'LIVE';
  signature: string;
}

/**
 * The sandbox provider adapter (FR-008, FR-017, FR-021). It is the only producer
 * of payroll_provider_evidence rows. It verifies the signed statement and appends
 * the row; it never records a payment fact. It has no HTTP route because provider
 * callbacks are not admitted in Release 1 (FR-032).
 */
@Injectable()
export class PayrollProviderEvidenceService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  ingest(actor: PayrollActor, runId: string, input: SandboxEvidenceIngest) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    // A correctly signed LIVE statement is still not evidence in a sandbox profile.
    if (input.environment !== profile.providerEnvironment) {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    const run = findVisibleRun(this.store, actor, runId);
    const ledger = run.ledgers.find(
      (l) => l.instruction.id === input.instructionId,
    );
    if (!ledger) throw refuse(422, 'payroll.instruction_unknown');
    const statement: SandboxEvidenceStatement = {
      batchId: `${input.kind}|${input.evidenceId}|${input.instructionId}|${input.amount}|${input.currency}`,
      evidenceRef: input.evidenceRef,
      environment: input.environment,
      signature: input.signature,
    };
    const outcome = appendProviderEvidence(
      run.providerEvidence ?? [],
      {
        id: input.evidenceId,
        instructionId: input.instructionId,
        employeeId: ledger.instruction.employeeId,
        kind: input.kind,
        amount: input.amount,
        currency: input.currency,
        statement,
      },
      process.env,
    );
    if (!outcome.ok) throw refuse(409, outcome.code);
    this.store.put({ ...run, providerEvidence: outcome.rows });
    return {
      evidenceId: outcome.row.id,
      authenticated: outcome.row.evidence.authenticated,
    };
  }
}
