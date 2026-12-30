/**
 * FR-013: publish job-related criteria and the evidence kinds they permit.
 * Published criteria are what a later assessment must cite exactly.
 */
import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  publishAssessmentCriteria,
  type WorkLeaveCriteriaVersion,
  type WorkLeaveCriterion,
} from '@/lib/api/work-leave/assessments';
import { newWorkLeaveIntentId } from '@/lib/api/work-leave/timesheets';
import { classifyWorkLeaveError, isDeniedKind, type WorkLeaveError } from './workLeaveErrors';
import { InlineError } from './WorkLeaveStatus';

export const WORK_LEAVE_CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AssessmentCriteriaFormProps {
  online: boolean;
  onPublished: (row: WorkLeaveCriteriaVersion) => void;
  onDenied: (error: WorkLeaveError) => void;
}

export default function AssessmentCriteriaForm({ online, onPublished, onDenied }: AssessmentCriteriaFormProps) {
  const [organizationId, setOrganizationId] = useState('');
  const [purpose, setPurpose] = useState('DEVELOPMENT');
  const [criteria, setCriteria] = useState<WorkLeaveCriterion[]>([{ code: '', description: '' }]);
  const [sources, setSources] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WorkLeaveError | null>(null);
  const [pending, setPending] = useState<{ digest: string; intent: string } | null>(null);

  const sourceList = sources.split(',').map((s) => s.trim()).filter(Boolean);
  const valid =
    UUID.test(organizationId.trim()) &&
    WORK_LEAVE_CODE.test(purpose) &&
    criteria.length >= 1 &&
    criteria.length <= 30 &&
    criteria.every((c) => WORK_LEAVE_CODE.test(c.code) && c.description.trim().length > 0 && c.description.length <= 300) &&
    new Set(criteria.map((c) => c.code)).size === criteria.length &&
    sourceList.length <= 20 &&
    sourceList.every((s) => WORK_LEAVE_CODE.test(s));

  const update = (i: number, patch: Partial<WorkLeaveCriterion>) =>
    setCriteria((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy || !online) return;
    const input = {
      organization_id: organizationId.trim(),
      purpose,
      criteria: criteria.map((c) => ({ code: c.code, description: c.description.trim() })),
      permitted_sources: sourceList,
    };
    const digest = JSON.stringify(input);
    const intent = pending?.digest === digest ? pending.intent : newWorkLeaveIntentId();
    setPending({ digest, intent });
    setBusy(true);
    setError(null);
    try {
      const row = await publishAssessmentCriteria(input, intent);
      setPending(null);
      onPublished(row);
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
    <Paper component="form" variant="outlined" onSubmit={(event) => { void submit(event); }} sx={{ p: 2, mb: 2 }} aria-labelledby="criteria-form-title">
      <Typography id="criteria-form-title" component="h2" variant="h6" gutterBottom>
        1. Publish the criteria
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Criteria must be job-related. Only the evidence kinds listed here may be cited.
      </Typography>
      {error && <InlineError error={error} subject="assessment" />}
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="School ID" required value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}
            error={organizationId !== '' && !UUID.test(organizationId.trim())} sx={{ flex: 1 }} />
          <TextField label="Purpose" required value={purpose} onChange={(e) => setPurpose(e.target.value.toUpperCase())}
            error={!WORK_LEAVE_CODE.test(purpose)} helperText="For example DEVELOPMENT" />
        </Stack>
        {criteria.map((c, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
            <TextField label={`Criterion ${i + 1} code`} required value={c.code}
              onChange={(e) => update(i, { code: e.target.value.toUpperCase() })}
              error={c.code !== '' && !WORK_LEAVE_CODE.test(c.code)} helperText="Capitals, digits and _" />
            <TextField label={`Criterion ${i + 1} description`} required value={c.description} sx={{ flex: 1 }}
              onChange={(e) => update(i, { description: e.target.value })} slotProps={{ htmlInput: { maxLength: 300 } }} />
            <IconButton aria-label={`Remove criterion ${i + 1}`} onClick={() => setCriteria((p) => p.filter((_, j) => j !== i))}
              disabled={criteria.length === 1} sx={{ width: 48, height: 48 }}>
              <DeleteOutline />
            </IconButton>
          </Stack>
        ))}
        <Button onClick={() => setCriteria((p) => [...p, { code: '', description: '' }])} disabled={criteria.length >= 30}
          sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
          Add criterion
        </Button>
        <TextField label="Permitted evidence kinds" value={sources} onChange={(e) => setSources(e.target.value.toUpperCase())}
          helperText="Comma-separated, for example LESSON_OBSERVATION. Evidence not listed cannot be cited." />
        <Button type="submit" variant="contained" disabled={!valid || busy || !online} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
          Publish criteria
        </Button>
      </Stack>
    </Paper>
  );
}
