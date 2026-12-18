/**
 * Integration change review panel, for holders of `ict.integration.review`
 * only (presentation; the server enforces reviewer <> proposer). The review
 * binds the exact provider account and environment the reviewer saw; a stale
 * binding is refused by the server and shown as the refusal reason.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useIctIntegrationChanges, useReviewIctIntegrationChange } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ICT_LIMITS, type IctIntegrationChange } from './ict-types';
import { ICT_INTEGRATION_STATE_LABEL, labelOf, shortRef } from './ict-format';
import { useIctIntent } from './ict-intent';
import { classifyIctWriteError, isIctIndeterminate, type IctErrorInfo } from './ict-errors';
import { IctErrorAlert, IctLoadMore, IctQueryState } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';

function ReviewRow({ change }: { change: IctIntegrationChange }) {
  const { profile } = useAuth();
  const online = useOnlineStatus();
  const review = useReviewIctIntegrationChange();
  const intent = useIctIntent();
  const [evidence, setEvidence] = useState('');
  const [failure, setFailure] = useState<IctErrorInfo | null>(null);
  const [pendingDecision, setPendingDecision] = useState<'approve' | 'reject' | null>(null);
  const ownProposal = !!profile?.id && change.proposed_by === profile.id;
  const reviewable = change.state === 'proposed' && !change.reviewed_by && !ownProposal;
  const evidenceError = evidence.trim() && !ICT_LIMITS.opaqueRefPattern.test(evidence.trim())
    ? 'Use up to 128 letters, digits, dots, colons, dashes or underscores. Never a password, key or link.'
    : undefined;

  const decide = (decision: 'approve' | 'reject') => {
    if (!online || !evidence.trim() || evidenceError) return;
    const intentId = intent.get();
    setFailure(null);
    setPendingDecision(decision);
    review.mutate(
      {
        intentId,
        changeId: change.id,
        input: {
          version: change.version,
          decision,
          reviewer_evidence_ref: evidence.trim(),
          provider_account_ref: change.provider_account_ref,
          environment: change.environment,
        },
      },
      {
        onSuccess: () => { intent.reset(); setEvidence(''); },
        onError: (error) => {
          const info = classifyIctWriteError(error);
          if (!isIctIndeterminate(info.kind)) intent.reset();
          setFailure(info);
        },
      },
    );
  };

  const locked = failure !== null && isIctIndeterminate(failure.kind);
  return (
    <ListItem sx={{ display: 'block', border: 1, borderColor: 'divider', borderRadius: 1, mb: 1 }}>
      <Typography component="p" sx={{ fontWeight: 600 }}>Change {shortRef(change.id)}</Typography>
      <Typography component="p" variant="body2">Provider account: {change.provider_account_ref}</Typography>
      <Typography component="p" variant="body2">Environment: {change.environment}</Typography>
      <Typography component="p" variant="body2">Configuration reference: {change.configuration_ref}</Typography>
      <Typography component="p" variant="body2">State: {labelOf(ICT_INTEGRATION_STATE_LABEL, change.state)}</Typography>
      {change.reviewed_by && (
        <Typography component="p" variant="body2">
          Reviewed by {shortRef(change.reviewed_by)} for account {change.reviewed_provider_account_ref ?? 'not recorded'} in
          environment {change.reviewed_environment ?? 'not recorded'}.
        </Typography>
      )}
      {ownProposal && change.state === 'proposed' && (
        <Typography component="p" variant="body2" sx={{ color: 'text.secondary' }}>
          You proposed this change, so someone else must review it.
        </Typography>
      )}
      {reviewable && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
          <TextField label="Reviewer evidence reference" required value={evidence} disabled={locked}
            onChange={(e) => setEvidence(e.target.value)}
            error={!!evidenceError || !!failure?.fieldErrors.reviewer_evidence_ref}
            helperText={evidenceError ?? failure?.fieldErrors.reviewer_evidence_ref ?? 'A reference to the evidence you checked. Never a password or key.'} />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="contained" sx={ICT_TARGET_SX} onClick={() => decide('approve')}
              disabled={review.isPending || !online || !evidence.trim() || locked}>Approve</Button>
            <Button variant="outlined" sx={ICT_TARGET_SX} onClick={() => decide('reject')}
              disabled={review.isPending || !online || !evidence.trim() || locked}>Reject</Button>
          </Box>
          {failure && (
            <IctErrorAlert info={failure} retryLabel="Retry same request"
              onRetry={locked && pendingDecision ? () => decide(pendingDecision) : undefined} />
          )}
        </Box>
      )}
    </ListItem>
  );
}

export function IntegrationReviewPanel() {
  const query = useIctIntegrationChanges(true);
  return (
    <Box component="section" aria-labelledby="ict-review-heading">
      <Typography id="ict-review-heading" component="h3" variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        Review proposed changes
      </Typography>
      <IctQueryState query={query} label="proposed changes" isEmpty={query.rows.length === 0}
        emptyTitle="No proposed changes">
        <List aria-label="Proposed integration changes" disablePadding>
          {query.rows.map((c) => <ReviewRow key={c.id} change={c} />)}
        </List>
        <IctLoadMore hasNextPage={query.hasNextPage} isFetchingNextPage={query.isFetchingNextPage}
          fetchNextPage={query.fetchNextPage} label="proposed changes" />
      </IctQueryState>
    </Box>
  );
}
