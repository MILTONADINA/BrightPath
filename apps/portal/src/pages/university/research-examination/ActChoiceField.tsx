/**
 * A required pick from one keyset-paged list that a product route fills
 * (feature 77 FR-040). Nothing is typed. `listKey` names the school, so one
 * school's page is never shown for another.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { ActChoice } from '@/lib/api/university/research-acts';
import type { KeysetPage } from '@/lib/api/university/research-approvals';
import { usePagedRows } from '../research-approvals/usePagedRows';
import { parseResearchError } from '../research-supervision/research-error.helper';
import { ResearchErrorAlert } from '../research-supervision/ResearchStates';

interface Props<T extends ActChoice> {
  label: string;
  noun: string;
  empty: string;
  listKey: unknown[];
  fetchPage: (cursor: string | null) => Promise<KeysetPage<T>>;
  value: string;
  onPick: (id: string, choice: T | null) => void;
  disabled?: boolean;
}

export function ActChoiceField<T extends ActChoice>(props: Props<T>) {
  const { label, noun, empty, listKey, fetchPage, value, onPick, disabled } = props;
  const query = usePagedRows<T>(['research-act', ...listKey], fetchPage);
  const items = query.data?.pages.flatMap((each) => each.items) ?? [];
  const listed = items.some((item) => item.id === value);
  return (
    <Box>
      <TextField
        select
        fullWidth
        required
        label={label}
        value={value}
        disabled={disabled || query.isLoading}
        helperText={query.isSuccess && items.length === 0 ? empty : ' '}
        onChange={(event) =>
          onPick(event.target.value, items.find((item) => item.id === event.target.value) ?? null)
        }
      >
        {value !== '' && !listed && <MenuItem value={value}>Recorded just now</MenuItem>}
        {items.map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {item.label}
          </MenuItem>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={{ minHeight: 48 }}
        >
          Show more {noun}
        </Button>
      )}
      {query.isError && (
        <ResearchErrorAlert
          error={parseResearchError(query.error)}
          title={`Could not load ${noun}`}
          onRetry={() => void query.refetch()}
        />
      )}
    </Box>
  );
}
