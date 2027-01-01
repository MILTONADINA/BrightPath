/** Feature 33 FR-030: draft a retention policy version; no period is filled in for the person. */
import { useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import { useDraftRetentionPolicy, type RecordKind } from '@/hooks/useSecurityRetentionPolicies';
import { RECORD_KIND_LABELS } from './security-retention-copy';
import { securityOpsSaveFailureText, useSecurityOpsIntents } from './security-ops-shared';

export function SecurityRetentionPolicyForm() {
  const draft = useDraftRetentionPolicy();
  const intentFor = useSecurityOpsIntents();
  const [kind, setKind] = useState<RecordKind>('visitor_entry');
  const [retentionClass, setRetentionClass] = useState('');
  const [period, setPeriod] = useState('');
  const [reason, setReason] = useState('');
  const days = Number(period);
  const valid =
    !!retentionClass.trim() &&
    !!reason.trim() &&
    period !== '' &&
    Number.isInteger(days) &&
    days > 0;
  return (
    <Stack
      component="form"
      spacing={2}
      aria-label="Draft a retention policy"
      onSubmit={(event) => {
        event.preventDefault();
        const content = {
          record_kind: kind,
          retention_class: retentionClass.trim(),
          period_days: days,
          reason: reason.trim(),
        };
        draft.mutate(
          { intent_id: intentFor(content), ...content },
          { onSuccess: () => intentFor.forget(content) }
        );
      }}
    >
      <TextField
        select
        label="Record"
        value={kind}
        onChange={(e) => setKind(e.target.value as RecordKind)}
      >
        {(Object.keys(RECORD_KIND_LABELS) as RecordKind[]).map((value) => (
          <MenuItem key={value} value={value}>
            {RECORD_KIND_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        required
        label="Retention class"
        value={retentionClass}
        onChange={(e) => setRetentionClass(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 60 } }}
      />
      <TextField
        required
        type="number"
        label="Keep for (days)"
        value={period}
        onChange={(e) => setPeriod(e.target.value)}
        slotProps={{ htmlInput: { min: 1 } }}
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
