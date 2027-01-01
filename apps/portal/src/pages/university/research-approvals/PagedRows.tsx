/** One keyset-paged list with its loading, empty, error and next-page states. */
import type { ReactNode } from 'react';
import { Button, List, Stack } from '@mui/material';
import type { usePagedRows } from './usePagedRows';
import { parseResearchError } from '../research-supervision/research-error.helper';
import {
  ResearchEmptyState,
  ResearchErrorAlert,
  ResearchLoadingSkeleton,
} from '../research-supervision/ResearchStates';

interface Props<T> {
  label: string;
  empty: string;
  query: ReturnType<typeof usePagedRows<T>>;
  row: (item: T) => ReactNode;
}

export function PagedRows<T>({ label, empty, query, row }: Props<T>) {
  const items = query.data?.pages.flatMap((each) => each.items) ?? [];
  return (
    <Stack spacing={1}>
      {query.isLoading && <ResearchLoadingSkeleton label={`Loading ${label}`} />}
      {query.isError && (
        <ResearchErrorAlert
          error={parseResearchError(query.error)}
          title={`Could not load ${label}`}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.isSuccess && items.length === 0 && !query.hasNextPage && (
        <ResearchEmptyState title={empty} />
      )}
      {items.length > 0 && <List aria-label={label}>{items.map(row)}</List>}
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={{ minHeight: 48 }}
        >
          Show more {label}
        </Button>
      )}
    </Stack>
  );
}
