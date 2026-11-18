/**
 * Feature 58 US-58.4 disposal wizard: review -> separation-of-duties approval
 * -> evidence reference + accounting reconciliation -> corrections. A
 * disposed asset is never shown as available; reversal is shown only when
 * the server reports its preconditions pass, otherwise a forward correction
 * is offered with an explanation. Online only.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_UUID_PATTERN,
  DISPOSAL_METHODS,
  type DisposalMethod,
} from '@/lib/api/asset-journeys-aftercare';
import { OnlineOnlyBanner, PanelEmpty } from './AftercareStates';
import { DisposalApprovalStep } from './DisposalApprovalStep';
import { DisposalCorrectionStep } from './DisposalCorrectionStep';
import { DisposalEvidenceStep } from './DisposalEvidenceStep';
import { DisposalReviewStep } from './DisposalReviewStep';
import {
  DISPOSAL_METHOD_LABEL,
  DISPOSAL_STATE_COLOR,
  DISPOSAL_STATE_LABEL,
  contextFromRecord,
  openedByReference,
  type DisposalContext,
} from './disposal-context';
import { useAftercareScope, type AftercareScopeProps } from './useAftercareScope';

const STEPS = ['Review', 'Approval', 'Evidence and reconciliation', 'Corrections'] as const;

export default function DisposalPanel(props: AftercareScopeProps) {
  const { organizationId, currentUserId } = useAftercareScope(props);
  const [step, setStep] = useState(0);
  const [disposal, setDisposal] = useState<DisposalContext | null>(null);
  const [refId, setRefId] = useState('');
  const [refMethod, setRefMethod] = useState<DisposalMethod | ''>('');
  const [notice, setNotice] = useState<string | null>(null);

  if (!organizationId) {
    return <PanelEmpty title="No school selected" body="Choose a school to manage disposals." />;
  }

  const update = (patch: Partial<DisposalContext>) =>
    setDisposal((d) => (d ? { ...d, ...patch } : d));

  const stepEnabled = (i: number) => i === 0 || disposal !== null;

  return (
    <Box component="section" aria-labelledby="asj-disp-title" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="asj-disp-title" variant="h5" component="h2">
        Disposal
      </Typography>
      <OnlineOnlyBanner online={props.online} />

      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }}>
        <Typography variant="subtitle1" component="h3">
          Continue an existing disposal
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField size="small" label="Disposal reference" value={refId} onChange={(e) => setRefId(e.target.value)} />
          <TextField
            size="small"
            select
            label="Approved method (if known)"
            value={refMethod}
            onChange={(e) => setRefMethod(e.target.value as DisposalMethod | '')}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Not known</MenuItem>
            {DISPOSAL_METHODS.map((m) => (
              <MenuItem key={m} value={m}>
                {DISPOSAL_METHOD_LABEL[m]}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            disabled={!AFTERCARE_UUID_PATTERN.test(refId.trim())}
            onClick={() => {
              setDisposal(openedByReference(refId.trim(), refMethod || null));
              setNotice(null);
              setStep(1);
            }}
            sx={{ minHeight: 44 }}
          >
            Open
          </Button>
        </Box>
      </Paper>

      {disposal ? (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }} aria-live="polite">
          <Typography variant="body2">Disposal {disposal.id}</Typography>
          {disposal.method ? <Chip size="small" label={DISPOSAL_METHOD_LABEL[disposal.method]} /> : null}
          <Chip
            size="small"
            label={disposal.state ? DISPOSAL_STATE_LABEL[disposal.state] : 'State confirmed by the server at each step'}
            color={disposal.state ? DISPOSAL_STATE_COLOR[disposal.state] : 'default'}
          />
        </Box>
      ) : null}
      {notice ? (
        <Alert severity="success" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}

      <Stepper nonLinear activeStep={step} aria-label="Disposal steps" sx={{ flexWrap: 'wrap' }}>
        {STEPS.map((label, i) => (
          <Step key={label} disabled={!stepEnabled(i)}>
            <StepButton onClick={() => setStep(i)} disabled={!stepEnabled(i)}>
              {label}
            </StepButton>
          </Step>
        ))}
      </Stepper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        {step === 0 ? (
          <DisposalReviewStep
            organizationId={organizationId}
            onRequested={(record) => {
              setDisposal(contextFromRecord(record));
              setNotice('Disposal requested. It has no effect until an independent approver decides.');
              setStep(1);
            }}
          />
        ) : !disposal ? (
          <PanelEmpty title="No disposal selected" body="Request a disposal or open one by reference." />
        ) : step === 1 ? (
          <DisposalApprovalStep
            organizationId={organizationId}
            currentUserId={currentUserId}
            disposal={disposal}
            onDecided={(r) => {
              update({ state: r.decision === 'APPROVE' ? 'APPROVED' : 'REFUSED' });
              setNotice(
                r.decision === 'APPROVE'
                  ? 'Approved. Record the evidence and accounting reconciliation next.'
                  : 'Refused. The asset was not disposed and the history is kept.',
              );
              if (r.decision === 'APPROVE') setStep(2);
            }}
          />
        ) : step === 2 ? (
          <DisposalEvidenceStep
            organizationId={organizationId}
            disposal={disposal}
            onCompleted={() => {
              update({ state: 'DISPOSED' });
              setNotice('Disposed. The asset is no longer available; evidence and reconciliation are kept.');
              setStep(3);
            }}
          />
        ) : disposal.state !== null && disposal.state !== 'DISPOSED' ? (
          <PanelEmpty
            title="Nothing to correct yet"
            body="Corrections apply only to a completed disposal."
          />
        ) : (
          <DisposalCorrectionStep
            organizationId={organizationId}
            disposal={disposal}
            onAppended={(r) => {
              if (r.kind === 'REVERSAL') update({ state: 'REVERSED' });
              setNotice(
                r.kind === 'REVERSAL'
                  ? 'Reversal appended with its accounting correction. The original facts are kept.'
                  : 'Forward correction appended. The asset stays disposed and unavailable.',
              );
            }}
          />
        )}
      </Paper>
    </Box>
  );
}
