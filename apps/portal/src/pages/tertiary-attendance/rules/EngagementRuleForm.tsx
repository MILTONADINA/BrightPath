/** One draft of the school's engagement definition. Another person publishes it. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Failure } from '@/pages/record-screens/RecordStates';
import { writeRules } from './ruleApi';
import { useRuleAction } from './useRuleAction';

export function EngagementRuleForm({ school, online }: { school: string; online: boolean }) {
  const [purpose, setPurpose] = useState('');
  const [interpretation, setInterpretation] = useState('');
  const [cohort, setCohort] = useState('5');
  const [biasChecked, setBiasChecked] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const draft = useRuleAction<Record<string, unknown>>((body, intentId) =>
    writeRules('draftEngagement', body, intentId)
  );
  const size = Number(cohort);
  const ready =
    !!purpose.trim() &&
    !!interpretation.trim() &&
    Number.isInteger(size) &&
    size >= 5 &&
    size <= 1000;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    draft.send({
      organization_id: school,
      purpose: purpose.trim(),
      interpretation: interpretation.trim(),
      minimum_cohort: size,
      purpose_withdrawn: withdrawn,
      bias_evidence_valid: biasChecked,
    });
  };

  return (
    <Stack component="form" onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        New draft
      </Typography>
      <TextField
        label="Purpose"
        value={purpose}
        onChange={(e) => setPurpose(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <TextField
        label="How to read the figures"
        multiline
        value={interpretation}
        onChange={(e) => setInterpretation(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
      />
      <TextField
        label="Smallest group shown"
        type="number"
        value={cohort}
        onChange={(e) => setCohort(e.target.value)}
        slotProps={{ htmlInput: { min: 5, max: 1000, step: 1 } }}
        helperText="Never below 5."
      />
      <FormControlLabel
        control={
          <Checkbox checked={biasChecked} onChange={(e) => setBiasChecked(e.target.checked)} />
        }
        label="The bias check is current"
      />
      <FormControlLabel
        control={<Checkbox checked={withdrawn} onChange={(e) => setWithdrawn(e.target.checked)} />}
        label="This purpose is withdrawn"
      />
      {draft.isError && <Failure error={draft.error} />}
      {draft.isSuccess && (
        <Alert severity="success">Draft saved. Another named approver publishes it.</Alert>
      )}
      <Button type="submit" variant="contained" disabled={!online || !ready || draft.isPending}>
        Save draft
      </Button>
    </Stack>
  );
}
