import { useState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { CONDUCT_FAMILIES, type NameBody } from './approvers-api';

interface Props {
  staff: { id: string; display_name: string | null }[];
  search: string;
  onSearch: (value: string) => void;
  disabled: boolean;
  onName: (body: Omit<NameBody, 'intent_id'>) => void;
}

export function NameApproverForm({ staff, search, onSearch, disabled, onName }: Props) {
  const [family, setFamily] = useState('');
  const [person, setPerson] = useState('');
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  useUnsavedInputGuard(
    !!(family || person || until || reason),
    JSON.stringify([family, person, until, reason])
  );
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onName({
          family,
          person_id: person,
          effective_to: new Date(until).toISOString(),
          reason: reason.trim(),
        });
        setFamily('');
        setPerson('');
        setUntil('');
        setReason('');
      }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Name an approver
        </Typography>
        <TextField
          select
          required
          label="What they approve"
          value={family}
          onChange={(e) => setFamily(e.target.value)}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">Choose one</option>
          {Object.entries(CONDUCT_FAMILIES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </TextField>
        <TextField
          label="Search staff by name"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <TextField
          select
          required
          label="Person"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">Choose a colleague</option>
          {staff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.display_name || member.id}
            </option>
          ))}
        </TextField>
        <TextField
          required
          type="datetime-local"
          label="Named until"
          value={until}
          onChange={(e) => setUntil(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          required
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <Button sx={{ minHeight: 48 }} type="submit" variant="contained" disabled={disabled}>
          Name approver
        </Button>
      </Stack>
    </form>
  );
}
