/**
 * Retained override history of one course (feature 67, FR-014, US-67.6), read
 * from GET /lms/courses/:id/overrides (keyset-paged, at most 100 per page).
 * The server appends records and never edits them; a correction that replaces
 * an earlier one says so, and the earlier record stays listed. Mount this only
 * when the server grants `lms.unlocking.override`; the query is disabled
 * otherwise. Learner and actor identities are not shown here; the recorded
 * reason is shown as plain text to the staff the server returns it to.
 */

import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useLmsOverrideHistory } from '@/hooks/queries/useLmsUnlocking';
import type { LmsUnlockOverrideRecord } from '@/lib/api/lms/unlocking';
import { describeLmsFailure } from '../topics/lmsDiscussionErrors';
import { moduleLabelFor } from './UnlockStateList.helpers';

export interface OverrideHistoryProps {
  courseId: string;
  organizationId: string;
  moduleLabels?: Readonly<Record<string, string>>;
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function describeRecord(record: LmsUnlockOverrideRecord, label: string): string {
  const what = record.kind === 'completion' ? 'Completion evidence' : 'Prerequisite graph';
  return `${what} for ${label} corrected to version ${record.corrected_version}`;
}

export function OverrideHistory({ courseId, organizationId, moduleLabels }: OverrideHistoryProps) {
  const history = useLmsOverrideHistory(courseId, organizationId, true);
  const headingId = `lms-override-history-${courseId}`;
  const records = history.data?.pages.flatMap((p) => p.items) ?? [];

  let body: ReactNode;
  if (history.isLoading) {
    body = <Skeleton variant="rectangular" height={40} aria-label="Loading override history" />;
  } else if (history.isError) {
    const failure = describeLmsFailure(history.error);
    body = (
      <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'}>
        {failure.kind === 'unavailable' ? 'Override history is not available.' : failure.message}
      </Alert>
    );
  } else if (records.length === 0) {
    body = <Typography variant="body2">No overrides have been recorded for this course.</Typography>;
  } else {
    body = (
      <Box component="ol" sx={{ m: 0, pl: 3, display: 'grid', gap: 1 }}>
        {records.map((r) => (
          <li key={r.id}>
            <Typography variant="body2">
              {describeRecord(r, moduleLabelFor(moduleLabels, r.module_id))}
              {when(r.created_at) ? ` on ${when(r.created_at)}` : ''}.
              {r.supersedes_id ? ` Replaces an earlier override (${r.supersedes_id.slice(0, 8)}), which is kept.` : ''}
            </Typography>
            {r.reason && (
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                Reason: {r.reason}
              </Typography>
            )}
          </li>
        ))}
      </Box>
    );
  }

  return (
    <Box component="section" aria-labelledby={headingId} sx={{ display: 'grid', gap: 1 }}>
      <Typography id={headingId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Override history
      </Typography>
      {body}
      {history.hasNextPage && (
        <Box>
          <Button size="small" onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage}>
            {history.isFetchingNextPage ? 'Loading…' : 'Load earlier overrides'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default OverrideHistory;
