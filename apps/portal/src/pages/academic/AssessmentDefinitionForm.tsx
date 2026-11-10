/**
 * Assessment definition form (US-02.2, BP-ASSESSMENT-DEFINE-001). Defines an assessment bound to
 * one published grading policy version. Scores are never entered here; a blank score is never zero.
 */
import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import {
  CALENDAR_DATE_PATTERN,
  EXACT_DECIMAL_PATTERN,
  NON_NEGATIVE_DECIMAL_PATTERN,
  OFFLINE_COPY,
  UUID_PATTERN,
  isPositiveDecimal,
  isWeightInRange,
  isOnline,
  httpStatus,
  newIntentId,
  refusalMessage,
  type AssessmentPolicyVersion,
  type KeysetPage,
} from './assessment-screen-shared';

interface DefinitionDraft {
  period_id: string;
  subject_id: string;
  cohort_id: string;
  component_key: string;
  policy_version_id: string;
  max_score: string;
  unit: string;
  weight: string;
  assessment_date: string;
}

const EMPTY_DRAFT: DefinitionDraft = {
  period_id: '',
  subject_id: '',
  cohort_id: '',
  component_key: '',
  policy_version_id: '',
  max_score: '',
  unit: '',
  weight: '',
  assessment_date: '',
};

function validateDefinitionDraft(draft: DefinitionDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const key of ['period_id', 'subject_id', 'cohort_id'] as const) {
    if (!UUID_PATTERN.test(draft[key])) errors[key] = 'Enter the identifier shown for this item.';
  }
  if (draft.component_key.trim() === '') errors.component_key = 'Name the component.';
  if (draft.policy_version_id === '')
    errors.policy_version_id = 'Choose the grading policy version.';
  if (draft.max_score === '') {
    errors.max_score = 'Enter the maximum score. A blank maximum is not zero.';
  } else if (!EXACT_DECIMAL_PATTERN.test(draft.max_score) || draft.max_score.startsWith('-')) {
    errors.max_score = 'Enter a plain decimal number.';
  } else if (!isPositiveDecimal(draft.max_score)) {
    errors.max_score = 'The maximum score must be greater than zero.';
  }
  if (draft.unit.trim() === '') errors.unit = 'Enter a unit for the assessment.';
  if (!NON_NEGATIVE_DECIMAL_PATTERN.test(draft.weight)) {
    errors.weight = 'Enter the weight as a plain decimal number.';
  } else if (!isWeightInRange(draft.weight)) {
    errors.weight = 'The weight must be greater than zero and at most 100.';
  }
  if (!CALENDAR_DATE_PATTERN.test(draft.assessment_date)) {
    errors.assessment_date = 'Enter the assessment date as YYYY-MM-DD.';
  }
  return errors;
}

