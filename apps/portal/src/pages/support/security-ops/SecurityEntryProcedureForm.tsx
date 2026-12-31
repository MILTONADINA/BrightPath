/** Feature 33 FR-029: draft a visitor entry procedure; another person publishes it. */
import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Stack,
  TextField,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import { useDraftEntryProcedure, type EntryField } from '@/hooks/useSecurityEntryProcedures';
import { ENTRY_FIELD_LABELS } from './security-entry-procedure-copy';
import { newSecurityOpsIntentId, securityOpsSaveFailureText } from './security-ops-shared';

export function SecurityEntryProcedureForm() {
  const draft = useDraftEntryProcedure();
  const [fields, setFields] = useState<EntryField[]>([]);
  const [retention, setRetention] = useState('');
  const [boundary, setBoundary] = useState('');
  const [reason, setReason] = useState('');
  // One intent per content, so a retry is the same request.
  const [intent, setIntent] = useState<{ key: string; id: string } | null>(null);
  const minutes = Number(boundary);
  const valid =
    !!retention.trim() &&
    !!reason.trim() &&
    boundary !== '' &&
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes <= 1439;
  return (
    <Stack
      component="form"
      spacing={2}
      aria-label="Draft an entry procedure"
      onSubmit={(event) => {
        event.preventDefault();
        const content = {
          required_fields: fields,
          retention_class: retention.trim(),
          day_boundary_minutes: minutes,
          reason: reason.trim(),
        };
        const key = JSON.stringify(content);
        const id = intent?.key === key ? intent.id : newSecurityOpsIntentId();
        setIntent({ key, id });
        draft.mutate({ intent_id: id, ...content });
      }}
    >
      <FormGroup aria-label="Fields the visitor must give">
        {(Object.keys(ENTRY_FIELD_LABELS) as EntryField[]).map((field) => (
          <FormControlLabel
            key={field}
            label={ENTRY_FIELD_LABELS[field]}
            control={
              <Checkbox
                checked={fields.includes(field)}
                onChange={(e) =>
                  setFields(
                    e.target.checked ? [...fields, field] : fields.filter((f) => f !== field)
                  )
                }
                sx={{ width: 48, height: 48 }}
              />
            }
          />
        ))}
      </FormGroup>
      <TextField
        required
        label="Retention class"
        value={retention}
        onChange={(e) => setRetention(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 60 } }}
      />
      <TextField
        required
        type="number"
        label="Visitor day starts (minutes after midnight)"
        value={boundary}
        onChange={(e) => setBoundary(e.target.value)}
        slotProps={{ htmlInput: { min: 0, max: 1439 } }}
      />
      <TextField
        required
        label="Reason for this draft"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={!valid || draft.isPending}
        sx={{ minHeight: 48 }}
      >
        Save draft
      </Button>
      {draft.isSuccess && (
        <Alert severity="success" icon={<CheckCircleOutlineIcon fontSize="inherit" />}>
          Draft saved. It is not in force until another named person publishes it.
        </Alert>
      )}
      {draft.isError && (
        <Alert severity="error" role="alert">
          {securityOpsSaveFailureText(draft.error)}
        </Alert>
      )}
    </Stack>
  );
}
