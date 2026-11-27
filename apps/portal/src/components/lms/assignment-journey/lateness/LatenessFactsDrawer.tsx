/**
 * US-64.4 drawer: the lateness facts panel for one attempt, plus the typed review dialog
 * for the fact in force. Mounted from the grader attempt table.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import CloseIcon from '@mui/icons-material/Close';
import type { JourneyLatenessFactVersion } from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import { LatenessFactsPanel } from './LatenessFactsPanel';
import { LatenessReviewDialog } from './LatenessReviewDialog';

interface LatenessFactsDrawerProps {
  open: boolean;
  attemptId: string | null;
  learnerName?: string;
  onClose: () => void;
}

export function LatenessFactsDrawer({ open, attemptId, learnerName, onClose }: LatenessFactsDrawerProps) {
  const [reviewing, setReviewing] = useState<JourneyLatenessFactVersion | null>(null);
  return (
    <>
      <Drawer anchor="right" open={open} onClose={onClose} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 } } } }}>
        <Box sx={{ p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <IconButton onClick={onClose} aria-label="Close lateness facts"><CloseIcon /></IconButton>
          </Stack>
          <LatenessFactsPanel attemptId={attemptId} learnerName={learnerName} onReview={setReviewing} enabled={open} />
        </Box>
      </Drawer>
      {attemptId && (
        <LatenessReviewDialog
          open={Boolean(reviewing)}
          attemptId={attemptId}
          learnerName={learnerName ?? 'Learner'}
          fact={reviewing}
          onClose={() => setReviewing(null)}
        />
      )}
    </>
  );
}
