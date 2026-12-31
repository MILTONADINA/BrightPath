/**
 * Cancel commercial service (feature 36 FR-018, BP-TENANT-CANCEL-001).
 * Cancellation is distinct from deletion: it never removes data. Notice,
 * appeal and reactivation periods come only from the approved policy version
 * the operator names; this form never supplies them. The recorded outcome
 * (notice end, effective time, retained paths, billing stop) is shown as the
 * server returned it.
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
import { useStepUpLapse } from '../organization/step-up-lapse';
import { UUID_PATTERN, mutationErrorMessage, nowLocalInput, postIntent } from './platform-lifecycle-shared';

export interface CancellationResult {
  id: string;
  state: string;
  notice_ends_at: string;
  appeal_ends_at: string;
  effective_at: string;
  reactivation_eligible_until: string;
  retained_paths: string[];
  billing_stop_state: 'pending' | 'stopped' | 'indeterminate' | string;
}

interface TenantCancellationDialogProps {
  open: boolean;
  tenantId: string;
  tenantName: string;
  subscriptionId?: string;
  review?: { version: number; earliest: string; noticeEnds: string; appealEnds: string; retained: string[] };
  onClose: () => void;
  onDone: (result: CancellationResult) => void;
}

/** Copy that must never describe cancellation as deletion (FR-018). */
export const CANCELLATION_CONSEQUENCE =
  'Cancelling ends the commercial service at the effective time the approved policy allows, after its notice and appeal periods. The school’s data is kept and nothing is removed; it can be reactivated within the policy window. Export is available until the effective date and is refused after it until retained export is available.';

export default function TenantCancellationDialog({
  open,
  tenantId,
  tenantName,
  subscriptionId: initialSubscription,
  review,
  onClose,
  onDone,
}: TenantCancellationDialogProps) {
  const [subscriptionId, setSubscriptionId] = useState(initialSubscription ?? '');
  const approved = review?.version.toString() ?? '';
  const [policyVersion, setPolicyVersion] = useState(approved);
  const [effective, setEffective] = useState(nowLocalInput);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lapsed = useStepUpLapse();
  const draft = { subscriptionId, policyVersion, effective, reason, confirmation };
  const markSaved = useUnsavedDraft(draft, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };

  useEffect(() => {
    if (!open) return;
    setSubscriptionId(initialSubscription ?? '');
    setPolicyVersion(approved);
    const initialEffective = nowLocalInput();
    setEffective(initialEffective);
    markSaved({ subscriptionId: initialSubscription ?? '', policyVersion: approved, effective: initialEffective, reason: '', confirmation: '' });
    setReason('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, initialSubscription, approved, markSaved]);

  const effectiveIso = localInputToIso(effective);
  const version = /^\d+$/.test(policyVersion) ? Number(policyVersion) : NaN;
  const subscriptionOk = UUID_PATTERN.test(subscriptionId);
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const ready =
    subscriptionOk && version >= 1 && effectiveIso !== null && reasonOk && literalMatches(confirmation, tenantName) && !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || effectiveIso === null) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await postIntent<CancellationResult>(
        `/platform/tenants/${tenantId}/cancellations`,
        {
          subscription_id: subscriptionId,
          policy_version: version,
          requested_effective_at: effectiveIso,
          reason: reason.trim(),
        },
        intentId,
      );
      markSaved(draft);
      onDone(result);
    } catch (err) {
      // A lapsed factor returns the owner to the confirmation; nothing was written.
      if (!lapsed(err)) setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="tenant-cancellation-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="tenant-cancellation-title">Cancel service for {tenantName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>{CANCELLATION_CONSEQUENCE}</DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            {initialSubscription === undefined && <TextField
              id="tenant-cancellation-subscription"
              label="Subscription id"
              value={subscriptionId}
              onChange={(e) => setSubscriptionId(e.target.value.trim())}
              error={subscriptionId !== '' && !subscriptionOk}
              helperText={subscriptionId !== '' && !subscriptionOk ? 'Enter the subscription id (a UUID).' : 'The tenant subscription whose service ends.'}
              disabled={saving}
              required
              fullWidth
            />}
            {review ? (
              <Alert severity="info">
                Under policy {review.version}, commercial service ends no earlier than{' '}
                {new Date(review.earliest).toLocaleString()} or your requested time, whichever is later.
                If submitted now, notice ends {new Date(review.noticeEnds).toLocaleString()} and appeals close{' '}
                {new Date(review.appealEnds).toLocaleString()}. We will show the final times after confirmation.
                Export what you need before the effective date, no earlier than{' '}
                {new Date(review.earliest).toLocaleString()}: from that date export is refused.
                {effectiveIso !== null &&
                  ` Access changes on ${new Date(Math.max(Date.parse(effectiveIso), Date.parse(review.earliest))).toLocaleString()}.`}
                {review.retained.length > 0 && ` Retained access: ${review.retained.join(', ')}.`}
              </Alert>
            ) : <TextField
              id="tenant-cancellation-policy-version"
              label="Approved cancellation policy version"
              value={policyVersion}
              onChange={(e) => setPolicyVersion(e.target.value)}
              inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
              error={policyVersion !== '' && !(version >= 1)}
              helperText="The policy version you reviewed. Notice, appeal and reactivation periods come from it."
              disabled={saving}
              required
              fullWidth
            />}
            <TextField
              id="tenant-cancellation-effective"
              label="Requested effective time (your local time)"
              type="datetime-local"
              value={effective}
              onChange={(e) => setEffective(e.target.value)}
              InputLabelProps={{ shrink: true }}
              error={effectiveIso === null}
              helperText={effectiveIso === null ? 'Enter a date and time.' : 'The recorded time is never earlier than the end of the policy notice period.'}
              disabled={saving}
              required
              fullWidth
            />
            <TextField
              id="tenant-cancellation-reason"
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              inputProps={{ maxLength: 500 }}
              helperText="At least 3 characters. Recorded with the cancellation."
              disabled={saving}
              required
              fullWidth
            />
            <ExactLiteralConfirm
              id="tenant-cancellation-confirm"
              literal={tenantName}
              instruction="Type the tenant name exactly to confirm cancelling its service."
              value={confirmation}
              onChange={setConfirmation}
              disabled={saving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={saving}>Keep service</Button>
          <Button
            type="submit"
            variant="contained"
            color="warning"
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            Cancel service
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
