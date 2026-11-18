/**
 * Run workflow stepper (feature 29 "Run workspace"): Freeze -> Calculate ->
 * Review -> Approve -> Export -> Pay -> Reconcile. Non-linear and keyboard
 * complete: each step is a native button (StepButton); the current step is
 * announced with aria-current. Completion is derived from server run status.
 */
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import type { PayrollRunStatus } from '../payrollTypes';

export const PAYROLL_STEPS = ['freeze', 'calculate', 'review', 'approve', 'export', 'pay', 'reconcile'] as const;
export type PayrollStep = (typeof PAYROLL_STEPS)[number];

const DONE_THROUGH: Record<PayrollRunStatus, number> = {
  DRAFT: -1,
  FROZEN: 0,
  CALCULATED: 2,
  APPROVED: 3,
  EXPORTED: 4,
  CLOSED: 4,
};

export function stepsCompleted(status: PayrollRunStatus | undefined): number {
  return status ? DONE_THROUGH[status] ?? -1 : -1;
}

export function PayrollRunStepper(props: {
  active: number;
  status: PayrollRunStatus | undefined;
  onSelect: (index: number) => void;
}) {
  const t = usePayrollCopy();
  const doneThrough = stepsCompleted(props.status);
  return (
    <Stepper nonLinear activeStep={props.active} alternativeLabel sx={{ mb: 3, overflowX: 'auto', py: 1 }}>
      {PAYROLL_STEPS.map((step, index) => (
        <Step key={step} completed={index <= doneThrough}>
          <StepButton
            onClick={() => props.onSelect(index)}
            aria-current={index === props.active ? 'step' : undefined}
          >
            {t(`payroll.step.${step}` as PayrollCopyKey)}
          </StepButton>
        </Step>
      ))}
    </Stepper>
  );
}
