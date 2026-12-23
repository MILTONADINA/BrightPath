/**
 * Register a device, or correct its custody (spec Screen Requirements: device
 * inventory). Correcting custody sends `expected_version` (compare-and-set)
 * and a required reason; the server appends a custody event, so earlier
 * custody stays in history. No credential, PIN or device content is collected.
 *
 * The leaf `organization_id` sent on register is the signed-in profile's
 * school: a selection the server checks against the caller's grant, never
 * authority. One intent id per user intent (Idempotency-Key + intent_id); a
 * lost response locks the form and offers a retry of the same intent.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { ICT_QUERY_KEYS, useCorrectIctDeviceCustody, useRegisterIctDevice } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ICT_DEVICE_STATUSES, ICT_LIMITS, type IctDevice, type IctDeviceStatus } from './ict-types';
import { ICT_DEVICE_STATUS_LABEL } from './ict-format';
import { useIctIntent } from './ict-intent';
import { classifyIctWriteError, isIctIndeterminate, type IctErrorInfo } from './ict-errors';
import { IctErrorAlert } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';

interface Draft { asset_tag: string; type: string; status: IctDeviceStatus; location: string; custodian_id: string; reason: string }
type Errors = Partial<Record<keyof Draft, string>>;

function initialDraft(device: IctDevice | null): Draft {
  return {
    asset_tag: '', type: '', status: 'active', location: '',
    custodian_id: device?.current_custodian_id ?? '', reason: '',
  };
}

function validate(draft: Draft, registering: boolean): Errors {
  const e: Errors = {};
  const custodian = draft.custodian_id.trim();
  if (custodian && !ICT_LIMITS.uuidPattern.test(custodian)) e.custodian_id = 'Enter a staff reference in the format shown on the staff record.';
  if (registering) {
    if (!draft.asset_tag.trim()) e.asset_tag = 'Enter the asset tag.';
    else if (!ICT_LIMITS.assetTagPattern.test(draft.asset_tag.trim())) e.asset_tag = 'Use up to 64 letters, digits, dots, dashes or underscores.';
    if (!draft.type.trim()) e.type = 'Enter the device type.';
    else if (!ICT_LIMITS.deviceTypePattern.test(draft.type.trim())) e.type = 'Use up to 64 letters, digits, spaces, dots, dashes or underscores.';
    if (draft.location.length > ICT_LIMITS.locationMax) e.location = `Use ${ICT_LIMITS.locationMax} characters or fewer.`;
  } else {
    if (!draft.reason.trim()) e.reason = 'Say why custody is changing.';
    else if (draft.reason.length > ICT_LIMITS.custodyReasonMax) e.reason = `Use ${ICT_LIMITS.custodyReasonMax} characters or fewer.`;
  }
  return e;
}

export interface DeviceDialogProps {
  open: boolean;
  /** null registers a new device; a device opens the correct-custody form. */
  device: IctDevice | null;
  onClose: () => void;
}

