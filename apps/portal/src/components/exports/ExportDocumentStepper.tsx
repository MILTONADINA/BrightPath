import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import { COHORT_EXPORT_DOCUMENT_STEPS } from '@/lib/cohort-exports/state-labels';

/**
 * FR-009 official-document stepper: requested, source frozen, generating, verified,
 * issued, each with a text label and the current step announced through aria-live.
 * Shown only when the job carries a document_state (official documents only).
 */
export function ExportDocumentStepper({ documentState }: { documentState: string }) {
  const active = COHORT_EXPORT_DOCUMENT_STEPS.findIndex((s) => s.key === documentState);
  if (active < 0) return null;
  const current = COHORT_EXPORT_DOCUMENT_STEPS[active];
  return (
    <>
      <Stepper activeStep={active} alternativeLabel aria-label="Document issuance steps" sx={{ my: 2 }}>
        {COHORT_EXPORT_DOCUMENT_STEPS.map((step, index) => (
          <Step key={step.key} completed={index < active}>
            <StepLabel>{step.label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Typography variant="body2" role="status" aria-live="polite" data-testid="export-document-step">
        {`Document step ${active + 1} of ${COHORT_EXPORT_DOCUMENT_STEPS.length}: ${current.label}`}
      </Typography>
    </>
  );
}

export default ExportDocumentStepper;
