/**
 * Suspend or lift dependent entitlements of one subscription (feature 36
 * FR-010, BP-SAAS-SUSPEND-001). Only the operations the approved
 * entitlement-operation map version resolves for the named keys stop;
 * retained data, dispute, export, safety, reconciliation and recovery stay.
 * Nothing is removed. The server enforces the grant and step-up.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ExactLiteralConfirm from '../ExactLiteralConfirm';
import { OFFLINE_COPY, isOnline, literalMatches, localInputToIso, newIntentId } from '../lifecycle-screen-shared';
import { UUID_PATTERN, mutationErrorMessage, nowLocalInput, postIntent } from './platform-lifecycle-shared';
import { parseEntitlementKeys } from './EntitlementSuspensionDialog.helpers';

export type SuspensionMode = 'suspend' | 'lift';

export interface SuspensionResult {
  id: string;
  state: string;
  subscription_id: string;
  mapped_operations?: string[];
  effective_at?: string;
  lift_effective_at?: string | null;
}

interface EntitlementSuspensionDialogProps {
  open: boolean;
  mode: SuspensionMode;
  tenantId: string;
  tenantName: string;
  subscriptionId?: string;
  suspensionId?: string;
  onClose: () => void;
  onDone: (result: SuspensionResult) => void;
}

import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useOperatorConfirmation } from './useOperatorConfirmation';

export default function EntitlementSuspensionDialog({
  open,
  mode,
  tenantId,
  tenantName,
  subscriptionId: initialSubscription,
  suspensionId,
  onClose,
  onDone,
}: EntitlementSuspensionDialogProps) {
  const [subscriptionId, setSubscriptionId] = useState(initialSubscription ?? '');
  const [keysRaw, setKeysRaw] = useState('');
  const [mapVersion, setMapVersion] = useState('');
  const [effective, setEffective] = useState(nowLocalInput);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const confirmOperator = useOperatorConfirmation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = { subscriptionId, keysRaw, mapVersion, effective, reason, confirmation };
  const markSaved = useUnsavedDraft(draft, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };

  useEffect(() => {
    if (!open) return;
    setSubscriptionId(initialSubscription ?? '');
    setKeysRaw('');
    setMapVersion('');
    const initialEffective = nowLocalInput();
    setEffective(initialEffective);
    markSaved({ subscriptionId: initialSubscription ?? '', keysRaw: '', mapVersion: '', effective: initialEffective, reason: '', confirmation: '' });
    setReason('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, mode, initialSubscription, markSaved]);

  const effectiveIso = localInputToIso(effective);
  const keys = parseEntitlementKeys(keysRaw);
  const version = /^\d+$/.test(mapVersion) ? Number(mapVersion) : NaN;
  const subscription = useQuery({
    queryKey: ['platform', 'operator-subscription', tenantId],
    enabled: open && UUID_PATTERN.test(tenantId),
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const { data } = await backendApi.get<{ id: string; tenant_id: string; status: string } | null>(
        `/platform/tenants/${tenantId}/subscription`,
      );
      return data?.tenant_id === tenantId && UUID_PATTERN.test(data.id) ? data : null;
    },
  });
  const subscriptionOk = subscription.isSuccess && !subscription.isFetching && subscription.data?.id === subscriptionId;
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const modeOk =
    mode === 'suspend' ? keys !== null && version >= 1 : Boolean(suspensionId && UUID_PATTERN.test(suspensionId));
  const ready =
    subscriptionOk && modeOk && effectiveIso !== null && reasonOk && literalMatches(confirmation, tenantName) && !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || effectiveIso === null) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setSaving(true);
    setError(null);
    const base = `/platform/tenants/${tenantId}/subscriptions/${subscriptionId}/suspensions`;
    try {
      await confirmOperator();
      const result =
        mode === 'suspend'
          ? await postIntent<SuspensionResult>(
              base,
              { entitlement_keys: keys, map_version: version, effective_at: effectiveIso, reason: reason.trim() },
              intentId,
            )
          : await postIntent<SuspensionResult>(
              `${base}/${suspensionId}/lift`,
              { effective_at: effectiveIso, reason: reason.trim() },
              intentId,
            );
      markSaved(draft);
      onDone(result);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const title = mode === 'suspend' ? `Suspend entitlements for ${tenantName}` : `Lift the suspension for ${tenantName}`;
  const consequence =
    mode === 'suspend'
      ? 'From the effective time, only the operations mapped to these entitlements stop. Data, billing dispute, export, safety, reconciliation and authorized recovery stay available. Nothing is removed.'
      : 'From the effective time, the suspended operations work again. A lift before the suspension starts cancels it.';

  return (
    <Dialog open={open} onClose={close} aria-labelledby="entitlement-suspension-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="entitlement-suspension-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>{consequence}</DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            {mode === 'lift' && !suspensionId && (
              <Alert severity="info">Open this from the suspension you want to lift in the list of suspensions.</Alert>
            )}
            {subscription.isLoading ? <Alert severity="info">Loading subscription…</Alert> : subscription.isError ? (
              <Alert severity="error" action={<Button onClick={() => void subscription.refetch()}>Retry</Button>}>
                Could not load the subscription for this tenant.
              </Alert>
            ) : !subscription.data ? <Alert severity="info">No subscription available for this tenant.</Alert> : (
              <TextField select required fullWidth id="entitlement-suspension-subscription"
                label="Subscription" value={subscriptionId} disabled={saving}
                onChange={(e) => setSubscriptionId(e.target.value)}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                <option value="">Choose a subscription</option>
                <option value={subscription.data.id}>{tenantName} · {subscription.data.status}</option>
              </TextField>
            )}
            {mode === 'suspend' && (
              <>
                <TextField
                  id="entitlement-suspension-keys"
                  label="Entitlement keys"
                  value={keysRaw}
                  onChange={(e) => setKeysRaw(e.target.value)}
                  error={keysRaw !== '' && keys === null}
                  helperText="One to 50 keys, separated by commas or spaces (lowercase letters, digits, dot, dash, underscore)."
                  disabled={saving}
                  required
                  fullWidth
                />
                <TextField
                  id="entitlement-suspension-map-version"
                  label="Approved operation map version"
                  value={mapVersion}
                  onChange={(e) => setMapVersion(e.target.value)}
                  inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
                  error={mapVersion !== '' && !(version >= 1)}
                  helperText="The map version you reviewed; only operations it maps for these keys stop."
                  disabled={saving}
                  required
                  fullWidth
                />
              </>
            )}
            <TextField
              id="entitlement-suspension-effective"
              label="Effective time (your local time)"
              type="datetime-local"
              value={effective}
              onChange={(e) => setEffective(e.target.value)}
              InputLabelProps={{ shrink: true }}
              error={effectiveIso === null}
              helperText={effectiveIso === null ? 'Enter a date and time.' : 'A past time is recorded as the moment you confirm; it is never backdated.'}
              disabled={saving}
              required
              fullWidth
            />
            <TextField
              id="entitlement-suspension-reason"
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              inputProps={{ maxLength: 500 }}
              helperText="At least 3 characters. Recorded with the transition."
              disabled={saving}
              required
              fullWidth
            />
            <ExactLiteralConfirm
              id="entitlement-suspension-confirm"
              literal={tenantName}
              instruction="Type the tenant name exactly to confirm."
              value={confirmation}
              onChange={setConfirmation}
              disabled={saving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={saving}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            color={mode === 'suspend' ? 'warning' : 'primary'}
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            {mode === 'suspend' ? 'Suspend entitlements' : 'Lift suspension'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
