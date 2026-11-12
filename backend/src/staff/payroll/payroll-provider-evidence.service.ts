import { Injectable } from '@nestjs/common';
import { SandboxEvidenceStatement } from './payroll-evidence';
import {
  buildProviderEvidenceRow,
  PAYROLL_EVIDENCE_ID_REUSED,
} from './payroll-provider-evidence';
import { PayrollProviderEvidenceRepository } from './payroll-provider-evidence.repository';
import { fitsMinorUnits } from './payroll-money';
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
    private readonly evidence: PayrollProviderEvidenceRepository,
  ) {}

  async ingest(
    actor: PayrollActor,
    runId: string,
    input: SandboxEvidenceIngest,
  ) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    // A correctly signed LIVE statement is still not evidence in a sandbox profile.
    if (input.environment !== profile.providerEnvironment) {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    if (!fitsMinorUnits(input.amount, input.currency)) {
      throw refuse(422, 'payroll.amount_precision_invalid');
    }
    const run = await findVisibleRun(this.store, actor, runId);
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
    const row = buildProviderEvidenceRow(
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
    const stored = await this.evidence.insert(
      { tenantId: actor.tenantId, schoolId: run.organizationId, runId: run.id },
      row,
    );
    if (stored === PAYROLL_EVIDENCE_ID_REUSED) {
      throw refuse(409, PAYROLL_EVIDENCE_ID_REUSED);
    }
    return {
      evidenceId: row.id,
      authenticated: row.evidence.authenticated,
    };
  }
}
