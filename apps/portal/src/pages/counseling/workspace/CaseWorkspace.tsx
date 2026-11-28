/**
 * Case workspace (assigned professional). The minimum case summary heads four
 * tabs: Notes, Support plan, Disclosures and Safeguarding. Each tab loads its
 * own data and shows its own denied state, because each needs a distinct
 * capability plus the current assignment.
 */
import { useState, type SyntheticEvent } from 'react';
import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useCaseSummary } from '@/hooks/useCounselingCases';
import { CounselingDenied, CounselingQueryState, CounselingStatusChip } from '../CounselingStates';
import { TOUCH_TARGET, useOnlineStatus } from '../counseling-states.shared';
import NotesTab from './NotesTab';
import SupportPlanTab from './SupportPlanTab';
import DisclosuresTab from './DisclosuresTab';
import SafeguardingTab from './SafeguardingTab';

const TABS = [
  { id: 'notes', label: 'Notes' },
  { id: 'plan', label: 'Support plan' },
  { id: 'disclosures', label: 'Disclosures' },
  { id: 'safeguarding', label: 'Safeguarding' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function CaseWorkspace() {
  const { caseId } = useParams<{ caseId: string }>();
  const online = useOnlineStatus();
  const summary = useCaseSummary(caseId);
  const [tab, setTab] = useState<TabId>('notes');

  if (!caseId) return <CounselingDenied area="This case" />;

  return (
    <Paper sx={{ p: 3 }}>
      <CounselingQueryState query={summary} area="This case" online={online}>
        {summary.data ? (
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="h5" component="h1">
                Case {summary.data.id.slice(0, 8)}
              </Typography>
              <CounselingStatusChip status={summary.data.state} />
            </Stack>
            <Tabs
              value={tab}
              onChange={(_e: SyntheticEvent, value: TabId) => setTab(value)}
              aria-label="Case workspace sections"
              variant="scrollable"
              allowScrollButtonsMobile
            >
              {TABS.map((item) => (
                <Tab
                  key={item.id}
                  value={item.id}
                  label={item.label}
                  id={`case-tab-${item.id}`}
                  aria-controls={`case-panel-${item.id}`}
                  sx={TOUCH_TARGET}
                />
              ))}
            </Tabs>
            <Box
              role="tabpanel"
              id={`case-panel-${tab}`}
              aria-labelledby={`case-tab-${tab}`}
            >
              {tab === 'notes' ? <NotesTab caseId={summary.data.id} /> : null}
              {tab === 'plan' ? <SupportPlanTab caseId={summary.data.id} /> : null}
              {tab === 'disclosures' ? <DisclosuresTab caseId={summary.data.id} /> : null}
              {tab === 'safeguarding' ? <SafeguardingTab caseId={summary.data.id} /> : null}
            </Box>
          </Stack>
        ) : null}
      </CounselingQueryState>
    </Paper>
  );
}
