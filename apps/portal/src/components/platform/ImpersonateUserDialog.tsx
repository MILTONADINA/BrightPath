/**
 * Impersonate User Dialog — start a time-bound support elevation (feature 82, FR-011)
 *
 * - A reason is mandatory (purpose-scoped, audited server-side).
 * - The start request is idempotent: one intent id per dialog opening, sent as
 *   both the Idempotency-Key header and the body intent_id, reused on retry.
 * - The server sets and returns a mandatory expiry; a response without one is
 *   refused here (fail closed) rather than treated as non-expiring.
 * - The impersonation operation is not admitted by FIRST_SCHOOL_PORTAL_V1. A
 *   disabled-operation answer renders a non-disclosing unavailable state that
 *   reveals nothing about the target user or tenant.
 */

import { useEffect, useId, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import { backendApi } from '@/lib/api/backendApi';
import {
  apiErrorCode,
  isReleaseDisabledError,
  isStepUpRequiredCode,
} from '@/lib/api/step-up-signal';
import type { SupportElevationStartResponse } from '@/components/platform/SupportElevationBanner';
import { storeSupportElevation } from '@/components/platform/SupportElevationBanner.helpers';

/** Mirrors StartImpersonationDto.reason @MaxLength(2000). */
export const IMPERSONATION_REASON_MAX_LENGTH = 2000;

interface ImpersonateUserDialogProps {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName?: string;
  targetTenantName?: string;
  onImpersonate?: () => void;
}

type Phase = 'form' | 'submitting' | 'unavailable';

export function ImpersonateUserDialog({
  open,
  onClose,
  targetUserId,
  targetUserName,
  targetTenantName,
  onImpersonate,
}: ImpersonateUserDialogProps) {
  const [reason, setReason] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState('');
  const intentRef = useRef<string | null>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  // One intent per opening; reused if the same start is retried.
  useEffect(() => {
    if (open) {
      intentRef.current = crypto.randomUUID();
    } else {
      intentRef.current = null;
      setReason('');
      setError('');
      setPhase('form');
    }
  }, [open]);

  const trimmedReason = reason.trim();
  const reasonTooLong = reason.length > IMPERSONATION_REASON_MAX_LENGTH;
  const canSubmit = phase === 'form' && trimmedReason.length > 0 && !reasonTooLong;

  const handleStart = async () => {
    if (!canSubmit) return;
    const intentId = intentRef.current ?? crypto.randomUUID();
    intentRef.current = intentId;
    setError('');
    setPhase('submitting');
    try {
      const { data } = await backendApi.post<SupportElevationStartResponse>(
        '/auth/web-session/support-elevation/start',
        { targetUserId, reason: trimmedReason, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } }
      );
      if (!data?.elevated || !data.session?.id || !data.session.expires_at) {
        // FR-011: an elevation without a server expiry is never accepted.
        setError('Support access could not be started. Try again.');
        setPhase('form');
        return;
      }
      storeSupportElevation(data, targetUserName || 'the selected user');
      onImpersonate?.();
      onClose();
    } catch (err: unknown) {
      if (isReleaseDisabledError(err)) {
        setPhase('unavailable');
        return;
      }
      const code = apiErrorCode(err);
      setError(
        isStepUpRequiredCode(code)
          ? 'Confirm it is you, then try again.'
          : 'Support access could not be started. Try again.'
      );
      setPhase('form');
    }
  };

  const unavailable = phase === 'unavailable';

  return (
    <Dialog
      open={open}
      onClose={phase === 'submitting' ? undefined : onClose}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id={titleId} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ManageAccountsIcon aria-hidden sx={{ height: 20, width: 20 }} />
        {unavailable ? 'Support access unavailable' : 'Start support access'}
      </DialogTitle>

      <DialogContent>
        {unavailable ? (
          <DialogContentText id={descriptionId} data-testid="impersonation-unavailable">
            This action is not available right now.
          </DialogContentText>
        ) : (
          <>
            <DialogContentText id={descriptionId}>
              Support access is time-limited, requires a reason and is audited. It ends
              automatically when the time runs out.
            </DialogContentText>

            {error && (
              <Alert severity="error" role="alert" sx={{ mt: 2 }}>
                {error}
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
              <TextField
                label="Target user"
                value={targetUserName || targetUserId}
                disabled
                fullWidth
                slotProps={{ input: { readOnly: true } }}
              />
              {targetTenantName && (
                <TextField
                  label="Tenant"
                  value={targetTenantName}
                  disabled
                  fullWidth
                  slotProps={{ input: { readOnly: true } }}
                />
              )}
              <TextField
                id={`${baseId}-reason`}
                label="Reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                multiline
                minRows={3}
                fullWidth
                disabled={phase === 'submitting'}
                error={reasonTooLong}
                helperText={
                  reasonTooLong
                    ? `Use at most ${IMPERSONATION_REASON_MAX_LENGTH} characters.`
                    : 'Required. Describe the support purpose.'
                }
              />
            </Box>
          </>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={onClose} disabled={phase === 'submitting'}>
          {unavailable ? 'Close' : 'Cancel'}
        </Button>
        {!unavailable && (
          <Button
            variant="contained"
            onClick={() => {
              void handleStart();
            }}
            disabled={!canSubmit}
            startIcon={<ManageAccountsIcon />}
          >
            {phase === 'submitting' ? 'Starting...' : 'Start support access'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
