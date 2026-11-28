/**
 * Assignment Submissions (grader) — Feature 64 US-64.3 / US-64.4 over feature 65 attempts.
 * Scoped, cursor-paginated grader attempt list (GET /assignments/:id/attempts, feature 65
 * attempt states) with lateness and file-state chips, exact-decimal mark entry through the
 * journey result route (each save is a new result version), Return/Publish gated by the school
 * review rule, a history drawer of superseding versions and the typed lateness review.
 * Feature 65 adds the audit read of an attempt's retained versions and the assignment's
 * derived lateness facts. Extensions are feature 65's superseding policy versions. No score
 * sits on a submission row. Online-only (LB-18): offline shows an explicit state, saves nothing.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { PageHeader } from '@/components/shared/PageHeader';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { JourneyGraderWorkspace } from '@/components/teacher/JourneyGraderWorkspace';
import { JourneyEmptyState, JourneyOfflineNotice } from '@/components/lms/assignment-journey/JourneyStateNotice';
import { AttemptVersionsDialog } from '@/components/lms/assignment-model/AttemptVersionsDialog';
import { LatenessFactsPanel } from '@/components/lms/assignment-model/LatenessFactsPanel';
import { TOUCH_TARGET_SX } from '@/components/lms/assignment-model/LmsModelStates.helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AssignmentSubmissions() {
  const online = useOnlineStatus();
  const { locale } = useTenantConfig();
  const [assignmentId, setAssignmentId] = useState('');
  const [attemptInput, setAttemptInput] = useState('');
  const [versionsOpen, setVersionsOpen] = useState(false);
  const trimmedId = assignmentId.trim();
  const validId = UUID.test(trimmedId);
  const attemptId = UUID.test(attemptInput.trim()) ? attemptInput.trim() : '';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader title="Assignment Submissions" description="Review attempts, lateness facts and results" />

      {!online && <JourneyOfflineNotice />}

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
        <TextField
          label="Assignment ID"
          value={assignmentId}
          onChange={(e) => setAssignmentId(e.target.value)}
          placeholder="Enter an assignment ID to view submissions"
          error={Boolean(trimmedId) && !validId}
          helperText={trimmedId && !validId ? 'Enter a complete assignment ID.' : ' '}
          sx={{ minWidth: 320 }}
        />
        <TextField
          label="Attempt ID (audit)"
          value={attemptInput}
          onChange={(e) => setAttemptInput(e.target.value)}
          error={attemptInput.trim() !== '' && !attemptId}
          helperText={attemptInput.trim() !== '' && !attemptId ? 'Enter a valid attempt ID.' : ' '}
          disabled={!validId}
          sx={{ minWidth: 320 }}
        />
        <Button
          variant="outlined"
          onClick={() => setVersionsOpen(true)}
          disabled={!validId || !attemptId || !online}
          sx={TOUCH_TARGET_SX}
        >
          View attempt versions
        </Button>
      </Stack>

      {!validId && (
        <JourneyEmptyState message="Enter an assignment ID" detail="Submissions for that assignment appear here." />
      )}

      {validId && online && <JourneyGraderWorkspace assignmentId={trimmedId} timeZone={locale.timezone} />}

      {validId && online && (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <LatenessFactsPanel assignmentId={trimmedId} />
        </Paper>
      )}

      {validId && attemptId && (
        <AttemptVersionsDialog
          open={versionsOpen}
          assignmentId={trimmedId}
          attemptId={attemptId}
          onClose={() => setVersionsOpen(false)}
        />
      )}
    </Box>
  );
}
