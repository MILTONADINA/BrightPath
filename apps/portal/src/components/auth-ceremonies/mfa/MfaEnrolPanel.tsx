/**
 * US-05.4 enrolment: name -> provider-owned TOTP enrolment -> one-time QR and
 * setup key -> challenge. The enrolment artifact (otpauth URI and the key in
 * it) lives only in this component's state, is shown once, and is discarded
 * as soon as the factor is verified, the set-up is cancelled or the panel
 * unmounts. It is never logged, stored, cached or put in a URL the app owns.
 * Only an authenticator app is offered: no SMS or email option exists.
 */
import { useEffect, useId, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { ProviderMfaCeremony } from '@/hooks/useProviderMfaCeremony';
import { MfaChallengeForm } from './MfaChallengeForm';
import { MfaQrCode } from './MfaQrCode';
import { MFA_MESSAGES } from './mfa-messages';

export interface VerifiedFactor {
  factorId: string;
  name: string;
}

interface Props {
  ceremony: ProviderMfaCeremony;
  mode: 'add' | 'replace';
  disabled?: boolean;
  defaultName?: string;
  onVerified: (factor: VerifiedFactor) => void | Promise<void>;
  onCancel?: () => void;
  /** Cancelling an unfinished enrolment removes it server-side, which ends sessions. */
  onSessionsEnded?: () => void | Promise<void>;
}

interface OneTimeEnrolment {
  factorId: string;
  otpauthUri: string;
  name: string;
}

/** Reads the base32 key from an otpauth URI for manual entry; null if absent. */
export function setupKeyFrom(otpauthUri: string): string | null {
  const query = otpauthUri.split('?')[1];
  if (!query) return null;
  const secret = new URLSearchParams(query).get('secret');
  if (!secret) return null;
  return secret.replace(/\s+/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
}

export function MfaEnrolPanel({ ceremony, mode, disabled = false, defaultName = '', onVerified, onCancel, onSessionsEnded }: Props) {
  const [name, setName] = useState(defaultName);
  const [enrolment, setEnrolment] = useState<OneTimeEnrolment | null>(null);
  const nameId = useId();

  // Drop the one-time artifact if the panel goes away mid-ceremony.
  useEffect(() => () => setEnrolment(null), []);

  const start = async (event: FormEvent) => {
    event.preventDefault();
    const friendly = name.trim();
    if (!friendly || ceremony.busy || disabled) return;
    const outcome = await ceremony.enroll(friendly.slice(0, 64));
    if (outcome.ok) {
      setEnrolment({ factorId: outcome.value.factor_id, otpauthUri: outcome.value.otpauth_uri, name: friendly });
    }
  };

  const verify = async (code: string): Promise<boolean> => {
    if (!enrolment) return false;
    const outcome = await ceremony.challenge(enrolment.factorId, code);
    if (!outcome.ok) return false;
    const verified = { factorId: enrolment.factorId, name: enrolment.name };
    setEnrolment(null); // shown once: never again after verification
    await onVerified(verified);
    return true;
  };

  const cancel = async () => {
    const unfinished = enrolment;
    setEnrolment(null);
    if (unfinished) {
      const outcome = await ceremony.remove(unfinished.factorId);
      if (outcome.ok && outcome.value.reauthentication_required !== false) {
        await onSessionsEnded?.();
        return;
      }
    }
    onCancel?.();
  };

  const errorText = ceremony.error?.message ?? null;

  if (!enrolment) {
    return (
      <Box component="form" noValidate onSubmit={(e) => void start(e)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {MFA_MESSAGES.noWeakerFactor}
        </Typography>
        <TextField
          id={nameId}
          label={MFA_MESSAGES.nameLabel}
          helperText={MFA_MESSAGES.nameHelp}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={disabled}
          slotProps={{ htmlInput: { maxLength: 64, autoComplete: 'off' } }}
          sx={{ maxWidth: 360 }}
        />
        <Box role="alert" aria-live="assertive" aria-atomic="true" sx={{ color: 'error.main', minHeight: '1.5em', fontSize: '0.875rem' }}>
          {errorText ?? ''}
        </Box>
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={disabled || ceremony.busy || !name.trim()} sx={{ minHeight: 48 }}>
            {mode === 'replace' ? MFA_MESSAGES.startReplacement : MFA_MESSAGES.start}
          </Button>
          {onCancel && (
            <Button type="button" variant="text" onClick={onCancel} sx={{ minHeight: 48 }}>
              {MFA_MESSAGES.keep}
            </Button>
          )}
        </Stack>
      </Box>
    );
  }

  const key = setupKeyFrom(enrolment.otpauthUri);
  return (
    <Stack spacing={2} aria-label={MFA_MESSAGES.scanTitle}>
      <Typography variant="h6" component="h3">
        {MFA_MESSAGES.scanTitle}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {MFA_MESSAGES.scanHelp}
      </Typography>
      <MfaQrCode otpauthUri={enrolment.otpauthUri} />
      {key && (
        <Box>
          <Typography component="p" variant="body2" id={`${nameId}-key-label`}>
            {MFA_MESSAGES.secretLabel}
          </Typography>
          <Box
            component="code"
            aria-labelledby={`${nameId}-key-label`}
            data-mfa-secret="one-time"
            sx={{ display: 'inline-block', fontFamily: 'monospace', fontSize: '1.05rem', letterSpacing: '0.08em', p: 1, bgcolor: 'action.hover', borderRadius: 1, userSelect: 'all', wordBreak: 'break-all' }}
          >
            {key}
          </Box>
        </Box>
      )}
      <Link href={enrolment.otpauthUri} rel="noreferrer noopener" referrerPolicy="no-referrer" sx={{ alignSelf: 'flex-start', minHeight: 48, display: 'inline-flex', alignItems: 'center' }}>
        {MFA_MESSAGES.openInApp}
      </Link>
      <Typography sx={{ fontWeight: 500 }}>{MFA_MESSAGES.nextStep}</Typography>
      <MfaChallengeForm busy={ceremony.pending === 'challenge'} disabled={disabled} error={errorText} onSubmit={verify} />
      <Button type="button" variant="text" color="inherit" onClick={() => void cancel()} disabled={ceremony.busy} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
        {MFA_MESSAGES.cancelEnrolment}
      </Button>
    </Stack>
  );
}
