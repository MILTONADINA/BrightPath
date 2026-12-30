// Feature 45 grant-bound alumni directory search (FR-001..FR-004,
// US-45.1..US-45.3). Replaces the legacy free-text alumni search box over
// GET /alumni (which matched current_email; FR-002).
//
// States (Screen Requirements): loading, empty, error (distinct from empty),
// denied (capability absent or release disabled: no data at all), offline
// (connected-only, nothing cached), stale and indeterminate.
//
// - Filter inputs exist only for fields the server says the caller may use
//   (allowedFiltersFromServer); with no signal there are none.
// - Cards show only fields the server returned.
// - The count line shows the server's disclosure-policy count, or
//   "Results are limited by privacy settings" when suppressed. A suppressed
//   result and a true no-match look identical here, as they do on the wire.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import type { AlumniDirectoryFilters } from '@/lib/api/alumni-directory';
import { useFocusReturn } from '../mentorship/mentorship-ui.helpers';
import { AlumniDirectoryProfileDialog } from './AlumniDirectoryProfileDialog';
import { DirectoryFilterChips } from './DirectoryFilterChips';
import { DIRECTORY_ERROR_TEXT } from './directory-errors';
import {
  DirectoryCountLine,
  DirectoryErrorNotice,
  DirectoryNotice,
  DirectoryPrivacyNote,
  DirectoryResultCard,
} from './directory-ui';
import { allowedFiltersFromServer, DIRECTORY_TARGET_SX, DIRECTORY_TEXT, pruneFilters } from './directory-ui.helpers';
import { useDirectorySearch, type DirectoryView } from './useDirectorySearch';

export interface AlumniDirectorySearchProps {
  /** Rendered inside another page's tab: use a level-2 heading. */
  embedded?: boolean;
}

function ResultsBody({
  view,
  onRetry,
  onRefresh,
  onLoadMore,
  onOpen,
}: {
  view: DirectoryView;
  onRetry: () => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onOpen: (profileId: string) => void;
}) {
  switch (view.status) {
    case 'idle':
    case 'loading':
      return (
        <Box role="status" data-testid="directory-loading" sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 4 }}>
          <CircularProgress size={24} aria-hidden />
          <Typography variant="body2">{DIRECTORY_TEXT.loading}</Typography>
        </Box>
      );
    case 'offline':
      return <DirectoryNotice testId="directory-offline" severity="info" text={DIRECTORY_TEXT.offline} />;
    case 'stale':
      return (
        <DirectoryNotice
          testId="directory-stale"
          severity="warning"
          text={DIRECTORY_TEXT.stale}
          action={{ label: 'Refresh', onClick: onRefresh }}
        />
      );
    case 'indeterminate':
      return (
        <DirectoryNotice
          testId="directory-indeterminate"
          severity="warning"
          text={DIRECTORY_ERROR_TEXT.indeterminate}
          action={{ label: 'Try again', onClick: onRetry }}
        />
      );
    case 'error':
      return <DirectoryErrorNotice error={view.error} onRetry={onRetry} />;
    case 'denied':
      return null;
    case 'empty':
      return (
        <Stack spacing={1} data-testid="directory-empty">
          <DirectoryCountLine count={null} />
          <Typography variant="body1">{DIRECTORY_TEXT.empty}</Typography>
        </Stack>
      );
    case 'results':
      return (
        <Stack spacing={2}>
          <DirectoryCountLine count={view.count} />
          <Box
            component="ul"
            aria-label="Alumni directory results"
            sx={{ m: 0, p: 0, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}
          >
            {view.rows.map((entry) => (
              <DirectoryResultCard key={entry.profileId} entry={entry} onOpen={onOpen} />
            ))}
          </Box>
          {view.moreError && <DirectoryErrorNotice error={view.moreError} onRetry={onLoadMore} />}
          {view.nextCursor && (
            <Box>
              <Button variant="outlined" onClick={onLoadMore} disabled={view.loadingMore} sx={DIRECTORY_TARGET_SX}>
                {view.loadingMore ? 'Loading more results' : 'Show more results'}
              </Button>
            </Box>
          )}
        </Stack>
      );
    default:
      return null;
  }
}

export function AlumniDirectorySearch({ embedded = false }: AlumniDirectorySearchProps) {
  const { view, online, run, refresh, loadMore } = useDirectorySearch();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const { remember, restore } = useFocusReturn(headingRef);
  const [denied, setDenied] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AlumniDirectoryFilters>({});
  // Deny by default: the server declares no allowed-filter signal yet.
  const [allowed] = useState(allowedFiltersFromServer);

  useEffect(() => {
    run({});
  }, [run]);

  useEffect(() => {
    if (view.status === 'denied') setDenied(true);
  }, [view.status]);

  const apply = useCallback(() => run(pruneFilters(draft, allowed)), [run, draft, allowed]);

  const open = useCallback(
    (profileId: string) => {
      remember();
      setOpenId(profileId);
    },
    [remember],
  );

  const close = useCallback(() => {
    setOpenId(null);
    restore();
  }, [restore]);

  // A denial from the lookup removes the whole directory, dialog included;
  // focus falls back to the heading because the opening card is gone.
  const onDenied = useCallback(() => {
    setDenied(true);
    setOpenId(null);
    restore();
  }, [restore]);

  const heading = (
    <Typography
      variant={embedded ? 'h5' : 'h4'}
      component={embedded ? 'h2' : 'h1'}
      ref={headingRef}
      tabIndex={-1}
      sx={{ outline: 'none' }}
    >
      Alumni directory
    </Typography>
  );

  if (denied) {
    return (
      <Stack spacing={2} data-testid="alumni-directory-search">
        {heading}
        <DirectoryNotice testId="directory-denied" severity="info" text={DIRECTORY_TEXT.denied} />
      </Stack>
    );
  }

  const busy = !online || view.status === 'loading' || view.status === 'idle';

  return (
    <Stack spacing={3} data-testid="alumni-directory-search">
      {heading}
      <DirectoryPrivacyNote />
      <DirectoryFilterChips
        allowed={allowed}
        draft={draft}
        onDraftChange={setDraft}
        onApply={apply}
        disabled={busy}
      />
      <ResultsBody view={view} onRetry={refresh} onRefresh={refresh} onLoadMore={loadMore} onOpen={open} />
      <AlumniDirectoryProfileDialog profileId={openId} onClose={close} onDenied={onDenied} />
    </Stack>
  );
}

export default function AlumniDirectorySearchPage() {
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <AlumniDirectorySearch />
    </Box>
  );
}
