/**
 * US-29.1 / FR-013, FR-014, FR-026: per-line input errors and the
 * rule-set-unavailable refusal. Each issue lists the field, its source and the
 * approved fix; nothing is ever coerced to zero and no value is auto-filled.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { usePayrollCopy, type PayrollCopyKey, type PayrollT } from '../payrollCopy';
import type { PayrollError } from '../payrollErrors';
import type { PayrollInputIssue, PayrollRuleGap } from '../payrollTypes';

const KNOWN_REASONS = new Set([
  'MISSING',
  'MALFORMED',
  'NEGATIVE_PROHIBITED',
  'UNSUPPORTED_CURRENCY',
  'CURRENCY_MISMATCH',
  'CONFLICTING',
  'ORACLE_MISMATCH',
]);

export interface PayrollIssueRow {
  field: string;
  source: string;
  problem: string;
  fix: string;
}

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

export function PayrollInputErrors({ issues }: { issues: PayrollInputIssue[] }) {
  const t = usePayrollCopy();
  return (
    <Alert severity="error" role="alert" data-testid="payroll-input-errors" sx={{ '& .MuiAlert-message': { inlineSize: '100%' } }}>
      <AlertTitle>{t('payroll.inputs.title')}</AlertTitle>
      <Typography variant="body2" sx={{ mb: 1 }}>{t('payroll.inputs.intro')}</Typography>
      {issues.length === 0 ? (
        <Typography variant="body2">{t('payroll.inputs.noDetail')}</Typography>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label={t('payroll.inputs.title')}>
            <TableHead>
              <TableRow>
                <TableCell scope="col">{t('payroll.inputs.col.field')}</TableCell>
                <TableCell scope="col">{t('payroll.inputs.col.source')}</TableCell>
                <TableCell scope="col">{t('payroll.inputs.col.problem')}</TableCell>
                <TableCell scope="col">{t('payroll.inputs.col.fix')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {issues.map((issue, index) => {
                const row = describeIssue(issue, t);
                return (
                  <TableRow key={`${issue.path}:${issue.reason}:${index}`}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{row.field}</TableCell>
                    <TableCell>{row.source}</TableCell>
                    <TableCell>{row.problem}</TableCell>
                    <TableCell>{row.fix}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      )}
    </Alert>
  );
}

export function PayrollRuleSetUnavailable({ gaps }: { gaps: PayrollRuleGap[] }) {
  const t = usePayrollCopy();
  const expired = gaps.some((g) => g.reason === 'EXPIRED');
  return (
    <Alert severity="error" role="alert" data-testid="payroll-rule-set-unavailable">
      <Typography variant="body2" sx={{ mb: gaps.length ? 1 : 0 }}>
        {expired ? t('payroll.rules.expired') : t('payroll.rules.unavailable')}
      </Typography>
      {gaps.length > 0 ? (
        <>
          <Typography variant="subtitle2" component="h3">{t('payroll.rules.gapsTitle')}</Typography>
          <Box component="ul" sx={{ m: 0, paddingInlineStart: 3 }}>
            {gaps.map((g, i) => (
              <li key={`${g.reason}:${g.ruleSetId ?? ''}:${g.kind ?? ''}:${i}`}>
                {[g.reason, g.kind, g.ruleSetId].filter(Boolean).join(' · ')}
              </li>
            ))}
          </Box>
        </>
      ) : null}
    </Alert>
  );
}

/** Renders the US-29.1 refusal for an error, or null if it is another kind. */
export function PayrollRefusal({ error }: { error: PayrollError | null }) {
  if (!error) return null;
  if (error.kind === 'input_invalid') return <PayrollInputErrors issues={error.issues} />;
  if (error.kind === 'rule_set_unavailable') return <PayrollRuleSetUnavailable gaps={error.gaps} />;
  return null;
}
