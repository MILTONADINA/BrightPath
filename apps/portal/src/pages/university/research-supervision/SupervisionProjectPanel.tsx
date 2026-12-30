/**
 * One project's supervision workspace: proposal versions, supervisor
 * assignment, panel review and progress check-in (FR-004, FR-005, FR-008,
 * FR-018, US-77.2, US-77.3). Submit controls are disabled while offline.
 * The Supervisor tab shows the caller's own capacity gauge under the current
 * versioned programme rule, with conflict warnings (FR-018 / FR-022).
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import {
  fetchAllProposalVersions,
  type ResearchSupervisorAssignmentView,
} from '@/lib/api/university/research-supervision';
import { SupervisionCapacityGauge } from './SupervisionCapacityGauge';
import { parseResearchError } from './research-error.helper';
import { ResearchErrorAlert, ResearchLoadingSkeleton } from './ResearchStates';
import { ProposalVersionList } from './ProposalVersionList';
import { AssignSupervisorDialog } from './AssignSupervisorDialog';
import { PanelReviewForm } from './PanelReviewForm';
import { ProgressCheckInForm } from './ProgressCheckInForm';
import { formatSchoolDate } from './ProgressCheckInForm.helpers';

type PanelTab = 'versions' | 'supervision' | 'review' | 'progress';

/** The fields this panel reads from an assigned-project row. */
export interface SupervisionProjectSummary {
  id: string;
  title: string;
  status: string | null;
}

export function SupervisionProjectPanel({ project, online }: { project: SupervisionProjectSummary; online: boolean }) {
  const [tab, setTab] = useState<PanelTab>('versions');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assignments, setAssignments] = useState<ResearchSupervisorAssignmentView[]>([]);
  const queryClient = useQueryClient();
  const versionsKey = ['research-supervision', 'proposal-versions', project.id];
  const versionsQuery = useQuery({ queryKey: versionsKey, queryFn: () => fetchAllProposalVersions(project.id) });
  const versions = versionsQuery.data ?? [];
  const current = versions.length > 0 ? versions[versions.length - 1].version : null;

  const onAssigned = (assignment: ResearchSupervisorAssignmentView) => {
    setAssignments((prev) => (prev.some((item) => item.id === assignment.id) ? prev : [assignment, ...prev]));
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }} aria-labelledby={`project-${project.id}-title`}>
      <Typography id={`project-${project.id}-title`} variant="h6" component="h2">
        {project.title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Status: {project.status ?? 'not recorded'}
        {current !== null ? ` · Current proposal version ${current}` : ''}
      </Typography>
      <Tabs value={tab} onChange={(_event, value: PanelTab) => setTab(value)} aria-label="Supervision sections" variant="scrollable">
        <Tab value="versions" label="Proposal versions" />
        <Tab value="supervision" label="Supervisor" />
        <Tab value="review" label="Panel review" />
        <Tab value="progress" label="Progress check-in" />
      </Tabs>
      <Box sx={{ pt: 2 }} role="tabpanel">
        {versionsQuery.isLoading && tab !== 'progress' ? <ResearchLoadingSkeleton label="Loading proposal versions" /> : null}
        {versionsQuery.isError && tab !== 'progress' ? (
          <ResearchErrorAlert error={parseResearchError(versionsQuery.error)} title="Could not load proposal versions" onRetry={() => void versionsQuery.refetch()} />
        ) : null}
        {versionsQuery.isSuccess && tab === 'versions' ? <ProposalVersionList projectId={project.id} versions={versions} /> : null}
        {versionsQuery.isSuccess && tab === 'supervision' ? (
          <Box>
            <SupervisionCapacityGauge projectId={project.id} title="Your supervision capacity" />
            <Button variant="contained" onClick={() => setDialogOpen(true)} disabled={!online} sx={{ mt: 1 }}>
              Assign a supervisor
            </Button>
            {!online ? (
              <Typography variant="body2" sx={{ mt: 1 }}>
                Assigning is turned off while you are offline.
              </Typography>
            ) : null}
            <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
              Assignments recorded in this session
            </Typography>
            {assignments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                None yet. Existing assignments are not listed by the server in this view.
              </Typography>
            ) : (
              <List dense aria-label="Assignments recorded in this session">
                {assignments.map((item) => (
                  <ListItem key={item.id} disableGutters>
                    <ListItemText
                      primary={`${item.role === 'co_supervisor' ? 'Co-supervisor' : 'Supervisor'} · staff ${item.supervisor_id.slice(0, 8)}`}
                      secondary={`From ${formatSchoolDate(item.valid_from)} · rule version ${item.rule_version} · proposal version ${item.proposal_version}`}
                    />
                  </ListItem>
                ))}
              </List>
            )}
            <AssignSupervisorDialog
              open={dialogOpen}
              projectId={project.id}
              projectTitle={project.title}
              currentVersion={current}
              online={online}
              onClose={() => setDialogOpen(false)}
              onAssigned={onAssigned}
            />
          </Box>
        ) : null}
        {versionsQuery.isSuccess && tab === 'review' ? (
          <PanelReviewForm
            projectId={project.id}
            versions={versions}
            online={online}
            onReviewed={() => void queryClient.invalidateQueries({ queryKey: versionsKey })}
          />
        ) : null}
        {tab === 'progress' ? <ProgressCheckInForm projectId={project.id} online={online} /> : null}
      </Box>
    </Paper>
  );
}
