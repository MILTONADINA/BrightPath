import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import useMediaQuery from '@mui/material/useMediaQuery';
import { styled, useTheme } from '@mui/material/styles';
import {
  createAuditExport,
  newAuditIntentId,
  type AuditExportSnapshot,
} from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import {
  EMPTY_EXPORT_FORM,
  EXPORT_STEP_COUNT,
  exportPayloadKey,
  exportStepComplete,
  toExportRequest,
  type AuditExportForm,
} from './audit-export-form';
import { AuditExportResult } from './AuditExportResult';
import { AuditExportStepBody } from './AuditExportSteps';
import { AuditErrorView } from './AuditStateViews';
import { isTerminalAuditError } from './AuditStateViews.helpers';
import { useAuditRequest } from './useAuditRequest';

const E = AUDIT_EVIDENCE_COPY.exports;

const StepHeading = styled('h3')(({ theme }) => ({
  ...theme.typography.h6,
  margin: 0,
  outline: 'none',
}));

/**
 * FR-001 / FR-005 export wizard: purpose, scope and window (with recipient and
 * destination confirmation), redaction summary, the irreversible-disclosure
 * warning, then confirm. Keyboard-complete: native buttons and fields only,
 * focus moves to the step heading on every step change. The intent id is
 * reused for a retry of the same inputs and replaced when they change.
 */
export function AuditExportWizard({
  online,
  operator,
  schoolId,
}: {
  online: boolean;
  operator: boolean;
  /** The acting school: the export's scope, so nobody types a school id. */
  schoolId?: string;
}) {
  const theme = useTheme();
  const vertical = useMediaQuery(theme.breakpoints.down('sm'));
  const emptyForm = { ...EMPTY_EXPORT_FORM, organization_id: schoolId ?? '' };
  const [form, setForm] = useState<AuditExportForm>(emptyForm);
  const [step, setStep] = useState(0);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const create = useAuditRequest<AuditExportSnapshot>();
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const update = (next: AuditExportForm) => {
    // Any semantic change after a confirmed warning needs a fresh acknowledgement.
    const changed = exportPayloadKey(next) !== exportPayloadKey(form);
    setForm(changed ? { ...next, acknowledged: false } : next);
  };

  const intentId = () => {
    const key = exportPayloadKey(form);
    if (!intent.current || intent.current.key !== key) {
      intent.current = { key, id: newAuditIntentId() };
    }
    return intent.current.id;
  };

  const confirm = async () => {
    const created = await create.run(() =>
      createAuditExport(toExportRequest(form, intentId(), operator)),
    );
    if (created) intent.current = null;
  };

  const restart = () => {
    create.reset();
    intent.current = null;
    setForm(emptyForm);
    setStep(0);
  };

  if (isTerminalAuditError(create.error) && create.error) {
    return <AuditErrorView error={create.error} />;
  }

  if (create.data) {
    return (
      <AuditExportResult
        initial={create.data}
        tenantId={operator ? form.tenant_id.trim() : undefined}
        online={online}
        onNewExport={restart}
      />
    );
  }

  const last = step === EXPORT_STEP_COUNT - 1;
  const canAdvance = exportStepComplete(step, form, operator);

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={3}>
        <Stepper activeStep={step} orientation={vertical ? 'vertical' : 'horizontal'} alternativeLabel={!vertical}>
          {E.steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        <StepHeading ref={heading} tabIndex={-1}>
          {E.steps[step]}
        </StepHeading>
        <AuditExportStepBody
          step={step}
          form={form}
          onChange={update}
          operator={operator}
          fixedSchool={!!schoolId}
        />
        {create.error ? <AuditErrorView error={create.error} /> : null}
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button disabled={step === 0 || create.pending} onClick={() => setStep(step - 1)}>
            {E.back}
          </Button>
          {last ? (
            <Button
              variant="contained"
              disabled={!online || !canAdvance || create.pending}
              onClick={() => void confirm()}
            >
              {create.pending ? E.creating : E.confirm}
            </Button>
          ) : (
            <Button variant="contained" disabled={!canAdvance} onClick={() => setStep(step + 1)}>
              {E.next}
            </Button>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}
