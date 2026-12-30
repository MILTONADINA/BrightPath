/**
 * Record evidenced completion of a scheduled service (engagement)
 * contribution (US-44.1, FR-001, FR-007). Service rows only:
 * SCHEDULED -> COMPLETED_EVIDENCED through POST /alumni/contributions/:id/complete.
 *
 * - Completion REQUIRES its own evidence reference (`completion_evidence_ref`);
 *   a blank reference is never sent, and a server refusal for missing evidence
 *   is shown on the field.
 * - The service-completion instant is written by the server at this moment;
 *   it is never the offer or the scheduled time.
 * - No money, value, custody, tax or receipt control exists here.
 * - A 409 state race shows both versions (conflict banner, live region).
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  useAlumniContribution,
  useCompleteAlumniEngagement,
} from '@/hooks/queries/useAlumniContributions';
import type { EngagementCompleteInput } from '@/lib/api/alumni-contributions';
import {
  CONTRIBUTION_REFUSAL_CODES,
  engagementFailureMessage,
} from '@/lib/api/alumni-contribution-errors';
import { ContributionDetailStatus, ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { ContributionStateChip } from './ContributionStateChip';
import { useContributionConflictView } from './useContributionConflictView';
import { useContributionSubmit } from './useContributionSubmit';
import type { EngagementDialogProps } from './ScheduleEngagementDialog';

type CompleteBody = Omit<EngagementCompleteInput, 'intent_id'>;

/** Upper bound matching the in-kind evidence reference field. */
export const COMPLETION_EVIDENCE_MAX = 255;

export function CompleteEngagementDialog(props: EngagementDialogProps) {
  const { open, item, alumniName, onClose, onExited, onDone } = props;
  const detail = useAlumniContribution(item.id, open);
  const complete = useCompleteAlumniEngagement();
  const [evidence, setEvidence] = useState('');
  const [touched, setTouched] = useState(false);

  const send = useCallback(
    (body: CompleteBody & { intent_id: string }) => complete.mutateAsync({ id: item.id, input: body }),
    [complete, item.id],
  );
  const handleSuccess = useCallback(() => {
    onDone(`Service from ${alumniName} recorded as completed, with evidence attached.`);
    onClose();
  }, [alumniName, onClose, onDone]);
  const flow = useContributionSubmit<CompleteBody, unknown>(send, handleSuccess);
  const conflict = useContributionConflictView(detail, flow.failure);

  const relationshipVersionId = detail.data?.relationship_version_id ?? item.relationship_version_id;
  const ready = Boolean(detail.data) && !detail.isError;
  const isEngagement = detail.data?.family === 'engagement';
  const canComplete =
    ready && isEngagement && relationshipVersionId !== null && detail.data?.state === 'SCHEDULED';
  const trimmed = evidence.trim();
  const evidenceValid = trimmed.length > 0 && trimmed.length <= COMPLETION_EVIDENCE_MAX;
  const serverMissingEvidence = flow.failure?.code === CONTRIBUTION_REFUSAL_CODES.completionEvidenceRequired;
  const fieldError = (touched && !evidenceValid) || serverMissingEvidence;
  const fieldMessage = serverMissingEvidence && flow.failure
    ? engagementFailureMessage(flow.failure)
    : touched && !evidenceValid
      ? trimmed.length === 0
        ? 'An evidence reference is required to record completion.'
        : `Use at most ${COMPLETION_EVIDENCE_MAX} characters.`
      : 'For example the number of a signed attendance sheet or a session report.';

  const submit = () => {
    setTouched(true);
    if (!detail.data || relationshipVersionId === null || !evidenceValid) return;
    conflict.markSeen();
    void flow.submit({ relationship_version_id: relationshipVersionId, completion_evidence_ref: trimmed });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`Record completed service from ${alumniName}`}
      titleId="contribution-complete-service-title"
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        canComplete && flow.phase !== 'indeterminate' ? (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!flow.online || flow.phase === 'submitting'}
            sx={TARGET_SX}
          >
            {flow.phase === 'submitting' ? 'Recording…' : 'Record completion'}
          </Button>
        ) : undefined
      }
    >
      <ContributionDetailStatus
        isLoading={detail.isLoading}
        isError={detail.isError && !detail.data}
        onRetry={() => void detail.refetch()}
      />
      {ready && detail.data && (
        <Box>
          <Typography variant="subtitle2" component="p">
            Current state
          </Typography>
          <ContributionStateChip family={detail.data.family} state={detail.data.state} />
        </Box>
      )}
      {ready && !isEngagement && (
        <Alert severity="info" data-testid="complete-service-unavailable-family">
          Only a service (engagement) contribution can be completed here.
        </Alert>
      )}
      {ready && isEngagement && relationshipVersionId === null && (
        <Alert severity="info" data-testid="complete-service-unavailable-no-relationship">
          This record has no verified alumnus relationship, so completion cannot be recorded.
        </Alert>
      )}
      {ready && isEngagement && detail.data?.state !== 'SCHEDULED' && (
        <Alert severity="info">Only a Scheduled service can be recorded as completed.</Alert>
      )}
      {canComplete && flow.phase !== 'indeterminate' && (
        <>
          <TextField
            label="Completion evidence reference"
            value={evidence}
            onChange={(event) => setEvidence(event.target.value)}
            onBlur={() => setTouched(true)}
            required
            fullWidth
            error={fieldError}
            helperText={fieldMessage}
            slotProps={{
              htmlInput: { maxLength: COMPLETION_EVIDENCE_MAX, 'data-testid': 'completion-evidence-input' },
            }}
            sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
          />
          <Typography variant="body2" color="text.secondary">
            The completion time is recorded when you confirm, separately from the offer and scheduled times.
            No money, value or tax treatment is recorded for a service.
          </Typography>
        </>
      )}
      <ContributionDialogFeedback
        failure={serverMissingEvidence ? null : flow.failure}
        indeterminate={flow.phase === 'indeterminate'}
        onReconcile={() => void flow.reconcile()}
        reconciling={flow.phase === 'submitting'}
        conflict={
          conflict.seen
            ? {
                family: 'engagement',
                yours: { state: conflict.seen.state, version: null },
                current: conflict.current ? { state: conflict.current.state, version: null } : null,
              }
            : undefined
        }
      />
      {serverMissingEvidence && (
        <Alert severity="error" role="alert" data-testid="contribution-failure-evidence">
          {fieldMessage}
        </Alert>
      )}
    </ContributionDialogShell>
  );
}
