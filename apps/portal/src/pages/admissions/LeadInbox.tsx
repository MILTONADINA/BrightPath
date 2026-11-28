/**
 * Lead inbox (sales owner), feature 04 Screen Requirements; US-04.7, US-04.8.
 * Assigned owner, purpose, channel, opt-out flag and follow-up history with a
 * truthful failure state. Keyset pages (<= 100) from GET /leads; follow-up via
 * POST /leads/:id/follow-ups; conversion via POST /leads/:id/conversion.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { ADMISSIONS_LEAD_STATES, listAdmissionsLeads, type AdmissionsLeadState } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES, formatInstant } from './components/admissions-messages';
import { EmptyState, NoSchoolState, OnlineOnlyNotice, ReadGate } from './components/AdmissionsStatus';
import { admissionsTargetSx } from './components/AdmissionsStatus.helpers';
import { LeadDetail } from './components/LeadDetail';
import { useAdmissionsOrganization, useAdmissionsRead } from './components/useAdmissionsRead';

const PAGE_SIZE = 25;

export default function LeadInbox() {
  const organizationId = useAdmissionsOrganization();
  const { user } = useAuth();
  const [state, setState] = useState<AdmissionsLeadState | ''>('');
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cursor = cursors[cursors.length - 1];
  const leads = useAdmissionsRead(
    organizationId
      ? () => listAdmissionsLeads({ organizationId, state: state || undefined, cursor, limit: PAGE_SIZE })
      : null,
    [organizationId, state, cursor],
  );
  const rows = leads.data?.data ?? [];
  const selected = rows.find((row) => row.id === selectedId) ?? null;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>Leads</Typography>
      <OnlineOnlyNotice />
      {!organizationId ? <NoSchoolState /> : (
        <>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <FormControl sx={{ minWidth: 220 }}>
              <InputLabel id="admissions-lead-state-label">Lead state</InputLabel>
              <Select
                labelId="admissions-lead-state-label"
                label="Lead state"
                value={state}
                onChange={(e) => {
                  setState(e.target.value as AdmissionsLeadState | '');
                  setCursors([null]);
                  setSelectedId(null);
                }}
              >
                <MenuItem value="">All states</MenuItem>
                {ADMISSIONS_LEAD_STATES.map((s) => (
                  <MenuItem key={s} value={s}>{s.replace(/_/g, ' ').toLowerCase()}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="outlined" onClick={leads.reload} sx={admissionsTargetSx}>Refresh</Button>
          </Stack>
          <ReadGate status={leads.status} error={leads.error} onRetry={leads.reload}>
            {rows.length === 0 ? <EmptyState message={ADMISSIONS_MESSAGES.emptyLeads} /> : (
              <Box sx={{ overflowX: 'auto' }}>
                <Table aria-label="Leads">
                  <TableHead>
                    <TableRow>
                      <TableCell>Contact</TableCell>
                      <TableCell>Purpose</TableCell>
                      <TableCell>Channel</TableCell>
                      <TableCell>Assigned owner</TableCell>
                      <TableCell>Opted out</TableCell>
                      <TableCell>Last follow-up</TableCell>
                      <TableCell>State</TableCell>
                      <TableCell>Received</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((lead) => {
                      const optedOut = lead.opted_out === true || lead.latest_disposition === 'OPT_OUT';
                      return (
                        <TableRow key={lead.id} selected={lead.id === selectedId}>
                          <TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 240 }}>
                            <Button
                              onClick={() => setSelectedId(lead.id)}
                              aria-pressed={lead.id === selectedId}
                              sx={{ ...admissionsTargetSx, textTransform: 'none', textAlign: 'start' }}
                            >
                              {lead.contact_name}
                            </Button>
                          </TableCell>
                          <TableCell>{lead.purpose}</TableCell>
                          <TableCell>{lead.channel}</TableCell>
                          <TableCell sx={{ overflowWrap: 'anywhere' }}>{lead.assigned_owner_id ?? 'Not assigned'}</TableCell>
                          <TableCell>{optedOut ? 'Yes' : 'No'}</TableCell>
                          <TableCell>{lead.latest_disposition ?? 'None yet'}</TableCell>
                          <TableCell>{lead.lead_state}</TableCell>
                          <TableCell>{formatInstant(lead.received_at)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>
            )}
            <Stack direction="row" spacing={2} sx={{ mt: 2 }} component="nav" aria-label="Pages">
              <Button onClick={() => setCursors((c) => c.slice(0, -1))} disabled={cursors.length <= 1} sx={admissionsTargetSx}>
                Previous page
              </Button>
              <Button
                onClick={() => { const n = leads.data?.meta.nextCursor; if (n) setCursors((c) => [...c, n]); }}
                disabled={!leads.data?.meta.hasMore || !leads.data?.meta.nextCursor}
                sx={admissionsTargetSx}
              >
                Next page
              </Button>
            </Stack>
            {selected ? (
              <LeadDetail
                key={selected.id}
                lead={selected}
                organizationId={organizationId}
                currentUserId={user?.id ?? null}
                onChanged={leads.reload}
              />
            ) : null}
          </ReadGate>
        </>
      )}
    </Box>
  );
}
