/**
 * FR-012: the exact balance per leave type, read from the ledger. Values are
 * the server's decimal strings, shown as sent; nothing is summed or rounded in
 * the browser. Balance changes are announced (aria-live) for screen readers.
 */
import { useEffect, useState } from 'react';
import { Alert, CircularProgress, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { classifyLeaveError, getLeaveLedgerBalance, type LeaveBalanceView } from '@/lib/api/work-leave/leave';

export interface LeaveBalancePanelProps {
  /** null until the server has identified the staff record. */
  staffId: string | null;
  /** Change to force a fresh read (for example after an insufficient-balance refusal). */
  refreshToken: number;
  /** True while a request of this person is still awaiting a decision. */
  decisionPending: boolean;
  title?: string;
}

type BalanceState =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; view: LeaveBalanceView }
  | { status: 'denied' | 'disabled' | 'error' };

export function LeaveBalancePanel({ staffId, refreshToken, decisionPending, title = 'Leave balance' }: LeaveBalancePanelProps) {
  const [state, setState] = useState<BalanceState>({ status: 'idle' });

  useEffect(() => {
    if (!staffId) {
      setState({ status: 'idle' });
      return;
    }
    let live = true;
    setState({ status: 'loading' });
    getLeaveLedgerBalance(staffId)
      .then((view) => live && setState({ status: 'ready', view }))
      .catch((error: unknown) => {
        if (!live) return;
        const kind = classifyLeaveError(error);
        setState({ status: kind === 'disabled' ? 'disabled' : kind === 'denied' || kind === 'not_found' ? 'denied' : 'error' });
      });
    return () => {
      live = false;
    };
  }, [staffId, refreshToken]);

  return (
    <Stack spacing={1} component="section" aria-labelledby="leave-balance-title">
      <Typography id="leave-balance-title" variant="h6" component="h2">
        {title}
      </Typography>
      <div aria-live="polite">
        {state.status === 'idle' ? (
          <Typography variant="body2" color="text.secondary">
            Your balance is shown here once your school has recorded leave for you.
          </Typography>
        ) : null}
        {state.status === 'loading' ? <CircularProgress size={24} aria-label="Loading balance" /> : null}
        {state.status === 'denied' ? <Alert severity="warning">You cannot view this balance.</Alert> : null}
        {state.status === 'disabled' ? <Alert severity="info">Leave balances are not switched on yet.</Alert> : null}
        {state.status === 'error' ? (
          <Alert severity="error">The balance could not be loaded. This is an error, not a zero balance.</Alert>
        ) : null}
        {state.status === 'ready' && state.view.balances.length === 0 ? (
          <Typography variant="body2">No leave has been recorded for you under your school&apos;s policy.</Typography>
        ) : null}
        {state.status === 'ready' && state.view.balances.length > 0 ? (
          <Table size="small" aria-labelledby="leave-balance-title">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Leave type</TableCell>
                <TableCell scope="col" align="right">
                  Days left
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {state.view.balances.map((b) => (
                <TableRow key={b.leave_type_code}>
                  <TableCell>
                    {b.leave_type_code}
                    {b.confirmed_by_policy === false ? (
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        Carried over from the old system, not confirmed by policy
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell align="right" data-testid={`balance-${b.leave_type_code}`}>
                    {b.days}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
        {state.status === 'ready' && decisionPending ? (
          <Typography variant="body2" color="text.secondary">
            Another request is being decided, so this number may change.
          </Typography>
        ) : null}
      </div>
    </Stack>
  );
}
