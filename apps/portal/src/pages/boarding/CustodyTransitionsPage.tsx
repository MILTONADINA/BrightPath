/**
 * Boarding custody transitions: departure, handover and return (US-06.6,
 * US-06.7, US-06.8; FR-006, FR-007, FR-008, FR-012).
 *
 * Three separate actions, each with its own evidence fields. Approved leave is
 * not a departure, a handover needs a current recipient authorization, and an
 * expected return time is not an arrival. Online only: nothing is queued, and
 * a lost response shows "not confirmed" with a same-intent retry. A
 * TRANSITION_OUT_OF_ORDER answer keeps both records for reconciliation.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import { DepartureForm } from '@/components/boarding/transitions/DepartureForm';
import { DiscrepancyList } from '@/components/boarding/transitions/DiscrepancyList';
import { HandoverForm } from '@/components/boarding/transitions/HandoverForm';
import { LeaveList } from '@/components/boarding/transitions/LeaveList';
import { ReturnForm } from '@/components/boarding/transitions/ReturnForm';
import { OfflineNotice, ProcedureNotice } from '@/components/boarding/transitions/ScreenStates';
import { formatDateTime, learnerLabel, leaveStatusLabel } from '@/components/boarding/transitions/format';

type Stage = 'departure' | 'away';

export default function CustodyTransitionsPage() {
  const online = useOnlineStatus();
  const [stage, setStage] = useState<Stage>('departure');
  const [selected, setSelected] = useState<LeaveRequestRow | null>(null);

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, marginInline: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Departures, handovers and returns
      </Typography>
      <ProcedureNotice />
      {!online && <OfflineNotice />}

      <Tabs
        value={stage}
        onChange={(_, value: Stage) => {
          setStage(value);
          setSelected(null);
        }}
        aria-label="Leave stage"
        sx={{ mb: 2 }}
      >
        <Tab value="departure" label="Approved, not departed" sx={{ minHeight: 48 }} />
        <Tab value="away" label="Departed, not returned" sx={{ minHeight: 48 }} />
      </Tabs>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems="flex-start">
        <Paper variant="outlined" sx={{ p: 2, flex: 1, minWidth: 0, width: '100%' }}>
          <LeaveList
            key={stage}
            statuses={stage === 'departure' ? ['approved'] : ['departed']}
            selectedId={selected?.id ?? null}
            onOpen={(row) => setSelected(row)}
            emptyTitle={
              stage === 'departure' ? 'No approved leave waiting for departure' : 'No learners recorded as departed'
            }
          />
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1, minWidth: 0, width: '100%' }}>
          {selected ? (
            <SelectedTransition key={selected.id} leave={selected} online={online} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Open a leave to record what you observe.
            </Typography>
          )}
        </Paper>
      </Stack>

      <Paper variant="outlined" sx={{ p: 2, mt: 3 }}>
        <DiscrepancyList />
      </Paper>
    </Box>
  );
}

function SelectedTransition({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  return (
    <Box>
      <Typography variant="subtitle1" component="p" sx={{ wordBreak: 'break-word' }}>
        {learnerLabel(leave)}
      </Typography>
      <Typography variant="body2">Status: {leaveStatusLabel(leave.status)}</Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Departure recorded: {formatDateTime(leave.sign_out_time)}
      </Typography>
      {leave.status === 'approved' && <DepartureForm leave={leave} online={online} />}
      {leave.status === 'departed' && (
        <>
          <HandoverForm leave={leave} online={online} />
          <Divider sx={{ my: 3 }} />
          <ReturnForm leave={leave} online={online} />
        </>
      )}
      {leave.status !== 'approved' && leave.status !== 'departed' && (
        <Typography variant="body2" color="text.secondary">
          No custody transition can be recorded for this leave from here.
        </Typography>
      )}
    </Box>
  );
}
