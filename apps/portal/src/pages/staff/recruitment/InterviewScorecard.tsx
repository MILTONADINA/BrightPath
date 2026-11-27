/**
 * US-32.3: interviews and background checks preserve accommodations and
 * dispute rights (features/feature-32-recruitment.md). Every interviewer scores
 * against the same approved criterion version (the published requisition
 * revision); the backend refuses any other version. Notes are minimised and
 * accommodations are recorded separately with a restricted audience. The page
 * never shows a score total or ranking.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { recordAccommodation, recordAssessment } from '@/lib/api/recruitment';
import { ApplicationPicker } from './components/ApplicationPicker';
import { BackgroundCheckList } from './components/BackgroundCheckList';
import { RecruitmentErrorAlert, RecruitmentOfflineAlert, RecruitmentPageHeader } from './components/RecruitmentStatus';
import { useRequisitionById } from './components/recruitment-queries';
import { useRecruitmentAction } from './components/useRecruitmentIntent';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

const NUMBER = /^-?\d+(\.\d+)?$/;

export default function InterviewScorecard() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [requisitionId, setRequisitionId] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [accommodation, setAccommodation] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const { requisition } = useRequisitionById(requisitionId);
  const scoreAction = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));
  const accommodationAction = useRecruitmentAction();

  const criteria = requisition?.essential_criteria ?? [];
  const allScored = criteria.length > 0 && criteria.every((criterion) => NUMBER.test(scores[criterion] ?? ''));

  const submitScores = async () => {
    if (!requisition || !applicationId || !allScored) return;
    const numeric = Object.fromEntries(criteria.map((criterion) => [criterion, Number(scores[criterion])]));
    const result = await scoreAction.run(`assessment:${applicationId}:${requisition.revision}`, (intent) =>
      recordAssessment(applicationId, {
        criterion_version: requisition.revision,
        scores: numeric,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }, intent));
    if (result) setSaved('Scorecard recorded.');
  };

  const submitAccommodation = async () => {
    if (!applicationId || !accommodation.trim()) return;
    const result = await accommodationAction.run(`accommodation:${applicationId}`, (intent) =>
      recordAccommodation(applicationId, accommodation.trim(), intent));
    if (result) {
      setAccommodation('');
      setSaved('Accommodation recorded separately.');
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Interview scorecard"
        description="Score each essential criterion of the approved version. Only per-criterion scores are shown."
      />
      {!online && <RecruitmentOfflineAlert />}
      <ApplicationPicker
        requisitionId={requisitionId}
        applicationId={applicationId}
        onChange={(next) => {
          setRequisitionId(next.requisitionId);
          setApplicationId(next.applicationId);
          setScores({});
          setNotes('');
          setSaved(null);
        }}
      />
      {saved && <Alert severity="success" role="status">{saved}</Alert>}

      {requisition && applicationId && (
        <>
          <Paper sx={{ p: 2 }} aria-label="Scorecard">
            <Typography component="h2" variant="h6">Scorecard</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
              Criterion version: revision {requisition.revision}. Every interviewer uses this same version.
            </Typography>
            {scoreAction.error !== null && <RecruitmentErrorAlert error={scoreAction.error} />}
            {criteria.length === 0 ? (
              <Alert severity="warning">This requisition has no essential criteria to score.</Alert>
            ) : (
              <Box
                component="form"
                noValidate
                onSubmit={(event) => { event.preventDefault(); void submitScores(); }}
                sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
              >
                {criteria.map((criterion) => (
                  <TextField
                    key={criterion}
                    label={criterion}
                    value={scores[criterion] ?? ''}
                    onChange={(event) => setScores((prev) => ({ ...prev, [criterion]: event.target.value }))}
                    inputProps={{ inputMode: 'decimal' }}
                    helperText="Use the scale your school approved for this criterion."
                  />
                ))}
                <TextField
                  label="Interview notes (minimised)"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value.slice(0, 500))}
                  multiline
                  minRows={2}
                  helperText={`${notes.length}/500. Record only job-related observations. Do not include accommodation or health details.`}
                />
                <Box>
                  <Button type="submit" variant="contained" disabled={!online || !allScored || scoreAction.busy !== null}>
                    Record scorecard
                  </Button>
                </Box>
              </Box>
            )}
          </Paper>

          <Paper sx={{ p: 2 }} aria-label="Accommodations">
            <Typography component="h2" variant="h6">Accommodations</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
              Kept apart from the scorecard and visible only to its restricted audience.
            </Typography>
            {accommodationAction.error !== null && <RecruitmentErrorAlert error={accommodationAction.error} />}
            <TextField
              label="Accommodation provided"
              value={accommodation}
              onChange={(event) => setAccommodation(event.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
            <Button
              sx={{ mt: 1 }}
              onClick={() => { void submitAccommodation(); }}
              disabled={!online || !accommodation.trim() || accommodationAction.busy !== null}
            >
              Record accommodation
            </Button>
          </Paper>

          <BackgroundCheckList applicationId={applicationId} />
        </>
      )}
    </Box>
  );
}
