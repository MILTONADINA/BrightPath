/**
 * Boarding leave: request and decision (US-06.5, FR-005, FR-012;
 * BP-BOARDING-LEAVE-APPROVE-001).
 *
 * - Recording a request grants nothing.
 * - A decision is made by an authorized approver against the current custody
 *   snapshot, with a reason; CUSTODY_CHANGED forces a fresh review.
 * - Appeal and correction keep the original decision and add a new version;
 *   a conflicted reviewer is refused.
 * - Online only: nothing is saved locally or queued.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLeaveRequestsPage } from '@/hooks/useBoarding/use-leave-decision';
import { isDeniedRead, isUnavailableRead } from '@/lib/api/boarding/intent';
import type { LeaveRequestRow } from '@/lib/api/boarding/leave-decisions';
import { LeaveDecisionPanel } from '@/components/boarding/transitions/LeaveDecisionPanel';
import { LeaveList } from '@/components/boarding/transitions/LeaveList';
import { LeaveRequestForm } from '@/components/boarding/transitions/LeaveRequestForm';
import { LeaveReviewPanel } from '@/components/boarding/transitions/LeaveReviewPanel';
import { OfflineNotice, ProcedureNotice } from '@/components/boarding/transitions/ScreenStates';
import { formatDateTime, learnerLabel, leaveStatusLabel } from '@/components/boarding/transitions/format';

export default function LeaveDecisionPage() {
  const online = useOnlineStatus();
  const [selected, setSelected] = useState<LeaveRequestRow | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  // FR-010: shares the list's first-page query; when it is denied or not
  // enabled for this release, no request control is offered.
  const firstPage = useLeaveRequestsPage('pending');
  const readBlocked =
    firstPage.isError && (isDeniedRead(firstPage.error) || isUnavailableRead(firstPage.error));

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, marginInline: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Leave requests and decisions
      </Typography>
      <ProcedureNotice />
      {!online && <OfflineNotice />}

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ mt: 2 }} alignItems="flex-start">
        <Paper variant="outlined" sx={{ p: 2, flex: 1, minWidth: 0, width: '100%' }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            Requests
          </Typography>
          <LeaveList
            statuses={['pending', 'approved', 'rejected']}
            selectedId={selected?.id ?? null}
            onOpen={(row) => setSelected(row)}
            emptyTitle="No leave requests here"
          />
          <Divider sx={{ my: 2 }} />
          {readBlocked ? null : showRequestForm ? (
            <LeaveRequestForm online={online} />
          ) : (
            <Button variant="outlined" onClick={() => setShowRequestForm(true)} sx={{ minHeight: 48 }}>
              Record a leave request
            </Button>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, flex: 1, minWidth: 0, width: '100%' }} aria-live="polite">
          {selected ? (
            <SelectedLeave key={selected.id} leave={selected} online={online} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Open a request to review custody details and decide.
            </Typography>
          )}
        </Paper>
      </Stack>
    </Box>
  );
}

function SelectedLeave({ leave, online }: { leave: LeaveRequestRow; online: boolean }) {
  return (
    <Box>
      <Typography variant="subtitle1" component="p" sx={{ wordBreak: 'break-word' }}>
        {learnerLabel(leave)}
      </Typography>
      <Typography variant="body2">Status: {leaveStatusLabel(leave.status)}</Typography>
      <Typography variant="body2">Requested start: {formatDateTime(leave.leave_start)}</Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Expected return: {formatDateTime(leave.leave_end)}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2, wordBreak: 'break-word' }}>
        Request reason: {leave.reason}
      </Typography>
      {leave.status === 'pending' && <LeaveDecisionPanel leave={leave} online={online} />}
      {(leave.status === 'approved' || leave.status === 'rejected') && (
        <LeaveReviewPanel leave={leave} online={online} />
      )}
      {leave.status !== 'pending' && leave.status !== 'approved' && leave.status !== 'rejected' && (
        <Typography variant="body2" color="text.secondary">
          This leave is past the decision stage.
        </Typography>
      )}
    </Box>
  );
}
