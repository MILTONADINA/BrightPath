/**
 * Assignment Submissions (grader) — Feature 64 US-64.3 / US-64.4.
 * Scoped, cursor-paginated grader attempt list (GET /assignments/:id/attempts) with
 * lateness and file-state chips, exact-decimal mark entry through the journey result route
 * (each save is a new result version), Return/Publish gated by the school review rule, a
 * history drawer of superseding versions, the lateness facts panel with a typed review and
 * the extension grant. The legacy grade/return/submit paths are no longer used here.
 * Online-only (LB-18): offline shows an explicit state and saves nothing.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import { PageHeader } from '@/components/shared/PageHeader';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { JourneyGraderWorkspace } from '@/components/teacher/JourneyGraderWorkspace';
import { JourneyEmptyState, JourneyOfflineNotice } from '@/components/lms/assignment-journey/JourneyStateNotice';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AssignmentSubmissions() {
  const online = useOnlineStatus();
  const { locale } = useTenantConfig();
  const [assignmentId, setAssignmentId] = useState('');
  const trimmedId = assignmentId.trim();
  const validId = UUID.test(trimmedId);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader title="Assignment Submissions" description="Review submissions, lateness facts and results" />

      {!online && <JourneyOfflineNotice />}

      <TextField
        label="Assignment ID"
        value={assignmentId}
        onChange={(e) => setAssignmentId(e.target.value)}
        placeholder="Enter an assignment ID to view submissions"
        error={Boolean(trimmedId) && !validId}
        helperText={trimmedId && !validId ? 'Enter a complete assignment ID.' : undefined}
        sx={{ maxWidth: '28rem' }}
      />

      {!validId && (
        <JourneyEmptyState message="Enter an assignment ID" detail="Submissions for that assignment appear here." />
      )}

      {validId && online && <JourneyGraderWorkspace assignmentId={trimmedId} timeZone={locale.timezone} />}
    </Box>
  );
}
