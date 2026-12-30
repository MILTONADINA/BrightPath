/**
 * US-46.5: check-in is EVIDENCE bound to the exact published event version,
 * the participant, the acting operator and the server's time. It is recorded
 * one participant at a time from a manual list (no scanner in this profile)
 * and never decides attendance: "Checked in" is evidence, "Present" is the
 * separate decision in the attendance step. A correction is appended, keeps
 * the original evidence and is shown with a "Corrected" badge linking to it.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EditNoteIcon from '@mui/icons-material/EditNote';
import type { AlumniCheckIn } from '@/lib/api/alumni-event-operations';
import { useCorrectAlumniCheckIn, useRecordAlumniCheckIn } from '@/hooks/useAlumniEventOperations';
import { EmptyState, OperationNotice, ShortId } from './OperationsUi';
import { TARGET_SX } from './OperationsUi.helpers';
import { evidenceFor, type Participant } from './participants';

export function CheckInPanel({
  eventId,
  publishedVersion,
  participants,
  evidence,
  onEvidence,
  onReloadVersion,
}: {
  eventId: string;
  publishedVersion: number | null;
  participants: Participant[];
  evidence: AlumniCheckIn[];
  onEvidence: (row: AlumniCheckIn) => void;
  onReloadVersion: () => void;
}) {
  const record = useRecordAlumniCheckIn(eventId);
  const correct = useCorrectAlumniCheckIn(eventId);
  const [lastRecord, setLastRecord] = useState<Participant | null>(null);
  const [correcting, setCorrecting] = useState<AlumniCheckIn | null>(null);
  const [reason, setReason] = useState('');
  const [lastCorrection, setLastCorrection] = useState<{ checkInId: string; reason: string } | null>(null);

  if (publishedVersion === null) {
    return (
      <EmptyState
        title="Check-in is unavailable"
        cause="This event has no published version. Evidence is only recorded for an exact published version."
      />
    );
  }

  const recordFor = async (p: Participant) => {
    setLastRecord(p);
    const row = await record.run({
      event_version: publishedVersion,
      reservation_id: p.reservationId,
      ...(p.guestId ? { guest_id: p.guestId } : {}),
    });
    if (row) onEvidence(row);
  };

  const submitCorrection = async (vars: { checkInId: string; reason: string }) => {
    setLastCorrection(vars);
    const row = await correct.run(vars);
    if (row) {
      onEvidence(row);
      setCorrecting(null);
      setReason('');
    }
  };

  const alreadyRecorded =
    record.error?.code === 'ALUMNI.CHECKIN.ALREADY_RECORDED' && typeof record.error.details?.check_in_id === 'string'
      ? (record.error.details.check_in_id as string)
      : null;

  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 2 }}>
        {`Recording evidence for published event version ${publishedVersion}. Checked in is evidence only; attendance is decided separately.`}
      </Typography>
      {record.error && (
        <Box sx={{ mb: 2 }}>
          <OperationNotice
            error={record.error}
            usedVersion={publishedVersion}
            onCheckStatus={lastRecord ? () => void recordFor(lastRecord) : undefined}
            onRetry={record.error.code === 'ALUMNI.CHECKIN.VERSION_MISMATCH' ? onReloadVersion : undefined}
          />
          {alreadyRecorded && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              Existing evidence: <ShortId id={alreadyRecorded} />
            </Typography>
          )}
        </Box>
      )}
      {participants.length === 0 ? (
        <EmptyState title="No registered participants" cause="Only registered participants and reserved guests can be checked in." />
      ) : (
        <List aria-label="Participants for check-in">
          {participants.map((p) => {
            const status = evidenceFor(evidence, p);
            return (
              <ListItem key={p.key} divider sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }} data-testid="alumni-checkin-participant">
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <Typography>{p.label}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {status.valid
                      ? `Checked in at ${status.valid.occurred_local} (school time)`
                      : status.corrected
                        ? 'Earlier evidence was corrected; not checked in'
                        : 'Not checked in'}
                  </Typography>
                </Box>
                {!status.valid && (
                  <Button variant="outlined" disabled={record.isPending} onClick={() => void recordFor(p)} sx={TARGET_SX}>
                    Record check-in
                  </Button>
                )}
                {status.valid && (
                  <Button onClick={() => setCorrecting(status.valid)} sx={TARGET_SX}>Correct evidence</Button>
                )}
              </ListItem>
            );
          })}
        </List>
      )}
      <EvidenceLog evidence={evidence} />
      <Dialog open={!!correcting} onClose={() => setCorrecting(null)} aria-labelledby="alumni-correct-title">
        <DialogTitle id="alumni-correct-title">Correct check-in evidence</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            The original evidence is kept. A correction creates no registration, survey or media permission.
          </Typography>
          {correct.error && (
            <Box sx={{ mb: 2 }}>
              <OperationNotice
                error={correct.error}
                onCheckStatus={lastCorrection ? () => void submitCorrection(lastCorrection) : undefined}
              />
            </Box>
          )}
          <TextField
            label="Reason (required)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            fullWidth
            multiline
            inputProps={{ maxLength: 500 }}
            helperText={`${reason.length}/500`}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCorrecting(null)} sx={TARGET_SX}>Close</Button>
          <Button
            variant="contained"
            disabled={!reason.trim() || correct.isPending}
            onClick={() => correcting && void submitCorrection({ checkInId: correcting.check_in_id, reason: reason.trim() })}
            sx={TARGET_SX}
          >
            Save correction
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

/** Evidence recorded in this session, with corrections linking to the original. */
function EvidenceLog({ evidence }: { evidence: AlumniCheckIn[] }) {
  if (evidence.length === 0) return null;
  return (
    <Box sx={{ mt: 3 }}>
      <Typography component="h3" variant="subtitle1">Evidence recorded in this session</Typography>
      <List aria-label="Check-in evidence">
        {evidence.map((row) => (
          <ListItem key={row.check_in_id} id={`alumni-evidence-${row.check_in_id}`} divider sx={{ gap: 1, flexWrap: 'wrap' }}>
            {row.kind === 'CORRECTION' ? (
              <>
                <Chip size="small" variant="outlined" color="info" icon={<EditNoteIcon />} label="Corrected" />
                {row.corrects_id && (
                  <Link href={`#alumni-evidence-${row.corrects_id}`} sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48 }}>
                    View original evidence
                  </Link>
                )}
              </>
            ) : (
              <Typography variant="body2">Evidence</Typography>
            )}
            <Typography variant="body2">
              {`${row.occurred_local} (school time) · version ${row.event_version} · `}
              <ShortId id={row.check_in_id} />
            </Typography>
          </ListItem>
        ))}
      </List>
    </Box>
  );
}
