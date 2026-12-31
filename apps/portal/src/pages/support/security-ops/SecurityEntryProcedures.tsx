/**
 * Feature 33 FR-029: the school's visitor entry procedure. A visitor-capability
 * holder drafts it; a different person the school named publishes it. The
 * school states every value: nothing is preselected.
 */
import { useRef, useState } from 'react';
import { Button, Checkbox, FormControlLabel, FormGroup, Paper, Stack, TextField, Typography } from '@mui/material';
import { useGovernedDraftCreate, useGovernedDrafts } from '@/hooks/useSecurityGovernedRecords';
import { GovernedDraftList, GovernedVersionList, type Describe } from './GovernedRecordLists';
import { newSecurityOpsIntentId } from './security-ops-shared';
import { SecurityOpsPage, SecurityOpsRefusal } from './SecurityOpsStates';

const IDENTITY_FIELDS = [
  { value: 'id_document_number', label: 'ID document number' },
  { value: 'phone', label: 'Phone number' },
  { value: 'email', label: 'Email address' },
];

const describe: Describe = (r) => {
  const fields = IDENTITY_FIELDS.filter((f) => r.required_fields?.includes(f.value)).map((f) => f.label);
  return `Collects: ${fields.join(', ') || 'no identity fields'}. Retention class ${r.retention_class}. Day starts ${r.day_boundary_minutes} minutes after midnight.`;
};

export default function SecurityEntryProcedures() {
  const drafts = useGovernedDrafts('entry-procedures');
  const create = useGovernedDraftCreate('entry-procedures');
  const [fields, setFields] = useState<string[]>([]);
  const [retentionClass, setRetentionClass] = useState('');
  const [boundary, setBoundary] = useState('');
  const [reason, setReason] = useState('');
  const intent = useRef({ content: '', id: '' });
  const minutes = Number(boundary);
  const valid =
    !!retentionClass.trim() && !!reason.trim() && /^\d{1,4}$/.test(boundary) && minutes <= 1439;

  const submit = () => {
    const body = {
      required_fields: fields,
      retention_class: retentionClass,
      day_boundary_minutes: minutes,
      reason,
    };
    const content = JSON.stringify(body);
    if (intent.current.content !== content) intent.current = { content, id: newSecurityOpsIntentId() };
    create.mutate({ ...body, intent_id: intent.current.id });
  };

  return (
    <SecurityOpsPage
      title="Visitor entry procedure"
      description="Draft the procedure, then have the named approver publish it."
      errors={[drafts.error]}
    >
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography component="h2" variant="h6">
          New draft
        </Typography>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <FormGroup aria-label="Identity fields the procedure collects">
            {IDENTITY_FIELDS.map((field) => (
              <FormControlLabel
                key={field.value}
                label={field.label}
                sx={{ minHeight: 48 }}
                control={
                  <Checkbox
                    checked={fields.includes(field.value)}
                    onChange={(e) =>
                      setFields((held) =>
                        e.target.checked ? [...held, field.value] : held.filter((v) => v !== field.value),
                      )
                    }
                  />
                }
              />
            ))}
          </FormGroup>
          <TextField
            label="Retention class"
            value={retentionClass}
            onChange={(e) => setRetentionClass(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 60 } }}
          />
          <TextField
            label="Day boundary (minutes after midnight, 0 to 1439)"
            type="number"
            value={boundary}
            onChange={(e) => setBoundary(e.target.value)}
          />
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
      <GovernedDraftList family="entry-procedures" describe={describe} />
      <GovernedVersionList family="entry-procedures" describe={describe} />
    </SecurityOpsPage>
  );
}
