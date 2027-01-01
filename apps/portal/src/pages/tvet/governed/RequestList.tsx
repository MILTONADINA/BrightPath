import { useRef, useState } from 'react';
import { Button, Card, CardActions, CardContent, Typography } from '@mui/material';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { useAuth } from '@/contexts/AuthContext';
import { loadRequests, type GovernedRequest } from './governed-api';
import { ReviewDialog } from './ReviewDialog';

interface Props {
  path: string;
  organizationId: string;
  emptyText: string;
  describe: (row: GovernedRequest) => string;
  /** Whether every name this draft cites is in the lists. */
  publishable: (row: GovernedRequest) => boolean;
}

/** Requests of one family; a second person publishes or rejects. */
export function RequestList({ path, organizationId, emptyText, describe, publishable }: Props) {
  const { profile } = useAuth();
  const [review, setReview] = useState<{ row: GovernedRequest; decision: 'approve' | 'reject' } | null>(null);
  // One intent per content of one draft and decision, also after a closed form.
  const intents = useRef(new Map<string, Map<string, string>>());
  const key = ['tvet-governed', organizationId, path, profile?.id];
  const intentsOf = (id: string) => {
    const kept = intents.current.get(id) ?? new Map<string, string>();
    intents.current.set(id, kept);
    return kept;
  };
  return (
    <>
      <GovernedPager
        queryKey={key}
        load={(cursor) => loadRequests(path, organizationId, cursor)}
        emptyText={emptyText}
        render={(row) => (
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1">
                {row.decision === null ? 'Waiting for review' : row.decision === 'approve' ? 'Published' : 'Rejected'}
              </Typography>
              <Typography variant="body2">{describe(row)}</Typography>
              <Typography variant="caption" color="text.secondary">
                {`Draft ${row.version}, ${new Date(row.drafted_at).toLocaleString()}${row.newest ? '' : ', replaced by a later draft'}`}
              </Typography>
            </CardContent>
            <CardActions>
              {row.may_review && profile && row.decision === null && row.author_id !== profile.id && (
                <>
                  {row.newest && publishable(row) && (
                    <Button onClick={() => setReview({ row, decision: 'approve' })}>Publish</Button>
                  )}
                  <Button color="error" onClick={() => setReview({ row, decision: 'reject' })}>Reject</Button>
                </>
              )}
            </CardActions>
          </Card>
        )}
      />
      {review && (
        <ReviewDialog
          path={path} organizationId={organizationId} row={review.row} decision={review.decision}
          invalidate={['tvet-governed', organizationId]}
          intents={intentsOf(`${review.row.id}:${review.decision}`)}
          onClose={() => setReview(null)}
        />
      )}
    </>
  );
}
