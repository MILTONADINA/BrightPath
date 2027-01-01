/** Feature 33 AC-J130-3: the named approver assigns a recorded round to a guard. */
import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import { useIssueRound, useRoundChoices, useRoundOfficers } from '@/hooks/useSecurityRoundIssue';
import {
  formatSecurityOpsTime,
  securityOpsSaveFailureText,
  useSecurityOpsIntents,
} from './security-ops-shared';
import { SecurityOpsLoadMore, SecurityOpsRefusal } from './SecurityOpsStates';

const REFERENCE = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/;
const RULES = [
  ['require_location_fix', 'Require a location fix'],
  ['require_capture_in_window', 'Observations must be captured inside the window'],
  ['allow_late', 'Accept late observations'],
] as const;

const iso = (local: string) => (local ? new Date(local).toISOString() : '');

export function SecurityRoundIssueForm() {
  const rounds = useRoundChoices();
  const officers = useRoundOfficers();
  const issue = useIssueRound();
  const intentFor = useSecurityOpsIntents();
  const [roundId, setRoundId] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [rules, setRules] = useState({
    require_location_fix: false,
    require_capture_in_window: true,
    allow_late: false,
  });
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const choices = rounds.data?.pages.flatMap((p) => p.data) ?? [];
  const round = choices.find((r) => r.id === roundId);
  const valid =
    !!round &&
    !!officerId &&
    !!start &&
    !!end &&
    end > start &&
    REFERENCE.test(reason) &&
    REFERENCE.test(evidence);
  const failed = rounds.error ?? officers.error;
  if (failed && choices.length === 0) {
    return <SecurityOpsRefusal load error={failed} />;
  }
  return (
    <Stack
      component="form"
      spacing={2}
      aria-label="Assign a round"
      onSubmit={(event) => {
        event.preventDefault();
        if (!round) return;
        const content = {
          round_id: round.id,
          officer_id: officerId,
          window_start: iso(start),
          window_end: iso(end),
          required_checkpoints: [round.checkpoint],
          ...rules,
          reason_reference: reason,
          evidence_reference: evidence,
        };
        issue.mutate(
          { id: intentFor(content), ...content },
          { onSuccess: () => intentFor.forget(content) }
        );
      }}
    >
      <TextField
        select
        required
        label="Round"
        value={roundId}
        onChange={(e) => setRoundId(e.target.value)}
      >
        {choices.map((choice) => (
          <MenuItem key={choice.id} value={choice.id} disabled={!choice.school_recorded}>
            {choice.checkpoint}, {formatSecurityOpsTime(choice.round_time)}
            {choice.school_recorded ? '' : ' (no school recorded)'}
          </MenuItem>
        ))}
      </TextField>
      <SecurityOpsLoadMore
        hasMore={!!rounds.hasNextPage}
        loading={rounds.isFetchingNextPage}
        onMore={() => void rounds.fetchNextPage()}
      />
      <TextField
        select
        required
        label="Guard"
        value={officerId}
        onChange={(e) => setOfficerId(e.target.value)}
      >
        {(officers.data?.data ?? []).map((officer) => (
          <MenuItem key={officer.id} value={officer.id}>
            {officer.name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        required
        type="datetime-local"
        label="Starts"
        value={start}
        onChange={(e) => setStart(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        required
        type="datetime-local"
        label="Ends"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {RULES.map(([key, label]) => (
        <FormControlLabel
          key={key}
          label={label}
          control={
            <Checkbox
              checked={rules[key]}
              onChange={(e) => setRules({ ...rules, [key]: e.target.checked })}
              sx={{ width: 48, height: 48 }}
            />
          }
        />
      ))}
      <TextField
        required
        label="Assignment reason reference"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        helperText="The reviewed document's reference, such as plan-1."
      />
      <TextField
        required
        label="Assignment evidence reference"
        value={evidence}
        onChange={(e) => setEvidence(e.target.value)}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={!valid || issue.isPending}
        sx={{ minHeight: 48 }}
      >
        Assign round
      </Button>
      {issue.isSuccess && (
        <Alert severity="success" icon={<CheckCircleOutlineIcon fontSize="inherit" />}>
          Round assigned.
        </Alert>
      )}
      {issue.isError && (
        <Alert severity="error" role="alert">
          {securityOpsSaveFailureText(issue.error)}
        </Alert>
      )}
    </Stack>
  );
}
