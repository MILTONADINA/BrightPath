/** One family of governed requests: list, draft, and the second person's decision. */
import { useState, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { FieldsDialog, type Field, type FieldValues } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import {
  listRequests,
  sendRequest,
  sendReview,
  type GovernedRequest,
  type Operations,
} from './api';

export interface RequestKind {
  label: string;
  fields: readonly Field[];
  /** The request body without intent and school. */
  body: (values: FieldValues) => object;
}

interface Props {
  operations: Operations;
  schoolId: string;
  personId: string;
  kinds: readonly RequestKind[];
  children?: ReactNode;
}

const DECISION_FIELDS: readonly Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence_ref', label: 'Evidence reference' },
];

/** Every stored value, cleared and zero values included. */
function Summary({ request }: { request: GovernedRequest }) {
  return (
    <Box>
      {Object.entries(request.payload).map(([name, value]) => (
        <Typography key={name} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {name}: {typeof value === 'object' ? JSON.stringify(value) : String(value)}
        </Typography>
      ))}
    </Box>
  );
}

export function RequestSection({ operations, schoolId, personId, kinds, children }: Props) {
  const [own, setOwn] = useState(false);
  const [draft, setDraft] = useState<RequestKind | null>(null);
  const [review, setReview] = useState<{ request: GovernedRequest; decision: string } | null>(null);
  const queryKey = ['tvet-governed', operations.list.path, schoolId];
  const pages = useInfiniteQuery({
    queryKey: [...queryKey, own],
    queryFn: ({ pageParam }) => listRequests(operations, schoolId, own, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  const requests = pages.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {kinds.map((kind) => (
          <Button
            key={kind.label}
            variant="contained"
            sx={{ minHeight: 48 }}
            onClick={() => setDraft(kind)}
          >
            {kind.label}
          </Button>
        ))}
        <FormControlLabel
          label="Only my drafts"
          control={<Switch checked={own} onChange={(_, checked) => setOwn(checked)} />}
        />
      </Stack>
      {children}
      {pages.isPending && <CircularProgress aria-label="Loading" />}
      {pages.isError && (
        <Box>
          <Alert severity="error" role="alert">
            Could not load. Try again.
          </Alert>
          <RefusalNotice error={pages.error} />
          <Button sx={{ minHeight: 48 }} onClick={() => void pages.refetch()}>
            Try again
          </Button>
        </Box>
      )}
      {pages.isSuccess && requests.length === 0 && <Typography>No requests yet.</Typography>}
      {requests.map((request) => (
        <Card key={request.id} variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" component="h2">
              {request.decision === null
                ? 'Waiting for a second person'
                : request.decision === 'approve'
                  ? 'Approved'
                  : 'Rejected'}
            </Typography>
            <Typography variant="body2">Request {request.id}</Typography>
            <Summary request={request} />
          </CardContent>
          {request.decision === null && request.author_id !== personId && (
            <CardActions>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => setReview({ request, decision: 'approve' })}
              >
                Approve
              </Button>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => setReview({ request, decision: 'reject' })}
              >
                Reject
              </Button>
            </CardActions>
          )}
        </Card>
      ))}
      {pages.hasNextPage && (
        <Button sx={{ minHeight: 48 }} onClick={() => void pages.fetchNextPage()}>
          Load more
        </Button>
      )}
      {draft && (
        <FieldsDialog
          title={draft.label}
          submitLabel="Send for approval"
          fields={draft.fields}
          invalidate={queryKey}
          onClose={() => setDraft(null)}
          onSubmit={(values, intentId) =>
            sendRequest(operations, intentId, { organization_id: schoolId, ...draft.body(values) })
          }
        />
      )}
      {review && (
        <FieldsDialog
          title={review.decision === 'approve' ? 'Approve request' : 'Reject request'}
          submitLabel={review.decision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
          summary={<Summary request={review.request} />}
          fields={DECISION_FIELDS}
          invalidate={queryKey}
          onClose={() => setReview(null)}
          onSubmit={(values, intentId) =>
            sendReview(operations, review.request.id, intentId, {
              organization_id: schoolId,
              decision: review.decision,
              reason: values.reason,
              evidence_ref: values.evidence_ref,
            })
          }
        />
      )}
    </Stack>
  );
}
