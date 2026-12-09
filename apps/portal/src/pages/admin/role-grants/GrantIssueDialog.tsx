import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { EMPTY_GRANT_ISSUE, hasGrantIssueInput, type GrantIssueDraft } from './grant-issue-draft';
import { ROLE_OPERATIONS } from './grant-role-options';
import type { GrantStaff } from './grant-staff';
import type { DelegableRole, IssueBody } from './grants-api';

interface Props {
  open: boolean;
  staff: GrantStaff[];
  schoolId: string;
  onClose: () => void;
  onConfirm: (body: Omit<IssueBody, 'intent_id'>) => void;
  draft?: GrantIssueDraft;
  onDraftChange?: (draft: GrantIssueDraft) => void;
}
export function GrantIssueDialog({
  open,
  staff,
  schoolId,
  onClose,
  onConfirm,
  draft,
  onDraftChange,
}: Props) {
  const [localDraft, setLocalDraft] = useState(EMPTY_GRANT_ISSUE);
  const values = draft ?? localDraft;
  const { principal, role, start, end } = values;
  const change = (update: Partial<GrantIssueDraft>) =>
    (onDraftChange ?? setLocalDraft)({ ...values, ...update });
  // The workspace retains submitted values and guards unresolved requests separately.
  useUnsavedInputGuard(open && hasGrantIssueInput(values), JSON.stringify(values));
  // Cancel and Esc/backdrop discard the choice, so they go through the same guard.
  const guardedLeave = useGuardedLeave();
  const cancel = () => void guardedLeave(async () => onClose());
  return (
    <Dialog open={open} onClose={cancel} fullWidth aria-labelledby="grant-title">
      <DialogTitle id="grant-title">Grant school access</DialogTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm({
            principal_id: principal,
            organization_id: schoolId,
            role,
            effective_from: new Date(`${start}Z`).toISOString(),
            ...(end ? { effective_to: new Date(`${end}Z`).toISOString() } : {}),
          });
        }}
      >
        <DialogContent>
          <Stack spacing={2}>
            <TextField
              select
              label="Staff member"
              value={principal}
              onChange={(e) => change({ principal: e.target.value })}
              SelectProps={{ native: true }}
              slotProps={{ inputLabel: { shrink: true } }}
              required
              autoFocus
            >
              <option value="">Choose staff</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.display_name || person.id}
                </option>
              ))}
            </TextField>
            <TextField
              select
              label="Role"
              value={role}
              onChange={(e) => change({ role: e.target.value as DelegableRole })}
              SelectProps={{ native: true }}
            >
              <option value="teacher">Teacher</option>
              <option value="finance_preparer">Finance preparer</option>
              <option value="finance_approver">Finance approver</option>
            </TextField>
            <TextField select label="School" value={schoolId} SelectProps={{ native: true }}>
              <option value={schoolId}>Current school — {schoolId}</option>
            </TextField>
            <TextField
              label="Effective start (UTC)"
              type="datetime-local"
              value={start}
              required
              onChange={(e) => change({ start: e.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="Effective end (UTC, optional)"
              type="datetime-local"
              value={end}
              onChange={(e) => change({ end: e.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: start } }}
            />
            <Typography>
              Teacher access covers attendance and grade preparation for assigned cohorts only.
              Finance preparer records financial work; finance approver approves corrections. These
              finance duties must be held by different people.
            </Typography>
            <Typography variant="body2">
              Exact operations: {ROLE_OPERATIONS[role].join(', ')}
            </Typography>
            <Typography>
              This grants {role.replace(/_/g, ' ')} access at school {schoolId} from{' '}
              {start || 'the selected start'} UTC
              {end ? ` until ${end} UTC (exclusive)` : ' with no end date'}. A platform operator
              must grant another administrator.
            </Typography>
            <Typography>
              Password and TOTP verification is required before this change is sent.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel}>Cancel</Button>
          <Button type="submit" disabled={!principal || !start || (!!end && end <= start)}>
            Confirm grant
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
