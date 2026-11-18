/**
 * US-69.2: a quiz with no offline-proof receipts stays online-only.
 * The quiz id comes from the route. Nothing is stored and no timer starts.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router-dom';
import { QuizOfflineUnavailable } from '@/components/lms-offline/QuizOfflineUnavailable';
import { LmsOfflineNeutral } from '@/components/lms-offline/LmsOfflineStates';
import { LMS_OFFLINE_COPY } from '@/components/lms-offline/lms-offline-copy';

export default function QuizNeedsConnectionPage() {
  const { quizId } = useParams();
  const [onlineRecovery, setOnlineRecovery] = useState(false);
  const id = quizId?.trim() ?? '';
  if (id.length === 0) {
    return <LmsOfflineNeutral text={LMS_OFFLINE_COPY.notAvailable} />;
  }

  return (
    <Box data-testid="quiz-needs-connection-page" data-quiz-id={id} sx={{ p: 2, minWidth: 0 }}>
      <QuizOfflineUnavailable
        error={null}
        focusOnShow={false}
        onContinueOnline={() => setOnlineRecovery(true)}
      />
      {onlineRecovery && (
        <Typography data-testid="quiz-online-recovery" sx={{ mt: 2 }}>
          This quiz stays online-only. No timer starts on this page.
        </Typography>
      )}
    </Box>
  );
}
