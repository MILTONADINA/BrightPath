/** Placement lifecycle stepper: Proposed -> Evidence -> Approved -> Started -> Outcome. */
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';

export const PLACEMENT_STEPS = ['Proposed', 'Evidence', 'Approved', 'Started', 'Outcome'] as const;

export interface PlacementStepperProps {
  status: string | null;
  underReview: boolean;
  /** A result or outcome exists (projection state other than `none`). */
  hasOutcome: boolean;
  evidenceBlocked: boolean;
}

/** Index of the first step that is not yet complete. */
export function activePlacementStep(status: string | null, hasOutcome: boolean): number {
  if (hasOutcome) return 5;
  switch (status) {
    case 'approved':
      return 3;
    case 'ongoing':
      return 4;
    case 'completed':
    case 'incomplete':
    case 'suspended':
    case 'terminated':
      return 5;
    default:
      return 1;
  }
}

export function PlacementStepper({ status, underReview, hasOutcome, evidenceBlocked }: PlacementStepperProps) {
  const active = activePlacementStep(status, hasOutcome);
  return (
    <Stepper activeStep={active} alternativeLabel aria-label="Placement progress" sx={{ my: 2 }}>
      {PLACEMENT_STEPS.map((label, index) => {
        const isEvidence = label === 'Evidence' && evidenceBlocked && active <= 1;
        const isStart = label === 'Started' && underReview && active === 3;
        const error = isEvidence || isStart;
        const note = isEvidence ? 'Evidence missing' : isStart ? 'Under review' : index < active ? 'Done' : undefined;
        return (
          <Step key={label} completed={index < active}>
            <StepLabel
              error={error}
              optional={note ? <Typography variant="caption">{note}</Typography> : undefined}
            >
              {label}
            </StepLabel>
          </Step>
        );
      })}
    </Stepper>
  );
}
