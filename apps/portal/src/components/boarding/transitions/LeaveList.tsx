/**
 * Bounded, cursor-paged list of leave requests (at most 100 per page) with a
 * text status for every row and one "Open" action per row. Shared by the leave
 * decision and custody transition screens.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { useLeaveRequestsPage } from '@/hooks/useBoarding/use-leave-decision';
import type { LeaveRequestRow, LeaveStatus } from '@/lib/api/boarding/leave-decisions';
import { BOARDING_COPY } from './messages';
import { EmptyListState, QueryStates } from './ScreenStates';
import { formatDateTime, isOverdueNotArrived, learnerLabel, leaveStatusLabel } from './format';

interface LeaveListProps {
  statuses: LeaveStatus[];
  selectedId: string | null;
  onOpen: (row: LeaveRequestRow) => void;
  emptyTitle: string;
}

export function LeaveList({ statuses, selectedId, onOpen, emptyTitle }: LeaveListProps) {
  const [status, setStatus] = useState<LeaveStatus>(statuses[0]);
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors.length > 0 ? cursors[cursors.length - 1] : undefined;
  const page = useLeaveRequestsPage(status, after);
  const rows = page.data?.rows ?? [];
  const nextCursor = page.data?.nextCursor ?? null;

  return (
    <Box>
      {statuses.length > 1 && (
        <TextField
          select
          label="Show"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as LeaveStatus);
            setCursors([]);
          }}
          sx={{ minWidth: 220, mb: 2 }}
        >
          {statuses.map((value) => (
            <MenuItem key={value} value={value}>
              {leaveStatusLabel(value)}
            </MenuItem>
          ))}
        </TextField>
      )}
      <QueryStates
        query={page}
        loadingLabel="Loading leave requests"
        isEmpty={rows.length === 0}
        empty={<EmptyListState title={emptyTitle} />}
      >
        <Table size="small" aria-label="Leave requests">
          <TableHead>
            <TableRow>
              <TableCell>Learner</TableCell>
              <TableCell>Requested start</TableCell>
              <TableCell>Expected return</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>
                <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  Action
                </Box>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const overdue = isOverdueNotArrived(row);
              return (
                <TableRow key={row.id} selected={row.id === selectedId}>
                  <TableCell sx={{ wordBreak: 'break-word' }}>{learnerLabel(row)}</TableCell>
                  <TableCell>{formatDateTime(row.leave_start)}</TableCell>
                  <TableCell>{formatDateTime(row.leave_end)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={overdue ? BOARDING_COPY.overdueLabel : leaveStatusLabel(row.status)}
                      data-testid={overdue ? 'overdue-not-arrived' : undefined}
                    />
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => onOpen(row)} sx={{ minHeight: 48 }}>
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
          <Button disabled={cursors.length === 0} onClick={() => setCursors((c) => c.slice(0, -1))} sx={{ minHeight: 48 }}>
            Previous page
          </Button>
          <Button
            disabled={!nextCursor}
            onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}
            sx={{ minHeight: 48 }}
          >
            Next page
          </Button>
        </Box>
      </QueryStates>
    </Box>
  );
}
