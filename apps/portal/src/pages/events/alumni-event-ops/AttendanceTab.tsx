/**
 * US-48.6 / FR-009..FR-011 operator list: Registered, Checked in (evidence)
 * and Attendance decision are separate columns, and record check-in,
 * correct check-in and record decision are separate capability-gated
 * buttons. Registration alone never shows present or no-show.
 *
 * No read projection exists for registrations, check-ins or decisions in
 * this release (TODO(OQ-48-PORTAL-READS)), so rows are participants the
 * operator works in this session and cells show only returned outcomes.
 */
import { useCallback, useState } from 'react';

import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';

import type { AlumniEventOpsAttendanceDecision, AlumniEventOpsCheckIn } from '@/lib/api/alumni-event-ops';
import { AttendanceDecisionDialog } from './AttendanceDecisionDialog';
import { CheckInDialog, CorrectCheckInDialog } from './CheckInDialogs';
import { ListNotAvailable, NoActionsHeld, OpsButton } from './ops-shared';
import { useOpAllowed } from './ops-shared.helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LedgerRow {
  participantId: string;
  evidence: AlumniEventOpsCheckIn[];
  decisions: AlumniEventOpsAttendanceDecision[];
}

type OpenDialog =
  | { kind: 'checkIn'; participantId: string }
  | { kind: 'correct'; participantId: string; checkInId: string }
  | { kind: 'decide'; participantId: string; checkInId: string; knownVersion: number }
  | null;

const last = <T,>(items: T[]): T | undefined => items[items.length - 1];

function EvidenceCell({ row }: { row: LedgerRow }) {
  const head = last(row.evidence);
  if (!head) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <HourglassEmptyIcon fontSize="small" aria-hidden="true" />
        <span>No evidence recorded this session</span>
      </Box>
    );
  }
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <CheckCircleOutlineIcon fontSize="small" color="success" aria-hidden="true" />
        <span>Checked in {new Date(head.occurred_at).toLocaleString()}</span>
      </Box>
      <Typography variant="caption" component="div">
        Evidence {head.id}
        {row.evidence.length > 1 ? ` (${row.evidence.length - 1} earlier item(s) kept)` : ''}
        {head.reassessment_required > 0 ? '. This correction flagged earlier decisions for reassessment.' : ''}
      </Typography>
    </Box>
  );
}

function DecisionCell({ row }: { row: LedgerRow }) {
  const head = last(row.decisions);
  const evidence = last(row.evidence);
  // A correction marks earlier decisions for reassessment until a decision
  // rests on the corrected evidence item.
  const needsReassessment = Boolean(evidence && evidence.reassessment_required > 0 && head?.check_in_id !== evidence.id);
  if (!head) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <RemoveCircleOutlineIcon fontSize="small" aria-hidden="true" />
        <span>Not decided (registration alone decides nothing)</span>
      </Box>
    );
  }
  return (
    <Box>
      <span>
        {head.outcome === 'PRESENT' ? 'Present' : 'Absent'}, version {head.version}
      </span>
      <Typography variant="caption" component="div">
        Reason: {head.reason}
        {needsReassessment ? '. Evidence was corrected; reassess.' : ''}
      </Typography>
    </Box>
  );
}

