/**
 * One lead: assigned owner, purpose, channel, opt-out flag and follow-up history
 * with a truthful failure state (FR-015). History comes from
 * GET /leads/:id/follow-ups; a failed attempt is labelled failed in text.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { listAdmissionsLeadFollowUps, type AdmissionsLeadInboxItem } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES, formatInstant } from './admissions-messages';
import { EmptyState, ReadGate } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { ConvertLeadDialog } from './ConvertLeadDialog';
import { FollowUpDialog } from './FollowUpDialog';
import { useAdmissionsRead } from './useAdmissionsRead';

const CLOSING = ['OPT_OUT', 'WRONG_RECIPIENT', 'NOT_PURSUED'];

export function LeadDetail({
  lead, organizationId, currentUserId, onChanged,
}: {
  lead: AdmissionsLeadInboxItem;
  organizationId: string;
  currentUserId: string | null;
  onChanged: () => void;
}) {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [dialog, setDialog] = useState<'none' | 'followup' | 'convert'>('none');
  const cursor = cursors[cursors.length - 1];
  const history = useAdmissionsRead(
    () => listAdmissionsLeadFollowUps({ organizationId, leadId: lead.id, cursor }),
    [organizationId, lead.id, cursor],
  );
  const optedOut =
    history.data?.opted_out === true || lead.opted_out === true || lead.latest_disposition === 'OPT_OUT';
  const closed = lead.lead_state !== 'PENDING_FOLLOW_UP' || CLOSING.includes(lead.latest_disposition ?? '');
  // The recorder is the assigned owner; the server checks the owner holds the follow-up capability.
  const ownerId = lead.assigned_owner_id ?? currentUserId;
  // The list refreshes when a dialog closes, so a lead that leaves the current
  // filter never unmounts an open dialog (and its returned lineage) mid-read.
  const [dirty, setDirty] = useState(false);
  const closeDialog = () => {
    setDialog('none');
    if (dirty) { setDirty(false); onChanged(); }
  };
  const refresh = () => { history.reload(); setDirty(true); };

  return (
    <Box component="section" aria-labelledby="admissions-lead-detail-heading" sx={{ mt: 3 }}>
      <Typography id="admissions-lead-detail-heading" variant="h5" component="h2" sx={{ overflowWrap: 'anywhere' }}>
        {lead.contact_name}
      </Typography>
      <Typography>Purpose: {lead.purpose}</Typography>
      <Typography>Channel: {lead.channel}</Typography>
      <Typography sx={{ overflowWrap: 'anywhere' }}>
        Assigned owner: {lead.assigned_owner_id ?? 'not assigned by the server; recording as you'}
      </Typography>
      <Typography>State: {lead.lead_state}</Typography>
      <Typography data-testid="admissions-lead-optout">Opted out: {optedOut ? 'Yes' : 'No'}</Typography>
      {optedOut ? <Alert severity="warning" sx={{ my: 2 }}>{ADMISSIONS_MESSAGES.optedOut}</Alert> : null}
      <Stack direction="row" spacing={2} sx={{ my: 2 }}>
        <Button
          variant="contained"
          onClick={() => setDialog('followup')}
          disabled={closed || optedOut || !ownerId}
          sx={admissionsTargetSx}
        >
          Record follow-up
        </Button>
        <Button
          variant="outlined"
          onClick={() => setDialog('convert')}
          disabled={lead.lead_state === 'CLOSED' || optedOut}
          sx={admissionsTargetSx}
        >
          Convert to application
        </Button>
      </Stack>
      <Typography variant="h6" component="h3">Follow-up history</Typography>
      <ReadGate status={history.status} error={history.error} onRetry={history.reload}>
        {(history.data?.data.length ?? 0) === 0 ? <EmptyState message={ADMISSIONS_MESSAGES.emptyFollowUps} /> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Follow-up history">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Disposition</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell>Channel</TableCell>
                  <TableCell>Recorded by</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.data?.data.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>{formatInstant(f.created_at)}</TableCell>
                    <TableCell>{f.disposition}</TableCell>
                    <TableCell>
                      {f.delivery_failed ? <strong>{ADMISSIONS_MESSAGES.followUpFailed}</strong> : ADMISSIONS_MESSAGES.followUpReached}
                    </TableCell>
                    <TableCell>{f.channel}</TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{f.recorded_by}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
        <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
          <Button onClick={() => setCursors((c) => c.slice(0, -1))} disabled={cursors.length <= 1} sx={admissionsTargetSx}>
            Earlier page
          </Button>
          <Button
            onClick={() => { const n = history.data?.meta.nextCursor; if (n) setCursors((c) => [...c, n]); }}
            disabled={!history.data?.meta.hasMore}
            sx={admissionsTargetSx}
          >
            More history
          </Button>
        </Stack>
      </ReadGate>
      {ownerId && dialog === 'followup' ? (
        <FollowUpDialog
          lead={lead}
          organizationId={organizationId}
          ownerId={ownerId}
          open
          onClose={closeDialog}
          onSaved={refresh}
        />
      ) : null}
      {dialog === 'convert' ? (
        <ConvertLeadDialog lead={lead} organizationId={organizationId} open onClose={closeDialog} onSaved={() => setDirty(true)} />
      ) : null}
    </Box>
  );
}
