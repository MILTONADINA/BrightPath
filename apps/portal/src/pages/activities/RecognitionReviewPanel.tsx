/**
 * Recognition publication review (US-03.5, BP-ACTIVITY-RECOGNITION-PUBLISH-001).
 * A separate review screen for one result's public recognition projection.
 * Shows the consent state and audience read when the screen opens, blocks
 * with "consent changed since review" on 422 ACTIVITY.PUBLICATION.CONSENT_REVOKED,
 * and withdraws only with a required reason. The result itself is never
 * rewritten here and stays private while recognition is withheld (FR-005).
 * Publish and withdraw render only when their operation is in
 * `enabledOperations` (INV-TRUTH-003); the default set is empty, so while the
 * release profile admits none of these operations nothing here can publish.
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
  publishRecognition,
  readActivityError,
  withdrawRecognition,
  type EnabledActivityOperations,
  type RecognitionState,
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

interface Props {
  resultId: string;
  recognitionId?: string | null;
  recognitionState?: RecognitionState | null;
  enabledOperations?: EnabledActivityOperations;
  loadReviewFacts?: ReviewFactsLoader;
}

const STATE_LABEL: Record<RecognitionState, string> = {
  WITHHELD: 'Recognition withheld',
  PUBLISHED: 'Recognition published',
  WITHDRAWN: 'Recognition withdrawn',
};

export default function RecognitionReviewPanel(props: Props) {
  const { resultId, enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS, loadReviewFacts } = props;
  const review = useReviewFacts(loadReviewFacts);
  const flight = useSingleFlightIntent();
  const [recognitionId, setRecognitionId] = useState(props.recognitionId ?? null);
  const [state, setState] = useState<RecognitionState>(props.recognitionState ?? 'WITHHELD');
  const [block, setBlock] = useState<PublishBlock>(null);
  const [error, setError] = useState<string | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const facts = review.facts;
  const canPublish =
    enabledOperations.has('ACTIVITY_RECOGNITION_PUBLISH') &&
    review.status === 'ready' &&
    facts?.consent_state === 'CURRENT' &&
    state !== 'PUBLISHED' &&
    block === null;
  const canWithdraw =
    enabledOperations.has('ACTIVITY_RECOGNITION_WITHDRAW') && state === 'PUBLISHED' && recognitionId !== null;

  const publish = async () => {
    if (!facts) return;
    setError(null);
    try {
      const outcome = await flight.run((intent_id) =>
        publishRecognition(resultId, { audience: facts.audience, intent_id }),
      );
      if (outcome) {
        setRecognitionId(outcome.recognition_id);
        setState(outcome.state);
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
            Recognition review
          </Typography>
          <StateChip label={STATE_LABEL[state]} />
        </Box>
        <Typography color="text.secondary">
          The result stays private whether or not recognition is published. A published recognition
          shows only the approved minimal label, never a photo.
        </Typography>
        <OnlineOnlyNotice />
        <ReviewFactsView facts={facts} status={review.status} showScan={false} />
        <PublishBlockAlert block={block} />
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {canPublish ? (
            <Button variant="contained" onClick={() => void publish()} disabled={flight.pending}>
              {flight.pending ? 'Publishing...' : 'Publish recognition'}
            </Button>
          ) : null}
          {canWithdraw ? (
            <Button variant="outlined" color="warning" onClick={() => setWithdrawOpen(true)}>
              Withdraw recognition
            </Button>
          ) : null}
        </Box>
      </Stack>
      {canWithdraw ? (
        <PublicationWithdrawDialog
          open={withdrawOpen}
          title="Withdraw recognition?"
          explanation="The public recognition is removed. The result and its history are not changed."
          onClose={() => setWithdrawOpen(false)}
          onWithdraw={(input) => withdrawRecognition(recognitionId as string, input)}
          onWithdrawn={() => {
            setWithdrawOpen(false);
            setState('WITHDRAWN');
          }}
        />
      ) : null}
    </Paper>
  );
}