export default function AssessmentDefinitionForm() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [draft, setDraft] = useState<DefinitionDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One intent per open form: a retry after a lost response reuses it (INV-CONC-006).
  const [intentId, setIntentId] = useState(newIntentId);
  const [online, setOnline] = useState(isOnline);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const policiesQuery = useQuery({
    queryKey: ['assessment-policies', organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentPolicyVersion>>(
        '/academic/assessment-policies',
        { params: { organization_id: organizationId, limit: 25 } }
      );
      return response.data;
    },
  });
  const policies = (policiesQuery.data?.items ?? []).filter((p) => p.effective_to === null);

  const update = (patch: Partial<DefinitionDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const found = validateDefinitionDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || !organizationId || !online) return;
    setSaving(true);
    try {
      await backendApi.post(
        '/academic/assessments',
        {
          organization_id: organizationId,
          period_id: draft.period_id,
          subject_id: draft.subject_id,
          cohort_id: draft.cohort_id,
          component_key: draft.component_key.trim(),
          policy_version_id: draft.policy_version_id,
          max_score: draft.max_score,
          unit: draft.unit.trim(),
          weight: draft.weight,
          assessment_date: draft.assessment_date,
          intent_id: intentId,
        },
        { headers: { 'Idempotency-Key': intentId } }
      );
      setDraft(EMPTY_DRAFT);
      setIntentId(newIntentId());
      setServerError(null);
      setNotice('Assessment defined.');
    } catch (error) {
      // Keep the draft and intent: a retry with the same key cannot define a second assessment.
      setServerError(refusalMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (!organizationId) {
    return <Alert severity="warning">No school is selected for this account.</Alert>;
  }
  if (policiesQuery.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label="Loading grading policies" />
      </Box>
    );
  }
  if (policiesQuery.isError) {
    return (
      <Alert severity="error">
        {httpStatus(policiesQuery.error) === 403
          ? 'You do not have permission to define assessments.'
          : 'The grading policy could not be loaded. Try again.'}
      </Alert>
    );
  }

  return (
    <Stack spacing={3} sx={{ p: 3 }}>
      <Typography variant="h5" component="h1">
        Define an assessment
      </Typography>
      {!online && (
        <Alert severity="warning" role="status">
          {OFFLINE_COPY}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" role="status">
          {notice}
        </Alert>
      )}
      {serverError && (
        <Alert severity="error" role="alert">
          {serverError}
        </Alert>
      )}

      {policies.length === 0 ? (
        <Alert severity="info">No grading policy is published for this school yet.</Alert>
      ) : (
        <Box component="form" noValidate onSubmit={handleSubmit} aria-label="Define assessment">
          <Stack spacing={2}>
            <TextField
              select
              label="Grading policy version"
              value={draft.policy_version_id}
              onChange={(e) => update({ policy_version_id: e.target.value })}
              error={Boolean(errors.policy_version_id)}
              helperText={errors.policy_version_id}
            >
              {policies.map((policy) => (
                <MenuItem key={policy.id} value={policy.id}>
                  Version {policy.version}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Academic period ID"
              value={draft.period_id}
              onChange={(e) => update({ period_id: e.target.value })}
              error={Boolean(errors.period_id)}
              helperText={errors.period_id}
            />
            <TextField
              label="Subject ID"
              value={draft.subject_id}
              onChange={(e) => update({ subject_id: e.target.value })}
              error={Boolean(errors.subject_id)}
              helperText={errors.subject_id}
            />
            <TextField
              label="Cohort ID"
              value={draft.cohort_id}
              onChange={(e) => update({ cohort_id: e.target.value })}
              error={Boolean(errors.cohort_id)}
              helperText={errors.cohort_id}
            />
            <TextField
              label="Component"
              value={draft.component_key}
              onChange={(e) => update({ component_key: e.target.value })}
              error={Boolean(errors.component_key)}
              helperText={errors.component_key}
            />
            <TextField
              label="Maximum score"
              value={draft.max_score}
              onChange={(e) => update({ max_score: e.target.value })}
              error={Boolean(errors.max_score)}
              helperText={errors.max_score}
              inputProps={{ inputMode: 'decimal' }}
            />
            <TextField
              label="Unit"
              value={draft.unit}
              onChange={(e) => update({ unit: e.target.value })}
              error={Boolean(errors.unit)}
              helperText={errors.unit}
            />
            <TextField
              label="Weight (percentage points)"
              value={draft.weight}
              onChange={(e) => update({ weight: e.target.value })}
              error={Boolean(errors.weight)}
              helperText={errors.weight}
              inputProps={{ inputMode: 'decimal' }}
            />
            <TextField
              label="Assessment date"
              type="date"
              value={draft.assessment_date}
              onChange={(e) => update({ assessment_date: e.target.value })}
              error={Boolean(errors.assessment_date)}
              helperText={errors.assessment_date}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Box>
              <Button type="submit" variant="contained" disabled={saving || !online}>
                Save assessment
              </Button>
            </Box>
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
