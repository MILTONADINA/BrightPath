/**
 * Platform operator restrict / lift dialog (feature 36 FR-022,
 * BP-TENANT-RESTRICT-001, LB-06-F10). Collects an explicit effective time, a
 * reason and an exact-literal confirmation of the tenant name, then calls the
 * built endpoints. Restriction never deletes anything and the copy never says
 * "deleted". The server enforces the grant and the purpose-bound step-up.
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
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { backendApi } from '@/lib/backend-api';
import { useStepUp } from '@/components/web-session/useStepUp';
import ExactLiteralConfirm from './ExactLiteralConfirm';
import {
  OFFLINE_COPY,
  isOnline,
  literalMatches,
  localInputToIso,
  newIntentId,
  saveFailureMessage,
} from './lifecycle-screen-shared';

export type RestrictionMode = 'restrict' | 'lift';

export interface RestrictionResult {
  id: string;
  kind?: string;
  state?: string;
  effective_at?: string;
  lift_effective_at?: string | null;
}

interface TenantRestrictionDialogProps {
  open: boolean;
  mode: RestrictionMode;
  tenantId: string;
  tenantName: string;
  restrictionId?: string;
  onClose: () => void;
  onDone: (result: RestrictionResult) => void;
}

function nowLocalInput(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export default function TenantRestrictionDialog({
  open,
  mode,
  tenantId,
  tenantName,
  restrictionId,
  onClose,
  onDone,
}: TenantRestrictionDialogProps) {
  const [kind, setKind] = useState<'restrict' | 'suspend'>('restrict');
  const [effective, setEffective] = useState(nowLocalInput);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = { kind, effective, reason, confirmation };
  const markSaved = useUnsavedDraft(draft, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };
  // LB-06-F08: restrict and lift need a fresh PLATFORM_TENANT_LIFECYCLE step-up.
  const { runWithStepUp } = useStepUp();

  useEffect(() => {
    if (!open) return;
    setKind('restrict');
    const initialEffective = nowLocalInput();
    setEffective(initialEffective);
    markSaved({ kind: 'restrict', effective: initialEffective, reason: '', confirmation: '' });
    setReason('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, mode, markSaved]);

  const effectiveIso = localInputToIso(effective);
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const ready =
    effectiveIso !== null &&
    reasonOk &&
    literalMatches(confirmation, tenantName) &&
    (mode === 'restrict' || Boolean(restrictionId)) &&
    !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || effectiveIso === null) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setSaving(true);
    setError(null);
    const base = `/platform/tenants/${tenantId}/restrictions`;
    const body =
      mode === 'restrict'
        ? { kind, effective_at: effectiveIso, reason: reason.trim(), intent_id: intentId }
        : { effective_at: effectiveIso, reason: reason.trim(), intent_id: intentId };
    try {
      const response = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        backendApi.post<RestrictionResult>(
          mode === 'restrict' ? base : `${base}/${restrictionId}/lift`,
          body,
          { headers: { 'Idempotency-Key': intentId } },
        ),
      );
      markSaved(draft);
      onDone(response.data);
    } catch (err) {
      // Input is preserved so the same intent can be retried.
      setError(saveFailureMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const title = mode === 'restrict' ? `Restrict ${tenantName}` : `Lift the restriction on ${tenantName}`;
  const consequence =
    mode === 'restrict'
      ? 'From the effective time, new activity stops. The school’s data is kept, and it can still export its data and contact support. Nothing is deleted.'
      : 'From the effective time, the school can work normally again. A lift scheduled before the restriction starts cancels it.';

  return (
    <Dialog open={open} onClose={close} aria-labelledby="tenant-restriction-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <DialogTitle id="tenant-restriction-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>{consequence}</DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            {mode === 'lift' && !restrictionId && (
              <Alert severity="info">Open this from the restriction you want to lift.</Alert>
            )}
            {mode === 'restrict' && (
              <TextField
                select
                id="tenant-restriction-kind"
                disabled={saving}
                label="Type"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'restrict' | 'suspend')}
                fullWidth
              >
                <MenuItem value="restrict">Restrict</MenuItem>
                <MenuItem value="suspend">Suspend</MenuItem>
              </TextField>
            )}
            <TextField
              id="tenant-restriction-effective"
              disabled={saving}
              label="Effective time (your local time)"
              type="datetime-local"
              value={effective}
              onChange={(e) => setEffective(e.target.value)}
              InputLabelProps={{ shrink: true }}
              error={effectiveIso === null}
              helperText={
                effectiveIso === null
                  ? 'Enter a date and time.'
                  : 'A time in the past is recorded as the moment you confirm; it is never backdated.'
              }
              required
              fullWidth
            />
            <TextField
              id="tenant-restriction-reason"
              disabled={saving}
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              multiline
              minRows={2}
              inputProps={{ maxLength: 500 }}
              helperText="At least 3 characters. Recorded with the transition."
              fullWidth
            />
            <ExactLiteralConfirm
              id="tenant-restriction-confirm"
              literal={tenantName}
              instruction="Type the school name exactly to confirm."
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
            color={mode === 'restrict' ? 'warning' : 'primary'}
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            {mode === 'restrict' ? 'Restrict' : 'Lift restriction'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
