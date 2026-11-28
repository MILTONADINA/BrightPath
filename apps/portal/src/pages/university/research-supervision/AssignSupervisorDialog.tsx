/**
 * Assignment dialog (FR-004 / FR-018 / US-77.2). The chair picks a staff
 * member, a role and a reason; the assignment binds the current proposal
 * version. Eligibility, conflict and capacity are decided by the backend in one
 * transaction; the dialog shows the backend's answer as named checks with
 * plain-language reasons (SUPERVISOR_NOT_ELIGIBLE, CONFLICT_OF_INTEREST,
 * CAPACITY_EXCEEDED), never colour alone.
 *
 * Before an attempt, the capacity gauge (GET .../supervision-capacity) shows
 * the chosen supervisor's load against the current versioned programme rule and
 * any declared conflict with this student. The gauge is information only: the
 * backend still decides capacity atomically when you assign, and a missing rule
 * is shown as pending, never as a default.
 */
import { useState, type ReactElement } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import { fetchDeptStaff } from '@/lib/api/university/dashboards';
import type { StaffMember } from '@/lib/api/university/types-vc';
import {
  assignResearchSupervisor,
  RESEARCH_REASON_MAX,
  type ResearchSupervisorAssignmentView,
  type ResearchSupervisorRole,
} from '@/lib/api/university/research-supervision';
import { parseResearchError } from './research-error.helper';
import { eligibilityRows, type AssignmentResult, type EligibilityOutcome } from './eligibility-checks.helper';
import { ResearchErrorAlert } from './ResearchStates';
import { SupervisionCapacityGauge } from './SupervisionCapacityGauge';
import { supervisionCapacityKey } from './SupervisionCapacityGauge.helpers';
import { useResearchIntent } from './use-research-intent.helper';

const OUTCOME_ICON: Record<EligibilityOutcome, ReactElement> = {
  not_checked: <HelpOutlineIcon aria-hidden />,
  passed: <CheckCircleOutlineIcon color="success" aria-hidden />,
  failed: <HighlightOffIcon color="error" aria-hidden />,
  not_reached: <RemoveCircleOutlineIcon aria-hidden />,
};

const OUTCOME_WORD: Record<EligibilityOutcome, string> = {
  not_checked: 'Not checked',
  passed: 'Passed',
  failed: 'Refused',
  not_reached: 'Not reached',
};

export interface AssignSupervisorDialogProps {
  open: boolean;
  projectId: string;
  projectTitle: string;
  currentVersion: number | null;
  online: boolean;
  onClose: () => void;
  onAssigned: (assignment: ResearchSupervisorAssignmentView) => void;
}

function staffLabel(member: StaffMember): string {
  return member.users?.email ?? `Staff ${member.id.slice(0, 8)}`;
}

export function AssignSupervisorDialog(props: AssignSupervisorDialogProps) {
  const { open, projectId, projectTitle, currentVersion, online, onClose, onAssigned } = props;
  const [supervisor, setSupervisor] = useState<StaffMember | null>(null);
  const [role, setRole] = useState<ResearchSupervisorRole>('supervisor');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AssignmentResult>({ kind: 'none' });
  const [assigned, setAssigned] = useState<ResearchSupervisorAssignmentView | null>(null);
  const { intentFor, settle } = useResearchIntent();
  const queryClient = useQueryClient();
  const staffQuery = useQuery({ queryKey: ['research-supervision', 'staff'], queryFn: () => fetchDeptStaff(''), enabled: open });

  const trimmed = reason.trim();
  const canSubmit = online && !submitting && supervisor !== null && currentVersion !== null && trimmed.length > 0 && trimmed.length <= RESEARCH_REASON_MAX;

  const submit = async () => {
    if (!canSubmit || supervisor === null || currentVersion === null) return;
    const payload = { supervisor_id: supervisor.id, role, proposal_version: currentVersion, reason: trimmed };
    setSubmitting(true);
    try {
      const view = await assignResearchSupervisor(projectId, { intent_id: intentFor(JSON.stringify(payload)), ...payload });
      settle();
      setAssigned(view);
      setResult({ kind: 'assigned' });
      onAssigned(view);
      void queryClient.invalidateQueries({ queryKey: supervisionCapacityKey(projectId, supervisor.id) });
    } catch (error) {
      setResult({ kind: 'refused', error: parseResearchError(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const rows = eligibilityRows(result);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="assign-supervisor-title">
      <DialogTitle id="assign-supervisor-title">Assign a supervisor</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">Project: {projectTitle}</Typography>
          {currentVersion === null ? (
            <Alert severity="info" role="status">
              Waiting for a proposal version. A supervisor can only be assigned against an existing proposal version.
            </Alert>
          ) : (
            <Typography variant="body2">This assignment binds proposal version {currentVersion}.</Typography>
          )}
          <Autocomplete
            options={staffQuery.data ?? []}
            loading={staffQuery.isLoading}
            value={supervisor}
            onChange={(_event, value) => setSupervisor(value)}
            getOptionLabel={staffLabel}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label="Supervisor" required />}
          />
          {staffQuery.isError ? (
            <ResearchErrorAlert error={parseResearchError(staffQuery.error)} title="Could not load staff" onRetry={() => void staffQuery.refetch()} />
          ) : null}
          <FormControl>
            <FormLabel id="assign-role-label">Role</FormLabel>
            <RadioGroup row aria-labelledby="assign-role-label" value={role} onChange={(event) => setRole(event.target.value as ResearchSupervisorRole)}>
              <FormControlLabel value="supervisor" control={<Radio />} label="Supervisor" />
              <FormControlLabel value="co_supervisor" control={<Radio />} label="Co-supervisor" />
            </RadioGroup>
          </FormControl>
          <TextField
            label="Reason for this assignment"
            required
            multiline
            minRows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            inputProps={{ maxLength: RESEARCH_REASON_MAX }}
            helperText={`${trimmed.length}/${RESEARCH_REASON_MAX}. A reason is recorded with the assignment.`}
          />
          <Typography variant="subtitle2" component="h3">
            Eligibility checks
          </Typography>
          <List dense aria-label="Eligibility checks">
            {rows.map((row) => (
              <ListItem key={row.id} disableGutters>
                <ListItemIcon sx={{ minWidth: 36 }}>{OUTCOME_ICON[row.outcome]}</ListItemIcon>
                <ListItemText primary={`${row.label}: ${OUTCOME_WORD[row.outcome]}`} secondary={row.explanation} />
              </ListItem>
            ))}
          </List>
          {supervisor ? (
            <SupervisionCapacityGauge key={supervisor.id} projectId={projectId} supervisorId={supervisor.id} title="Chosen supervisor's capacity" />
          ) : (
            <Typography variant="caption" color="text.secondary">
              Choose a supervisor to see their capacity under the current programme rule. Capacity is checked again when you assign.
            </Typography>
          )}
          {result.kind === 'refused' ? <ResearchErrorAlert error={result.error} /> : null}
          {assigned ? (
            <Alert severity="success" role="status">
              Assigned as {assigned.role === 'co_supervisor' ? 'co-supervisor' : 'supervisor'} under supervision rule version {assigned.rule_version}, bound to proposal version {assigned.proposal_version}.
            </Alert>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!canSubmit}>
          {submitting ? 'Assigning…' : 'Assign'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
