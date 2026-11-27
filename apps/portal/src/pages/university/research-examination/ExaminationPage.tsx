import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type {
  ResearchDefenceRecord,
  ResearchExaminationDecision,
  ResearchExaminerAppointment,
} from '@/lib/api/university/research-examination';
import { isUuid } from './examination-form';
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
  const online = useOnlineStatus();
  const [params, setParams] = useSearchParams();
  const projectId = (params.get('project') ?? '').trim();
  const [draftProject, setDraftProject] = useState(projectId);
  const [active, setActive] = useState(0);
  const [appointment, setAppointment] = useState<ResearchExaminerAppointment | null>(null);
  const [appointmentId, setAppointmentId] = useState('');
  const [defence, setDefence] = useState<ResearchDefenceRecord | null>(null);
  const [decision, setDecision] = useState<ResearchExaminationDecision | null>(null);

  const onAppointed = useCallback((value: ResearchExaminerAppointment) => {
    setAppointment(value);
    setAppointmentId(value.id);
  }, []);
  const onDefence = useCallback((value: ResearchDefenceRecord) => setDefence(value), []);
  const onDecision = useCallback((value: ResearchExaminationDecision) => setDecision(value), []);

  const openProject = () => {
    if (!isUuid(draftProject)) return;
    setAppointment(null);
    setAppointmentId('');
    setDefence(null);
    setDecision(null);
    setActive(0);
    setParams({ project: draftProject.trim() });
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
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            openProject();
          }}
          sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}
        >
          <TextField
            label="Research project id"
            value={draftProject}
            onChange={(event) => setDraftProject(event.target.value)}
            error={draftProject.length > 0 && !isUuid(draftProject)}
            helperText={draftProject.length > 0 && !isUuid(draftProject) ? 'Enter the project id (UUID).' : ' '}
            sx={{ flex: '1 1 320px' }}
          />
          <Button type="submit" variant="outlined" disabled={!isUuid(draftProject)} sx={{ mt: 1 }}>
            Open project
          </Button>
        </Box>
        {isUuid(projectId) && (
          <Box sx={{ mt: 1 }}>
            <DeadlineStateSummary key={projectId} projectId={projectId} online={online} />
          </Box>
        )}
      </Paper>

      {!isUuid(projectId) ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" component="p">
            No research project selected
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enter a research project id to manage its examination.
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
              <ExaminerAppointmentPanel projectId={projectId} online={online} onAppointed={onAppointed} />
            </Box>
            <Box hidden={active !== 1}>
              <ReviewReceiptsPanel
                projectId={projectId}
                online={online}
                appointmentId={appointmentId}
                onAppointmentIdChange={setAppointmentId}
              />
            </Box>
            <Box hidden={active !== 2}>
              <DefenceRecordPanel projectId={projectId} online={online} onRecorded={onDefence} />
            </Box>
            <Box hidden={active !== 3}>
              <DecisionPanel projectId={projectId} online={online} defence={defence} onIssued={onDecision} />
            </Box>
            <Box hidden={active !== 4}>
              <ResultIssuancePanel projectId={projectId} online={online} />
            </Box>
          </Paper>
        </Box>
      )}
    </Box>
  );
}
