/**
 * FR-011: a reasoned, versioned attendance decision resting on one check-in
 * evidence item, written with compare-and-set on the current decision
 * version. A 409 (ALUMNI.VERSION.STALE) shows both versions: the one this
 * operator decided against and the server's current one when it returns it.
 */
import { useCallback, useState } from 'react';

import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';

import {
  recordAlumniEventAttendanceDecision,
  type AlumniEventOpsAttendanceDecision,
  type AlumniEventOpsAttendanceInput,
  type AlumniEventOpsAttendanceOutcome,
} from '@/lib/api/alumni-event-ops';
import { NoPermissionGranted } from './CheckInDialogs';
import { OpsDialog } from './OpsDialog';
import { OpsOutcome } from './OpsOutcome';
import { useAlumniEventOpsContext } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

interface AttendanceDecisionDialogProps {
  open: boolean;
  participantId: string;
  checkInId: string;
  knownVersion: number;
  onClose: () => void;
  onRecorded: (participantId: string, decision: AlumniEventOpsAttendanceDecision) => void;
}

function serverVersionOf(details: Record<string, unknown> | null): string {
  const value = details?.current_version;
  return typeof value === 'number' ? String(value) : 'not returned by the server';
}

export function AttendanceDecisionDialog(props: AttendanceDecisionDialogProps) {
  const { open, participantId, checkInId, knownVersion, onClose, onRecorded } = props;
  const ctx = useAlumniEventOpsContext();
  const [outcome, setOutcome] = useState<AlumniEventOpsAttendanceOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [expected, setExpected] = useState(String(knownVersion));
  const action = useOpsAction<AlumniEventOpsAttendanceInput, AlumniEventOpsAttendanceDecision>(
    useCallback(
      async (input, intentId) => {
        const decision = await recordAlumniEventAttendanceDecision(ctx.eventId, input, {
          organizationId: ctx.organizationId,
          intentId,
        });
        onRecorded(participantId, decision);
        return decision;
      },
      [ctx.eventId, ctx.organizationId, participantId, onRecorded],
    ),
    useCallback(() => ctx.markDisabled('attendanceDecision'), [ctx]),
  );

  const trimmed = reason.trim();
  const expectedVersion = Number.parseInt(expected, 10);
  const validVersion = Number.isInteger(expectedVersion) && expectedVersion >= 0 && String(expectedVersion) === expected.trim();
  const done = action.state.phase === 'done';
  const canSubmit = outcome !== '' && trimmed.length > 0 && trimmed.length <= 500 && validVersion && !done;

  return (
    <OpsDialog
      open={open}
      title="Record attendance decision"
      submitLabel="Record decision"
      canSubmit={canSubmit}
      locked={action.isPending || action.isIndeterminate}
      onSubmit={() =>
        outcome &&
        void action.submit({
          eventVersion: ctx.eventVersion,
          participantId,
          checkInId,
          outcome,
          reason: trimmed,
          expectedVersion,
        })
      }
      onClose={onClose}
      outcome={
        <OpsOutcome
          state={action.state}
          label="Attendance decision"
          onReconcile={() => void action.reconcile()}
          conflictDetail={
            action.state.phase === 'failed' ? (
              <span data-testid="attendance-conflict-versions">
                Your decision was based on version {expected}. Current version on the server:{' '}
                {serverVersionOf(action.state.error.details)}. Update the version and decide again.
              </span>
            ) : null
          }
          renderSuccess={(r) => (
            <span>
              {r.outcome === 'PRESENT' ? 'Present' : 'Absent'} recorded as decision version {r.version}
              {r.supersedes_version !== null ? `, replacing version ${r.supersedes_version} (kept in history)` : ''}.
              Reason: {r.reason}.
              <NoPermissionGranted />
            </span>
          )}
        />
      }
    >
      <TextField label="Based on check-in evidence" value={checkInId} slotProps={{ input: { readOnly: true } }} />
      <FormControl required>
        <FormLabel id="ev48-attendance-outcome">Decision</FormLabel>
        <RadioGroup
          aria-labelledby="ev48-attendance-outcome"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as AlumniEventOpsAttendanceOutcome)}
        >
          <FormControlLabel value="PRESENT" control={<Radio />} label="Present" sx={{ minHeight: 48 }} />
          <FormControlLabel value="ABSENT" control={<Radio />} label="Absent" sx={{ minHeight: 48 }} />
        </RadioGroup>
      </FormControl>
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        multiline
        minRows={2}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        helperText={`${trimmed.length}/500`}
      />
      <TextField
        label="Current decision version"
        value={expected}
        onChange={(e) => setExpected(e.target.value)}
        required
        error={!validVersion}
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        helperText="0 when no decision exists yet. A stale version is refused and nothing is overwritten."
      />
    </OpsDialog>
  );
}
