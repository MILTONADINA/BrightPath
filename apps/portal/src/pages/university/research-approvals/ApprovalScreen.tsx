/**
 * The frame of both screens: the acting school, the offline notice and the
 * project list the holder picks from. Changing school starts the screen again.
 */
import { useState, type ReactNode } from 'react';
import { Box, ListItemButton, ListItemText, Paper, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { KeysetPage, ProjectRow } from '@/lib/api/university/research-approvals';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import {
  ResearchEmptyState,
  ResearchLoadingSkeleton,
  ResearchOfflineBanner,
} from '../research-supervision/ResearchStates';
import { PagedRows } from './PagedRows';
import { usePagedRows } from './usePagedRows';

interface Props {
  title: string;
  intro: string;
  listKey: unknown[];
  fetchProjects: (school: string, cursor: string | null) => Promise<KeysetPage<ProjectRow>>;
  emptyProjects: string;
  detail: (school: string, project: ProjectRow, online: boolean) => ReactNode;
  filter?: ReactNode;
}

export function ApprovalScreen(props: Props) {
  const online = useOnlineStatus();
  const { organizationId, ownGrants } = useActingSchool();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {props.title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {props.intro}
      </Typography>
      {!online && <ResearchOfflineBanner />}
      {ownGrants.isLoading && <ResearchLoadingSkeleton label="Loading your school" />}
      {!organizationId && !ownGrants.isLoading && (
        <ResearchEmptyState
          title="No school to act in"
          body="This screen needs one school that you act in."
        />
      )}
      {organizationId && (
        <Projects key={organizationId} {...props} school={organizationId} online={online} />
      )}
    </Box>
  );
}

function Projects({
  school,
  online,
  listKey,
  fetchProjects,
  emptyProjects,
  detail,
  filter,
}: Props & { school: string; online: boolean }) {
  const [picked, setPicked] = useState<ProjectRow | null>(null);
  const query = usePagedRows<ProjectRow>([...listKey, school], (cursor) =>
    fetchProjects(school, cursor)
  );
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 2fr' } }}>
      <Box>
        {filter}
        <Paper variant="outlined">
          <PagedRows
            label="projects"
            empty={emptyProjects}
            query={query}
            row={(project) => (
              <ListItemButton
                key={project.id}
                selected={project.id === picked?.id}
                onClick={() => setPicked(project)}
              >
                <ListItemText
                  primary={project.title}
                  secondary={`${project.stage ?? 'Stage not recorded'} · ${project.supervisor_name ?? 'No supervisor'}`}
                />
              </ListItemButton>
            )}
          />
        </Paper>
      </Box>
      <Box>
        {picked ? (
          <Box key={picked.id}>{detail(school, picked, online)}</Box>
        ) : (
          <ResearchEmptyState title="Choose a project" />
        )}
      </Box>
    </Box>
  );
}
