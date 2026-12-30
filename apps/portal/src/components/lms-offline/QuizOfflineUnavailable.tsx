/**
 * "This quiz needs a connection" state (feature 69, US-69.2, FR-002).
 *
 * Rendered from the server's 409 LMS_OFFLINE.QUIZ.UNAVAILABLE answer (or
 * before any request, since no profile holds the proof receipts). It shows
 * the connected recovery path the server returned and nothing else: it starts
 * no timer, reads no clock, stores nothing and claims no offline attempt.
 * The authoritative quiz deadline belongs to the server-side quiz journey.
 */
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useLmsOffline } from '@/hooks/useLmsOffline';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';
import { KNOWN_QUIZ_RECOVERY, type LmsOfflineError } from './lms-offline-errors';
import { LmsOfflineErrorState, LmsOfflineNeutral } from './LmsOfflineStates';
import { lmsTouchTarget } from './LmsOfflineStates.helpers';

export interface QuizOfflineUnavailableProps {
  /** Typed error from the offline-package request; null before any request. */
  error: LmsOfflineError | null;
  /** Opens the online quiz journey; only offered while connected. */
  onContinueOnline?: () => void;
  /** Move focus to the heading when shown after a learner action. */
  focusOnShow?: boolean;
}

export function QuizOfflineUnavailable({
  error,
  onContinueOnline,
  focusOnShow = true,
}: QuizOfflineUnavailableProps) {
  const { isOffline } = useLmsOffline();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const showsNeedsConnection = error === null || error.kind === 'quiz_unavailable';

  useEffect(() => {
    if (focusOnShow && showsNeedsConnection) headingRef.current?.focus();
  }, [focusOnShow, showsNeedsConnection]);

  if (error && error.kind === 'not_available') {
    return <LmsOfflineNeutral text={LMS_OFFLINE_COPY.offlineUseNotAvailable} />;
  }
  if (error && error.kind !== 'quiz_unavailable') {
    return <LmsOfflineErrorState error={error} />;
  }

  // Only a recovery key the portal knows is presented; an unknown key falls
  // back to the plain statement with no action (deny by default).
  const recovery = error?.recovery ?? 'continue_online_when_connected';
  const canContinue =
    KNOWN_QUIZ_RECOVERY.has(recovery) && !isOffline && typeof onContinueOnline === 'function';

  return (
    <Box
      component="section"
      aria-labelledby="lms-quiz-offline-heading"
      data-testid="quiz-offline-unavailable"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}
    >
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <CloudOffIcon aria-hidden="true" sx={{ mt: 0.5 }} />
        <Typography
          id="lms-quiz-offline-heading"
          ref={headingRef}
          tabIndex={-1}
          component="h2"
          variant="h6"
          sx={{ overflowWrap: 'anywhere', minWidth: 0, flex: '1 1 12rem' }}
        >
          {LMS_OFFLINE_COPY.quizNeedsConnection}
        </Typography>
      </Box>
      {isOffline && (
        <Typography variant="body1" data-testid="quiz-offline-waiting">
          {LMS_OFFLINE_COPY.quizWaitingForConnection}
        </Typography>
      )}
      {canContinue && (
        <Button variant="contained" onClick={onContinueOnline} sx={lmsTouchTarget}>
          {LMS_OFFLINE_COPY.quizContinueOnline}
        </Button>
      )}
    </Box>
  );
}

export default QuizOfflineUnavailable;
