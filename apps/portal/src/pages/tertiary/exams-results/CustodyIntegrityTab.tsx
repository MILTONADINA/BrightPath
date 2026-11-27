/**
 * US-87.9 restricted integrity incidents. A suspicion is only ever shown as a
 * suspicion under review, never as a finding or proven misconduct; a
 * substitution attempt is shown as refused. Evidence content is never read on
 * this screen (the backend projection omits it) and incidents never appear in
 * ordinary results.
 */
import { useState } from 'react';
import { Alert, Box, Button, Chip, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import {
  listTertiaryIntegrityIncidents,
  recordTertiaryIntegrityIncident,
  TERTIARY_INCIDENT_KINDS,
  type TertiaryExamApiError,
  type TertiaryIncidentKind,
  type TertiaryIntegrityIncident,
} from '@/lib/api/tertiary-exams-results';
import { asExamError, ExamEmptyState, ExamErrorAlert, ExamLoadingSkeleton } from './ExamScreenStates';
import { ResultsIntentButton } from './ResultsIntentButton';
import { isUuid } from './results-state';

const KIND_LABEL: Record<TertiaryIncidentKind, string> = {
  suspicion: 'Integrity suspicion',
  seat_substitution: 'Seat substitution attempt',
  learner_substitution: 'Learner substitution attempt',
  exam_version_substitution: 'Exam version substitution attempt',
};

export function incidentStatusLabel(status: string): string {
  if (status === 'suspected') return 'Suspicion under review (not a finding)';
  if (status === 'denied') return 'Substitution refused';
  return 'Status not recognised';
}

export function CustodyIntegrityTab() {
  const [timetableId, setTimetableId] = useState('');
  const [rows, setRows] = useState<TertiaryIntegrityIncident[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<TertiaryExamApiError | null>(null);
  const [registrationId, setRegistrationId] = useState('');
  const [kind, setKind] = useState<TertiaryIncidentKind>('suspicion');
  const [reason, setReason] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');

  const load = async () => {
    if (!isUuid(timetableId)) return;
    setLoading(true);
    setError(null);
    try {
      setRows(await listTertiaryIntegrityIncidents(timetableId.trim(), 50));
    } catch (e) {
      setRows(null);
      setError(asExamError(e));
    } finally {
      setLoading(false);
    }
  };

  const ready = isUuid(timetableId) && isUuid(registrationId) && reason.trim() !== '';

  return (
    <Stack spacing={2}>
      <Alert severity="warning" icon={<HelpOutlineIcon />}>
        Restricted. A suspicion is not a finding. Correction and appeal stay available, and incident
        evidence is held by custody, not shown here.
      </Alert>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
        <TextField label="Exam slot id" value={timetableId} onChange={(e) => setTimetableId(e.target.value)} size="small" />
        <Button variant="outlined" onClick={() => { void load(); }} disabled={!isUuid(timetableId) || loading}>
          Load incidents
        </Button>
      </Stack>
      {error && <ExamErrorAlert error={error} />}
      {loading && <ExamLoadingSkeleton rows={3} />}
      {!loading && rows !== null && rows.length === 0 && <ExamEmptyState message="No incidents recorded for this slot." />}
      {!loading && rows !== null && rows.length > 0 && (
        <Table size="small" aria-label="Integrity incidents">
          <TableHead>
            <TableRow>
              <TableCell>Kind</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Recorded</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{KIND_LABEL[r.incident_kind] ?? r.incident_kind}</TableCell>
                <TableCell>
                  <Chip
                    icon={r.incident_status === 'denied' ? <BlockIcon /> : <HelpOutlineIcon />}
                    label={incidentStatusLabel(r.incident_status)}
                    size="small"
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>{new Date(r.created_at).toLocaleString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Box component="form" aria-label="Record an integrity incident" onSubmit={(e) => e.preventDefault()}>
        <Typography variant="subtitle1" component="h3" gutterBottom>
          Record an incident
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <TextField label="Registration id" value={registrationId} onChange={(e) => setRegistrationId(e.target.value)} required size="small" />
          <TextField select label="Kind" value={kind} onChange={(e) => setKind(e.target.value as TertiaryIncidentKind)} size="small" sx={{ minWidth: 220 }}>
            {TERTIARY_INCIDENT_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {KIND_LABEL[k]}
              </MenuItem>
            ))}
          </TextField>
          <TextField label="What was observed" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} required size="small" />
          <TextField
            label="Evidence reference (optional)"
            value={evidenceRef}
            onChange={(e) => setEvidenceRef(e.target.value)}
            inputProps={{ maxLength: 200 }}
            helperText="A custody reference only, no content"
            size="small"
          />
          <ResultsIntentButton
            variant="contained"
            disabled={!ready}
            busyLabel="Recording…"
            run={(intentId) =>
              recordTertiaryIntegrityIncident(intentId, {
                timetable_id: timetableId.trim(),
                registration_id: registrationId.trim(),
                incident_kind: kind,
                reason: reason.trim(),
                ...(evidenceRef.trim() ? { evidence_ref: evidenceRef.trim() } : {}),
              })
            }
            onDone={(incident) => {
              setError(null);
              setRows((r) => [incident, ...(r ?? [])]);
              setReason('');
              setEvidenceRef('');
            }}
            onError={setError}
          >
            Record incident
          </ResultsIntentButton>
        </Stack>
      </Box>
    </Stack>
  );
}
