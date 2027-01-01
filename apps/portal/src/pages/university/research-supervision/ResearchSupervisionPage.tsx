/**
 * View: Supervision (supervisor, chair) - feature 77 Screen Requirements,
 * rows FR-004, FR-005, FR-008, FR-018, US-77.2, US-77.3.
 *
 * Assigned students, proposal versions, the assignment dialog with the
 * backend's eligibility, conflict and capacity answers, the panel review form
 * and the progress check-in. Online-only: every submit is disabled offline and
 * nothing is queued. Calls only the NestJS backend.
 *
 * Assigned students come from GET /university/research/supervision/assigned:
 * only projects with an effective supervisor assignment of the caller, keyset
 * paged (25 per page, max 100). Each project's Supervisor tab shows the
 * capacity gauge with the rule version and conflict warnings (FR-018 / FR-022).
 *
 * OPEN QUESTIONS (recorded; nothing below is invented to fill them):
 *  1. Chairs: no effective academic-appointment source exists yet, so a chair
 *     sees only projects they supervise; the chair's programme list is pending.
 *  2. Legacy research_projects.supervisor_id rows without a supervisor_assignments
 *     row are not listed until the canonical supervisor identity is backfilled.
 *  3. There is no read route for existing supervisor assignments or for the
 *     reviews of a project, so this view lists only what was recorded in the
 *     current session; feedback is readable for a review whose id is known.
 *  4. Conflict warnings show only a declared conflict with the project student
 *     (minimum disclosure); other conflict kinds surface as the backend's refusal.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  fetchAssignedSupervisionPage,
  type ResearchAssignedProjectView,
} from '@/lib/api/university/research-supervision-read';
import { parseResearchError } from './research-error.helper';
import {
  ResearchDeniedNotice,
  ResearchEmptyState,
  ResearchErrorAlert,
  ResearchLoadingSkeleton,
  ResearchOfflineBanner,
} from './ResearchStates';
import { SupervisionProjectPanel } from './SupervisionProjectPanel';
import { AssignSupervisorSection } from './AssignSupervisorSection';

const SUPERVISION_PROJECTS_KEY = ['research-supervision', 'assigned'] as const;

function ProjectList({
  projects,
  selectedId,
  onSelect,
}: {
  projects: ResearchAssignedProjectView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <List aria-label="Assigned students' research projects">
      {projects.map((project) => (
        <ListItemButton
          key={project.id}
          selected={project.id === selectedId}
          aria-current={project.id === selectedId ? 'true' : undefined}
          onClick={() => onSelect(project.id)}
        >
          <ListItemText
            primary={project.title}
            secondary={`${project.relationship_role === 'co_supervisor' ? 'Co-supervisor' : 'Supervisor'} · Status: ${project.status ?? 'not recorded'}`}
          />
        </ListItemButton>
      ))}
    </List>
  );
}

export default function ResearchSupervisionPage() {
  const online = useOnlineStatus();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const projectsQuery = useInfiniteQuery({
    queryKey: SUPERVISION_PROJECTS_KEY,
    queryFn: ({ pageParam }) => fetchAssignedSupervisionPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
  });
  const projects = projectsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const selected = projects.find((project) => project.id === selectedId) ?? null;
  const listError = projectsQuery.isError ? parseResearchError(projectsQuery.error) : null;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Supervision
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Assigned research students, proposal versions, supervisor assignment, panel review and progress check-ins. A proposal
        approval never grants ethics approval or permission to collect data.
      </Typography>
      {!online ? <ResearchOfflineBanner /> : null}
      {projectsQuery.isLoading ? <ResearchLoadingSkeleton rows={4} label="Loading assigned students" /> : null}
      {listError && listError.kind === 'denied' ? <ResearchDeniedNotice error={listError} /> : null}
      {listError && listError.kind !== 'denied' ? (
        <ResearchErrorAlert error={listError} title="Could not load assigned students" onRetry={() => void projectsQuery.refetch()} />
      ) : null}
      {projectsQuery.isSuccess && projects.length === 0 ? (
        <ResearchEmptyState title="No research students are assigned to you" body="Projects appear here once you supervise or oversee them." />
      ) : null}
      {projectsQuery.isSuccess && projects.length > 0 ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 2fr' } }}>
          <Box>
            <Paper variant="outlined">
              <ProjectList projects={projects} selectedId={selectedId} onSelect={setSelectedId} />
            </Paper>
            {projectsQuery.hasNextPage ? (
              <Button
                sx={{ mt: 1 }}
                onClick={() => void projectsQuery.fetchNextPage()}
                disabled={projectsQuery.isFetchingNextPage || !online}
              >
                {projectsQuery.isFetchingNextPage ? 'Loading more…' : 'Load more students'}
              </Button>
            ) : null}
          </Box>
          <Box>
            {selected ? (
              <SupervisionProjectPanel key={selected.id} project={selected} online={online} />
            ) : (
              <ResearchEmptyState title="Choose a project" body="Select a research project to see its versions, supervisor and reviews." />
            )}
          </Box>
        </Box>
      ) : null}
      <AssignSupervisorSection online={online} />
    </Box>
  );
}
