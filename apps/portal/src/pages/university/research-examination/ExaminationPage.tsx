import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type {
  ResearchDefenceRecord,
  ResearchExaminationDecision,
  ResearchExaminerAppointment,
} from '@/lib/api/university/research-examination';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { fetchActProjects } from '@/lib/api/university/research-acts';
import { ResearchEmptyState } from '../research-supervision/ResearchStates';
import { ActChoiceField } from './ActChoiceField';
import { ExaminationOfflineBanner } from './ExaminationFeedback';
import { ExaminerAppointmentPanel } from './ExaminerAppointmentPanel';
import { ReviewReceiptsPanel } from './ReviewReceiptsPanel';
import { DefenceRecordPanel } from './DefenceRecordPanel';
import { DecisionPanel } from './DecisionPanel';
import { ResultIssuancePanel } from './ResultIssuancePanel';
import { DeadlineStateSummary } from './DeadlineStateSummary';

const STEPS = [
  'Examiner appointment',
  'Review receipts',
  'Defence record',
  'Decision',
  'Result',
] as const;

/**
 * View: Examination (registrar, examiner, board) - feature 77 (FR-012, FR-013,
 * FR-014, FR-016; US-77.6, US-77.7, US-77.9). Online-only: every write goes to
 * the NestJS backend, and the backend decides authority for each step.
 */
export default function ResearchExaminationPage() {
  const { organizationId, ownGrants } = useActingSchool();
  if (organizationId) return <Examination key={organizationId} school={organizationId} />;
  if (ownGrants.isLoading) return null;
  return <ResearchEmptyState title="No school to act in" body="This screen needs one school that you act in." />;
}

function Examination({ school }: { school: string }) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [projectId, setProjectId] = useState('');
  const [active, setActive] = useState(0);
  const [appointment, setAppointment] = useState<ResearchExaminerAppointment | null>(null);
  const [appointmentId, setAppointmentId] = useState('');
  const [defence, setDefence] = useState<ResearchDefenceRecord | null>(null);
  const [decision, setDecision] = useState<ResearchExaminationDecision | null>(null);

  /** A new record must appear in the lists the later steps pick from. */
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ['research-act', school] }),
    [queryClient, school],
  );
  const onAppointed = useCallback(
    (value: ResearchExaminerAppointment) => {
      setAppointment(value);
      setAppointmentId(value.id);
      refresh();
    },
    [refresh],
  );
  const onDefence = useCallback(
    (value: ResearchDefenceRecord) => {
      setDefence(value);
      refresh();
    },
    [refresh],
  );
  const onDecision = useCallback(
    (value: ResearchExaminationDecision) => {
      setDecision(value);
      refresh();
    },
    [refresh],
  );

  const openProject = (id: string) => {
    setAppointment(null);
    setAppointmentId('');
    setDefence(null);
    setDecision(null);
    setActive(0);
    setProjectId(id);
  };

  const stepState = [
    appointment ? 'Appointed' : 'Pending',
    appointmentId ? 'See review state' : 'Pending',
    defence ? 'Recorded' : 'Pending',
    decision ? 'Issued' : 'Pending',
    'Board only',
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Examination
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Examiner appointment, review receipts, defence record, decision and research result. Each step needs its own
        authority; a missing step stays pending and is never shown as complete.
      </Typography>

      <ExaminationOfflineBanner online={online} />

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <ActChoiceField
          label="Research project"
          noun="projects"
          empty="No project of this school is waiting for an act of yours."
          listKey={[school, 'examination']}
          fetchPage={(cursor) => fetchActProjects(school, 'examination', cursor)}
          value={projectId}
          onPick={openProject}
        />
        {projectId !== '' && (
          <Box sx={{ mt: 1 }}>
            <DeadlineStateSummary key={projectId} projectId={projectId} online={online} />
          </Box>
        )}
      </Paper>

      {projectId === '' ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" component="p">
            No research project selected
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Pick a research project to manage its examination.
          </Typography>
        </Paper>
      ) : (
        <Box key={projectId}>
          <Stepper nonLinear activeStep={active} alternativeLabel sx={{ mb: 3, overflowX: 'auto', pb: 1 }}>
            {STEPS.map((label, index) => (
              <Step key={label} completed={false}>
                <StepButton
                  onClick={() => setActive(index)}
                  optional={
                    <Typography variant="caption" component="span">
                      {stepState[index]}
                    </Typography>
                  }
                  aria-current={active === index ? 'step' : undefined}
                >
                  {label}
                </StepButton>
              </Step>
            ))}
          </Stepper>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            {/* Panels stay mounted so an unconfirmed attempt keeps its intent across step changes. */}
            <Box hidden={active !== 0}>
              <ExaminerAppointmentPanel school={school} projectId={projectId} online={online} onAppointed={onAppointed} />
            </Box>
            <Box hidden={active !== 1}>
              <ReviewReceiptsPanel
                school={school}
                projectId={projectId}
                online={online}
                appointmentId={appointmentId}
                onAppointmentIdChange={setAppointmentId}
              />
            </Box>
            <Box hidden={active !== 2}>
              <DefenceRecordPanel school={school} projectId={projectId} online={online} onRecorded={onDefence} />
            </Box>
            <Box hidden={active !== 3}>
              <DecisionPanel school={school} projectId={projectId} online={online} defence={defence} onIssued={onDecision} />
            </Box>
            <Box hidden={active !== 4}>
              <ResultIssuancePanel school={school} projectId={projectId} online={online} />
            </Box>
          </Paper>
        </Box>
      )}
    </Box>
  );
}
