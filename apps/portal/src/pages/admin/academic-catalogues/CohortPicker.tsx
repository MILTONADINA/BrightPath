import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, MenuItem, Stack, TextField } from '@mui/material';
import { fetchCohortChoices, type CohortKind } from '@/lib/api/subject-designation';
import { LoadFailure } from './CatalogueErrors';

/** One page at a time of the school's grade levels or programmes. Keyed by school and kind. */
export function CohortPicker({ school, kind, value, onChange }: {
  school: string;
  kind: CohortKind;
  value: string;
  onChange: (id: string) => void;
}) {
  const [trail, setTrail] = useState<string[]>([]);
  const after = trail[trail.length - 1];
  const page = useQuery({
    queryKey: ['subject-designation-cohorts', school, kind, after ?? ''],
    queryFn: () => fetchCohortChoices(school, kind, after),
  });
  const label = kind === 'grade_level' ? 'Grade level' : 'Programme';
  const turn = (next: string[]) => {
    onChange('');
    setTrail(next);
  };
  if (page.isError) return <LoadFailure error={page.error} onRetry={() => void page.refetch()} />;
  const choices = page.data?.choices ?? [];
  const next = page.data?.choicesNextCursor;
  return (
    <Stack spacing={1}>
      <TextField
        select
        label={label}
        value={value}
        disabled={page.isLoading}
        helperText={page.data && choices.length === 0 ? `No active ${label.toLowerCase()} in this school.` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        {choices.map((choice) => (
          <MenuItem key={choice.id} value={choice.id}>{choice.name}</MenuItem>
        ))}
      </TextField>
      {(trail.length > 0 || next) && (
        <Stack direction="row" spacing={1}>
          <Button disabled={trail.length === 0} onClick={() => turn(trail.slice(0, -1))}>Previous page</Button>
          <Button disabled={!next} onClick={() => next && turn([...trail, next])}>Next page</Button>
        </Stack>
      )}
    </Stack>
  );
}
