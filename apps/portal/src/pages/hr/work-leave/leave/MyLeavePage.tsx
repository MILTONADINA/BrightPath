/**
 * Feature 43 "My leave" (FR-011, FR-012, US-43.7). Connected-only: nothing is
 * stored on the device. States: loading, empty, error (distinct from empty),
 * denied, disabled, offline, conflict (insufficient balance with the refreshed
 * balance shown) and indeterminate (a write whose outcome is unknown).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AlertTitle, Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyLeaveError,
  getEffectiveLeavePolicy,
  type LeaveErrorKind,
  type LeavePolicyType,
} from '@/lib/api/work-leave/leave';
import { LeaveBalancePanel } from './LeaveBalancePanel';
import { LeaveRequestForm } from './LeaveRequestForm';
import { MyLeaveRequestList } from './MyLeaveRequestList';
import {
  DisabledOrDeniedState,
  EMERGENCY_PROCEDURE_COPY,
  LoadErrorState,
  OfflineState,
} from './leave-ui';
import { LEAVE_ERROR_COPY, TARGET_SX } from './leave-ui.helpers';
import { useLeaveList } from './useLeaveList';

type PolicyState = { status: 'loading' } | { status: 'ready'; types: LeavePolicyType[] | null } | { status: 'disabled' };

export default function MyLeavePage() {
  const online = useOnlineStatus();
  const list = useLeaveList('self', online);
  const [policy, setPolicy] = useState<PolicyState>({ status: 'loading' });
  const [balanceToken, setBalanceToken] = useState(0);
  const [notice, setNotice] = useState<LeaveErrorKind | 'sent' | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!online) return;
    let live = true;
    getEffectiveLeavePolicy()
      .then((read) => live && setPolicy({ status: 'ready', types: read.status === 'available' ? read.leave_types : null }))
      .catch((error: unknown) => {
        if (!live) return;
        setPolicy(classifyLeaveError(error) === 'disabled' ? { status: 'disabled' } : { status: 'ready', types: null });
      });
    return () => {
      live = false;
    };
  }, [online]);

  const staffId = list.items[0]?.staff_id ?? null;
  const decisionPending = list.items.some((row) => row.state === 'REQUESTED' || row.state === 'APPEALED');

  const handleRefusal = useCallback(
    (kind: LeaveErrorKind) => {
      setNotice(kind);
      if (kind === 'insufficient_balance' || kind === 'stale' || kind === 'already_decided' || kind === 'state_invalid') {
        setBalanceToken((t) => t + 1);
        void list.reload();
      }
    },
    [list],
  );

  const handleChanged = useCallback(() => {
    setNotice(null);
    setBalanceToken((t) => t + 1);
    void list.reload();
    headingRef.current?.focus();
  }, [list]);

  const operationDisabled = list.status === 'disabled' || policy.status === 'disabled';
  const blocked = !online || operationDisabled || list.status === 'denied';

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">
          My leave
        </Typography>

        {!online ? <OfflineState /> : null}
        {online && operationDisabled ? <DisabledOrDeniedState kind="disabled" title="Leave is not available" /> : null}
        {online && list.status === 'denied' ? <DisabledOrDeniedState kind="denied" title="My leave is not available to you" /> : null}

        {notice === 'insufficient_balance' ? (
          <Alert severity="warning" role="alert">
            <AlertTitle>Not enough leave balance</AlertTitle>
            {LEAVE_ERROR_COPY.insufficient_balance}
          </Alert>
        ) : null}
        {notice === 'indeterminate' ? (
          <Alert
            severity="warning"
            role="alert"
            action={
              <Button color="inherit" sx={TARGET_SX} onClick={() => void list.reload()}>
                Check status
              </Button>
            }
          >
            <AlertTitle>Outcome not confirmed</AlertTitle>
            {LEAVE_ERROR_COPY.indeterminate} {EMERGENCY_PROCEDURE_COPY}
          </Alert>
        ) : null}
        {notice === 'sent' ? (
          <Alert severity="success" role="status">
            Your request was sent. Waiting for your manager&apos;s decision.
          </Alert>
        ) : null}

        <LeaveBalancePanel staffId={online ? staffId : null} refreshToken={balanceToken} decisionPending={decisionPending} />

        <Divider />
        {policy.status === 'loading' && online ? (
          <CircularProgress size={24} aria-label="Loading leave policy" />
        ) : (
          <LeaveRequestForm
            leaveTypes={policy.status === 'ready' ? policy.types : null}
            blocked={blocked}
            onSubmitted={() => {
              handleChanged();
              setNotice('sent');
            }}
            onRefusal={handleRefusal}
          />
        )}
        <Divider />

        <Typography variant="h6" component="h2" tabIndex={-1} ref={headingRef}>
          My requests
        </Typography>
        {online && list.status === 'loading' ? <CircularProgress aria-label="Loading your leave requests" /> : null}
        {online && list.status === 'error' ? <LoadErrorState onRetry={() => void list.reload()} /> : null}
        {online && list.status === 'ready' && list.items.length === 0 ? (
          <Typography>You have no leave requests yet.</Typography>
        ) : null}
        {list.status === 'ready' && list.items.length > 0 ? (
          <MyLeaveRequestList items={list.items} blocked={blocked} onChanged={handleChanged} onRefusal={handleRefusal} />
        ) : null}
        {list.status === 'ready' && list.nextCursor ? (
          <Button variant="outlined" sx={TARGET_SX} disabled={list.loadingMore || !online} onClick={() => void list.loadMore()}>
            Show more requests
          </Button>
        ) : null}
      </Stack>
    </Box>
  );
}
