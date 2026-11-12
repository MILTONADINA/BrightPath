import { useCallback, useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import type { AlumniJobListing, AlumniJobModerationResult, AlumniJobStaffRow } from '@/lib/api/alumni-jobs';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { DraftPostingForm, type DraftAudience } from './DraftPostingForm';
import { JobDetail } from './JobDetail';
import { JobsDiscoveryList } from './JobsDiscoveryList';
import { ModerationQueue, type ModerationQueueEntry } from './ModerationQueue';

/**
 * Alumni > Jobs (feature 47; FR-001, FR-003, FR-004, US-47.1, US-47.2).
 * Staff portal surface: moderated job discovery with the reviewed external
 * hand-off, a draft-posting form and the moderation queue. Online-only: every
 * effect needs current server authorization and nothing is cached or queued
 * for offline use (LB-18). Each section renders nothing when its operation is
 * not admitted by the release profile, every job operation shares the
 * `alumni.jobs.enabled` flag, so one disabled answer makes the whole panel
 * absent (renders nothing). The host page mounts this panel; it owns no route.
 */

type JobsTab = 'jobs' | 'draft' | 'queue';

export function AlumniJobsPanel() {
  const online = useOnlineStatus();
  const auth = useAuth();
  const tenantConfig = useTenantConfig();
  const timeZone = tenantConfig?.locale?.timezone ?? null;
  const organizationId = auth.getCurrentOrganizationId?.() ?? null;

  const [tab, setTab] = useState<JobsTab>('jobs');
  const [selected, setSelected] = useState<AlumniJobListing | null>(null);
  const [queue, setQueue] = useState<ModerationQueueEntry[]>([]);
  const [absent, setAbsent] = useState(false);
  const onAbsent = useCallback(() => setAbsent(true), []);

  const onCreated = useCallback((row: AlumniJobStaffRow, audience: DraftAudience) => {
    setQueue((prev) => [
      // The server refuses an unverified poster (ALUMNI.JOB.POSTER_UNVERIFIED),
      // so an accepted draft was posted by a verified principal.
      { row, audience, posterVerified: true },
      ...prev.filter((entry) => entry.row.id !== row.id),
    ]);
  }, []);

  const onDecided = useCallback((postingId: string, result: AlumniJobModerationResult) => {
    setQueue((prev) =>
      prev.map((entry) =>
        entry.row.id === postingId
          ? { ...entry, row: { ...entry.row, moderation_state: result.decision, version: result.version } }
          : entry,
      ),
    );
  }, []);

  if (absent) return null;

  return (
    <Box sx={{ width: '100%' }}>
      <Tabs
        value={tab}
        onChange={(_, value: JobsTab) => {
          setTab(value);
          setSelected(null);
        }}
        aria-label="Alumni jobs sections"
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ mb: 2 }}
      >
        <Tab value="jobs" label="Jobs" id="alumni-jobs-tab-jobs" aria-controls="alumni-jobs-panel-jobs" sx={{ minHeight: 48 }} />
        <Tab value="draft" label="Draft a posting" id="alumni-jobs-tab-draft" aria-controls="alumni-jobs-panel-draft" sx={{ minHeight: 48 }} />
        <Tab value="queue" label="Moderation queue" id="alumni-jobs-tab-queue" aria-controls="alumni-jobs-panel-queue" sx={{ minHeight: 48 }} />
      </Tabs>

      {tab === 'jobs' ? (
        <Box role="tabpanel" id="alumni-jobs-panel-jobs" aria-labelledby="alumni-jobs-tab-jobs">
          {selected ? (
            <JobDetail job={selected} online={online} timeZone={timeZone} onBack={() => setSelected(null)} onAbsent={onAbsent} />
          ) : (
            <JobsDiscoveryList online={online} timeZone={timeZone} onOpen={setSelected} onAbsent={onAbsent} />
          )}
        </Box>
      ) : null}

      {tab === 'draft' ? (
        <Box role="tabpanel" id="alumni-jobs-panel-draft" aria-labelledby="alumni-jobs-tab-draft">
          <DraftPostingForm organizationId={organizationId} online={online} onCreated={onCreated} onAbsent={onAbsent} />
        </Box>
      ) : null}

      {tab === 'queue' ? (
        <Box role="tabpanel" id="alumni-jobs-panel-queue" aria-labelledby="alumni-jobs-tab-queue">
          <ModerationQueue entries={queue} online={online} timeZone={timeZone} onDecided={onDecided} onAbsent={onAbsent} />
        </Box>
      ) : null}
    </Box>
  );
}
