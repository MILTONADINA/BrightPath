/**
 * feature-16 US-16.3 / US-16.4 — Case workspace for the restricted reviewer.
 *
 * Tabs: Evidence, Responses, Investigation, Findings, Decisions, Appeals, Exit.
 * Every tab has a denied and an empty state; the decision-commit button stays
 * disabled with the missing gates listed (see DecisionCommitPanel). The page is
 * mounted only behind rbacRoute; the server remains the authority for every read
 * and write (CLAUDE.md rule 8), and a server denial renders the denied state.
 */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { getCaseWorkspace } from './employmentApi';
import { classifyEmploymentError } from './employmentErrors';
import { DeniedState, ErrorState, LoadingState, OfflineState, StatusChip } from './components/PageStates';
import { useOnline } from './components/PageStates.helpers';
import { CaseTabPanel } from './components/workspace/CaseTabPanel';
import { TAB_LABELS, WORKSPACE_TABS, parseWorkspace, shortRef, type WorkspaceTab } from './components/workspace/workspaceModel';

export default function CaseWorkspacePage() {
  const { caseId = '' } = useParams<{ caseId: string }>();
  const online = useOnline();
  const [tab, setTab] = useState<WorkspaceTab>('evidence');

  const query = useQuery({
    queryKey: ['employment', 'case', caseId, 'workspace'],
    queryFn: () => getCaseWorkspace(caseId),
    enabled: online && caseId !== '',
    retry: false,
  });

  let content;
  if (!caseId) content = <DeniedState />;
  else if (!online && !query.data) content = <OfflineState />;
  else if (query.isLoading) content = <LoadingState label="Loading case" />;
  else if (query.isError) {
    content = <ErrorState kind={classifyEmploymentError(query.error).kind} onRetry={() => void query.refetch()} />;
  } else {
    const ws = parseWorkspace(query.data, caseId);
    content = (
      <>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography sx={{ color: 'text.secondary' }}>
            Case {shortRef(ws.caseId)}
            {ws.receivedOn ? ` · received ${ws.receivedOn}` : ''}
          </Typography>
          {ws.caseStatus && <StatusChip status={ws.caseStatus} />}
        </Box>
        {!online && <OfflineState />}
        <Paper sx={{ display: 'flex', flexDirection: 'column' }}>
          <Tabs
            value={tab}
            onChange={(_e, next: WorkspaceTab) => setTab(next)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Case sections"
          >
            {WORKSPACE_TABS.map((t) => (
              <Tab key={t} value={t} label={TAB_LABELS[t]} id={`case-tab-${t}`} aria-controls={`case-panel-${t}`} />
            ))}
          </Tabs>
          <Box
            role="tabpanel"
            id={`case-panel-${tab}`}
            aria-labelledby={`case-tab-${tab}`}
            tabIndex={0}
            sx={{ p: 3 }}
          >
            <CaseTabPanel tab={tab} ws={ws} online={online} onChanged={() => void query.refetch()} />
          </Box>
        </Paper>
      </>
    );
  }

  return (
    <Box component="main" sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography component="h1" variant="h4">
        Case workspace
      </Typography>
      {content}
    </Box>
  );
}
