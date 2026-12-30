/**
 * Deletion plan dry-run viewer (feature 36 FR-019 inventory, FR-020 launch
 * fallback). Creating a plan is a dry run: it inventories every store and
 * data class with holds and immutable-history exceptions, and changes
 * nothing. Execution is not enabled in FIRST_SCHOOL_PORTAL_V1 (LB-06-F12):
 * the Execute action is shown disabled and the fallback is retain-and-restrict.
 * The screen never claims data was removed.
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/backend-api';
import { OFFLINE_COPY, isOnline, newIntentId } from '../lifecycle-screen-shared';
import DeletionPlanItemsTable, { type DeletionPlan } from './DeletionPlanItemsTable';
import { UUID_PATTERN, mutationErrorMessage, postIntent, useOnline } from './platform-lifecycle-shared';

/** FR-020 copy: why execution is unavailable and what happens instead. */
export const EXECUTE_DISABLED_COPY =
  'Running a deletion plan is not enabled in this release. Until it is, the tenant is retained and restricted: its data is kept, new activity can be stopped with a restriction, and it can still export its data and contact support.';

interface DeletionPlanViewerProps {
  tenantId: string;
}

export default function DeletionPlanViewer({ tenantId }: DeletionPlanViewerProps) {
  const online = useOnline();
  const [reason, setReason] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const [planIdInput, setPlanIdInput] = useState('');
  const [plan, setPlan] = useState<DeletionPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const markReasonSaved = useUnsavedDraft(reason, busy);
  const markLookupSaved = useUnsavedDraft(planIdInput, busy);

  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;

  const createDryRun = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reasonOk || busy) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await postIntent<DeletionPlan>(
        `/platform/tenants/${tenantId}/deletion-plans`,
        { reason: reason.trim() },
        intentId,
      );
      setPlan(created);
      setReason('');
      markReasonSaved('');
      setIntentId(newIntentId());
    } catch (err) {
      // Reason and intent kept: a retry replays the same dry run.
      setError(mutationErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const openExisting = async () => {
    if (!UUID_PATTERN.test(planIdInput) || busy) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await backendApi.get<DeletionPlan>(
        `/platform/tenants/${tenantId}/deletion-plans/${planIdInput}`,
      );
      setPlan(response.data);
      markLookupSaved(planIdInput);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="deletion-plan-heading">
      <Stack spacing={2}>
        <Typography id="deletion-plan-heading" variant="h6" component="h2">
          Deletion plan (dry run)
        </Typography>
        <Typography variant="body2">
          A dry run lists, for every store and data class, what a future plan would keep or remove,
          which legal holds and immutable history win, and any omission that could not be undone.
          It changes nothing.
        </Typography>
        {!online && <Alert severity="warning" role="status">{OFFLINE_COPY}</Alert>}
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        <Box component="form" onSubmit={(event) => { void createDryRun(event); }} noValidate sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <TextField
            id="deletion-plan-reason"
            label="Reason for the dry run"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            inputProps={{ maxLength: 500 }}
            helperText="At least 3 characters. Recorded with the plan."
            disabled={busy}
            required
            sx={{ flex: '1 1 320px' }}
          />
          <Button
            type="submit"
            variant="outlined"
            disabled={!reasonOk || busy || !online}
            startIcon={busy ? <CircularProgress size={16} /> : undefined}
            sx={{ mt: 1 }}
          >
            Create dry-run plan
          </Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <TextField
            id="deletion-plan-open-id"
            label="Open an existing plan by id"
            value={planIdInput}
            onChange={(e) => setPlanIdInput(e.target.value.trim())}
            error={planIdInput !== '' && !UUID_PATTERN.test(planIdInput)}
            helperText={planIdInput !== '' && !UUID_PATTERN.test(planIdInput) ? 'Enter a plan id (a UUID).' : ' '}
            disabled={busy}
            sx={{ flex: '1 1 320px' }}
          />
          <Button variant="text" onClick={() => { void openExisting(); }} disabled={!UUID_PATTERN.test(planIdInput) || busy || !online} sx={{ mt: 1 }}>
            Open plan
          </Button>
        </Box>
        {plan && <DeletionPlanItemsTable plan={plan} />}
        <Alert id="deletion-plan-execute-disabled" severity="info" role="note">{EXECUTE_DISABLED_COPY}</Alert>
        <Tooltip title="Not enabled in this release">
          {/* span keeps the disabled button focus-reachable for the tooltip */}
          <span>
            <Button variant="contained" color="error" disabled aria-describedby="deletion-plan-execute-disabled">
              Execute plan
            </Button>
          </span>
        </Tooltip>
      </Stack>
    </Paper>
  );
}
