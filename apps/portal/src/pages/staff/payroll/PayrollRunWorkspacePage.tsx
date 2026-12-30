/**
 * Payroll run workspace (feature 29): keyboard stepper Freeze -> Calculate ->
 * Review -> Approve -> Export -> Pay -> Reconcile, the approval dialog,
 * documents, payment status board, reconciliation, aggregate totals and corrections. Online-only and behind
 * the deny-by-default payroll gate. Every state is re-read from the backend;
 * nothing is cached past this screen and no write is queued.
 */
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { usePayrollCopy } from './payrollCopy';
import { parsePayrollError } from './payrollErrors';
import { usePayrollRun } from './payrollHooks';
import type { PayrollApprovalResponse, PayrollCalculationResult } from './payrollTypes';
import { PayrollGate } from './components/PayrollGate';
import { PayrollAggregatePanel } from './components/PayrollAggregatePanel';
import { PayrollApprovalDialog } from './components/PayrollApprovalDialog';
import { PayrollCalculationReview } from './components/PayrollCalculationReview';
import { PayrollCorrectionsPanel } from './components/PayrollCorrectionsPanel';
import { PayrollDocumentsPanel } from './components/PayrollDocumentsPanel';
import { PayrollRunStepper } from './components/PayrollRunStepper';
import { PAYROLL_STEPS } from './components/PayrollRunStepper.helpers';
import { PAYROLL_BASE_PATH } from './components/PayrollRunsTable';
import { PayrollErrorState, PayrollLoading, PayrollSection } from './components/PayrollStates';
import { ApproveStep, CalculateStep, FreezeStep, PayStep, ReconcileStep } from './components/PayrollWorkspaceSteps';

function WorkspaceContent({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  const { user } = useAuth();
  const query = usePayrollRun(runId);
  const [active, setActive] = useState(0);
  const [calculation, setCalculation] = useState<PayrollCalculationResult | null>(null);
  const [approval, setApproval] = useState<PayrollApprovalResponse | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (query.isLoading) return <PayrollLoading rows={6} />;
  if (query.isError) {
    return <PayrollErrorState error={parsePayrollError(query.error, navigator.onLine)} onRetry={() => void query.refetch()} />;
  }
  const run = query.data;
  if (!run) return null;

  const result = calculation ?? run.calculation ?? null;
  const calculationDigest = result?.contentDigest ?? run.calculationDigest ?? null;
  // The server's approvalCurrent is authoritative; a fresh approval response counts until the next read.
  const latest = approval?.approval ?? (run.approvals ?? []).find((a) => a.status === 'APPROVED') ?? null;
  const approved =
    approval?.approval.status === 'APPROVED' ||
    (run.approvalCurrent ?? (run.status === 'APPROVED' || run.status === 'EXPORTED'));
  const approvedText = approved && latest
    ? t('payroll.approve.done', { approver: latest.approverId, at: latest.approvedAt })
    : null;
  const step = PAYROLL_STEPS[active];

  return (
    <Box>
      <PayrollRunStepper
        active={active}
        status={approved && (run.status === 'FROZEN' || run.status === 'CALCULATED') ? 'APPROVED' : run.status}
        onSelect={setActive}
      />
      <Box role="region" aria-live="polite" aria-label={t(`payroll.step.${step}`)}>
        {step === 'freeze' ? <FreezeStep run={run} /> : null}
        {step === 'calculate' ? (
          <CalculateStep
            run={run}
            onCalculated={(response) => {
              setCalculation(response.result);
              setApproval(null);
              setActive(PAYROLL_STEPS.indexOf('review'));
            }}
          />
        ) : null}
        {step === 'review' ? <PayrollCalculationReview result={result} /> : null}
        {/* FR-028: purpose-scoped totals with small-cohort suppression; only once a calculation exists. */}
        {step === 'review' && calculationDigest ? <PayrollAggregatePanel runId={run.runId} /> : null}
        {step === 'approve' ? (
          <ApproveStep
            run={run}
            calculationDigest={calculationDigest}
            approvedText={approvedText}
            onOpen={() => setDialogOpen(true)}
          />
        ) : null}
        {step === 'export' ? <PayrollDocumentsPanel runId={run.runId} approved={approved} /> : null}
        {step === 'pay' ? <PayStep runId={run.runId} /> : null}
        {step === 'reconcile' ? <ReconcileStep runId={run.runId} /> : null}
      </Box>
      {calculationDigest ? (
        <PayrollApprovalDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          runId={run.runId}
          cohortDigest={result?.cohortDigest ?? run.cohortDigest}
          calculationDigest={calculationDigest}
          preparerId={run.preparerId ?? null}
          currentPrincipalId={user?.id ?? null}
          onApproved={(response) => {
            setApproval(response);
            setDialogOpen(false);
          }}
        />
      ) : null}
      {approved ? (
        <PayrollSection title={t('payroll.corr.title')}>
          <PayrollCorrectionsPanel runId={run.runId} initialVersions={run.versions ?? null} />
        </PayrollSection>
      ) : null}
    </Box>
  );
}

export function PayrollRunWorkspacePage() {
  const t = usePayrollCopy();
  const { runId } = useParams<{ runId: string }>();
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Link component={RouterLink} to={PAYROLL_BASE_PATH} sx={{ display: 'inline-block', mb: 1 }}>
        {t('payroll.runs.title')}
      </Link>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t('payroll.title')}</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <PayrollGate>
          {runId ? <WorkspaceContent runId={runId} /> : null}
        </PayrollGate>
      </Paper>
    </Box>
  );
}

export default PayrollRunWorkspacePage;
