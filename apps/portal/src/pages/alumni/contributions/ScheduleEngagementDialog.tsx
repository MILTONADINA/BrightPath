/**
 * Schedule an offered service (engagement) contribution (US-44.1, FR-001,
 * FR-007). Service rows only: OFFERED -> SCHEDULED through
 * POST /alumni/contributions/:id/accept with the engagement body.
 *
 * - Scheduling is not completion: no completion instant, evidence, money,
 *   value or tax control exists here.
 * - The administrator enters the planned date and time on this device; it is
 *   sent as an ISO-8601 instant (the backend DTO is IsISO8601 strict) and the
 *   server binds the school timezone/calendar version, refusing with
 *   `school_calendar_unconfigured` when none is configured.
 * - The current relationship version is re-sent; a stale one answers 409
 *   `relationship_stale` and nothing is saved.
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
  useScheduleAlumniEngagement,
} from '@/hooks/queries/useAlumniContributions';
import type { ContributionItem, EngagementScheduleInput } from '@/lib/api/alumni-contributions';
import { ContributionDetailStatus, ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { ContributionStateChip } from './ContributionStateChip';
import { useContributionConflictView } from './useContributionConflictView';
import { useContributionSubmit } from './useContributionSubmit';

type ScheduleBody = Omit<EngagementScheduleInput, 'intent_id'>;

/** HTML datetime-local value: YYYY-MM-DDTHH:mm (seconds optional). */
export const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

/** The entered device-local date-time as an ISO-8601 instant, or null if invalid. */
function toScheduledInstant(value: string): string | null {
  if (!LOCAL_DATETIME.test(value)) return null;
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

export interface EngagementDialogProps {
  open: boolean;
  item: ContributionItem;
  alumniName: string;
  onClose: () => void;
  onExited?: () => void;
  onDone: (announcement: string) => void;
}

export function ScheduleEngagementDialog(props: EngagementDialogProps) {
  const { open, item, alumniName, onClose, onExited, onDone } = props;
  const detail = useAlumniContribution(item.id, open);
  const schedule = useScheduleAlumniEngagement();
  const [scheduledAt, setScheduledAt] = useState('');
  const [touched, setTouched] = useState(false);

  const send = useCallback(
    (body: ScheduleBody & { intent_id: string }) => schedule.mutateAsync({ id: item.id, input: body }),
    [schedule, item.id],
  );
  const handleSuccess = useCallback(() => {
    onDone(`Service from ${alumniName} scheduled. It is not complete until evidence is attached.`);
    onClose();
  }, [alumniName, onClose, onDone]);
  const flow = useContributionSubmit<ScheduleBody, unknown>(send, handleSuccess);
  const conflict = useContributionConflictView(detail, flow.failure);

  const relationshipVersionId = detail.data?.relationship_version_id ?? item.relationship_version_id;
  const ready = Boolean(detail.data) && !detail.isError;
  const isEngagement = detail.data?.family === 'engagement';
  const canSchedule =
    ready && isEngagement && relationshipVersionId !== null && detail.data?.state === 'OFFERED';
  const scheduledInstant = toScheduledInstant(scheduledAt);
  const valueValid = scheduledInstant !== null;
  const showFieldError = touched && !valueValid;

  const submit = () => {
    setTouched(true);
    if (!detail.data || relationshipVersionId === null || scheduledInstant === null) return;
    conflict.markSeen();
    void flow.submit({ relationship_version_id: relationshipVersionId, scheduled_at: scheduledInstant });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`Schedule service from ${alumniName}`}
      titleId="contribution-schedule-title"
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        canSchedule && flow.phase !== 'indeterminate' ? (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!flow.online || flow.phase === 'submitting'}
            sx={TARGET_SX}
          >
            {flow.phase === 'submitting' ? 'Scheduling…' : 'Schedule service'}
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
        <Alert severity="info" data-testid="schedule-unavailable-family">
          Only a service (engagement) offer can be scheduled.
        </Alert>
      )}
      {ready && isEngagement && relationshipVersionId === null && (
        <Alert severity="info" data-testid="schedule-unavailable-no-relationship">
          This record has no verified alumnus relationship, so it cannot be scheduled.
        </Alert>
      )}
      {ready && isEngagement && detail.data?.state !== 'OFFERED' && (
        <Alert severity="info">This service is no longer Offered, so it cannot be scheduled again.</Alert>
      )}
      {canSchedule && flow.phase !== 'indeterminate' && (
        <>
          <TextField
            label="Scheduled date and time"
            type="datetime-local"
            value={scheduledAt}
            onChange={(event) => setScheduledAt(event.target.value)}
            onBlur={() => setTouched(true)}
            required
            fullWidth
            error={showFieldError}
            helperText={
              showFieldError
                ? 'Enter the date and time the service is planned for.'
                : "Enter it in this device's time; the school's timezone and calendar version are recorded by the server."
            }
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'data-testid': 'schedule-at-input' } }}
            sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
          />
          <Typography variant="body2" color="text.secondary">
            Scheduling records a plan only. The service counts as completed only after its own evidence is
            attached. No money, value or tax treatment is recorded for a service.
          </Typography>
        </>
      )}
      <ContributionDialogFeedback
        failure={flow.failure}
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
    </ContributionDialogShell>
  );
}
