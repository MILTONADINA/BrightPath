/**
 * Feature 43 Assessments (FR-013 / FR-014 / US-43.8). Route: /hr/work-leave/assessments.
 *
 * Employee view: criteria, the permitted evidence list, ratings with reasons,
 * version history, a response box and an appeal action. Assessor view:
 * criteria shown before and after recording, and the server's conflict-check
 * result. The tab choice is presentation only: the backend decides who may
 * read, respond, appeal or record. No screen shows a pay, promotion,
 * discipline or employment consequence derived from a rating.
 */
import { useCallback, useState, type SyntheticEvent } from 'react';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import AssessmentAssessorView from './AssessmentAssessorView';
import AssessmentLookup from './AssessmentLookup';
import type { WorkLeaveError } from './workLeaveErrors';
import { DeniedState, OfflineBanner } from './WorkLeaveStatus';
import { useOnlineStatus } from './WorkLeaveStatus.helpers';

type View = 'employee' | 'assessor';

export default function AssessmentsPage() {
  const online = useOnlineStatus();
  const [tab, setTab] = useState<View>('employee');
  const [denied, setDenied] = useState<WorkLeaveError | null>(null);
  const onDenied = useCallback((error: WorkLeaveError) => setDenied(error), []);

  if (denied) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <DeniedState title="Assessments unavailable" error={denied} subject="assessment" />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <Typography component="h1" variant="h5" gutterBottom>
        Assessments
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Assessments use published, job-related criteria and permitted evidence. They never decide
        pay, promotion, discipline or employment on their own.
      </Typography>
      {!online && <OfflineBanner />}
      <Tabs
        value={tab}
        onChange={(_e: SyntheticEvent, value: View) => setTab(value)}
        aria-label="Assessment views"
        sx={{ mb: 2, '& .MuiTab-root': { minHeight: 48 } }}
      >
        <Tab value="employee" label="About me" id="assessments-tab-employee" aria-controls="assessments-panel-employee" />
        <Tab value="assessor" label="Assess" id="assessments-tab-assessor" aria-controls="assessments-panel-assessor" />
      </Tabs>
      <div role="tabpanel" id="assessments-panel-employee" aria-labelledby="assessments-tab-employee" hidden={tab !== 'employee'}>
        {tab === 'employee' && <AssessmentLookup mode="employee" online={online} onDenied={onDenied} />}
      </div>
      <div role="tabpanel" id="assessments-panel-assessor" aria-labelledby="assessments-tab-assessor" hidden={tab !== 'assessor'}>
        {tab === 'assessor' && <AssessmentAssessorView online={online} onDenied={onDenied} />}
      </div>
    </Box>
  );
}
