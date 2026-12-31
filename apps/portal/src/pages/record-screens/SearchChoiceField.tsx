/**
 * The picker of the record screens (feature 03 FR-022, feature 62 SR-013): the
 * server searches by name and answers one page; "Show more" reads the next.
 */
import { useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useDebounce } from '@/hooks/useDebounce';
import { academicFailure } from '@/lib/api/academic-versions';
import { recordChoicePage, type Choice, type ChoiceKind } from './recordApi';
import { useChoiceLabels } from './useChoiceLabels';

export function SearchChoiceField({
  label,
  kind,
  value,
  onChange,
}: {
  label: string;
  kind: ChoiceKind;
  value: string;
  onChange: (value: string) => void;
}) {
  const [picked, setPicked] = useState<Choice | null>(null);
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 300);
  const query = useInfiniteQuery({
    queryKey: ['record-choices', kind, 'search', search],
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => recordChoicePage(kind, { q: search || undefined, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const options = query.data?.pages.flatMap((page) => page.choices) ?? [];
  // A value taken from a record row is named by the server, whatever page holds it.
  const labelOf = useChoiceLabels(kind, value && picked?.value !== value ? [value] : []);
  const selected = !value
    ? null
    : picked?.value === value
      ? picked
      : { value, label: labelOf(value) ?? 'Current selection' };
  const help = query.isError
    ? academicFailure(query.error).message
    : query.isLoading
      ? 'Loading choices…'
      : query.isSuccess && options.length === 0
        ? search
          ? 'No name matches.'
          : 'Nothing to choose from yet.'
        : 'Type a name to search.';

  return (
    <Box>
      <Autocomplete
        options={options}
        value={selected}
        // The server has already filtered.
        filterOptions={(all) => all}
        getOptionLabel={(choice) => choice.label}
        getOptionKey={(choice) => choice.value}
        isOptionEqualToValue={(option, chosen) => option.value === chosen.value}
        onChange={(_event, next) => {
          setPicked(next);
          setText('');
          onChange(next?.value ?? '');
        }}
        onInputChange={(_event, next, reason) => {
          if (reason !== 'reset') setText(next);
        }}
        renderInput={(params) => <TextField {...params} label={label} error={query.isError} helperText={help} />}
      />
      {query.hasNextPage && (
        <Button size="small" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {`Show more: ${label.toLowerCase()}`}
        </Button>
      )}
    </Box>
  );
}
