/**
 * Submission / review panel for one assessment (spec Screen Requirements,
 * `AssessmentDetail`): configured stages only, reviewer conflict declaration,
 * stale-base error, revision request, "pending, not published" chips and
 * self-approval blocked with its reason (FR-007, FR-008, FR-014).
 *
 * Staff only: no learner or guardian audience exists here, and this panel
 * never publishes. If the review queue cannot be read, no action is offered.
 */
import { useState } from 'react';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import { gradeScopeKey, useGradeScope } from '../lifecycle-publication/PublishedGradesTable.helpers';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchGradeReviewQueue,
  toGradeReviewError,
} from '@/lib/api/academic-publication/grade-reviews';
import { GradeVersionReviewRow } from './GradeVersionReviewRow';
import { ReviewErrorView } from './ReviewErrorView';
import { configuredStages } from './review-eligibility';

const PAGE_SIZE = 25;

export const STAFF_ONLY_NOTICE =
  'Staff only: no learner or guardian sees these grades through BrightPath in this release.';

export function GradeLifecycleReviewPanel({ assessmentId }: { assessmentId: string }) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const guardedLeave = useGuardedLeave();
  const cursor = cursors[cursors.length - 1];
  const scope = useGradeScope();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [...gradeScopeKey(scope), 'review-queue', assessmentId, cursor],
    refetchOnMount: 'always',
    queryFn: () => fetchGradeReviewQueue(assessmentId, cursor, PAGE_SIZE),
    enabled: assessmentId.length > 0,
  });
  const reload = () => { void query.refetch(); /* void: TanStack refetch does not reject by default */ };

  if (query.isLoading || query.isRefetching) {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <CircularProgress size={18} /> Loading grades awaiting review…
      </Box>
    );
  }

  if (query.error || query.isPaused || !query.data) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="review-queue-unavailable">
        <Box component="p" sx={{ m: 0 }}>
          Review is unavailable, so no moderation or approval action is offered.
        </Box>
        {query.error && (
          <ReviewErrorView error={toGradeReviewError(query.error)} onReload={reload} />
        )}
      </Box>
    );
  }

  const { policy, items, next_cursor } = query.data;
  const stages = configuredStages(policy);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="info" data-testid="staff-only-notice">{STAFF_ONLY_NOTICE}</Alert>
      {stages.length === 0 ? (
        <Alert severity="warning" data-testid="policy-not-signed">
          The school has no signed assessment policy, so no review stage is available.
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }} data-testid="configured-stages">
          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Review stages in policy version {policy?.version}:
          </Box>
          {stages.map((stage) => (
            <Chip
              key={stage}
              size="small"
              label={stage === 'MODERATION' ? 'Moderation' : 'Approval'}
              data-testid={`stage-${stage}`}
            />
          ))}
        </Box>
      )}
      {items.length === 0 ? (
        <Box component="p" sx={{ m: 0, color: 'text.secondary' }}>
          No grade versions for this assessment yet.
        </Box>
      ) : (
        <Box component="ul" sx={{ p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {items.map((item) => (
            <GradeVersionReviewRow
              key={item.version.id}
              item={item}
              policy={policy}
              onRecorded={() => { void client.invalidateQueries({ queryKey: gradeScopeKey(scope), type: 'all' }); }}
            />
          ))}
        </Box>
      )}
      {(cursors.length > 1 || next_cursor) && (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            disabled={cursors.length <= 1}
            onClick={() => void guardedLeave(async () => setCursors((c) => c.slice(0, -1)))}
          >
            Previous
          </Button>
          <Button
            size="small"
            disabled={!next_cursor}
            onClick={() => void guardedLeave(async () => setCursors((c) => (next_cursor ? [...c, next_cursor] : c)))}
          >
            Next
          </Button>
        </Box>
      )}
    </Box>
  );
}
