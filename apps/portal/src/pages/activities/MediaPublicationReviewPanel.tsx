/**
 * Media publication review (US-03.6, BP-ACTIVITY-MEDIA-PUBLISH-001). A
 * separate review screen for one specific media object of one learner. It
 * shows the consent state, audience and scan state read when the screen
 * opens; enrolment or a result never stands in for consent (FR-006), so the
 * publish control needs current consent and a passed scan in the facts read
 * here, and the server re-checks all three at commit. Blocking errors:
 * CONSENT_REVOKED ("consent changed since review"), AUDIENCE_WIDENED,
 * SCAN_UNUSABLE; in each case the private copy is kept. Withdrawal requires a
 * reason. No image is fetched or rendered by this screen (feature 03 NFR:
 * no image is fetched by a page whose publication state is not PUBLISHED).
 * Controls render only for operations in `enabledOperations` (INV-TRUTH-003).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  NO_ENABLED_ACTIVITY_OPERATIONS,
  publishMedia,
  readActivityError,
  withdrawMedia,
  type EnabledActivityOperations,
} from './activitiesApi';
import { OnlineOnlyNotice, StateChip } from './ActivityPanelStates';
import { useSingleFlightIntent } from './ActivityPanelStates.helpers';
import {
  PublicationWithdrawDialog,
  PublishBlockAlert,
  ReviewFactsView,
  type PublishBlock,
  type ReviewFactsLoader,
} from './publicationReview';
import { publishBlockFor, useReviewFacts } from './publicationReview.helpers';

type MediaState = 'NOT_PUBLISHED' | 'PUBLISHED' | 'WITHDRAWN';

interface Props {
  mediaObjectId: string;
  learnerId: string;
  publicationId?: string | null;
  publicationState?: MediaState | null;
  enabledOperations?: EnabledActivityOperations;
  loadReviewFacts?: ReviewFactsLoader;
}

const STATE_LABEL: Record<MediaState, string> = {
  NOT_PUBLISHED: 'Not published',
  PUBLISHED: 'Image published',
  WITHDRAWN: 'Image withdrawn',
};

export default function MediaPublicationReviewPanel(props: Props) {
  const { mediaObjectId, learnerId, enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS } = props;
  const review = useReviewFacts(props.loadReviewFacts);
  const flight = useSingleFlightIntent();
  const [publicationId, setPublicationId] = useState(props.publicationId ?? null);
  const [state, setState] = useState<MediaState>(props.publicationState ?? 'NOT_PUBLISHED');
  const [block, setBlock] = useState<PublishBlock>(null);
  const [error, setError] = useState<string | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const facts = review.facts;
  const canPublish =
    enabledOperations.has('ACTIVITY_MEDIA_PUBLISH') &&
    review.status === 'ready' &&
    facts?.consent_state === 'CURRENT' &&
    facts.scan_state === 'CLEAN' &&
    state !== 'PUBLISHED' &&
    block === null;
  const canWithdraw =
    enabledOperations.has('ACTIVITY_MEDIA_WITHDRAW') && state === 'PUBLISHED' && publicationId !== null;

  const publish = async () => {
    if (!facts) return;
    setError(null);
    try {
      const outcome = await flight.run((intent_id) =>
        publishMedia({
          media_object_id: mediaObjectId,
          learner_id: learnerId,
          audience: facts.audience,
          intent_id,
        }),
      );
      if (outcome) {
        setPublicationId(outcome.media_publication_id);
        setState('PUBLISHED');
      }
    } catch (failure) {
      const blocking = publishBlockFor(failure);
      if (blocking) setBlock(blocking);
      else setError(readActivityError(failure).message ?? 'Publication was not confirmed. Try again.');
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2">
            Image publication review
          </Typography>
          <StateChip label={STATE_LABEL[state]} />
        </Box>
        <Typography color="text.secondary">
          Taking part in an activity or having a result never allows an image to be published.
          Only current consent for this learner and this purpose, for this audience, and a passed
          safety scan allow it.
        </Typography>
        <OnlineOnlyNotice />
        <ReviewFactsView facts={facts} status={review.status} showScan />
        <PublishBlockAlert block={block} />
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {canPublish ? (
            <Button variant="contained" onClick={() => void publish()} disabled={flight.pending}>
              {flight.pending ? 'Publishing...' : 'Publish image'}
            </Button>
          ) : null}
          {canWithdraw ? (
            <Button variant="outlined" color="warning" onClick={() => setWithdrawOpen(true)}>
              Withdraw image
            </Button>
          ) : null}
        </Box>
      </Stack>
      {canWithdraw ? (
        <PublicationWithdrawDialog
          open={withdrawOpen}
          title="Withdraw image publication?"
          explanation="Public access to the image ends. The school's private copy and records are kept."
          onClose={() => setWithdrawOpen(false)}
          onWithdraw={(input) => withdrawMedia(publicationId as string, input)}
          onWithdrawn={() => {
            setWithdrawOpen(false);
            setState('WITHDRAWN');
          }}
        />
      ) : null}
    </Paper>
  );
}