export function AttendanceTab() {
  const canCheckIn = useOpAllowed('alumni.event.operate', 'checkIn');
  const canCorrect = useOpAllowed('alumni.event.operate', 'correctCheckIn');
  const canDecide = useOpAllowed('alumni.event.attendance', 'attendanceDecision');
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [draftId, setDraftId] = useState('');
  const [dialog, setDialog] = useState<OpenDialog>(null);

  const update = useCallback((participantId: string, patch: (row: LedgerRow) => LedgerRow) => {
    setRows((prev) => prev.map((row) => (row.participantId === participantId ? patch(row) : row)));
  }, []);
  const onEvidence = useCallback(
    (participantId: string, item: AlumniEventOpsCheckIn) =>
      update(participantId, (row) =>
        row.evidence.some((e) => e.id === item.id) ? row : { ...row, evidence: [...row.evidence, item] },
      ),
    [update],
  );
  const onDecision = useCallback(
    (participantId: string, decision: AlumniEventOpsAttendanceDecision) =>
      update(participantId, (row) =>
        row.decisions.some((d) => d.id === decision.id) ? row : { ...row, decisions: [...row.decisions, decision] },
      ),
    [update],
  );

  const trimmedDraft = draftId.trim();
  const addRow = () => {
    if (!UUID.test(trimmedDraft) || rows.some((r) => r.participantId === trimmedDraft)) return;
    setRows((prev) => [...prev, { participantId: trimmedDraft, evidence: [], decisions: [] }]);
    setDraftId('');
  };

  if (!canCheckIn && !canCorrect && !canDecide && rows.length === 0) {
    return <NoActionsHeld area="check-in or attendance" />;
  }

  return (
    <Box component="section" aria-labelledby="ev48-attendance-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ev48-attendance-heading" variant="h6" component="h3">
        Check-in and attendance
      </Typography>
      <ListNotAvailable what="registrations, check-ins and attendance decisions" />
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <TextField
          label="Participant registration ID"
          value={draftId}
          onChange={(e) => setDraftId(e.target.value)}
          error={trimmedDraft.length > 0 && !UUID.test(trimmedDraft)}
          helperText="Add a registered participant to work with"
        />
        <OpsButton onClick={addRow} disabled={!UUID.test(trimmedDraft)}>
          Add participant
        </OpsButton>
      </Box>

      {rows.length === 0 ? (
        <Typography role="status">No participants added yet.</Typography>
      ) : (
        <Table aria-label="Event operator list">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Participant</TableCell>
              <TableCell scope="col">Registered</TableCell>
              <TableCell scope="col">Checked in (evidence)</TableCell>
              <TableCell scope="col">Attendance decision</TableCell>
              <TableCell scope="col">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const head = last(row.evidence);
              return (
                <TableRow key={row.participantId}>
                  <TableCell>{row.participantId}</TableCell>
                  <TableCell>Registration details not shown in this release</TableCell>
                  <TableCell><EvidenceCell row={row} /></TableCell>
                  <TableCell><DecisionCell row={row} /></TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {canCheckIn && (
                        <OpsButton onClick={() => setDialog({ kind: 'checkIn', participantId: row.participantId })}>
                          Record check-in
                        </OpsButton>
                      )}
                      {canCorrect && head && (
                        <OpsButton
                          onClick={() => setDialog({ kind: 'correct', participantId: row.participantId, checkInId: head.id })}
                        >
                          Correct check-in
                        </OpsButton>
                      )}
                      {canDecide && head && (
                        <OpsButton
                          onClick={() =>
                            setDialog({
                              kind: 'decide',
                              participantId: row.participantId,
                              checkInId: head.id,
                              knownVersion: last(row.decisions)?.version ?? 0,
                            })
                          }
                        >
                          Record attendance decision
                        </OpsButton>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {dialog?.kind === 'checkIn' && (
        <CheckInDialog open participantId={dialog.participantId} onClose={() => setDialog(null)} onRecorded={onEvidence} />
      )}
      {dialog?.kind === 'correct' && (
        <CorrectCheckInDialog
          open
          participantId={dialog.participantId}
          checkInId={dialog.checkInId}
          onClose={() => setDialog(null)}
          onRecorded={onEvidence}
        />
      )}
      {dialog?.kind === 'decide' && (
        <AttendanceDecisionDialog
          open
          participantId={dialog.participantId}
          checkInId={dialog.checkInId}
          knownVersion={dialog.knownVersion}
          onClose={() => setDialog(null)}
          onRecorded={onDecision}
        />
      )}
    </Box>
  );
}
