import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { ROLE_OPERATIONS } from './grant-role-options';
import type { GrantStaff } from './grant-staff';
import type { DelegableRole, IssueBody } from './grants-api';

interface Props {
  open: boolean;
  staff: GrantStaff[];
  schoolId: string;
  onClose: () => void;
  onConfirm: (body: Omit<IssueBody, 'intent_id'>) => void;
}
export function GrantIssueDialog({ open, staff, schoolId, onClose, onConfirm }: Props) {
  const [principal, setPrincipal] = useState('');
  const [role, setRole] = useState<DelegableRole>('teacher');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  return <Dialog open={open} onClose={onClose} fullWidth aria-labelledby="grant-title">
    <DialogTitle id="grant-title">Grant school access</DialogTitle>
    <form onSubmit={(event) => {
      event.preventDefault();
      onConfirm({ principal_id: principal, organization_id: schoolId, role,
        effective_from: new Date(`${start}Z`).toISOString(),
        ...(end ? { effective_to: new Date(`${end}Z`).toISOString() } : {}) });
    }}>
      <DialogContent><Stack spacing={2}>
        <TextField select label="Staff member" value={principal} onChange={(e) => setPrincipal(e.target.value)}
          SelectProps={{ native: true }} slotProps={{ inputLabel: { shrink: true } }} required autoFocus>
          <option value="">Choose staff</option>
          {staff.map((person) => <option key={person.id} value={person.profile_id ?? ''}>
            {person.profiles?.full_name || [person.users?.first_name, person.users?.last_name].filter(Boolean).join(' ') || person.staff_number}
          </option>)}
        </TextField>
        <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value as DelegableRole)} SelectProps={{ native: true }}>
          <option value="teacher">Teacher</option><option value="finance_preparer">Finance preparer</option>
          <option value="finance_approver">Finance approver</option>
        </TextField>
        <TextField select label="School" value={schoolId} SelectProps={{ native: true }}>
          <option value={schoolId}>Current school — {schoolId}</option>
        </TextField>
        <TextField label="Effective start (UTC)" type="datetime-local" value={start} required
          onChange={(e) => setStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField label="Effective end (UTC, optional)" type="datetime-local" value={end}
          onChange={(e) => setEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: start } }} />
        <Typography>Teacher access covers attendance and grade preparation for assigned cohorts only. Finance preparer records financial work; finance approver approves corrections. These finance duties must be held by different people.</Typography>
        <Typography variant="body2">Exact operations: {ROLE_OPERATIONS[role].join(", ")}</Typography>
        <Typography>This grants {role.replace(/_/g, ' ')} access at school {schoolId} from {start || 'the selected start'} UTC{end ? ` until ${end} UTC (exclusive)` : ' with no end date'}. A platform operator must grant another administrator.</Typography>
        <Typography>Password and TOTP verification is required before this change is sent.</Typography>
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button type="submit" disabled={!principal || !start || (!!end && end <= start)}>Confirm grant</Button></DialogActions>
    </form>
  </Dialog>;
}
