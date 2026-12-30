/**
 * Feature 33 FR-030: how long the school keeps each kind of security record.
 * The school enters every value (LB-08): there is no default period.
 */
import { useRef, useState } from 'react';
import { Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useGovernedDraftCreate, useGovernedDrafts } from '@/hooks/useSecurityGovernedRecords';
import { GovernedDraftList, GovernedVersionList, type Describe } from './GovernedRecordLists';
import { newSecurityOpsIntentId } from './security-ops-shared';
import { SecurityOpsPage, SecurityOpsRefusal } from './SecurityOpsStates';

const RECORD_KINDS = [
  { value: 'incident_evidence', label: 'Incident evidence' },
  { value: 'visitor_entry', label: 'Visitor entries' },
  { value: 'round_observation', label: 'Round observations' },
];

const describe: Describe = (r) => {
  const kind = RECORD_KINDS.find((k) => k.value === r.record_kind)?.label ?? r.record_kind;
  return `${kind}, class ${r.retention_class}: kept ${r.period_days} days.`;
};

export default function SecurityRetentionPolicies() {
  const drafts = useGovernedDrafts('retention-policies');
  const create = useGovernedDraftCreate('retention-policies');
  const [recordKind, setRecordKind] = useState(RECORD_KINDS[0].value);
  const [retentionClass, setRetentionClass] = useState('');
  const [period, setPeriod] = useState('');
  const [reason, setReason] = useState('');
  const intent = useRef({ content: '', id: '' });
  const days = Number(period);
  const valid =
    !!retentionClass.trim() && !!reason.trim() && /^\d{1,10}$/.test(period) && days >= 1 && days <= 2147483647;

  const submit = () => {
    const body = { record_kind: recordKind, retention_class: retentionClass, period_days: days, reason };
    const content = JSON.stringify(body);
    if (intent.current.content !== content) intent.current = { content, id: newSecurityOpsIntentId() };
    create.mutate({ ...body, intent_id: intent.current.id });
  };

  return (
    <SecurityOpsPage
      title="Security record retention"
      description="Draft a retention period, then have the named approver publish it."
      errors={[drafts.error]}
    >
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography component="h2" variant="h6">
          New draft
        </Typography>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField select label="Record kind" value={recordKind} onChange={(e) => setRecordKind(e.target.value)}>
            {RECORD_KINDS.map((kind) => (
              <MenuItem key={kind.value} value={kind.value}>
                {kind.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Retention class"
            value={retentionClass}
            onChange={(e) => setRetentionClass(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 60 } }}
          />
          <TextField label="Days kept" type="number" value={period} onChange={(e) => setPeriod(e.target.value)} />
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <SecurityOpsRefusal error={create.error} />
          <Button
            variant="contained"
            onClick={submit}
            disabled={!valid || create.isPending}
            sx={{ minHeight: 48, alignSelf: 'flex-start' }}
          >
            Save draft
          </Button>
        </Stack>
      </Paper>
      <GovernedDraftList family="retention-policies" describe={describe} />
      <GovernedVersionList family="retention-policies" describe={describe} recordKind={recordKind} />
    </SecurityOpsPage>
  );
}
