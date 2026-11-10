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
 * Append a verified evidence row. A repeated id is refused and never
 * overwritten, so an evidence row stays exactly what the adapter verified.
 */
export function appendProviderEvidence(
  rows: readonly PayrollProviderEvidenceRow[],
  input: Omit<PayrollProviderEvidenceRow, 'evidence'> & {
    statement: SandboxEvidenceStatement;
  },
  env: NodeJS.ProcessEnv,
):
  | {
      ok: true;
      row: PayrollProviderEvidenceRow;
      rows: PayrollProviderEvidenceRow[];
    }
  | { ok: false; code: string } {
  if (rows.some((r) => r.id === input.id)) {
    return { ok: false, code: PAYROLL_EVIDENCE_ID_REUSED };
  }
  const row: PayrollProviderEvidenceRow = Object.freeze({
    id: input.id,
    instructionId: input.instructionId,
    employeeId: input.employeeId,
    kind: input.kind,
    amount: input.amount,
    currency: input.currency,
    evidence: verifySandboxEvidence(input.statement, env),
  });
  return { ok: true, row, rows: [...rows, row] };
}
