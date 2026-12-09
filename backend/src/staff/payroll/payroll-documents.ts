import {
  isApprovalCurrent,
  PayrollApproval,
  PayrollRunRef,
} from './payroll-approval';
import { PayrollLine } from './payroll-calculation';
import { payrollDigest, sha256Text } from './payroll-digest';
import { neutralizeSpreadsheetValue } from '../../export/spreadsheet-injection.util';

/** Preserve ordinary bank rows; quote delimiters after spreadsheet neutralisation. */
function bankCell(value: string): string {
  const literal = neutralizeSpreadsheetValue(value);
  return /[,"\r\n]/.test(literal)
    ? `"${literal.replace(/"/g, '""')}"`
    : literal;
}

/**
 * Scoped, content-addressed documents (FR-003, FR-004, FR-009, FR-023, FR-024).
 * Documents are projections of an approved snapshot. Neither carries a
 * bank-initiation, acceptance or settlement claim, and generating one does not
 * touch any payment state.
 */
export const PAYROLL_NOT_FOUND = 'NOT_FOUND';
export const PAYROLL_EXPORT_CURRENCY_MIXED = 'payroll.export_currency_mixed';
export const PAYROLL_EXPORT_UNLISTED_EMPLOYEE =
  'payroll.export_unlisted_employee';

export type PayrollRunStatus =
  'DRAFT' | 'FROZEN' | 'CALCULATED' | 'APPROVED' | 'EXPORTED' | 'CLOSED';

export interface PayrollViewer {
  principalId: string;
  /** Employee record this principal is, if any (relationship, not rank). */
  ownEmployeeId: string | null;
  capabilities: readonly string[];
}

export interface PayrollPayslip {
  kind: 'PAYSLIP';
  employeeId: string;
  runId: string;
  runVersion: number;
  currency: string;
  calculationDigest: string;
  lines: Array<Pick<PayrollLine, 'kind' | 'amount' | 'ruleId' | 'sourceRef'>>;
  contentDigest: string;
}

const PAYSLIP_ROLE_CAPABILITIES = ['payroll.approve', 'payroll.export'];

/** Returns null (non-disclosing) for any viewer not related to the employee. */
export function payslipFor(input: {
  status: PayrollRunStatus;
  run: PayrollRunRef & { currency: string };
  lines: PayrollLine[];
  employeeId: string;
  viewer: PayrollViewer;
}): PayrollPayslip | null {
  if (!['APPROVED', 'EXPORTED', 'CLOSED'].includes(input.status)) {
    return null;
  }
  const isSelf = input.viewer.ownEmployeeId === input.employeeId;
  const isRole = input.viewer.capabilities.some((c) =>
    PAYSLIP_ROLE_CAPABILITIES.includes(c),
  );
  if (!isSelf && !isRole) {
    return null;
  }
  const own = input.lines
    .filter((l) => l.employeeId === input.employeeId)
    .map((l) => ({
      kind: l.kind,
      amount: l.amount,
      ruleId: l.ruleId,
      sourceRef: l.sourceRef,
    }));
  const body = {
    kind: 'PAYSLIP' as const,
    employeeId: input.employeeId,
    runId: input.run.id,
    runVersion: input.run.version,
    currency: input.run.currency,
    calculationDigest: input.run.calculationDigest,
    lines: own,
  };
  return { ...body, contentDigest: payrollDigest(body) };
}

export interface PayeeProjection {
  employeeId: string;
  payeeAccountId: string;
  /** Masked by the caller (for example "****1234"); never the full number. */
  accountMask: string;
}

export interface BankExport {
  bytes: string;
  contentDigest: string;
  cohortDigest: string;
  calculationDigest: string;
  currency: string;
  employeeCount: number;
}

export type BankExportOutcome =
  { ok: true; export: BankExport } | { ok: false; code: string };

/**
 * Generate bank export bytes from the approved snapshot only (FR-003, FR-004).
 * Pure: it returns bytes and a content digest and has no payment side effect.
 */
export function generateBankExport(input: {
  run: PayrollRunRef & { currency: string };
  approvals: readonly PayrollApproval[];
  netLines: PayrollLine[];
  payees: PayeeProjection[];
  members: readonly string[];
}): BankExportOutcome {
  const current = input.approvals.find((a) => isApprovalCurrent(a, input.run));
  if (!current) {
    return { ok: false, code: 'payroll.approval_stale' };
  }
  if (input.netLines.some((l) => l.currency !== input.run.currency)) {
    return { ok: false, code: PAYROLL_EXPORT_CURRENCY_MIXED };
  }
  const memberSet = new Set(input.members);
  if (input.netLines.some((l) => !memberSet.has(l.employeeId))) {
    return { ok: false, code: PAYROLL_EXPORT_UNLISTED_EMPLOYEE };
  }
  const payeeById = new Map(input.payees.map((p) => [p.employeeId, p]));
  const rows = [...input.netLines]
    .filter((l) => l.kind === 'NET')
    .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
    .map((l) => {
      const payee = payeeById.get(l.employeeId);
      if (!payee) {
        return null;
      }
      return [l.employeeId, payee.payeeAccountId, payee.accountMask, l.currency]
        .map(bankCell)
        .concat(l.amount)
        .join(',');
    });
  if (rows.some((row) => row === null)) {
    return { ok: false, code: 'payroll.payee_missing' };
  }
  const header = `# run=${input.run.id} version=${input.run.version} cohort=${input.run.cohortDigest} calculation=${input.run.calculationDigest}`;
  const bytes =
    [
      header,
      'employee_id,payee_account_id,account_mask,currency,net_amount',
      ...rows,
    ].join('\n') + '\n';
  return {
    ok: true,
    export: {
      bytes,
      contentDigest: sha256Text(bytes),
      cohortDigest: input.run.cohortDigest,
      calculationDigest: input.run.calculationDigest,
      currency: input.run.currency,
      employeeCount: rows.length,
    },
  };
}

/** Re-verify stored bytes against their content address before disclosure. */
export function verifyExportBytes(stored: {
  bytes: string;
  contentDigest: string;
}): boolean {
  return sha256Text(stored.bytes) === stored.contentDigest;
}

export const PAYROLL_EXPORT_RETRIEVE = 'payroll.export';

/**
 * Retrieval is a separate operation from generation (FR-004). It re-checks the
 * current caller's capability and scope, then re-verifies the content address.
 */
export function retrieveBankExport(input: {
  stored: {
    runId: string;
    tenantId: string;
    organizationId: string;
    bytes: string;
    contentDigest: string;
  };
  caller: {
    capabilities: readonly string[];
    tenantId: string;
    organizationId: string;
  };
}): { ok: true; bytes: string } | { ok: false; code: string } {
  const sameScope =
    input.caller.tenantId === input.stored.tenantId &&
    input.caller.organizationId === input.stored.organizationId;
  if (
    !sameScope ||
    !input.caller.capabilities.includes(PAYROLL_EXPORT_RETRIEVE)
  ) {
    return { ok: false, code: PAYROLL_NOT_FOUND };
  }
  if (!verifyExportBytes(input.stored)) {
    return { ok: false, code: 'payroll.export_digest_mismatch' };
  }
  return { ok: true, bytes: input.stored.bytes };
}
