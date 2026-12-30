/** Feature 01 PPS-2/PPS-4: only a second holder is offered the signature. */
import type { UseQueryResult } from '@tanstack/react-query';
import { Alert, Button, Typography } from '@mui/material';
import {
  policyFailureCode,
  type PendingPublicationPolicy, type PublicationPolicy,
} from '@/lib/api/academic-publication/policy';

const NOT_IN_RELEASE = new Set([
  'RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export function PendingPolicyDraft({ query, disabled, onReview }: {
  query: UseQueryResult<PendingPublicationPolicy>;
  disabled: boolean;
  onReview: (draft: PublicationPolicy) => void;
}) {
  if (query.isPending) return <Typography role="status">Loading the draft awaiting signature…</Typography>;
  if (query.isError) {
    if (NOT_IN_RELEASE.has(policyFailureCode(query.error) ?? '')) {
      return <Alert severity="info">This is not available in your school&apos;s release.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>Retry</Button>}>
        Could not load. Try again.
      </Alert>
    );
  }
  const draft = query.data?.draft;
  if (!draft) return null;
  if (draft.drafted_by_you) {
    return <Alert severity="info">You drafted version {draft.version}. A second holder at this school must sign it.</Alert>;
  }
  if (draft.drafted_by === null) {
    return <Alert severity="warning">Draft version {draft.version} has no recorded drafter. It must be drafted again.</Alert>;
  }
  return (
    <Button variant="contained" sx={{ minHeight: 48 }} disabled={disabled} onClick={() => onReview(draft)}>
      Review and sign draft version {draft.version}
    </Button>
  );
}
