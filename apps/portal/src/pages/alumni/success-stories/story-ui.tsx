// Shared presentation for the success-story editor. MUI v7 with sx only;
// status is always text; targets are at least 48 px.

import { Alert, Button, Stack } from '@mui/material';
import { TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import { storyErrorText, type StoryError } from './story-errors';
import type { StoryIntentStatus } from './useStoryIntent';

export function StoryErrorAlert({ error }: { error: StoryError }) {
  const severity = error.kind === 'network' || error.kind === 'conflict' ? 'warning' : 'error';
  return (
    <Alert severity={severity} role="alert" data-error-kind={error.kind}>
      {storyErrorText(error)}
    </Alert>
  );
}

/** FR-008: participation in mentorship is never editorial or media authority. */
export function NoMentorshipAuthorityNote() {
  return (
    <Alert severity="info" role="note" data-testid="story-no-mentorship-authority">
      Taking part in mentorship, or consenting to mentorship, gives no permission to publish a
      story or any media. Publishing needs separate editorial permission, a claim verification
      and the subject&apos;s own consent or another lawful basis.
    </Alert>
  );
}

export function MediaDisabledNote() {
  return (
    <Alert severity="info" role="note" data-testid="story-media-disabled">
      Photos, video and other media cannot be attached in this release. Only the text fields
      below can be approved and published.
    </Alert>
  );
}

interface FeedbackProps {
  status: StoryIntentStatus;
  error: StoryError | null;
  onCheckStatus: () => void;
}

/**
 * Step-local error: only a lost response ("Check status", which replays the
 * identical request with the same intent id) and a publication denial. Every
 * other definite error is reported once, by the editor page.
 */
export function IntentFeedback({ status, error, onCheckStatus }: FeedbackProps) {
  if (!error) return null;
  if (status !== 'checking' && error.kind !== 'publication-denied') return null;
  return (
    <Stack spacing={1}>
      <StoryErrorAlert error={error} />
      {status === 'checking' && (
        <Button variant="outlined" onClick={onCheckStatus} sx={{ ...TARGET_SX, alignSelf: 'flex-start' }}>
          Check status
        </Button>
      )}
    </Stack>
  );
}
