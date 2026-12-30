/**
 * FR-010: record attributable check-in evidence, and append a reasoned
 * correction to it. Neither decides attendance nor grants media, feedback or
 * messaging permission; the server's `derived_permissions` (all false) is
 * shown back to the operator to make that explicit.
 */
import { useCallback, useState } from 'react';

import TextField from '@mui/material/TextField';

import {
  correctAlumniEventCheckIn,
  recordAlumniEventCheckIn,
  type AlumniEventOpsCheckIn,
} from '@/lib/api/alumni-event-ops';
import { OpsDialog } from './OpsDialog';
import { localInputToIso, nowLocalInput } from './OpsDialog.helpers';
import { OpsOutcome } from './OpsOutcome';
import { useAlumniEventOpsContext } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

export function NoPermissionGranted() {
  return <span> Checking in grants no media, feedback or messaging permission.</span>;
}

function CheckInSummary({ r }: { r: AlumniEventOpsCheckIn }) {
  return (
    <span>
      Evidence {r.id} at {new Date(r.occurred_at).toLocaleString()} (event version {r.event_version}).
      {r.corrects_id ? ` Corrects ${r.corrects_id}; the original is kept.` : ''}
      {r.reassessment_required > 0
        ? ` ${r.reassessment_required} attendance decision(s) now need reassessment.`
        : ''}
      <NoPermissionGranted />
    </span>
  );
}

interface CheckInDialogProps {
  open: boolean;
  participantId: string;
  onClose: () => void;
  onRecorded: (participantId: string, item: AlumniEventOpsCheckIn) => void;
}

export function CheckInDialog({ open, participantId, onClose, onRecorded }: CheckInDialogProps) {
  const ctx = useAlumniEventOpsContext();
  const [when, setWhen] = useState(nowLocalInput);
  const action = useOpsAction<string, AlumniEventOpsCheckIn>(
    useCallback(
      async (occurredAt, intentId) => {
        const item = await recordAlumniEventCheckIn(
          ctx.eventId,
          { eventVersion: ctx.eventVersion, participantId, occurredAt },
          { organizationId: ctx.organizationId, intentId },
        );
        onRecorded(participantId, item);
        return item;
      },
      [ctx.eventId, ctx.eventVersion, ctx.organizationId, participantId, onRecorded],
    ),
    useCallback(() => ctx.markDisabled('checkIn'), [ctx]),
  );
  const iso = localInputToIso(when);
  const done = action.state.phase === 'done';
  return (
    <OpsDialog
      open={open}
      title="Record check-in"
      submitLabel="Record check-in"
      canSubmit={Boolean(iso) && !done}
      locked={action.isPending || action.isIndeterminate}
      onSubmit={() => iso && void action.submit(iso)}
      onClose={onClose}
      outcome={
        <OpsOutcome
          state={action.state}
          label="Check-in"
          onReconcile={() => void action.reconcile()}
          renderSuccess={(r) => <CheckInSummary r={r} />}
        />
      }
    >
      <TextField label="Participant (registration)" value={participantId} slotProps={{ input: { readOnly: true } }} />
      <TextField
        label="Observed at"
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        required
        slotProps={{ inputLabel: { shrink: true } }}
        helperText="When you saw the participant arrive"
      />
    </OpsDialog>
  );
}

interface CorrectionDialogProps {
  open: boolean;
  participantId: string;
  checkInId: string;
  onClose: () => void;
  onRecorded: (participantId: string, item: AlumniEventOpsCheckIn) => void;
}

export function CorrectCheckInDialog({ open, participantId, checkInId, onClose, onRecorded }: CorrectionDialogProps) {
  const ctx = useAlumniEventOpsContext();
  const [when, setWhen] = useState(nowLocalInput);
  const [reason, setReason] = useState('');
  const action = useOpsAction<{ occurredAt: string; reason: string }, AlumniEventOpsCheckIn>(
    useCallback(
      async (input, intentId) => {
        const item = await correctAlumniEventCheckIn(ctx.eventId, checkInId, input, {
          organizationId: ctx.organizationId,
          intentId,
        });
        onRecorded(participantId, item);
        return item;
      },
      [ctx.eventId, ctx.organizationId, checkInId, participantId, onRecorded],
    ),
    useCallback(() => ctx.markDisabled('correctCheckIn'), [ctx]),
  );
  const iso = localInputToIso(when);
  const trimmed = reason.trim();
  const done = action.state.phase === 'done';
  return (
    <OpsDialog
      open={open}
      title="Correct check-in"
      submitLabel="Append correction"
      canSubmit={Boolean(iso) && trimmed.length > 0 && trimmed.length <= 500 && !done}
      locked={action.isPending || action.isIndeterminate}
      onSubmit={() => iso && void action.submit({ occurredAt: iso, reason: trimmed })}
      onClose={onClose}
      outcome={
        <OpsOutcome
          state={action.state}
          label="Correction"
          onReconcile={() => void action.reconcile()}
          renderSuccess={(r) => <CheckInSummary r={r} />}
        />
      }
    >
      <TextField label="Evidence being corrected" value={checkInId} slotProps={{ input: { readOnly: true } }} />
      <TextField
        label="Corrected time"
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        required
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label="Reason for correction"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        multiline
        minRows={2}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        helperText={`${trimmed.length}/500. The original evidence is kept; your correction is added and attributed to you.`}
      />
    </OpsDialog>
  );
}
