/**
 * FR-013 / FR-014: record an assessment (or correct one as a new linked
 * version) under the exact criteria shown above it. The server runs the
 * conflict check; its result is shown to the assessor. No field here names
 * pay, promotion, discipline or employment.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  recordAssessment,
  type WorkLeaveAssessmentRecorded,
  type WorkLeaveCriteriaVersion,
  type WorkLeaveRating,
  type WorkLeaveSourceRef,
} from '@/lib/api/work-leave/assessments';
import { newWorkLeaveIntentId } from '@/lib/api/work-leave/timesheets';
import AssessmentCriteriaList from './AssessmentCriteriaList';
import AssessmentConflictResult from './AssessmentConflictResult';
import { classifyWorkLeaveError, isDeniedKind, type WorkLeaveError } from './workLeaveErrors';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AssessmentRecordFormProps {
  criteria: WorkLeaveCriteriaVersion;
  online: boolean;
  onDenied: (error: WorkLeaveError) => void;
  onReview: (assessmentId: string) => void;
}

export default function AssessmentRecordForm({ criteria, online, onDenied, onReview }: AssessmentRecordFormProps) {
  const [staffId, setStaffId] = useState('');
  const [ratings, setRatings] = useState<Record<string, string>>({});
  const [sources, setSources] = useState<WorkLeaveSourceRef[]>([]);
  const [reasons, setReasons] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const [assessmentId, setAssessmentId] = useState('');
  const [expectedVersion, setExpectedVersion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WorkLeaveError | null>(null);
  const [recorded, setRecorded] = useState<{ result: WorkLeaveAssessmentRecorded; ratings: WorkLeaveRating[] } | null>(null);
  const [pending, setPending] = useState<{ digest: string; intent: string } | null>(null);

  const ratingList: WorkLeaveRating[] = criteria.criteria
    .filter((c) => (ratings[c.code] ?? '').trim())
    .map((c) => ({ criterion_code: c.code, rating: ratings[c.code].trim() }));
  const versionNumber = Number(expectedVersion);
  const valid =
    UUID.test(staffId.trim()) &&
    ratingList.length >= 1 &&
    ratingList.every((r) => r.rating.length <= 40) &&
    reasons.trim().length > 0 &&
    sources.length <= 30 &&
    sources.every((s) => criteria.permitted_sources.includes(s.kind) && s.ref.trim() && s.version.trim()) &&
    (!correcting || (UUID.test(assessmentId.trim()) && Number.isInteger(versionNumber) && versionNumber >= 1));

  const updateSource = (i: number, patch: Partial<WorkLeaveSourceRef>) =>
    setSources((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy || !online) return;
    const input = {
      staff_id: staffId.trim(),
      purpose: criteria.purpose,
      criteria_version_id: criteria.id,
      source_refs: sources.map((s) => ({ kind: s.kind, ref: s.ref.trim(), version: s.version.trim() })),
      ratings: ratingList,
      reasons,
      ...(correcting ? { assessment_id: assessmentId.trim(), expected_version: versionNumber } : {}),
    };
    const digest = JSON.stringify(input);
    const intent = pending?.digest === digest ? pending.intent : newWorkLeaveIntentId();
    setPending({ digest, intent });
    setBusy(true);
    setError(null);
    setRecorded(null);
    try {
      const result = await recordAssessment(input, intent);
      setPending(null);
      setRecorded({ result, ratings: ratingList });
    } catch (err) {
      const classified = classifyWorkLeaveError(err);
      if (classified.kind !== 'offline') setPending(null);
      if (isDeniedKind(classified.kind)) onDenied(classified);
      else setError(classified);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper component="form" variant="outlined" onSubmit={(event) => { void submit(event); }} sx={{ p: 2, mb: 2 }} aria-labelledby="record-form-title">
      <Typography id="record-form-title" component="h2" variant="h6" gutterBottom>
        2. Record the assessment
      </Typography>
      <AssessmentCriteriaList
        heading="Criteria for this assessment"
        criteria={criteria.criteria}
        criteriaVersionLabel={`${criteria.purpose}, criteria version ${criteria.version}`}
        permittedSources={criteria.permitted_sources}
      />
      <Stack spacing={2} sx={{ mt: 2 }}>
        <TextField label="Staff ID of the person assessed" required value={staffId} onChange={(e) => setStaffId(e.target.value)}
          error={staffId !== '' && !UUID.test(staffId.trim())} />
        {criteria.criteria.map((c) => (
          <TextField key={c.code} label={`Rating for ${c.code}`} value={ratings[c.code] ?? ''}
            onChange={(e) => setRatings((prev) => ({ ...prev, [c.code]: e.target.value }))}
            slotProps={{ htmlInput: { maxLength: 40 } }} helperText={c.description} />
        ))}
        {sources.map((s, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField select label={`Evidence ${i + 1} kind`} value={s.kind} onChange={(e) => updateSource(i, { kind: e.target.value })}
              sx={{ minWidth: 200 }}>
              {criteria.permitted_sources.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
            </TextField>
            <TextField label={`Evidence ${i + 1} reference`} value={s.ref} onChange={(e) => updateSource(i, { ref: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 120 } }} sx={{ flex: 1 }} />
            <TextField label={`Evidence ${i + 1} version`} value={s.version} onChange={(e) => updateSource(i, { version: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 40 } }} />
            <Button onClick={() => setSources((p) => p.filter((_, j) => j !== i))} sx={{ minHeight: 48 }}>Remove</Button>
          </Stack>
        ))}
        <Button onClick={() => setSources((p) => [...p, { kind: criteria.permitted_sources[0] ?? '', ref: '', version: '' }])}
          disabled={criteria.permitted_sources.length === 0 || sources.length >= 30} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
          Add permitted evidence
        </Button>
        <TextField label="Reasons" required multiline minRows={3} value={reasons} onChange={(e) => setReasons(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }} helperText={`${reasons.length}/2000`} />
        <FormControlLabel control={<Switch checked={correcting} onChange={(e) => setCorrecting(e.target.checked)} />}
          label="This corrects an existing assessment (saved as a new linked version)" />
        {correcting && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Assessment ID" required value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} sx={{ flex: 1 }} />
            <TextField label="Current version" required type="number" value={expectedVersion}
              onChange={(e) => setExpectedVersion(e.target.value)} slotProps={{ htmlInput: { min: 1, step: 1 } }} />
          </Stack>
        )}
        <Button type="submit" variant="contained" disabled={!valid || busy || !online} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
          {correcting ? 'Save correction' : 'Record assessment'}
        </Button>
      </Stack>

      <AssessmentConflictResult
        error={error}
        recorded={!!recorded}
        onReview={correcting && UUID.test(assessmentId.trim()) ? () => onReview(assessmentId.trim()) : undefined}
      />
      {recorded && (
        <>
          <Alert severity="success" role="status" sx={{ mt: 2 }}>
            Recorded as version {recorded.result.version}
            {recorded.result.corrects_version_id ? ', linked to the version it corrects' : ''}. Assessment ID{' '}
            {recorded.result.assessment_id}. This does not change pay, promotion, discipline or employment.
          </Alert>
          <AssessmentCriteriaList
            heading="Criteria and ratings recorded"
            criteria={criteria.criteria}
            criteriaVersionLabel={`${criteria.purpose}, criteria version ${criteria.version}`}
            ratings={recorded.ratings}
          />
        </>
      )}
    </Paper>
  );
}
