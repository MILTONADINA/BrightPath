import { useState } from 'react';
import { Button, Card, CardActions, CardContent, Typography } from '@mui/material';
import { idempotentPost } from '@/lib/api/comm-safety';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { useAuth } from '@/contexts/AuthContext';
import { DECISION_FIELDS, decisionBody, loadRequests, type GovernedRequest } from './governed-api';

interface Props {
  path: string;
  organizationId: string;
  emptyText: string;
  describe: (row: GovernedRequest) => string;
  mayReview: boolean;
  /** Whether this pending row may be published, given every row of the list. */
  publishable: (row: GovernedRequest, all: GovernedRequest[]) => boolean;
}

/** Requests of one family; a second person publishes or rejects. */
export function RequestList({ path, organizationId, emptyText, describe, mayReview, publishable }: Props) {
  const { profile } = useAuth();
  const [review, setReview] = useState<{ id: string; decision: 'approve' | 'reject' } | null>(null);
  const key = ['tvet-governed', path, organizationId, profile?.id, mayReview];
  return (
    <>
      <GovernedPager
        queryKey={key}
        load={(cursor) => loadRequests(path, organizationId, cursor, !mayReview)}
        emptyText={emptyText}
        render={(row, all, complete) => (
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1">
                {row.decision === null ? 'Waiting for review' : row.decision === 'approve' ? 'Published' : 'Rejected'}
              </Typography>
              <Typography variant="body2">{describe(row)}</Typography>
            </CardContent>
            <CardActions>
              {mayReview && profile && row.decision === null && row.author_id !== profile.id && (
                <>
                  {complete && publishable(row, all) && (
                    <Button onClick={() => setReview({ id: row.id, decision: 'approve' })}>Publish</Button>
                  )}
                  <Button color="error" onClick={() => setReview({ id: row.id, decision: 'reject' })}>Reject</Button>
                </>
              )}
            </CardActions>
          </Card>
        )}
      />
      {review && (
        <FieldsDialog
          title={review.decision === 'approve' ? 'Publish this request' : 'Reject this request'}
          submitLabel={review.decision === 'approve' ? 'Publish' : 'Reject'}
          invalidate={key} fields={DECISION_FIELDS} onClose={() => setReview(null)}
          onSubmit={(v, intentId) => idempotentPost(`${path}/${review.id}/review`, {
            ...decisionBody(v, intentId, organizationId), decision: review.decision,
          })}
        />
      )}
    </>
  );
}
