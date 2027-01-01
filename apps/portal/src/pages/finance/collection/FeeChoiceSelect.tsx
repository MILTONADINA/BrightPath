/**
 * b0101: one record reference picked from a list the server fills; nothing is
 * typed or pasted. The query is keyed by list and scope, so a page of one
 * school is never shown for another.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyCollectionError } from './collection-errors';
import { CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { listFeeChoices, type FeeChoiceList, type FeeChoiceScope } from './fee-choice-api';

const ITEM_SX = { minHeight: 48 };

export function FeeChoiceSelect({
  id,
  label,
  list,
  scope,
  ready = true,
  values,
  onChange,
  multiple = false,
  emptyLabel,
  required,
  disabled,
  error,
  helperText,
}: {
  id: string;
  label: string;
  list: FeeChoiceList;
  scope: FeeChoiceScope;
  /** False until the choices this list depends on are made. */
  ready?: boolean;
  values: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  /** Offers an explicit "none" choice, for an optional reference. */
  emptyLabel?: string;
  required?: boolean;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
}) {
  const online = useOnlineStatus();
  const query = useInfiniteQuery({
    queryKey: ['finance-collection', 'fee-choices', list, scope],
    queryFn: ({ pageParam }) => listFeeChoices(list, scope, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: ready,
    retry: false,
  });
  const options = ready ? (query.data?.pages.flatMap((page) => page.data) ?? []) : [];
  // A chosen record on a page not loaded here still has to be shown as chosen.
  const unlisted = values.filter((value) => !options.some((option) => option.id === value));

  return (
    <Box>
      {query.isError && (
        <CollectionFailureNotice
          failure={classifyCollectionError(query.error, { mutation: false, online })}
          onRetry={() => void query.refetch()}
        />
      )}
      <TextField
        select
        fullWidth
        id={id}
        label={label}
        value={multiple ? values : (values[0] ?? '')}
        onChange={(event) => {
          const next = event.target.value as unknown as string | string[];
          onChange((Array.isArray(next) ? next : [next]).filter((value) => value !== ''));
        }}
        SelectProps={{ multiple }}
        required={required}
        disabled={disabled || !ready}
        error={error}
        helperText={helperText ?? ' '}
      >
        {emptyLabel && (
          <MenuItem value="" sx={ITEM_SX}>
            {emptyLabel}
          </MenuItem>
        )}
        {options.map((option) => (
          <MenuItem key={option.id} value={option.id} sx={ITEM_SX}>
            {option.name}
          </MenuItem>
        ))}
        {unlisted.map((value) => (
          <MenuItem key={value} value={value} sx={ITEM_SX}>
            Current selection (name not loaded)
          </MenuItem>
        ))}
        {options.length === 0 && unlisted.length === 0 && !emptyLabel && (
          <MenuItem disabled sx={ITEM_SX}>
            {query.isFetching ? 'Loading…' : 'Nothing to choose'}
          </MenuItem>
        )}
      </TextField>
      {ready && query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={TARGET_SX}
        >
          Show more: {label}
        </Button>
      )}
    </Box>
  );
}
