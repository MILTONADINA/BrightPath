/**
 * Evidence tab: evidence items with provenance (feature-16 FR-011), read from
 * GET /staff/employment-complaints/:id/evidence (keyset paged, 25 per page).
 * Shows kind, provenance reference, version and recorder time only; never
 * evidence content. A denial from the server renders the denied state.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { listCaseEvidence } from '../../employmentApi';
import { classifyEmploymentError } from '../../employmentErrors';
import { ErrorState, LoadingState, OfflineState } from '../PageStates';
import { RecordListTab } from './RecordListTab';
import { field, humanize } from './RecordListTab.helpers';
import { dateOf, type WorkspaceRecord } from './workspaceModel';

export function EvidenceTab({ caseId, online }: { caseId: string; online: boolean }) {
  const query = useInfiniteQuery({
    queryKey: ['employment', 'case', caseId, 'evidence'],
    queryFn: ({ pageParam }) => listCaseEvidence(caseId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore && last.nextCursor ? last.nextCursor : undefined),
    enabled: online,
    retry: false,
  });

  if (!online && !query.data) return <OfflineState />;
  if (query.isLoading) return <LoadingState label="Loading evidence" />;
  if (query.isError) {
    return <ErrorState kind={classifyEmploymentError(query.error).kind} onRetry={() => void query.refetch()} />;
  }
  const items = (query.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (r): r is WorkspaceRecord => typeof r.id === 'string',
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecordListTab
        section={{ visible: true, items }}
        label="Evidence"
        emptyTitle="No evidence recorded"
        emptyBody="Evidence items appear here with where they came from once an investigator records them."
        describe={(r) => ({
          title: humanize(field(r, 'evidence_kind') ?? field(r, 'kind')) || 'Evidence item',
          detail: [
            field(r, 'provenance_ref') ? `Source: ${field(r, 'provenance_ref')}` : null,
            typeof r.version === 'number' ? `Version ${r.version}` : null,
            dateOf(r, 'recorded_at', 'created_at'),
          ]
            .filter(Boolean)
            .join(' · '),
        })}
      />
      {query.hasNextPage && (
        <Box>
          <Button variant="outlined" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? 'Loading…' : 'Show more evidence'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
