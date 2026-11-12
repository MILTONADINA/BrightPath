/**
 * FR-006 Loss and damage view (features/feature-23-library.md, Screen
 * Requirements): record, review and correction history with the empty, pending
 * review and corrected states, plus loading, partial, error with request id,
 * offline, stale, denied, conflict and success.
 *
 * No automatic "lost" label: a copy is lost or damaged only when someone records
 * it here (BP-LIBRARY-LOSS-001). Being past due never marks a copy as lost.
 *
 * Earlier records come from GET /library/losses with every appended version;
 * the session history confirms what was done on this screen.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryCopies } from '@/hooks/useLibraryCopiesLicences';
import type { LibraryLossFact } from '@/lib/api/library/losses';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { LossRecordPanel } from '@/components/library/LossRecordPanel';
import { LossReviewPanel, type LossSelection } from '@/components/library/LossReviewPanel';
import { LossHistoryList } from '@/components/library/LossHistoryList';
import { LibraryListSection } from '@/components/library/LibraryListSection';
import { useLibraryLossRecords } from '@/hooks/useLibraryReads';
import { lossRecordFacts } from '@/lib/api/library/reads';
import {
  LibraryDeniedAlert,
  LibraryLoadError,
  LibraryLoadingRows,
  LibraryNote,
  LibraryOfflineBanner,
  LibraryOutcome,
  LibraryStaleNotice,
} from '@/components/library/LibraryViewStates';

function successTitle(fact: LibraryLossFact): string {
  if (fact.event === 'reviewed') return 'Review saved';
  if (fact.event === 'corrected') return 'Correction saved';
  return 'Recorded';
}

export default function LibraryLossDamage() {
  const online = useOnlineStatus();
  const copies = useLibraryCopies();
  const records = useLibraryLossRecords();
  const [facts, setFacts] = useState<LibraryLossFact[]>([]);
  const [selection, setSelection] = useState<LossSelection | null>(null);
  const [last, setLast] = useState<LibraryLossFact | null>(null);
  const rows = copies.data?.pages.flatMap((page) => page.rows) ?? [];
  const recordable = rows.filter((c) => c.status === 'available');
  const failure = copies.error ? classifyLibraryError(copies.error, online) : null;
  const denied = failure?.kind === 'denied';
  const addFact = (fact: LibraryLossFact) => {
    setFacts((list) => [fact, ...list]);
    setLast(fact);
  };

  return (
    <Box component="section" aria-labelledby="library-loss-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="library-loss-heading" component="h1" variant="h5">
        Loss and damage
      </Typography>
      {!online && <LibraryOfflineBanner />}
      <LibraryNote>
        A copy is only marked lost or damaged when someone records it here. Being past due never
        marks a copy as lost.
      </LibraryNote>

      {copies.isPending && !failure && <LibraryLoadingRows label="Loading copies" />}
      {denied && <LibraryDeniedAlert />}
      {failure && !denied && !copies.data && (
        <LibraryLoadError title="The copies could not be loaded" requestId={failure.requestId} onRetry={() => void copies.refetch()} />
      )}
      {failure && !denied && copies.data && <LibraryStaleNotice onReload={() => void copies.refetch()} />}

      {last && (
        <LibraryOutcome tone="success" title={successTitle(last)}>
          {`Loss reference: ${last.loss_id}`}
        </LibraryOutcome>
      )}

      {!denied && (
        <>
          {copies.data && (
            <>
              {copies.hasNextPage && (
                <LibraryNote>{`Showing the first ${rows.length} copies. Open the copies list to load others.`}</LibraryNote>
              )}
              <LossRecordPanel copies={recordable} onFact={addFact} />
              <Divider />
            </>
          )}
          <LossReviewPanel selection={selection} onFact={addFact} />
          <Divider />
          <Box component="section" aria-labelledby="loss-history-heading" sx={{ display: 'grid', gap: 1.5 }}>
            <Typography id="loss-history-heading" component="h2" variant="h6">
              History
            </Typography>
            <LossHistoryList facts={facts} onSelect={setSelection} />
          </Box>
          <Box component="section" aria-labelledby="loss-records-heading" sx={{ display: 'grid', gap: 1.5 }}>
            <Typography id="loss-records-heading" component="h2" variant="h6">
              Earlier records
            </Typography>
            <LibraryListSection
              query={records}
              copy={{
                loading: 'Loading loss and damage records',
                errorTitle: 'The loss and damage records could not be loaded',
                empty: 'No loss or damage has been recorded',
                loadMore: 'Load more records',
                loadingMore: 'Loading more records',
                partial: (shown, total) => `Showing ${shown} of ${total} records.`,
              }}
            >
              {(rows) => (
                <LossHistoryList facts={rows.flatMap(lossRecordFacts)} onSelect={setSelection} label="Earlier loss and damage records" />
              )}
            </LibraryListSection>
          </Box>
        </>
      )}
    </Box>
  );
}
