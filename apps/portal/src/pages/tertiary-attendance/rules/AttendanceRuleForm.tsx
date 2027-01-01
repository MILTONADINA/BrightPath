/** One draft of a programme's attendance rule. Another person publishes it. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Failure } from '@/pages/record-screens/RecordStates';
import { writeRules } from './ruleApi';
import { COUNTED, EXCUSED } from './ruleLabels';
import { useRuleAction } from './useRuleAction';

export function AttendanceRuleForm({
  school,
  programme,
  online,
}: {
  school: string;
  programme: string;
  online: boolean;
}) {
  const [required, setRequired] = useState(true);
  const [counted, setCounted] = useState<string[]>(['present', 'late']);
  const [share, setShare] = useState('');
  const [excused, setExcused] = useState('');
  const draft = useRuleAction<Record<string, unknown>>((body, intentId) =>
    writeRules('draftProgramme', body, intentId)
  );
  const percent = Number(share);
  const ready =
    counted.length > 0 && !!excused && Number.isInteger(percent) && percent >= 1 && percent <= 100;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    draft.send({
      organization_id: school,
      programme_id: programme,
      requires_attendance: required,
      counted_statuses: COUNTED.map(([value]) => value).filter((value) => counted.includes(value)),
      minimum_share_percent: percent,
      excused_treatment: excused,
    });
  };

  return (
    <Stack component="form" onSubmit={submit} spacing={2} sx={{ maxWidth: 560 }}>
      <Typography component="h2" variant="h6">
        New draft
      </Typography>
      <FormControlLabel
        control={<Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />}
        label="This programme requires attendance"
      />
      <FormGroup aria-label="Marks that count as attended">
        <FormLabel component="p">Marks that count as attended</FormLabel>
        {COUNTED.map(([value, label]) => (
          <FormControlLabel
            key={value}
            label={label}
            control={
              <Checkbox
                checked={counted.includes(value)}
                onChange={(e) =>
                  setCounted((old) =>
                    e.target.checked ? [...old, value] : old.filter((v) => v !== value)
                  )
                }
              />
            }
          />
        ))}
      </FormGroup>
      <TextField
        label="Minimum share (per cent)"
        type="number"
        value={share}
        onChange={(e) => setShare(e.target.value)}
        slotProps={{ htmlInput: { min: 1, max: 100, step: 1 } }}
        helperText="Shown to the person who decides. It decides nothing by itself."
      />
      <TextField
        select
        label="An excused absence"
        value={excused}
        onChange={(e) => setExcused(e.target.value)}
      >
        {EXCUSED.map(([value, label]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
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
