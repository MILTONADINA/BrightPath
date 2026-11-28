/**
 * FR-006: one cursor-paged list with every read state the spec names: loading
 * (skeleton), denied, error with request id, stale (an earlier page is shown
 * while a reload failed), empty, partial (more pages exist) and offline paging.
 */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyLibraryError,
  type LibraryPage,
} from '@/lib/api/library/library-request';
import {
  LibraryDeniedAlert,
  LibraryLoadError,
  LibraryLoadingRows,
  LibraryNote,
  LibraryStaleNotice,
} from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export interface LibraryListQuery<T> {
  isPending: boolean;
  error: unknown;
  data?: { pages: Array<LibraryPage<T>> };
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  refetch: () => Promise<unknown>;
}

export interface LibraryListCopy {
  loading: string;
  errorTitle: string;
  empty: string;
  loadMore: string;
  loadingMore: string;
  partial: (shown: number, total: number) => string;
}

export function LibraryListSection<T>(props: {
  query: LibraryListQuery<T>;
  copy: LibraryListCopy;
  children: (rows: T[]) => ReactNode;
}) {
  const online = useOnlineStatus();
  const { query, copy } = props;
  const pages = query.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.rows);
  const total = pages.length > 0 ? pages[pages.length - 1].total : 0;
  const failure = query.error ? classifyLibraryError(query.error, online) : null;
  const hasData = query.data !== undefined;

  if (query.isPending && !failure) return <LibraryLoadingRows label={copy.loading} />;
  if (failure?.kind === 'denied') return <LibraryDeniedAlert />;
  if (failure && !hasData) {
    return (
      <LibraryLoadError
        title={copy.errorTitle}
        requestId={failure.requestId}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {failure && <LibraryStaleNotice onReload={() => void query.refetch()} />}
      {rows.length === 0 ? (
        <Typography role="status">{copy.empty}</Typography>
      ) : (
        props.children(rows)
      )}
      {query.hasNextPage && (
        <>
          <LibraryNote>{copy.partial(rows.length, total)}</LibraryNote>
          <Button
            variant="outlined"
            sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }}
            disabled={query.isFetchingNextPage || !online}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? copy.loadingMore : copy.loadMore}
          </Button>
        </>
      )}
    </Box>
  );
}
