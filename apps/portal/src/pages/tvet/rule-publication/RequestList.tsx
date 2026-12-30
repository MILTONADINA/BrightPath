/** Requests of one family with the named approver's decision. */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import {
  listRequests,
  reviewRequest,
  type GovernedRequest,
  type RequestFamily,
} from '@/lib/api/tvet/rule-publication';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';
import { formField, type Form } from './fields';
import { InvalidationFollowUp } from './InvalidationFollowUp';

interface Props {
  family: RequestFamily;
  organizationId: string;
}

function RequestCard({ family, organizationId, request }: Props & { request: GovernedRequest }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Form>({});
  const [open, setOpen] = useState(false);
  const { intentId, renew } = useIntentId(JSON.stringify([request.id, form]));
  const review = useMutation({
    mutationFn: (decision: 'approve' | 'reject') =>
      reviewRequest(family, request.id, {
        intent_id: intentId,
        organization_id: organizationId,
        reason: form.reason ?? '',
        evidence_ref: form.evidence_ref ?? '',
        decision,
      }),
    onSuccess: async () => {
      renew();
      await client.invalidateQueries({ queryKey: ['tvet-rule-publication'] });
    },
  });
  const ready = Boolean(form.reason?.trim() && form.evidence_ref?.trim());

  return (
    <Card variant="outlined">
      <CardContent sx={{ display: 'grid', gap: 1 }}>
        {Object.entries(request.payload)
          .filter(([key]) => !/id$/i.test(key))
          .map(([key, value]) => (
            <Typography key={key} variant="body2" sx={{ wordBreak: 'break-word' }}>
              {`${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`}
            </Typography>
          ))}
        <Typography variant="subtitle2">{`Status: ${request.decision ?? 'awaiting review'}`}</Typography>
        {request.decision === null && (
          <Box sx={{ display: 'grid', gap: 1 }}>
            {formField(form, setForm, 'reason', 'Review reason')}
            {formField(form, setForm, 'evidence_ref', 'Review evidence reference')}
            <WriteFailure error={review.error} />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                disabled={!ready || review.isPending}
                onClick={() => review.mutate('approve')}
                sx={{ minHeight: 48 }}
              >
                Approve
              </Button>
              <Button
                variant="outlined"
                disabled={!ready || review.isPending}
                onClick={() => review.mutate('reject')}
                sx={{ minHeight: 48 }}
              >
                Reject
              </Button>
            </Box>
          </Box>
        )}
        {family === 'outcome-invalidation-requests' && request.decision === 'approve' && (
          <>
            <Button onClick={() => setOpen((value) => !value)} aria-expanded={open} sx={{ minHeight: 48 }}>
              Follow-up review
            </Button>
            {open && <InvalidationFollowUp id={request.id} organizationId={organizationId} />}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function RequestList({ family, organizationId }: Props) {
  const requests = useInfiniteQuery({
    queryKey: ['tvet-rule-publication', 'requests', family, organizationId],
    queryFn: ({ pageParam }) => listRequests(family, organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });

  if (requests.isError) return <ReadFailure error={requests.error} onRetry={() => void requests.refetch()} />;
  if (requests.isPending) return <Typography role="status">Loading requests</Typography>;
  const items = requests.data.pages.flatMap((page) => page.data);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {items.length === 0 && <Typography>No requests yet.</Typography>}
      {items.map((request) => (
        <RequestCard key={request.id} family={family} organizationId={organizationId} request={request} />
      ))}
      {requests.hasNextPage && (
        <Button onClick={() => void requests.fetchNextPage()} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
