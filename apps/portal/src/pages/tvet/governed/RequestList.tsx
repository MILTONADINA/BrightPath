import { useState, type ReactNode } from 'react';
import { Button, Card, CardActions, CardContent, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { useAuth } from '@/contexts/AuthContext';
import { DECISION_FIELDS, decisionBody, loadRequests, type GovernedRequest } from './governed-api';

interface Props {
  path: string;
  organizationId: string;
  emptyText: string;
  describe: (row: GovernedRequest) => string;
  extraActions?: (row: GovernedRequest) => ReactNode;
}

/** Requests of one family; a second person publishes or rejects. */
export function RequestList({ path, organizationId, emptyText, describe, extraActions }: Props) {
  const { profile } = useAuth();
  const [review, setReview] = useState<{ id: string; decision: 'approve' | 'reject' } | null>(null);
  const key = ['tvet-governed', path, organizationId];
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
            </CardContent>
            <CardActions>
              {row.decision === null && row.author_id !== profile?.id && (
                <>
                  <Button onClick={() => setReview({ id: row.id, decision: 'approve' })}>Publish</Button>
                  <Button color="error" onClick={() => setReview({ id: row.id, decision: 'reject' })}>Reject</Button>
                </>
              )}
              {extraActions?.(row)}
            </CardActions>
          </Card>
        )}
      />
      {review && (
        <FieldsDialog
          title={review.decision === 'approve' ? 'Publish this request' : 'Reject this request'}
          submitLabel={review.decision === 'approve' ? 'Publish' : 'Reject'}
          invalidate={key} fields={DECISION_FIELDS} onClose={() => setReview(null)}
          onSubmit={(v, intentId) => backendApi.post(`${path}/${review.id}/review`, {
            ...decisionBody(v, intentId, organizationId), decision: review.decision,
          })}
        />
      )}
    </>
  );
}
