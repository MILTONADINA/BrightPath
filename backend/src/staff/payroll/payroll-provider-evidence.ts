import {
  verifySandboxEvidence,
  SandboxEvidenceStatement,
} from './payroll-evidence';
import { ProviderEvidence } from './payroll-payment';

/**
 * Append-only provider evidence rows (FR-008, FR-017, FR-021). A row is the
 * sandbox adapter's verified record of one provider statement for one
 * instruction. It records no payment fact by itself; reconciliation cites it.
 */
export interface PayrollProviderEvidenceRow {
  readonly id: string;
  readonly instructionId: string;
  readonly employeeId: string;
  readonly kind: 'SETTLEMENT' | 'RETURN';
  readonly amount: string;
  readonly currency: string;
  readonly evidence: ProviderEvidence;
}

export const PAYROLL_EVIDENCE_ID_REUSED = 'payroll.provider_evidence_id_reused';

/**
 * Verify the signed statement and build the immutable evidence row. The row
 * keeps the verification result as the adapter produced it; it is never edited.
 * Persistence (and the refusal of a reused id) is the repository's job.
 */
export function buildProviderEvidenceRow(
  input: Omit<PayrollProviderEvidenceRow, 'evidence'> & {
    statement: SandboxEvidenceStatement;
  },
  env: NodeJS.ProcessEnv,
): PayrollProviderEvidenceRow {
  return Object.freeze({
    id: input.id,
    instructionId: input.instructionId,
    employeeId: input.employeeId,
    kind: input.kind,
    amount: input.amount,
    currency: input.currency,
    evidence: verifySandboxEvidence(input.statement, env),
  });
}
