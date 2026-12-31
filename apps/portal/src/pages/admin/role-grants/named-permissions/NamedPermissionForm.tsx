import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Button, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import {
  fetchGrantablePeople,
  permissionError,
  type GrantablePerson,
  type IssuePermissionBody,
  type PermissionChoice,
} from './named-permissions-api';
import { isoDay, latestEndDay, latestEndNote, windowInstants } from './permission-window';

const nameOf = (person: GrantablePerson) => person.display_name ?? 'Unnamed person';

export function NamedPermissionForm({
  school,
  choices,
  appointmentEnd,
  disabled,
  formKey,
  onSubmit,
}: {
  school: string;
  choices: PermissionChoice[];
  appointmentEnd: string | null;
  disabled: boolean;
  /** A new value empties the form after a confirmed grant. */
  formKey: number;
  onSubmit: (body: Omit<IssuePermissionBody, 'intent_id'>) => void;
}) {
  const [person, setPerson] = useState<GrantablePerson | null>(null);
  const [search, setSearch] = useState('');
  const [choice, setChoice] = useState<PermissionChoice | null>(null);
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const [seen, setSeen] = useState(formKey);
  if (seen !== formKey) {
    setSeen(formKey);
    setPerson(null);
    setSearch('');
    setChoice(null);
    setFrom('');
    setUntil('');
    setReason('');
  }
  useUnsavedInputGuard(
    !!person || !!choice || !!from || !!until || !!reason,
    JSON.stringify([person?.id, choice?.capability, from, until, reason])
  );
  const people = useQuery({
    queryKey: ['named-permission-people', school, search],
    queryFn: () => fetchGrantablePeople(school, search),
    retry: false,
  });
  const sorted = useMemo(
    () => [...choices].sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
    [choices]
  );
  const labels = useMemo(() => new Map(choices.map((c) => [c.capability, c.label])), [choices]);
  const today = isoDay(new Date());
  const latest = latestEndDay(new Date(), appointmentEnd);
  const complete =
    !!person && !!choice && !!reason.trim() && !!until && until >= (from || today) && until <= latest &&
    (!from || (from >= today && from <= latest));

  return (
    <Stack spacing={2} component="section" aria-label="Grant a permission">
      {people.isError && <Alert severity="error">{permissionError(people.error)}</Alert>}
      <Autocomplete
        options={people.data?.items ?? []}
        loading={people.isFetching}
        value={person}
        disabled={disabled}
        getOptionLabel={nameOf}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        filterOptions={(options) => options}
        onInputChange={(_event, value, why) => {
          if (why === 'input') setSearch(value.trim().slice(0, 100));
        }}
        onChange={(_event, value) => setPerson(value)}
        renderOption={(props, option) => (
          <li {...props} key={option.id}>
            {nameOf(option)}
          </li>
        )}
        renderInput={(params) => <TextField {...params} label="Person" />}
      />
      <Autocomplete
        options={sorted}
        value={choice}
        disabled={disabled}
        groupBy={(option) => option.group}
        getOptionLabel={(option) => option.label}
        isOptionEqualToValue={(a, b) => a.capability === b.capability}
        onChange={(_event, value) => setChoice(value)}
        renderInput={(params) => <TextField {...params} label="Permission" />}
      />
      {choice?.second_factor === 'REQUIRED' && (
        <Typography variant="body2">Using this permission needs a second sign-in factor.</Typography>
      )}
      {!!choice?.forbidden_beside.length && (
        <Typography variant="body2">
          One person cannot also hold: {choice.forbidden_beside.map((id) => labels.get(id) ?? id).join('; ')}
        </Typography>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="From (optional)"
          type="date"
          value={from}
          disabled={disabled}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today, max: latest } }}
          onChange={(event) => setFrom(event.target.value)}
        />
        <TextField
          label="Until"
          type="date"
          required
          value={until}
          disabled={disabled}
          helperText={latestEndNote(new Date(), appointmentEnd)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || today, max: latest } }}
          onChange={(event) => setUntil(event.target.value)}
        />
      </Stack>
      <TextField
        label="Reason"
        required
        value={reason}
        disabled={disabled}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        onChange={(event) => setReason(event.target.value)}
      />
      <Button
        variant="contained"
        disabled={disabled || !complete}
        onClick={() =>
          person &&
          choice &&
          onSubmit({
            capability: choice.capability,
            person_id: person.id,
            reason: reason.trim(),
            ...windowInstants(from, until, new Date(), appointmentEnd),
          })
        }
      >
        Grant permission
      </Button>
    </Stack>
  );
}
