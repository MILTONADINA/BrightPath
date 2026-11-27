import { type PayrollCopyKey, type PayrollT } from '../payrollCopy';
import type { PayrollInputIssue } from '../payrollTypes';
import type { PayrollIssueRow } from './PayrollInputErrors';

const KNOWN_REASONS = new Set([
  'MISSING',
  'MALFORMED',
  'NEGATIVE_PROHIBITED',
  'UNSUPPORTED_CURRENCY',
  'CURRENCY_MISMATCH',
  'CONFLICTING',
  'ORACLE_MISMATCH',
]);

/**
 * Backend paths are `<employeeId>.<field...>` or `rule.<ruleId>[.<field>]`
 * (payroll-calculation.ts). The subject is the source; the rest is the field.
 */
export function describeIssue(issue: PayrollInputIssue, t: PayrollT): PayrollIssueRow {
  const reason = KNOWN_REASONS.has(issue.reason) ? issue.reason : 'other';
  const parts = (issue.path ?? '').split('.');
  let source: string;
  let field: string;
  if (parts[0] === 'rule' && parts.length >= 2) {
    source = t('payroll.inputs.sourceRule', { id: parts[1] });
    field = parts.slice(2).join('.') || parts[1];
  } else {
    source = t('payroll.inputs.sourceEmployee', { id: parts[0] || '?' });
    field = parts.slice(1).join('.') || issue.path;
  }
  return {
    field,
    source: issue.source ?? source,
    problem: t(`payroll.inputs.reason.${reason}` as PayrollCopyKey),
    fix: issue.fix ?? t(`payroll.inputs.fix.${reason}` as PayrollCopyKey),
  };
}
