/**
 * Ticket detail (spec Screen Requirements: ticket list and dialog).
 *
 * Assign and status actions render only when the server reports the matching
 * capability (presentation only; the server re-authorizes every call). Status
 * changes send the ticket version for compare-and-set; a stale version shows
 * the conflict message, reloads the ticket and keeps the typed note.
 * Closure never claims a provider effect: the server records the evidence class.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  useAssignIctTicket, useChangeIctTicketStatus, useIctCapabilities, useIctTicket,
} from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getPriorityBadge, getStatusBadge } from '@/pages/support/it/ITTabContent.helpers';
import { ICT_CAPABILITIES, ICT_LIMITS, type IctTicket, type IctTicketStatus } from './ict-types';
import { ICT_CATEGORY_LABEL, ICT_STATUS_LABEL, labelOf, shortRef, useIctDateFormatter } from './ict-format';
import { useIctIntent } from './ict-intent';
import { classifyIctWriteError, isIctIndeterminate, type IctErrorInfo } from './ict-errors';
import { IctErrorAlert, IctQueryState } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';

const NEXT_STATUS: Partial<Record<IctTicketStatus, IctTicketStatus>> = {
  open: 'in_progress',
  in_progress: 'resolved',
  resolved: 'closed',
};

const NEXT_ACTION_LABEL: Partial<Record<IctTicketStatus, string>> = {
  in_progress: 'Start work',
  resolved: 'Mark resolved',
  closed: 'Close ticket',
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Box component="div" sx={{ mb: 1 }}>
      <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" sx={{ m: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value}</Typography>
    </Box>
  );
}

function TicketActions({ ticket, onRefetch }: { ticket: IctTicket; onRefetch: () => unknown }) {
  const { profile } = useAuth();
  const caps = useIctCapabilities();
  const online = useOnlineStatus();
  const assign = useAssignIctTicket();
  const change = useChangeIctTicketStatus();
  const assignIntent = useIctIntent();
  const statusIntent = useIctIntent();
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState<IctErrorInfo | null>(null);
  const [lastAction, setLastAction] = useState<(() => void) | null>(null);

  const next = NEXT_STATUS[ticket.status];
  const canAssign = caps.has(ICT_CAPABILITIES.ticketAssign) && ticket.status !== 'closed';
  const canChange = caps.has(ICT_CAPABILITIES.ticketClose) && !!next;
  if (!canAssign && !canChange) return null;

  const onError = (intent: { reset: () => void }) => (error: unknown) => {
    const info = classifyIctWriteError(error);
    if (!isIctIndeterminate(info.kind)) intent.reset();
    if (info.kind === 'conflict') void onRefetch();
    setFailure(info);
  };

  const doAssign = () => {
    if (!profile?.id || !online) return;
    const intentId = assignIntent.get();
    setFailure(null);
    setLastAction(() => doAssign);
    assign.mutate(
      { intentId, ticketId: ticket.id, input: { assignee_id: profile.id, version: ticket.version } },
      { onSuccess: () => assignIntent.reset(), onError: onError(assignIntent) },
    );
  };

  const doChange = () => {
    if (!next || !online || note.length > ICT_LIMITS.resolutionNoteMax) return;
    const intentId = statusIntent.get();
    setFailure(null);
    setLastAction(() => doChange);
    change.mutate(
      {
        intentId,
        ticketId: ticket.id,
        input: { status: next, version: ticket.version, ...(note ? { resolution_note: note } : {}) },
      },
      { onSuccess: () => { statusIntent.reset(); setNote(''); }, onError: onError(statusIntent) },
    );
  };

  const busy = assign.isPending || change.isPending;
  const needsNote = next === 'resolved' || next === 'closed';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Divider />
      {canChange && needsNote && (
        <>
          <TextField
            label="Resolution note" multiline minRows={3} value={note}
            onChange={(e) => setNote(e.target.value)}
            error={note.length > ICT_LIMITS.resolutionNoteMax || !!failure?.fieldErrors.resolution_note}
            helperText={failure?.fieldErrors.resolution_note ?? `${note.length} of ${ICT_LIMITS.resolutionNoteMax} characters. Do not paste passwords or codes.`}
          />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Resolving here records a local resolution. It does not state that an outside provider fixed anything.
          </Typography>
        </>
      )}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {canAssign && (
          <Button variant="outlined" onClick={doAssign} disabled={busy || !online || !profile?.id} sx={ICT_TARGET_SX}>
            Assign to me
          </Button>
        )}
        {canChange && next && (
          <Button variant="contained" onClick={doChange} disabled={busy || !online} sx={ICT_TARGET_SX}>
            {NEXT_ACTION_LABEL[next] ?? labelOf(ICT_STATUS_LABEL, next)}
          </Button>
        )}
      </Box>
      {failure && (
        <IctErrorAlert
          info={failure}
          onRetry={isIctIndeterminate(failure.kind) && lastAction ? lastAction : undefined}
          retryLabel="Retry same request"
        />
      )}
    </Box>
  );
}

export function TicketDetailDrawer({ ticketId, onClose }: { ticketId: string | null; onClose: () => void }) {
  const query = useIctTicket(ticketId);
  const fmt = useIctDateFormatter();
  const ticket = query.data;
  return (
    <Drawer anchor="right" open={!!ticketId} onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 480 }, p: 3 }, 'aria-labelledby': 'ict-ticket-detail-title' } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography id="ict-ticket-detail-title" component="h2" variant="h6">Ticket details</Typography>
        <Button onClick={onClose} sx={ICT_TARGET_SX} aria-label="Close ticket details">Close</Button>
      </Box>
      <IctQueryState query={query} label="ticket" isEmpty={!ticket} emptyTitle="Ticket not found">
        {ticket && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {ticket.title}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {getStatusBadge(ticket.status)}
              {getPriorityBadge(ticket.priority)}
            </Box>
            <Box component="dl" sx={{ m: 0 }}>
              <Field label="Category" value={labelOf(ICT_CATEGORY_LABEL, ticket.category)} />
              <Field label="Description" value={ticket.description || 'No description'} />
              <Field label="Reference" value={shortRef(ticket.id)} />
              <Field label="Assigned to" value={ticket.assigned_to ? shortRef(ticket.assigned_to) : 'Not assigned'} />
              <Field label="Opened" value={fmt(ticket.created_at)} />
              <Field label="Last updated" value={fmt(ticket.updated_at)} />
              {ticket.resolution_note && <Field label="Resolution note" value={ticket.resolution_note} />}
              {(ticket.resolution_outcome || ticket.resolution_evidence_class) && (
                <Field label="Resolution evidence" value={ticket.resolution_outcome ?? ticket.resolution_evidence_class ?? ''} />
              )}
            </Box>
            <TicketActions key={ticket.id} ticket={ticket} onRefetch={query.refetch} />
          </Box>
        )}
      </IctQueryState>
    </Drawer>
  );
}
