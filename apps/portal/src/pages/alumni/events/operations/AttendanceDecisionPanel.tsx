/**
 * US-46.5: attendance is a later, separately permitted decision with its own
 * provenance. Nothing is preselected: the operator picks a participant, a
 * decision and writes a mandatory reason. The decision is CAS-versioned
 * (`expected_version`) and cites check-in evidence; a registration is never
 * a basis for "Present". The server refuses "Present" without evidence and
 * "No-show" before the event ends or against evidence.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type {
  AlumniAttendanceDecision,
  AlumniAttendanceDecisionInput,
  AlumniAttendanceDecisionValue,
  AlumniCheckIn,
} from '@/lib/api/alumni-event-operations';
import { useDecideAlumniAttendance } from '@/hooks/useAlumniEventOperations';
import { EmptyState, OperationNotice } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';
import { evidenceFor, type Participant } from './participants';

const DECISION_LABEL: Record<AlumniAttendanceDecisionValue, string> = { ATTENDED: 'Present', NO_SHOW: 'No-show' };

export function AttendanceDecisionPanel({
  eventId,
  participants,
  evidence,
}: {
  eventId: string;
  participants: Participant[];
  evidence: AlumniCheckIn[];
}) {
  const decide = useDecideAlumniAttendance(eventId);
  const [participantKey, setParticipantKey] = useState('');
  const [decision, setDecision] = useState<AlumniAttendanceDecisionValue | ''>('');
  const [reason, setReason] = useState('');
  const [decided, setDecided] = useState<Record<string, AlumniAttendanceDecision>>({});
  const [lastVars, setLastVars] = useState<AlumniAttendanceDecisionInput | null>(null);

  if (participants.length === 0) {
    return <EmptyState title="Nobody to decide" cause="Attendance is decided only for registered participants and reserved guests." />;
  }
  const participant = participants.find((p) => p.key === participantKey) ?? null;
  const status = participant ? evidenceFor(evidence, participant) : null;
  const expectedVersion = participant ? (decided[participant.key]?.version ?? 0) : 0;

  const send = async (vars: AlumniAttendanceDecisionInput, key: string) => {
    setLastVars(vars);
    const row = await decide.run(vars);
    if (row) {
      setDecided((prev) => ({ ...prev, [key]: row }));
      setReason('');
      setDecision('');
    }
  };

  const submit = () => {
    if (!participant || !decision || !reason.trim()) return;
    void send(
      {
        reservation_id: participant.reservationId,
        ...(participant.guestId ? { guest_id: participant.guestId } : {}),
        decision,
        reason: reason.trim(),
        ...(decision === 'ATTENDED' && status?.valid ? { evidence_check_in_id: status.valid.check_in_id } : {}),
        expected_version: expectedVersion,
      },
      participant.key,
    );
  };

  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Checked in is evidence. Present is a separate decision that needs a reason.
      </Typography>
      {decide.error && (
        <Box sx={{ mb: 2 }}>
          <OperationNotice
            error={decide.error}
            usedVersion={lastVars?.expected_version ?? null}
            onCheckStatus={lastVars && participant ? () => void send(lastVars, participant.key) : undefined}
          />
        </Box>
      )}
      <TextField
        select
        label="Participant"
        value={participantKey}
        onChange={(e) => { setParticipantKey(e.target.value); decide.reset(); }}
        fullWidth
        sx={{ mb: 2 }}
      >
        {participants.map((p) => (
          <MenuItem key={p.key} value={p.key} sx={{ minHeight: 48 }}>{p.label}</MenuItem>
        ))}
      </TextField>
      {participant && (
        <Typography variant="body2" sx={{ mb: 2 }} data-testid="alumni-attendance-evidence">
          {status?.valid ? `Check-in evidence at ${status.valid.occurred_local} (school time).` : 'No valid check-in evidence.'}
          {` Attendance: ${decided[participant.key] ? DECISION_LABEL[decided[participant.key].decision] : 'Undecided'}.`}
        </Typography>
      )}
      <FormControl component="fieldset" sx={{ mb: 2 }}>
        <FormLabel component="legend">Decision</FormLabel>
        <RadioGroup row value={decision} onChange={(e) => setDecision(e.target.value as AlumniAttendanceDecisionValue)}>
          <FormControlLabel value="ATTENDED" control={<Radio />} label="Present" sx={TARGET_SX} />
          <FormControlLabel value="NO_SHOW" control={<Radio />} label="No-show" sx={TARGET_SX} />
        </RadioGroup>
      </FormControl>
      <TextField
        label="Reason (required)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        fullWidth
        multiline
        inputProps={{ maxLength: 500 }}
        helperText={`${reason.length}/500`}
        sx={{ mb: 2 }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={!participant || !decision || !reason.trim() || decide.isPending}
        sx={TARGET_SX}
      >
        Record attendance decision
      </Button>
      {Object.keys(decided).length > 0 && (
        <List aria-label="Attendance decisions recorded in this session" sx={{ mt: 2 }}>
          {participants
            .filter((p) => decided[p.key])
            .map((p) => (
              <ListItem key={p.key} divider>
                {`${p.label}: ${DECISION_LABEL[decided[p.key].decision]} (version ${decided[p.key].version}) — ${decided[p.key].reason}`}
              </ListItem>
            ))}
        </List>
      )}
    </Box>
  );
}
