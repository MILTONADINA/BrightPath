/**
 * Assessment definition form (US-02.2, BP-ASSESSMENT-DEFINE-001). Defines an assessment bound to
 * one published grading policy version. Period, subject and cohort pickers offer only the caller's
 * live assignments; with none, the form shows the no-assignment empty state and no fields.
 * Scores are never entered here; a blank score is never zero.
 */
import { useState, type FormEvent } from 'react';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import {
  OFFLINE_COPY,
  httpStatus,
  newIntentId,
  refusalMessage,
} from './assessment-screen-shared';
import {
  EMPTY_DEFINITION_DRAFT,
  assignmentPairs,
  collisionMessage,
  validateDefinitionDraft,
  valuesBody,
  type DefinitionDraft,
} from './assessment-definition-draft';
import { useAssessmentAssignments, useAssessmentPolicies } from './assessment-definition-queries';
import AssessmentDefinitionValueFields from './AssessmentDefinitionValueFields';
import { useOnlineStatus } from './useOnlineStatus';

export const NO_ASSIGNMENT_COPY =
  'You have no subject and cohort assignment for the current period.';

export default function AssessmentDefinitionForm() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<DefinitionDraft>(EMPTY_DEFINITION_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One intent per open form: a retry after a lost response reuses it (INV-CONC-006).
  const [intentId, setIntentId] = useState(newIntentId);
  const online = useOnlineStatus();
  useUnsavedInputGuard(saving || JSON.stringify(draft) !== JSON.stringify(EMPTY_DEFINITION_DRAFT), JSON.stringify(draft));
  const guardedLeave = useGuardedLeave();

  const policiesQuery = useAssessmentPolicies(organizationId);
  const assignmentsQuery = useAssessmentAssignments(organizationId);
  const policies = (policiesQuery.data?.items ?? []).filter((p) => p.effective_to === null);
  const pairs = assignmentPairs(assignmentsQuery.data?.items ?? []);
  const pair = pairs.find((p) => p.key === draft.pair_key);

  const update = (patch: Partial<DefinitionDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const found = validateDefinitionDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || !organizationId || !online || !pair) return;
    setSaving(true);
    try {
      await backendApi.post(
        '/academic/assessments',
        {
          organization_id: organizationId,
          period_id: draft.period_id,
          subject_id: pair.subject_id,
          cohort_id: pair.cohort_id,
          component_key: draft.component_key.trim(),
          ...valuesBody(draft),
          intent_id: intentId,
        },
        { headers: { 'Idempotency-Key': intentId } }
      );
      setDraft((latest) => JSON.stringify(latest) === JSON.stringify(draft) ? EMPTY_DEFINITION_DRAFT : latest);
      setIntentId(newIntentId());
      setServerError(null);
      setNotice('Assessment defined.');
      void queryClient.invalidateQueries({ queryKey: ['assessment-definitions'] });
    } catch (error) {
      // Keep the draft and intent: a retry with the same key cannot define a second assessment.
      setServerError(
        collisionMessage(error, [], {
          subject_id: pair.subject_id,
          cohort_id: pair.cohort_id,
          period_id: draft.period_id,
          component_key: draft.component_key,
        }) ?? refusalMessage(error)
      );
    } finally {
      setSaving(false);
    }
  };

  if (!organizationId) {
    return <Alert severity="warning">No school is selected for this account.</Alert>;
  }
  if (policiesQuery.isPending || assignmentsQuery.isPending) {
    return (
      <Stack spacing={2} sx={{ p: 3 }} aria-busy="true" aria-label="Loading assessment form">
        <Skeleton variant="rounded" height={56} />
        <Skeleton variant="rounded" height={56} />
        <Button variant="contained" disabled>
          Save assessment
        </Button>
      </Stack>
    );
  }
  const loadError = policiesQuery.error ?? assignmentsQuery.error;
  if (loadError) {
    return (
      <Alert
        severity="error"
        action={
          httpStatus(loadError) === 403 ? undefined : (
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                void policiesQuery.refetch();
                void assignmentsQuery.refetch();
              }}
            >
              Retry
            </Button>
          )
        }
      >
        {httpStatus(loadError) === 403
          ? 'You do not have permission to define assessments.'
          : 'The assessment form could not be loaded. Try again.'}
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

      {pairs.length === 0 ? (
        <Alert severity="info">{NO_ASSIGNMENT_COPY}</Alert>
      ) : policies.length === 0 ? (
        <Alert severity="info">No grading policy is published for this school yet.</Alert>
      ) : (
        <Box component="form" noValidate onSubmit={(event) => { void handleSubmit(event); }} aria-label="Define assessment">
          <Stack spacing={2}>
            <TextField
              select
              label="Subject and cohort"
              value={draft.pair_key}
              onChange={(e) => { const value = e.target.value; void guardedLeave(async () => update({ pair_key: value, period_id: '', responsible_actor_ids: [] })); }}
              error={Boolean(errors.pair_key)}
              helperText={errors.pair_key}
            >
              {pairs.map((p) => (
                <MenuItem key={p.key} value={p.key}>
                  {p.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Academic period"
              value={draft.period_id}
              disabled={!pair}
              onChange={(e) => { const value = e.target.value; void guardedLeave(async () => update({ period_id: value, responsible_actor_ids: [] })); }}
              error={Boolean(errors.period_id)}
              helperText={errors.period_id}
            >
              {(pair?.periods ?? []).map((period) => (
                <MenuItem key={period.id} value={period.id}>
                  {period.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Component"
              value={draft.component_key}
              onChange={(e) => update({ component_key: e.target.value })}
              error={Boolean(errors.component_key)}
              helperText={errors.component_key}
            />
            <AssessmentDefinitionValueFields
              values={draft}
              errors={errors}
              policies={policies}
              holderScope={
                pair && draft.period_id
                  ? {
                      organizationId,
                      subject_id: pair.subject_id,
                      cohort_id: pair.cohort_id,
                      period_id: draft.period_id,
                    }
                  : null
              }
              onChange={update}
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
