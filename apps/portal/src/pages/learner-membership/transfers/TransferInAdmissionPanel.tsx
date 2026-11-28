/**
 * Transfer-in admission (FR-018, US-22.6). The form takes the minimum packet only: source
 * reference, full name, date of birth and the source's learner reference. The source is
 * untrusted, the record is staged apart from local learner records, and a possible duplicate
 * identity is shown as an open reconciliation case. Nothing local is merged or overwritten.
 */
import { useId, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormHelperText from '@mui/material/FormHelperText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  TRANSFER_REF_PATTERN,
  admitTransferIn,
  type TransferAdmitBody,
  type TransferAdmitResult,
} from '@/lib/api/learner-membership/transfers';
import { TRANSFER_REF_HELP } from './TransferActionForms';
import { TransferFailureView, TransferHeldRequestNotice } from './TransferStateViews';
import { WRAP_ANYWHERE_SX } from './TransferStateViews.helpers';
import { useIntentAction } from './useTransferRequest';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TRANSFER_IN_MINIMUM_NOTICE =
  'Only this minimum record is accepted. Do not add health, conduct, financial, guardian or any other information: the server rejects every other field.';

/** The staged-record state in words; a duplicate is a case to reconcile, never a match. */
export function TransferInCaseSummary({ state, recordId }: { state: string; recordId?: string | null }) {
  if (state === 'reconciliation_open' || state === 'conflict') {
    return (
      <Alert severity="warning" role="status" sx={{ my: 2 }}>
        <AlertTitle>Reconciliation case open: possible duplicate identity</AlertTitle>
        <Typography variant="body2">
          The staged record may be a learner this school already holds. It was not matched, merged
          or copied into any local learner record, and local history is unchanged. While the case
          is open the record can be refused, not accepted.
        </Typography>
        {recordId ? (
          <Typography variant="body2" sx={{ mt: 1, ...WRAP_ANYWHERE_SX }}>Staged record: {recordId}</Typography>
        ) : null}
      </Alert>
    );
  }
  if (state === 'staged') {
    return (
      <Alert severity="info" role="status" sx={{ my: 2 }}>
        <AlertTitle>Minimum record staged: pending destination decision</AlertTitle>
        <Typography variant="body2">
          The record is held apart from local learner records. Staging grants no learner access
          and creates no enrolment.
        </Typography>
        {recordId ? (
          <Typography variant="body2" sx={{ mt: 1, ...WRAP_ANYWHERE_SX }}>Staged record: {recordId}</Typography>
        ) : null}
      </Alert>
    );
  }
  return null;
}

interface TransferInAdmissionPanelProps {
  sagaId: string;
  online: boolean;
  onDone: (result: TransferAdmitResult) => void;
  onReload: () => void;
}

type Draft = { sourceRef: string; fullName: string; dateOfBirth: string; externalRef: string };
const EMPTY: Draft = { sourceRef: '', fullName: '', dateOfBirth: '', externalRef: '' };

export function TransferInAdmissionPanel({ sagaId, online, onDone, onReload }: TransferInAdmissionPanelProps) {
  const headingId = useId();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const action = useIntentAction(
    (body: TransferAdmitBody, intentId: string) => admitTransferIn(sagaId, body, intentId),
    onDone,
  );
  const frozen = action.locked || action.status === 'sending';
  const set = (key: keyof Draft) => (event: { target: { value: string } }) =>
    setDraft((previous) => ({ ...previous, [key]: event.target.value }));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) {
      void action.retry();
      return;
    }
    const fullName = draft.fullName.trim();
    const next: typeof errors = {};
    if (!TRANSFER_REF_PATTERN.test(draft.sourceRef.trim())) next.sourceRef = `Enter a valid reference. ${TRANSFER_REF_HELP}`;
    if (fullName.length < 1 || fullName.length > 300) next.fullName = 'Enter the full name (1 to 300 characters).';
    if (!DATE_PATTERN.test(draft.dateOfBirth)) next.dateOfBirth = 'Enter the date of birth.';
    if (!TRANSFER_REF_PATTERN.test(draft.externalRef.trim())) next.externalRef = `Enter a valid reference. ${TRANSFER_REF_HELP}`;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    void action.submit({
      source_ref: draft.sourceRef.trim(),
      packet: { full_name: fullName, date_of_birth: draft.dateOfBirth, external_learner_ref: draft.externalRef.trim() },
    });
  };

  if (action.status === 'succeeded' && action.result) {
    return (
      <Box aria-labelledby={headingId}>
        <Typography id={headingId} variant="h6" component="h3">Transfer-in admission</Typography>
        <TransferInCaseSummary
          state={action.result.reconciliation_state ?? action.result.state}
          recordId={action.result.transfer_in_record_id}
        />
      </Box>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby={headingId} sx={{ display: 'grid', gap: 2, maxWidth: 640 }}>
      <Typography id={headingId} variant="h6" component="h3">Transfer-in admission</Typography>
      <Typography variant="body2">{TRANSFER_IN_MINIMUM_NOTICE}</Typography>
      <Typography variant="body2">
        The source is treated as unverified. The record is staged for a destination decision; no
        local learner record is created, matched, merged or overwritten.
      </Typography>
      <TextField
        label="Source reference"
        value={draft.sourceRef}
        onChange={set('sourceRef')}
        required
        disabled={frozen}
        error={Boolean(errors.sourceRef)}
        helperText={errors.sourceRef ?? TRANSFER_REF_HELP}
        slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
      />
      <TextField
        label="Learner full name"
        value={draft.fullName}
        onChange={set('fullName')}
        required
        disabled={frozen}
        error={Boolean(errors.fullName)}
        helperText={errors.fullName ?? 'The whole name in one field, in any script, as the source wrote it.'}
        slotProps={{ htmlInput: { maxLength: 300, autoComplete: 'off', dir: 'auto' } }}
      />
      <TextField
        label="Date of birth"
        type="date"
        value={draft.dateOfBirth}
        onChange={set('dateOfBirth')}
        required
        disabled={frozen}
        error={Boolean(errors.dateOfBirth)}
        helperText={errors.dateOfBirth ?? ' '}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label="Source learner reference"
        value={draft.externalRef}
        onChange={set('externalRef')}
        required
        disabled={frozen}
        error={Boolean(errors.externalRef)}
        helperText={errors.externalRef ?? TRANSFER_REF_HELP}
        slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
      />
      {action.failure ? (
        <>
          {action.locked ? (
            <Alert severity="warning" role="status">
              Staging is not confirmed: it is pending or it failed. No admission is shown as done.
            </Alert>
          ) : null}
          <TransferFailureView
            failure={action.failure}
            onRetry={action.locked ? () => void action.retry() : action.failure.kind === 'conflict' ? onReload : undefined}
            retryLabel={action.locked ? 'Retry the same request' : 'Reload transfer'}
            onDiscard={action.locked ? action.discard : undefined}
          />
        </>
      ) : null}
      {action.locked ? <TransferHeldRequestNotice /> : null}
      <Box>
        <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'}>
          {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Stage minimum record'}
        </Button>
        {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
      </Box>
    </Box>
  );
}
