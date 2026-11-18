/**
 * Feature 38 transport-officer custody oversight (/transport/custody):
 * trip-seat assignment (US-38.3), uncertain handovers (US-38.5) and incident
 * reports with human escalation (US-38.7).
 *
 * Capability grants: the portal receives no capability projection from the
 * server yet (OWNER-GRANT-001 undecided), so the grant set is empty and the
 * resolve/escalate actions stay hidden (deny by default). Lists still render;
 * the server remains authoritative for every action.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { fetchTodayTrips } from '@/lib/api/transport/vehicles';
import { TRANSPORT_COPY } from '@/lib/api/transport/custody-records';
import { AssignLearnerDialog } from './custody/AssignLearnerDialog';
import { UncertainHandoverPanel } from './custody/UncertainHandoverPanel';
import { TransportIncidentsPanel } from './custody/TransportIncidentsPanel';
import { TransportManualProcedureNotice } from './custody/TransportManualProcedureNotice';

/** No capability is granted on the client until the server projects grants. */
const GRANTED_TRANSPORT_CAPABILITIES: readonly string[] = [];

export default function TransportCustodyOversight() {
  const [tripId, setTripId] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const trips = useQuery({ queryKey: ['transport', 'today-trips'], queryFn: () => fetchTodayTrips() });

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <div>
          <Typography variant="h4" component="h1">Transport custody</Typography>
          <Typography color="text.secondary">
            Seat assignments, uncertain handovers and incident reports. Physical headcounts and handover checks remain
            the school's responsibility.
          </Typography>
        </div>
        <Button variant="outlined" onClick={() => setAssignOpen(true)} sx={{ minHeight: 48 }}>Assign learner</Button>
      </Box>
      <AssignLearnerDialog open={assignOpen} onClose={() => setAssignOpen(false)} />

      <Paper variant="outlined" sx={{ p: 2 }}>
        {trips.isLoading && <CircularProgress aria-label="Loading today's trips" />}
        {trips.error && <TransportManualProcedureNotice />}
        {trips.isSuccess && trips.data.length === 0 && <Typography>{TRANSPORT_COPY.noTripsToday}</Typography>}
        {trips.isSuccess && trips.data.length > 0 && (
          <TextField
            select
            label="Trip"
            value={tripId}
            onChange={(e) => setTripId(e.target.value)}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 280, mb: 2 }}
          >
            <option value="">Choose a trip</option>
            {trips.data.map((t) => (
              <option key={t.id} value={t.id}>
                {[t.trip_date?.slice(0, 10), t.departure_time, t.purpose].filter(Boolean).join(' ')}
              </option>
            ))}
          </TextField>
        )}
        {tripId && <UncertainHandoverPanel tripId={tripId} grantedCapabilities={GRANTED_TRANSPORT_CAPABILITIES} />}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <TransportIncidentsPanel grantedCapabilities={GRANTED_TRANSPORT_CAPABILITIES} />
      </Paper>
    </Box>
  );
}
