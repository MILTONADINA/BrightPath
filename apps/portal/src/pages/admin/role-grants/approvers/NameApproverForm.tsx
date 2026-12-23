import { Button, Stack, TextField, Typography } from '@mui/material';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import type { GrantStaff } from '../grant-staff';
import { APPROVER_FAMILIES, type ApproverFamily } from './approver-families';
import type { NameBody } from './approvers-api';

export const EMPTY_NAMING = { personId: '', family: '', endsAt: '', reason: '' };
export type NamingDraft = typeof EMPTY_NAMING;

export function NameApproverForm({
  people,
  draft,
  disabled,
  onChange,
  onSubmit,
}: {
  people: GrantStaff[];
  draft: NamingDraft;
  disabled: boolean;
  onChange: (draft: NamingDraft) => void;
  onSubmit: (body: NameBody) => void;
}) {
  const person = people.find((entry) => entry.id === draft.personId);
  const complete = !!(person && draft.family && draft.endsAt && draft.reason.trim());
  const native = { select: { native: true }, inputLabel: { shrink: true } };
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h2">
        Name an approver
      </Typography>
      <TextField
        select
        required
        label="Person"
        value={person ? draft.personId : ''}
        disabled={disabled}
        slotProps={native}
        onChange={(event) => onChange({ ...draft, personId: event.target.value })}
      >
        <option value="">Choose a person</option>
        {people.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.display_name}
          </option>
        ))}
      </TextField>
      <TextField
        select
        required
        label="Approves"
        value={draft.family}
        disabled={disabled}
        slotProps={native}
        onChange={(event) => onChange({ ...draft, family: event.target.value })}
      >
        <option value="">Choose what they approve</option>
        {APPROVER_FAMILIES.map((entry) => (
          <option key={entry.family} value={entry.family}>
            {entry.label}
          </option>
        ))}
      </TextField>
      <TextField
        required
        type="datetime-local"
        label="Ends (UTC)"
        value={draft.endsAt}
        disabled={disabled}
        slotProps={{ inputLabel: { shrink: true } }}
        onChange={(event) => onChange({ ...draft, endsAt: event.target.value })}
      />
      <TextField
        required
        label="Reason"
        value={draft.reason}
        disabled={disabled}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        onChange={(event) => onChange({ ...draft, reason: event.target.value })}
      />
      <Button
        variant="contained"
        sx={{ minHeight: 48 }}
        disabled={disabled || !complete}
        onClick={() =>
          onSubmit({
            intent_id: newIntentId(),
            family: draft.family as ApproverFamily,
            person_id: draft.personId,
            effective_to: new Date(`${draft.endsAt}Z`).toISOString(),
            reason: draft.reason.trim(),
          })
        }
      >
        Name approver
      </Button>
    </Stack>
  );
}