export function DeviceDialog({ open, device, onClose }: DeviceDialogProps) {
  const registering = device === null;
  const { profile } = useAuth();
  const leafId = profile?.organization_id ?? profile?.school_id ?? null;
  const online = useOnlineStatus();
  const intent = useIctIntent();
  const queryClient = useQueryClient();
  const register = useRegisterIctDevice();
  const correct = useCorrectIctDeviceCustody();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(device));
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<IctErrorInfo | null>(null);

  const errors = validate(draft, registering);
  const locked = failure !== null && isIctIndeterminate(failure.kind);
  const busy = register.isPending || correct.isPending;
  const err = (k: keyof Draft) => (touched ? errors[k] : undefined) ?? failure?.fieldErrors[k === 'custodian_id' && !registering ? 'to_custodian_id' : k];
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value });

  const finish = () => {
    intent.reset();
    setFailure(null);
    setTouched(false);
    onClose();
  };

  const onError = (error: unknown) => {
    const info = classifyIctWriteError(error);
    if (!isIctIndeterminate(info.kind)) intent.reset();
    // Reload so the next attempt is made against the current custodian/version.
    if (info.kind === 'conflict') void queryClient.invalidateQueries({ queryKey: ICT_QUERY_KEYS.devices });
    setFailure(info);
  };

  const submit = () => {
    setTouched(true);
    if (Object.keys(errors).length > 0 || !online) return;
    const custodian = draft.custodian_id.trim() || null;
    if (device === null) {
      if (!leafId) return;
      const intentId = intent.get();
      setFailure(null);
      register.mutate(
        {
          intentId,
          input: {
            organization_id: leafId,
            asset_tag: draft.asset_tag.trim(),
            type: draft.type.trim(),
            status: draft.status,
            location: draft.location.trim() || null,
            custodian_id: custodian,
          },
        },
        { onSuccess: finish, onError },
      );
    } else {
      const intentId = intent.get();
      setFailure(null);
      correct.mutate(
        { intentId, deviceId: device.id, input: { expected_version: device.version, to_custodian_id: custodian, reason: draft.reason.trim() } },
        { onSuccess: finish, onError },
      );
    }
  };

  const title = device === null ? 'Register a device' : `Correct custody for ${device.asset_tag}`;
  return (
    <Dialog open={open} onClose={() => !busy && finish()} fullWidth maxWidth="sm" aria-labelledby="ict-device-dialog-title">
      <DialogTitle id="ict-device-dialog-title">{title}</DialogTitle>
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert severity="info">Record only what identifies the device and who holds it. Never enter passwords, PINs or device contents.</Alert>
          {!online && <Alert severity="warning" role="status">You are offline. Changes cannot be saved until you are back online.</Alert>}
          {registering && !leafId && (
            <Alert severity="warning" role="alert">Your account is not linked to a school, so a device cannot be registered.</Alert>
          )}
          {registering && (
            <>
              <TextField label="Asset tag" required autoFocus value={draft.asset_tag} onChange={set('asset_tag')} disabled={locked}
                error={!!err('asset_tag')} helperText={err('asset_tag') ?? 'Letters, digits, dots, dashes or underscores.'} />
              <TextField label="Device type" required value={draft.type} onChange={set('type')} disabled={locked}
                error={!!err('type')} helperText={err('type') ?? 'For example: laptop, tablet, projector.'} />
              <TextField select label="Status" value={draft.status} onChange={set('status')} disabled={locked}>
                {ICT_DEVICE_STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ minHeight: 48 }}>{ICT_DEVICE_STATUS_LABEL[s]}</MenuItem>)}
              </TextField>
              <TextField label="Location" value={draft.location} onChange={set('location')} disabled={locked}
                error={!!err('location')} helperText={err('location') ?? `${draft.location.length} of ${ICT_LIMITS.locationMax} characters`} />
            </>
          )}
          <TextField label={registering ? 'Custodian staff reference' : 'New custodian staff reference'} value={draft.custodian_id}
            onChange={set('custodian_id')} disabled={locked} autoFocus={!registering} error={!!err('custodian_id')}
            helperText={err('custodian_id') ?? 'Leave empty if the device goes back to the store.'} />
          {!registering && (
            <TextField label="Reason for the change" required multiline minRows={2} value={draft.reason} onChange={set('reason')} disabled={locked}
              error={!!err('reason')} helperText={err('reason') ?? 'The earlier custody stays in the history.'} />
          )}
          {failure && <IctErrorAlert info={failure} onRetry={locked ? submit : undefined} retryLabel="Retry same request" />}
        </DialogContent>
        <DialogActions>
          <Button onClick={finish} disabled={busy} sx={ICT_TARGET_SX}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy || !online || (registering && !leafId)} sx={ICT_TARGET_SX}>
            {busy ? 'Saving' : registering ? 'Register device' : 'Save custody change'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
