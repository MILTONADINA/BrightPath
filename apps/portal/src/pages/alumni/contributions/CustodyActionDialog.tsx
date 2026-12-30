/**
 * In-kind custody actions (US-44.4, FR-008), goods only.
 *
 * - complete: attach an independent evidence reference and the custody
 *   outcome actually confirmed (POST /alumni/contributions/:id/complete).
 * - correct: APPEND a linked correction with a reason and the actual custody
 *   outcome (POST /alumni/contributions/:id/corrections). The original
 *   acceptance and its provenance are retained; nothing is overwritten.
 *
 * Both are compare-and-swap on the latest acceptance version; a 409 shows
 * both versions. There is no value, tax or receipt field.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  useAlumniContribution,
  useCompleteAlumniContribution,
  useCorrectAlumniContribution,
} from '@/hooks/queries/useAlumniContributions';
import type { ContributionItem } from '@/lib/api/alumni-contributions';
import { ContributionDetailStatus, ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { latestAcceptanceVersion, useContributionConflictView } from './useContributionConflictView';
import { useContributionSubmit } from './useContributionSubmit';

export type CustodyMode = 'complete' | 'correct';

const OUTCOMES: Record<CustodyMode, ReadonlyArray<{ value: string; label: string }>> = {
  complete: [
    { value: 'received', label: 'Received in full' },
    { value: 'partially_received', label: 'Partially received' },
  ],
  correct: [
    { value: 'received', label: 'Received in full' },
    { value: 'partially_received', label: 'Partially received' },
    { value: 'not_received', label: 'Not received' },
  ],
};

const COPY: Record<CustodyMode, { title: string; textLabel: string; max: number; action: string; done: string }> = {
  complete: {
    title: 'Confirm custody of goods from',
    textLabel: 'Evidence reference',
    max: 255,
    action: 'Confirm custody',
    done: 'Custody confirmed with evidence for goods from',
  },
  correct: {
    title: 'Correct the acceptance of goods from',
    textLabel: 'Reason for the correction',
    max: 500,
    action: 'Append correction',
    done: 'Correction appended; the original acceptance is kept, for goods from',
  },
};

/** States from which the backend lifecycle allows each action. */
const CUSTODY_ALLOWED_STATES: Record<CustodyMode, readonly string[]> = {
  complete: ['ACCEPTED'],
  correct: ['ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED'],
};

type CustodyBody = { text: string; custody_outcome: string; expected_version: number };

export interface CustodyActionDialogProps {
  open: boolean;
  mode: CustodyMode;
  item: ContributionItem;
  alumniName: string;
  onClose: () => void;
  onExited?: () => void;
  onDone: (announcement: string) => void;
}

export function CustodyActionDialog(props: CustodyActionDialogProps) {
  const { open, mode, item, alumniName, onClose, onExited, onDone } = props;
  const copy = COPY[mode];
  const detail = useAlumniContribution(item.id, open);
  const complete = useCompleteAlumniContribution();
  const correct = useCorrectAlumniContribution();
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState('');

  const send = useCallback(
    ({ text: value, custody_outcome, expected_version, intent_id }: CustodyBody & { intent_id: string }) =>
      mode === 'complete'
        ? complete.mutateAsync({
            id: item.id,
            input: {
              intent_id,
              evidence_reference: value,
              custody_outcome: custody_outcome as 'received' | 'partially_received',
              expected_version,
            },
          })
        : correct.mutateAsync({
            id: item.id,
            input: {
              intent_id,
              reason: value,
              custody_outcome: custody_outcome as 'received' | 'partially_received' | 'not_received',
              expected_version,
            },
          }),
    [complete, correct, item.id, mode],
  );
  const handleSuccess = useCallback(() => {
    onDone(`${copy.done} ${alumniName}.`);
    onClose();
  }, [alumniName, copy.done, onClose, onDone]);
  const flow = useContributionSubmit<CustodyBody, unknown>(send, handleSuccess);
  const conflict = useContributionConflictView(detail, flow.failure);

  const ready = Boolean(detail.data) && !detail.isError;
  const version = latestAcceptanceVersion(detail.data);
  const allowed = ready && CUSTODY_ALLOWED_STATES[mode].includes(detail.data?.state ?? '') && version >= 1;
  const trimmed = text.trim();
  const locked = flow.phase === 'indeterminate' || flow.phase === 'submitting';
  const canSubmit = allowed && trimmed.length > 0 && trimmed.length <= copy.max && outcome !== '' && flow.online;

  const submit = () => {
    conflict.markSeen();
    void flow.submit({ text: trimmed, custody_outcome: outcome, expected_version: version });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`${copy.title} ${alumniName}`}
      titleId={`contribution-${mode}-title`}
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        allowed && flow.phase !== 'indeterminate' ? (
          <Button variant="contained" onClick={submit} disabled={!canSubmit || locked} sx={TARGET_SX}>
            {flow.phase === 'submitting' ? 'Saving…' : copy.action}
          </Button>
        ) : undefined
      }
    >
      <ContributionDetailStatus
        isLoading={detail.isLoading}
        isError={detail.isError && !detail.data}
        onRetry={() => void detail.refetch()}
      />
      {ready && !allowed && (
        <Typography variant="body2" role="status">
          This action is not available for the record&apos;s current state.
        </Typography>
      )}
      {allowed && (
        <>
          <Box>
            <Typography variant="subtitle2">Acceptance version</Typography>
            <Typography variant="body2">Version {version}</Typography>
          </Box>
          {mode === 'correct' && (
            <Typography variant="body2" color="text.secondary">
              A correction is added to the history. The original acceptance and who made it are kept.
            </Typography>
          )}
          <TextField
            label={copy.textLabel}
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
            multiline={mode === 'correct'}
            disabled={locked}
            slotProps={{ htmlInput: { maxLength: copy.max } }}
            helperText={`${trimmed.length}/${copy.max}`}
          />
          <FormControl disabled={locked}>
            <FormLabel id={`contribution-${mode}-outcome`}>Custody outcome</FormLabel>
            <RadioGroup
              aria-labelledby={`contribution-${mode}-outcome`}
              value={outcome}
              onChange={(event) => setOutcome(event.target.value)}
            >
              {OUTCOMES[mode].map((option) => (
                <FormControlLabel key={option.value} value={option.value} control={<Radio />} label={option.label} sx={TARGET_SX} />
              ))}
            </RadioGroup>
          </FormControl>
        </>
      )}
      <ContributionDialogFeedback
        failure={flow.failure}
        indeterminate={flow.phase === 'indeterminate'}
        onReconcile={() => void flow.reconcile()}
        reconciling={flow.phase === 'submitting'}
        conflict={conflict.seen ? { family: 'in_kind', yours: conflict.seen, current: conflict.current } : undefined}
      />
    </ContributionDialogShell>
  );
}
