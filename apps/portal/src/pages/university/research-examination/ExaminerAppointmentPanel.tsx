import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  appointResearchExaminer,
  type ResearchExaminerAppointment,
} from '@/lib/api/university/research-examination';
import { useExaminationSubmit } from './useExaminationSubmit';
import { ActChoiceField } from './ActChoiceField';
import { fetchActPeople } from '@/lib/api/university/research-acts';
import { ExaminationFailureAlert, ExaminationStatusChip } from './ExaminationFeedback';

interface Props {
  school: string;
  projectId: string;
  online: boolean;
  onAppointed: (appointment: ResearchExaminerAppointment) => void;
}

interface Body {
  examiner_id: string;
  external: boolean;
}

/**
 * FR-012 / FR-013 / US-77.6: conflict-checked examiner appointment. The backend
 * runs the conflict and eligibility check under the programme examiner rule; a
 * refusal is shown as a plain-language reason and nothing is shown as appointed.
 * The examiner identity comes back only as a minimised reference.
 */
export function ExaminerAppointmentPanel({ school, projectId, online, onAppointed }: Props) {
  const [examinerId, setExaminerId] = useState('');
  const [external, setExternal] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const send = useCallback(
    async (intentId: string, body: Body) => {
      const appointment = await appointResearchExaminer(projectId, { intent_id: intentId, ...body });
      onAppointed(appointment);
      return appointment;
    },
    [projectId, onAppointed],
  );
  const mutation = useExaminationSubmit<Body, ResearchExaminerAppointment>(send);

  const valid = examinerId !== '';
  const canSubmit = online && valid && !mutation.submitting;

  const confirm = () => {
    setConfirming(false);
    void mutation.submit({ examiner_id: examinerId, external });
  };

  const appointed = mutation.status === 'succeeded' ? mutation.result : null;

  return (
    <Box component="section" aria-labelledby="examiner-appointment-heading">
      <Typography id="examiner-appointment-heading" variant="h6" component="h2" gutterBottom>
        Examiner appointment
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        The backend checks the examiner against the programme examiner rule and declared conflicts. Changing an
        examiner never replaces the examined submission and gives no wider access to research data.
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 520 }}>
        <ActChoiceField
          label="Examiner"
          noun="staff"
          empty="No staff member may examine this project."
          listKey={[school, projectId, 'examiner']}
          fetchPage={(cursor) => fetchActPeople(school, projectId, 'examiner', cursor)}
          value={examinerId}
          onPick={setExaminerId}
          disabled={mutation.locked}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={external}
              onChange={(event) => setExternal(event.target.checked)}
              disabled={mutation.locked}
            />
          }
          label="External examiner (only where the programme rule requires one)"
        />
        <Box>
          <Button variant="contained" onClick={() => setConfirming(true)} disabled={!canSubmit || mutation.locked}>
            Check and appoint
          </Button>
        </Box>
      </Stack>

      <ExaminationFailureAlert
        failure={mutation.failure}
        onRetry={() => void mutation.retry()}
        retryDisabled={!online || mutation.submitting}
      />

      {appointed && (
        <Box sx={{ mt: 2 }} aria-live="polite">
          <ExaminationStatusChip tone="complete" label="Appointed: conflict check passed" />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Examiner reference {appointed.examiner.examinerRef} ({appointed.external ? 'external' : 'internal'}),
            purpose {appointed.examiner.purpose}, examiner rule version {appointed.rule_version}. Appointment id{' '}
            {appointed.id}.
          </Typography>
        </Box>
      )}

      <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="appoint-confirm-title">
        <DialogTitle id="appoint-confirm-title">Appoint this examiner?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The appointment is checked for conflicts and eligibility before it is recorded. If the check fails, no
            appointment is made and you will see the reason.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button onClick={confirm} variant="contained" disabled={!canSubmit}>
            Appoint
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
