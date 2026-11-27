/**
 * US-38.7 (BP-TRANSPORT-INCIDENT-001, FR-009/FR-010): transport incident
 * reports for the officer, with a human escalation act.
 *
 * Each row is a report with minimum fields (kind, time, coarse stop label,
 * escalation state) and no incident text. A report is never presented as a
 * finding or a settled safety status. Escalating records who escalated, to
 * which authority class and why; BrightPath contacts no one. The school's
 * physical emergency process stays the primary one and is always shown.
 *
 * Deny by default (O-38-6): Escalate renders only for a holder of
 * transport.incident.escalate; the server is authoritative.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { classifyTransportFailure } from '@/lib/api/transport/custody-records';
import {
  AUTHORITY_CLASS_PATTERN,
  escalateTransportIncident,
  fetchTransportIncidentReports,
  holdsTransportCapability,
  TRANSPORT_ACTION_CAPABILITIES,
  type TransportIncidentListItem,
} from '@/lib/api/transport/custody-actions';
import { TransportManualProcedureNotice } from './TransportManualProcedureNotice';

export const INCIDENT_COPY = {
  physicalProcess: "In an emergency, follow the school's physical emergency process first. This list does not replace it.",
  humanAct: 'Escalating records a human act: who escalated, to which authority and why. BrightPath contacts no one automatically; make any call yourself.',
  escalated: 'Escalation recorded. BrightPath contacted no one.',
  neutralRefusal: 'You are not able to escalate this report.',
} as const;

function EscalateForm({ incident, onDone }: { incident: TransportIncidentListItem; onDone: () => Promise<void> }) {
  const [authorityClass, setAuthorityClass] = useState('');
  const [reason, setReason] = useState('');
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const renew = () => setIntentId(crypto.randomUUID());
  const escalate = useMutation({
    mutationFn: () => escalateTransportIncident(incident.id, { intentId, authorityClass, reason }),
    onSuccess: onDone,
  });
  const error = escalate.error;
  const failure = error ? classifyTransportFailure(error) : null;
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  const neutral = !!failure && (failure.code === 'TRANSPORT.ACTOR.NOT_AUTHORIZED' || (status === 403 && failure.code === null));
  const classValid = AUTHORITY_CLASS_PATTERN.test(authorityClass);
  const canSubmit = classValid && reason.trim().length > 0 && reason.length <= 1000 && !escalate.isPending;

  return (
    <Stack spacing={1} sx={{ py: 1 }} data-testid={`escalate-form-${incident.id}`}>
      <Typography variant="body2">{INCIDENT_COPY.humanAct}</Typography>
      <TextField
        label="Authority class"
        helperText="Lower-case, e.g. emergency_services"
        value={authorityClass}
        error={authorityClass.length > 0 && !classValid}
        onChange={(e) => { setAuthorityClass(e.target.value.trim()); renew(); }}
        inputProps={{ maxLength: 40 }}
      />
      <TextField
        label="Why you are escalating"
        value={reason}
        onChange={(e) => { setReason(e.target.value); renew(); }}
        inputProps={{ maxLength: 1000 }}
        multiline
        minRows={2}
      />
      {escalate.isSuccess && <Alert severity="info">{INCIDENT_COPY.escalated}</Alert>}
      {neutral && <Alert severity="info">{INCIDENT_COPY.neutralRefusal}</Alert>}
      {failure?.kind === 'refused' && !neutral && <Alert severity="error">Not escalated ({failure.code}).</Alert>}
      {failure?.kind === 'unconfirmed' && !neutral && (
        <TransportManualProcedureNotice detail={INCIDENT_COPY.physicalProcess} />
      )}
      <Box>
        <Button variant="contained" onClick={() => escalate.mutate()} disabled={!canSubmit} sx={{ minHeight: 48 }}>
          {escalate.isPending ? 'Recording…' : 'Record escalation'}
        </Button>
      </Box>
    </Stack>
  );
}

export interface TransportIncidentsPanelProps {
  /** Explicit capability grants; absent or empty means no action renders. */
  grantedCapabilities?: readonly string[];
}

export function TransportIncidentsPanel({ grantedCapabilities }: TransportIncidentsPanelProps) {
  const queryClient = useQueryClient();
  const queryKey = ['transport', 'incident-reports'];
  const reports = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchTransportIncidentReports(pageParam),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const [openFor, setOpenFor] = useState<string | null>(null);
  const mayEscalate = holdsTransportCapability(grantedCapabilities, TRANSPORT_ACTION_CAPABILITIES.escalateIncident);
  const rows = (reports.data?.pages ?? []).flatMap((p) => p.data);
  const readFailure = reports.error ? classifyTransportFailure(reports.error) : null;
  const onDone = async () => { await queryClient.invalidateQueries({ queryKey }); };

  return (
    <Box component="section" aria-labelledby="incident-reports-heading" data-testid="transport-incidents-panel">
      <Typography id="incident-reports-heading" variant="h6" component="h2">Incident reports</Typography>
      <Alert severity="warning" sx={{ my: 1 }} data-testid="physical-emergency-process">
        <AlertTitle>Physical emergency process</AlertTitle>
        {INCIDENT_COPY.physicalProcess}
      </Alert>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Each entry is a report as recorded. It is not a conclusion about what happened.
      </Typography>
      {reports.isLoading && <CircularProgress aria-label="Loading incident reports" />}
      {readFailure && <TransportManualProcedureNotice detail={INCIDENT_COPY.physicalProcess} />}
      {reports.isSuccess && rows.length === 0 && <Typography variant="body2">No incident reports.</Typography>}
      {rows.length > 0 && (
        <Table size="small" aria-label="Incident reports">
          <TableHead>
            <TableRow>
              <TableCell>Report</TableCell>
              <TableCell>Recorded at</TableCell>
              <TableCell>Stop</TableCell>
              <TableCell>Escalation</TableCell>
              {mayEscalate && <TableCell />}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-testid={`incident-${r.id}`}>
                <TableCell>{r.kind.replace(/_/g, ' ')}</TableCell>
                <TableCell>{new Date(r.capturedAt).toLocaleString()}</TableCell>
                <TableCell>{r.location.present ? (r.location.label ?? 'Recorded') : 'Not recorded'}</TableCell>
                <TableCell>{r.escalationState === 'escalated' ? 'Escalated by staff' : 'Not escalated'}</TableCell>
                {mayEscalate && (
                  <TableCell>
                    <Button
                      onClick={() => setOpenFor(openFor === r.id ? null : r.id)}
                      aria-expanded={openFor === r.id}
                      sx={{ minHeight: 48 }}
                    >
                      Escalate
                    </Button>
                    {openFor === r.id && <EscalateForm incident={r} onDone={onDone} />}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {reports.hasNextPage && (
        <Button onClick={() => { void reports.fetchNextPage(); }} disabled={reports.isFetchingNextPage}>
          Show older reports
        </Button>
      )}
    </Box>
  );
}

export default TransportIncidentsPanel;
