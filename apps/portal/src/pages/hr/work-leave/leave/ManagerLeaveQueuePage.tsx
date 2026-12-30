/**
 * Feature 43 "Manager leave queue" (FR-011, FR-012, US-43.7). Ordinary
 * managers see leave category and dates only. "View confidential evidence"
 * appears only when the server marks the viewer as the designated decider. A
 * conflict-flagged decider sees a banner and cannot decide. A stale version
 * (code WORK_LEAVE.VERSION.STALE) shows a refresh prompt. Connected-only.
 */
import { useCallback, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  List,
  ListItem,
  Stack,
  Typography,
} from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { LeaveErrorKind, LeaveRequestView } from '@/lib/api/work-leave/leave';
import { LeaveBalancePanel } from './LeaveBalancePanel';
import { LeaveDecisionDialog } from './LeaveDecisionDialog';
import { LeaveEvidenceDialog } from './LeaveEvidenceDialog';
import {
  DisabledOrDeniedState,
  LeaveStatusChip,
  LoadErrorState,
  OfflineState,
} from './leave-ui';
import { LEAVE_ERROR_COPY, TARGET_SX, dayOf } from './leave-ui.helpers';
import { useLeaveList } from './useLeaveList';

const DECIDABLE = ['REQUESTED', 'APPEALED'];
const REFRESH_KINDS: LeaveErrorKind[] = ['stale', 'already_decided', 'state_invalid', 'not_found'];

export default function ManagerLeaveQueuePage() {
  const online = useOnlineStatus();
  const list = useLeaveList('managed', online);
  const [deciding, setDeciding] = useState<LeaveRequestView | null>(null);
  const [evidenceFor, setEvidenceFor] = useState<string | null>(null);
  const [conflicted, setConflicted] = useState<Set<string>>(new Set());
  const [refusal, setRefusal] = useState<{ kind: LeaveErrorKind; staffId: string } | null>(null);
  const [balanceToken, setBalanceToken] = useState(0);

  const handleRefusal = useCallback((request: LeaveRequestView, kind: LeaveErrorKind) => {
    if (kind === 'conflict_of_interest') setConflicted((prev) => new Set(prev).add(request.id));
    if (kind === 'insufficient_balance') setBalanceToken((t) => t + 1);
    setRefusal({ kind, staffId: request.staff_id });
  }, []);

  const refresh = useCallback(() => {
    setRefusal(null);
    void list.reload();
  }, [list]);

  const blocked = !online || list.status !== 'ready';

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">
          Leave queue
        </Typography>
        <Typography variant="body2" color="text.secondary">
          You see the leave category and dates. Reasons and evidence stay private to the requester and the designated
          decider.
        </Typography>

        {!online ? <OfflineState /> : null}
        {online && list.status === 'disabled' ? <DisabledOrDeniedState kind="disabled" title="The leave queue is not available" /> : null}
        {online && list.status === 'denied' ? <DisabledOrDeniedState kind="denied" title="The leave queue is not available to you" /> : null}
        {online && list.status === 'loading' ? <CircularProgress aria-label="Loading the leave queue" /> : null}
        {online && list.status === 'error' ? <LoadErrorState onRetry={refresh} /> : null}

        {refusal && REFRESH_KINDS.includes(refusal.kind) ? (
          <Alert
            severity="warning"
            role="alert"
            action={
              <Button color="inherit" sx={TARGET_SX} onClick={refresh}>
                Refresh
              </Button>
            }
          >
            <AlertTitle>This request changed</AlertTitle>
            {LEAVE_ERROR_COPY[refusal.kind]}
          </Alert>
        ) : null}
        {refusal && !REFRESH_KINDS.includes(refusal.kind) && refusal.kind !== 'conflict_of_interest' ? (
          <Alert severity={refusal.kind === 'insufficient_balance' ? 'warning' : 'error'} role="alert">
            {LEAVE_ERROR_COPY[refusal.kind]}
          </Alert>
        ) : null}
        {refusal?.kind === 'insufficient_balance' ? (
          <LeaveBalancePanel
            staffId={refusal.staffId}
            refreshToken={balanceToken}
            decisionPending={false}
            title="Current balance for this request"
          />
        ) : null}

        {online && list.status === 'ready' && list.items.length === 0 ? (
          <Typography>There are no leave requests waiting in your scope.</Typography>
        ) : null}
        {list.status === 'ready' && list.items.length > 0 ? (
          <List aria-label="Leave requests to decide">
            {list.items.map((row) => {
              const isConflicted = row.decider_conflicted === true || conflicted.has(row.id);
              const versioned = typeof row.version === 'number';
              return (
                <ListItem key={row.id} divider sx={{ display: 'block', py: 2 }}>
                  {isConflicted ? (
                    <Alert severity="warning" role="status" sx={{ mb: 1 }}>
                      {LEAVE_ERROR_COPY.conflict_of_interest}
                    </Alert>
                  ) : null}
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
                    <LeaveStatusChip state={row.state} />
                    <Typography sx={{ flexGrow: 1 }}>
                      {row.category}: {dayOf(row.start_date)} to {dayOf(row.end_date)} ({row.days} days)
                    </Typography>
                    {row.viewer_is_designated_decider === true ? (
                      <Button variant="text" sx={TARGET_SX} disabled={blocked} onClick={() => setEvidenceFor(row.id)}>
                        View confidential evidence
                      </Button>
                    ) : null}
                    {DECIDABLE.includes(row.state) ? (
                      <Button
                        variant="contained"
                        sx={TARGET_SX}
                        disabled={blocked || isConflicted || !versioned}
                        onClick={() => setDeciding(row)}
                        aria-label={`Decide leave from ${dayOf(row.start_date)} to ${dayOf(row.end_date)}`}
                      >
                        Decide
                      </Button>
                    ) : null}
                  </Stack>
                  {DECIDABLE.includes(row.state) && !versioned ? (
                    <Typography variant="body2" color="text.secondary">
                      Decisions on this request are not available yet.
                    </Typography>
                  ) : null}
                </ListItem>
              );
            })}
          </List>
        ) : null}
        {list.status === 'ready' && list.nextCursor ? (
          <Button variant="outlined" sx={TARGET_SX} disabled={list.loadingMore || !online} onClick={() => void list.loadMore()}>
            Show more requests
          </Button>
        ) : null}
      </Stack>

      <LeaveDecisionDialog
        request={deciding}
        blocked={!online}
        onClose={() => setDeciding(null)}
        onDecided={refresh}
        onRefusal={handleRefusal}
      />
      <LeaveEvidenceDialog requestId={evidenceFor} onClose={() => setEvidenceFor(null)} />
    </Box>
  );
}
