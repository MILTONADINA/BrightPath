import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import type { NamedPermission } from './named-permissions-api';

const STATES: Record<NamedPermission['state'], string> = {
  SCHEDULED: 'Not started',
  ACTIVE: 'Active',
  ENDED: 'Ended',
  WITHDRAWN: 'Withdrawn',
};
const day = (instant: string | null) => (instant ? instant.slice(0, 10) : 'No end date');

export function NamedPermissionList({
  rows,
  labels,
  me,
  canWithdraw,
  onWithdraw,
}: {
  rows: NamedPermission[];
  labels: Map<string, string>;
  me: string | undefined;
  canWithdraw: boolean;
  onWithdraw: (id: string, reason: string) => void;
}) {
  const [target, setTarget] = useState<NamedPermission | null>(null);
  const [reason, setReason] = useState('');
  const close = () => {
    setTarget(null);
    setReason('');
  };
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="Named permissions">
        <TableHead>
          <TableRow>
            {['Person', 'Permission', 'From', 'Until', 'State', 'Given by', 'Actions'].map((label) => (
              <TableCell key={label}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>{row.person_name ?? 'Unnamed person'}</TableCell>
              <TableCell>{labels.get(row.capability) ?? 'A permission no longer offered'}</TableCell>
              <TableCell>{day(row.effective_from)}</TableCell>
              <TableCell>{day(row.effective_to)}</TableCell>
              <TableCell>{STATES[row.state]}</TableCell>
              <TableCell>{row.granted_by_name ?? 'Another administrator'}</TableCell>
              <TableCell>
                {(row.state === 'ACTIVE' || row.state === 'SCHEDULED') && row.person_id !== me && (
                  <Button disabled={!canWithdraw} onClick={() => setTarget(row)}>
                    Withdraw
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length === 0 && <Typography>No named permissions yet.</Typography>}
      <Dialog open={!!target} onClose={close}>
        <DialogTitle>Withdraw permission</DialogTitle>
        <DialogContent>
          <Typography gutterBottom>
            {target && `${target.person_name ?? 'This person'}: ${labels.get(target.capability) ?? 'this permission'}`}
          </Typography>
          <TextField
            label="Why is it withdrawn"
            fullWidth
            required
            value={reason}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            onChange={(event) => setReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={!reason.trim() || !canWithdraw}
            onClick={() => {
              if (target) onWithdraw(target.id, reason.trim());
              close();
            }}
          >
            Confirm withdrawal
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
