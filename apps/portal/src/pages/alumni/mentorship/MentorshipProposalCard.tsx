// One review-queue item: explainable factors (no score or ranking) and the
// age-of-proposal badge. Participant identities are not shown in the queue.

import { Button, Card, CardActions, CardContent, Stack, Typography } from '@mui/material';
import type { MentorshipProposal } from '@/lib/api/alumni-mentorship';
import { FactorList, ProposalAgeBadge, TARGET_SX, formatDate } from './mentorship-ui';

interface Props {
  proposal: MentorshipProposal;
  now: Date;
  disabled: boolean;
  onReview: (proposal: MentorshipProposal) => void;
}

export function proposalRef(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

export default function MentorshipProposalCard({ proposal, now, disabled, onReview }: Props) {
  const ref = proposalRef(proposal.id);
  const headingId = `mentorship-proposal-${proposal.id}`;
  return (
    <Card component="article" variant="outlined" aria-labelledby={headingId}>
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 1 }}
        >
          <Typography id={headingId} component="h2" variant="h6">
            Proposal {ref}
          </Typography>
          <ProposalAgeBadge createdAt={proposal.created_at} now={now} />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Proposed on {formatDate(proposal.created_at)}. Awaiting human review.
        </Typography>
        <Typography variant="subtitle2" component="h3">
          Why this pair was proposed
        </Typography>
        <FactorList factors={proposal.factors} />
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}>
        <Button
          variant="contained"
          sx={TARGET_SX}
          disabled={disabled}
          onClick={() => onReview(proposal)}
          aria-label={`Review proposal ${ref}`}
        >
          Review
        </Button>
      </CardActions>
    </Card>
  );
}
