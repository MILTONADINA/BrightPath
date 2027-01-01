/**
 * Feature 77 FR-040: the person who may assign supervisors picks a project of
 * the school they act in from a list the server filled. A person without that
 * authority is refused the list and sees nothing here.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { fetchActProjects, type ActProject } from '@/lib/api/university/research-acts';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { PagedRows } from '../research-approvals/PagedRows';
import { usePagedRows } from '../research-approvals/usePagedRows';
import { AssignSupervisorDialog } from './AssignSupervisorDialog';
import { parseResearchError } from './research-error.helper';

export function AssignSupervisorSection({ online }: { online: boolean }) {
  const { organizationId } = useActingSchool();
  if (!organizationId) return null;
  return <Projects key={organizationId} school={organizationId} online={online} />;
}

function Projects({ school, online }: { school: string; online: boolean }) {
  const [picked, setPicked] = useState<ActProject | null>(null);
  const [open, setOpen] = useState(false);
  const query = usePagedRows<ActProject>(['research-act', school, 'supervisor'], (cursor) =>
    fetchActProjects(school, 'supervisor', cursor)
  );
  if (query.isError && !query.data && parseResearchError(query.error).kind === 'denied')
    return null;

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2, mb: 3 }}
      component="section"
      aria-label="Assign a supervisor"
    >
      <Typography variant="h6" component="h2">
        Assign a supervisor
      </Typography>
      <PagedRows
        label="projects to assign"
        empty="This school has no research project"
        query={query}
        row={(project) => (
          <ListItemButton
            key={project.id}
            selected={project.id === picked?.id}
            onClick={() => setPicked(project)}
          >
            <ListItemText primary={project.label} />
          </ListItemButton>
        )}
      />
      {picked && (
        <>
          <Button variant="contained" onClick={() => setOpen(true)} disabled={!online}>
            Assign supervisor to {picked.label}
          </Button>
          <AssignSupervisorDialog
            key={picked.id}
            open={open}
            projectId={picked.id}
            projectTitle={picked.label}
            currentVersion={picked.proposal_version || null}
            online={online}
            onClose={() => setOpen(false)}
            onAssigned={() => void query.refetch()}
          />
        </>
      )}
    </Paper>
  );
}
