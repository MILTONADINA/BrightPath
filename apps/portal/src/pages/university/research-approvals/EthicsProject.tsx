/** One project's ethics approvals: record a new one, revoke an active one. */
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  fetchEthicsApprovals,
  recordEthicsApproval,
  revokeEthicsApproval,
  type EthicsApprovalRow,
  type ProjectRow,
} from '@/lib/api/university/research-approvals';
import { ResearchErrorAlert } from '../research-supervision/ResearchStates';
import { PagedRows } from './PagedRows';
import { usePagedRows } from './usePagedRows';
import { useContentWrite } from './useContentWrite';

const SUBJECTS = {
  people: 'People',
  animals: 'Animals',
  sensitive_data: 'Sensitive data',
  hazardous_work: 'Hazardous work',
  external_site: 'External site',
} as const;

const day = (instant: string | null) => (instant ? instant.slice(0, 10) : 'no end date');

export function EthicsProject({
  school,
  project,
  online,
}: {
  school: string;
  project: ProjectRow;
  online: boolean;
}) {
  const client = useQueryClient();
  const write = useContentWrite(
    () => void client.invalidateQueries({ queryKey: ['research-ethics'] })
  );
  const approvals = usePagedRows<EthicsApprovalRow>(
    ['research-ethics', 'approvals', school, project.id],
    (cursor) => fetchEthicsApprovals(school, project.id, cursor)
  );
  const [scope, setScope] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const disabled = !online || write.busy;

  function record(event: FormEvent) {
    event.preventDefault();
    const content = {
      scope: Object.keys(SUBJECTS).filter((key) => scope.includes(key)),
      valid_from: `${from}T00:00:00Z`,
      ...(to ? { valid_to: `${to}T23:59:59Z` } : {}),
    };
    void write.run([school, project.id, content], (intentId) =>
      recordEthicsApproval(project.id, content, intentId)
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">
        {project.title}
      </Typography>
      <PagedRows
        label="approvals"
        empty="No approval recorded"
        query={approvals}
        row={(approval: EthicsApprovalRow) => (
          <ListItem key={approval.id} disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
            <ListItemText
              primary={approval.scope
                .map((key) => SUBJECTS[key as keyof typeof SUBJECTS] ?? key)
                .join(', ')}
              secondary={`${approval.state} · ${day(approval.valid_from)} to ${day(approval.valid_to)}`}
            />
            {approval.state === 'active' && (
              <Button
                variant="outlined"
                color="error"
                disabled={disabled}
                sx={{ minHeight: 48 }}
                onClick={() =>
                  void write.run([school, project.id, 'revoke', approval.id], (intentId) =>
                    revokeEthicsApproval(project.id, approval.id, intentId)
                  )
                }
              >
                Revoke approval
              </Button>
            )}
          </ListItem>
        )}
      />
      <Stack component="form" spacing={2} onSubmit={record} aria-label="Record an ethics approval">
        <FormGroup>
          {Object.entries(SUBJECTS).map(([key, label]) => (
            <FormControlLabel
              key={key}
              label={label}
              control={
                <Checkbox
                  checked={scope.includes(key)}
                  onChange={(_, checked) =>
                    setScope(checked ? [...scope, key] : scope.filter((each) => each !== key))
                  }
                />
              }
            />
          ))}
        </FormGroup>
        <TextField
          label="Valid from"
          type="date"
          required
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Valid to (optional)"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={disabled || scope.length === 0 || !from}
          sx={{ minHeight: 48 }}
        >
          Record approval
        </Button>
      </Stack>
      {write.error && <ResearchErrorAlert error={write.error} />}
      {write.saved && (
        <Alert severity="success" role="status">
          Saved.
        </Alert>
      )}
    </Stack>
  );
}
