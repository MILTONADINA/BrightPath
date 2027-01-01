/** One reference picked from a paged list of the acting school. */
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Failure } from '@/pages/record-screens/RecordStates';
import { call, type Operation, type Page } from './recordsApi';
import type { Field } from './recordsConfig';
import { useSchoolKey } from './useIntents';

interface Choice {
  id: string;
  label: string;
}

export function PickedField({
  field,
  operation,
  courseId,
  value,
  onChange,
}: {
  field: Field;
  operation: Operation;
  courseId?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const school = useSchoolKey();
  const waiting = Boolean(field.needs) && !courseId;
  const query = useInfiniteQuery({
    queryKey: ['lms-record-choices', school, operation.path, field.choices, courseId],
    enabled: !waiting,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call<Page<Choice>>(operation, {
        params: { kind: field.choices, courseId: field.needs ? courseId : undefined, after: pageParam },
      }),
    getNextPageParam: (last) => last.nextAfter ?? undefined,
  });
  const choices = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Stack spacing={1}>
      <TextField
        select
        fullWidth
        label={field.label}
        value={value}
        disabled={waiting}
        onChange={(event) => onChange(event.target.value)}
        helperText={query.isSuccess && choices.length === 0 ? field.empty : undefined}
      >
        {choices.map((choice) => (
          <MenuItem key={choice.id} value={choice.id}>
            {choice.label}
          </MenuItem>
        ))}
      </TextField>
      {query.isError && <Failure error={query.error} />}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()}>More: {field.label}</Button>
      )}
    </Stack>
  );
}
