/**
 * Grading policy versions (US-02.1, BP-ASSESSMENT-POLICY-001). Publishes the first version of
 * the school's rule, or supersedes the current one with a compare-and-set base_version. The
 * school's values come only from its signed policy: nothing is pre-filled (LB-07-ACADEMIC).
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { PublicationPolicySection } from '@/components/academic-publication-policy/PublicationPolicySection';
import { backendApi } from '@/lib/backend-api';
import {
  OFFLINE_COPY,
  ROUNDING_POLICY_OPTIONS,
  httpStatus,
  isOnline,
  newIntentId,
  refusalMessage,
  type AssessmentPolicyVersion,
  type AssessmentWeight,
  type KeysetPage,
} from './assessment-screen-shared';
import { AssessmentPolicyVersionTable, SupersedeConfirmDialog } from './AssessmentPolicyPanels';
import {
  EMPTY_DRAFT,
  STATUS_KEYS,
  STATUS_LABELS,
  toPolicyBody,
  validatePolicyDraft,
  type PolicyDraft,
} from './assessment-policy-draft';

function currentVersionOf(items: AssessmentPolicyVersion[]): AssessmentPolicyVersion | undefined {
  return items.find((policy) => policy.effective_to === null);
}

function GradingPolicySection() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<PolicyDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [intentId, setIntentId] = useState(newIntentId);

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
  const items = policiesQuery.data?.items ?? [];
  const current = currentVersionOf(items);

  const save = useMutation({
    mutationFn: async (body: ReturnType<typeof toPolicyBody>) => {
      const headers = { 'Idempotency-Key': intentId };
      if (current) {
        return backendApi.post(
          `/academic/assessment-policies/${current.id}/supersede`,
          { ...body, base_version: current.version },
          { headers }
        );
      }
      return backendApi.post('/academic/assessment-policies', body, { headers });
    },
    onSuccess: (_response, body) => {
      setDraft((latest) => JSON.stringify(toPolicyBody(latest, organizationId ?? '', intentId)) === JSON.stringify(body) ? EMPTY_DRAFT : latest);
      setIntentId(newIntentId());
      setServerError(null);
      setConfirming(false);
      setNotice('Grading policy saved.');
      void queryClient.invalidateQueries({ queryKey: ['assessment-policies'] });
    },
    onError: (error) => {
      setConfirming(false);
      setNotice(null);
      // The intent is kept on failure so a retry with the same key cannot publish twice.
      setServerError(refusalMessage(error));
    },
  });

  useUnsavedInputGuard(save.isPending || JSON.stringify(draft) !== JSON.stringify(EMPTY_DRAFT), JSON.stringify(draft));
  const update = (patch: Partial<PolicyDraft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const updateWeight = (index: number, patch: Partial<AssessmentWeight>) =>
    update({
      weights: draft.weights.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const found = validatePolicyDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || !organizationId) return;
    if (current) {
      setConfirming(true);
      return;
    }
    save.mutate(toPolicyBody(draft, organizationId, intentId));
  };

  if (!organizationId) {
    return <Alert severity="warning">No school is selected for this account.</Alert>;
  }
  if (policiesQuery.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label="Loading grading policy" />
      </Box>
    );
  }
  if (policiesQuery.isError) {
    const denied = httpStatus(policiesQuery.error) === 403;
    return (
      <Alert
        severity="error"
        action={
          denied ? undefined : (
            <Button color="inherit" size="small" onClick={() => void policiesQuery.refetch()}>
              Retry
            </Button>
          )
        }
      >
        {denied
          ? 'You do not have permission to view the grading policy.'
          : 'The grading policy could not be loaded. Try again.'}
      </Alert>
    );
  }

  return (
    <Stack spacing={3} sx={{ p: 3 }}>
      <Typography variant="h5" component="h2">
        Grading policy
      </Typography>

      {items.length === 0 ? (
        <Alert severity="info">
          No policy published. Publish the school&apos;s written grading rule below.
        </Alert>
      ) : (
        <AssessmentPolicyVersionTable items={items} />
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

      <Box
        component="form"
        noValidate
        onSubmit={handleSubmit}
        aria-label={current ? 'Supersede grading policy' : 'Publish grading policy'}
      >
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            {current ? `Publish version ${current.version + 1}` : 'Publish the first version'}
          </Typography>
          <TextField
            label="Effective from"
            type="date"
            value={draft.effective_from}
            onChange={(e) => update({ effective_from: e.target.value })}
            error={Boolean(errors.effective_from)}
            helperText={errors.effective_from}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            select
            label="Rounding policy"
            value={draft.rounding_policy}
            onChange={(e) => update({ rounding_policy: e.target.value })}
            error={Boolean(errors.rounding_policy)}
            helperText={errors.rounding_policy ?? 'Exact decimal, half up to two decimal places'}
          >
            {ROUNDING_POLICY_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {option}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Required weight total"
            value={draft.required_total}
            onChange={(e) => update({ required_total: e.target.value })}
            error={Boolean(errors.required_total)}
            helperText={errors.required_total ?? 'From the school’s signed policy'}
            inputProps={{ inputMode: 'decimal' }}
          />
          {draft.weights.map((row, index) => (
            <Stack direction="row" spacing={2} key={index} alignItems="flex-start">
              <TextField
                label={`Component ${index + 1}`}
                value={row.component_key}
                onChange={(e) => updateWeight(index, { component_key: e.target.value })}
                error={Boolean(errors[`weights.${index}.component_key`])}
                helperText={errors[`weights.${index}.component_key`]}
              />
              <TextField
                label={`Weight ${index + 1} (percentage points)`}
                value={row.weight}
                onChange={(e) => updateWeight(index, { weight: e.target.value })}
                error={Boolean(errors[`weights.${index}.weight`])}
                helperText={errors[`weights.${index}.weight`]}
                inputProps={{ inputMode: 'decimal' }}
              />
              <IconButton
                aria-label={`Remove component ${index + 1}`}
                disabled={draft.weights.length === 1}
                onClick={() => update({ weights: draft.weights.filter((_, i) => i !== index) })}
              >
                <DeleteOutlineIcon />
              </IconButton>
            </Stack>
          ))}
          <Box>
            <Button
              startIcon={<AddIcon />}
              onClick={() =>
                update({ weights: [...draft.weights, { component_key: '', weight: '' }] })
              }
            >
              Add component
            </Button>
          </Box>
          {STATUS_KEYS.map((key) => (
            <TextField
              key={key}
              select
              label={`${STATUS_LABELS[key]} work`}
              value={draft.status[key]}
              onChange={(e) => update({ status: { ...draft.status, [key]: e.target.value } })}
              error={Boolean(errors[`status.${key}`])}
              helperText={
                errors[`status.${key}`] ?? 'Excluded from the total, or choose a treatment'
              }
            >
              <MenuItem value="">Not set</MenuItem>
              <MenuItem value="EXCLUDED">Excluded from the total</MenuItem>
            </TextField>
          ))}
          <Box>
            <Button type="submit" variant="contained" disabled={save.isPending || !isOnline()}>
              {current ? 'Review new version' : 'Publish policy'}
            </Button>
            {!isOnline() && <Typography role="status">{OFFLINE_COPY}</Typography>}
          </Box>
        </Stack>
      </Box>

      <SupersedeConfirmDialog
        open={confirming}
        pending={save.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          organizationId && save.mutate(toPolicyBody(draft, organizationId, intentId))
        }
      />
    </Stack>
  );
}

export default function AssessmentPolicyManager() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  if (!organizationId) return <Alert severity="warning">No school is selected for this account.</Alert>;
  return <Stack spacing={3}>
    <Typography variant="h5" component="h1">Assessment policies</Typography>
    <PublicationPolicySection key={organizationId} organizationId={organizationId} />
    <GradingPolicySection key={`grading-${organizationId}`} />
  </Stack>;
}
