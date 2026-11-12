/**
 * Records a new eligibility policy version (US-87.8). The policy can only
 * reference explicit, separately made decisions; there is no input for a
 * debt bar or an attendance percentage, and none is ever inferred.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ELIGIBILITY_RULE_REFS,
  recordEligibilityPolicy,
  ruleRefLabel,
  toScheduleApiError,
  type EligibilityRuleRef,
} from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel, StaleReferenceHint } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';

interface Props {
  /** Latest policy version the user has seen; 0 when none exists; null when unknown. */
  currentVersion: number | null;
  invalidateKey: readonly unknown[];
}

export function EligibilityPolicyForm({ currentVersion, invalidateKey }: Props) {
  const online = useOnline();
  const [refs, setRefs] = useState<EligibilityRuleRef[]>([]);
  const [notice, setNotice] = useState('');
  const save = useIntentMutation(
    (vars: { version: number }, intentId: string) =>
      recordEligibilityPolicy({ expected_version: vars.version, rule_refs: refs, notice_text: notice.trim() }, intentId),
    [invalidateKey as unknown[]],
  );
  const conflict = save.error && toScheduleApiError(save.error).kind === 'conflict';

  const toggle = (ref: EligibilityRuleRef) => {
    save.startNewIntent();
    setRefs((prev) => (prev.includes(ref) ? prev.filter((r) => r !== ref) : [...prev, ref]));
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Eligibility policy
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Current version: {currentVersion === null ? 'not known yet (review a registration first)' : currentVersion === 0 ? 'none recorded' : currentVersion}
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Eligibility uses only decisions that were made and noticed separately.
        No unpaid balance and no attendance percentage (such as 75 percent) can
        bar a candidate here.
      </Alert>
      <FormGroup aria-label="Decisions the policy references">
        {ELIGIBILITY_RULE_REFS.map((ref) => (
          <FormControlLabel
            key={ref}
            control={<Checkbox checked={refs.includes(ref)} onChange={() => toggle(ref)} />}
            label={ruleRefLabel(ref)}
          />
        ))}
      </FormGroup>
      <TextField
        label="Notice shown to candidates"
        value={notice}
        onChange={(e) => {
          save.startNewIntent();
          setNotice(e.target.value);
        }}
        multiline
        minRows={2}
        fullWidth
        inputProps={{ maxLength: 500 }}
        sx={{ my: 2 }}
      />
      <Button
        variant="contained"
        disabled={!online || currentVersion === null || !notice.trim() || save.isPending || Boolean(conflict)}
        onClick={() => currentVersion !== null && save.mutate({ version: currentVersion })}
      >
        {save.isPending ? 'Saving...' : 'Record new policy version'}
      </Button>
      {save.isSuccess ? <Typography role="status" sx={{ mt: 1 }}>New policy version recorded.</Typography> : null}
      {save.error ? <ErrorPanel error={save.error} context="eligibility policy" /> : null}
      {conflict ? <StaleReferenceHint /> : null}
    </Paper>
  );
}
