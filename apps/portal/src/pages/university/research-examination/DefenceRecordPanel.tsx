import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  RESEARCH_DEFENCE_ATTENDANCE,
  RESEARCH_NO_ACCOMMODATION,
  recordResearchDefence,
  type ResearchDefenceAttendance,
  type ResearchDefenceRecord,
} from '@/lib/api/university/research-examination';
import { useExaminationSubmit } from './useExaminationSubmit';
import { LIMITS, nonBlank } from './examination-form';
import { ActChoiceField } from './ActChoiceField';
import { fetchActRecords } from '@/lib/api/university/research-acts';
import { ExaminationFailureAlert, ExaminationStatusChip } from './ExaminationFeedback';

interface Props {
  school: string;
  projectId: string;
  online: boolean;
  onRecorded: (defence: ResearchDefenceRecord) => void;
}

interface Body {
  defence_interval_id: string;
  attendance: ResearchDefenceAttendance;
  accommodation: string;
  vocabulary_version: string;
}

const ATTENDANCE_LABEL: Record<ResearchDefenceAttendance, string> = {
  attended: 'Attended',
  absent: 'Absent',
  not_recorded: 'Attendance not recorded',
};

/**
 * FR-014 / US-77.7: the defence is recorded against the school-local interval
 * already stored for the project (the interval id), with actual attendance and
 * accommodation kept separate from the schedule, and the programme decision
 * vocabulary version bound to it. Recording a defence never produces a result.
 */
export function DefenceRecordPanel({ school, projectId, online, onRecorded }: Props) {
  const [intervalId, setIntervalId] = useState('');
  const [attendance, setAttendance] = useState<ResearchDefenceAttendance | ''>('');
  const [accommodation, setAccommodation] = useState('');
  const [noAccommodation, setNoAccommodation] = useState(false);
  const [vocabularyVersion, setVocabularyVersion] = useState('');

  const send = useCallback(
    async (intentId: string, body: Body) => {
      const defence = await recordResearchDefence(projectId, { intent_id: intentId, ...body });
      onRecorded(defence);
      return defence;
    },
    [projectId, onRecorded],
  );
  const mutation = useExaminationSubmit<Body, ResearchDefenceRecord>(send);

  const accommodationValue = noAccommodation ? RESEARCH_NO_ACCOMMODATION : accommodation.trim();
  const valid =
    intervalId !== '' &&
    attendance !== '' &&
    nonBlank(accommodationValue, LIMITS.accommodation) &&
    nonBlank(vocabularyVersion, LIMITS.vocabularyVersion);
  const canSubmit = online && valid && !mutation.submitting && !mutation.locked;
  const recorded = mutation.status === 'succeeded' ? mutation.result : null;

  const submit = () => {
    if (attendance === '') return;
    void mutation.submit({
      defence_interval_id: intervalId,
      attendance,
      accommodation: accommodationValue,
      vocabulary_version: vocabularyVersion.trim(),
    });
  };

  return (
    <Box component="section" aria-labelledby="defence-record-heading">
      <Typography id="defence-record-heading" variant="h6" component="h2" gutterBottom>
        Defence record
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Record the defence against the school-local interval already scheduled for this project. Scheduling or absence
        alone never produces a result.
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 520 }}>
        <ActChoiceField
          label="Scheduled defence time"
          noun="defence times"
          empty="No defence time is scheduled for this project."
          listKey={[school, projectId, 'interval']}
          fetchPage={(cursor) => fetchActRecords(school, projectId, 'interval', cursor)}
          value={intervalId}
          onPick={setIntervalId}
          disabled={mutation.locked}
        />
        <TextField
          select
          label="Actual attendance"
          value={attendance}
          onChange={(event) => setAttendance(event.target.value as ResearchDefenceAttendance)}
          helperText="Recorded separately from the scheduled interval."
          disabled={mutation.locked}
          required
        >
          {RESEARCH_DEFENCE_ATTENDANCE.map((value) => (
            <MenuItem key={value} value={value}>
              {ATTENDANCE_LABEL[value]}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox checked={noAccommodation} onChange={(e) => setNoAccommodation(e.target.checked)} disabled={mutation.locked} />
          }
          label="No accommodation was requested"
        />
        <TextField
          label="Accommodation provided"
          value={noAccommodation ? '' : accommodation}
          onChange={(event) => setAccommodation(event.target.value)}
          disabled={noAccommodation || mutation.locked}
          multiline
          minRows={2}
          inputProps={{ maxLength: LIMITS.accommodation }}
          helperText={noAccommodation ? 'Recorded as none.' : 'State the accommodation, or tick the box above.'}
          required={!noAccommodation}
        />
        <TextField
          label="Programme decision vocabulary version"
          value={vocabularyVersion}
          onChange={(event) => setVocabularyVersion(event.target.value)}
          inputProps={{ maxLength: LIMITS.vocabularyVersion }}
          helperText="The approved vocabulary version for this programme. There is no default."
          disabled={mutation.locked}
          required
        />
        <Box>
          <Button variant="contained" onClick={submit} disabled={!canSubmit}>
            Record defence
          </Button>
        </Box>
      </Stack>

      <ExaminationFailureAlert failure={mutation.failure} onRetry={() => void mutation.retry()} retryDisabled={!online} />

      {recorded && (
        <Box sx={{ mt: 2 }} aria-live="polite">
          <ExaminationStatusChip
            tone={recorded.attendance === 'attended' ? 'complete' : 'pending'}
            label={`Defence recorded: ${ATTENDANCE_LABEL[recorded.attendance]}`}
          />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Defence record id {recorded.id}, bound to vocabulary version {recorded.vocabulary_version}.{' '}
            {recorded.attendance === 'attended'
              ? 'The appointed examiner can now issue a reasoned decision.'
              : 'No decision can be issued without an attended defence.'}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
