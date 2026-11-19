/**
 * US-05.4 / FR-004 / FR-011: the portal sign-in challenge step.
 *
 * Shown after a BFF password login whose principal reports `mfaRequired`. It
 * lists the caller's provider factors (ids, names, verified flag only),
 * challenges one of them through the BFF, then re-reads the session status:
 * the server, not this component, decides that the session is now aal2.
 *
 * - paste allowed (MfaChallengeForm), errors announced in a live region;
 * - single-flight submit: a second submit while one is in flight is ignored,
 *   and an unconfirmed attempt is retried with the SAME intent id;
 * - authenticator app only: no SMS or email option exists here
 *   (BP-BLUEPRINT-0149);
 * - lost-device path: use the second factor, then operator-assisted reset;
 * - a principal with no verified factor sets two up first (same ceremony as
 *   the enrolment panel); the verifying challenge elevates this session.
 *
 * Calls only the BFF web-session client (no Supabase, no provider token).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import {
  newIntentId,
  webSessionMfa,
  webSessionStatus,
  type MfaFactorSummary,
  type WebSessionPrincipal,
} from '@/lib/api/auth/web-session';
import { MfaChallengeForm } from './MfaChallengeForm';
import { MfaLostDevicePanel, MfaOnlineNotice } from './MfaNotices';
import { MFA_MESSAGES } from './mfa-messages';
import { mapMfaError, offlineError } from './mfa-error-map';
import { bffMfaTransport, MfaTransportError, type MfaTransport } from './mfa-transport';
import { MfaCeremonyPanel } from '@/components/web-session/MfaCeremonyPanel';
import type { StepUpFactor } from '@/components/web-session/StepUpDialog';
import { useMfaOnline } from './useMfaOnline';

/** Sign-in-step copy not yet in mfa-messages.ts (integrator: move it there for locales). */
export const SIGN_IN_MFA_COPY = {
  intro: 'Your school requires a second step. Enter the 6-digit code from your authenticator app.',
  chooseFactor: 'Choose an authenticator',
  unnamed: (n: number) => `Authenticator ${n}`,
  loading: 'Loading your authenticators…',
  cancel: 'Cancel and sign out',
  retryLoad: 'Try again',
  noFactor: 'Set up two authenticator apps or devices to finish signing in.',
} as const;

export interface SignInMfaStepProps {
  /** The server confirmed this session is aal2. */
  onElevated: (principal: WebSessionPrincipal) => void;
  /** Leave the step (the caller signs out and shows the password form). */
  onCancel: () => void;
  /** Test seams; production uses the BFF web-session client. */
  transport?: Pick<MfaTransport, 'challenge'>;
  listFactors?: () => Promise<MfaFactorSummary[]>;
  refreshStatus?: () => Promise<WebSessionPrincipal | null>;
}

type Phase = 'loading' | 'ready' | 'enrol' | 'load-error';

const NO_FACTORS: readonly StepUpFactor[] = [];

const SESSION_GONE = new Set(['AUTH.SESSION.EXPIRED', 'UNAUTHORIZED']);

export function SignInMfaStep({
  onElevated,
  onCancel,
  transport = bffMfaTransport,
  listFactors = webSessionMfa.factors,
  refreshStatus = webSessionStatus,
}: SignInMfaStepProps) {
  const online = useMfaOnline();
  const [phase, setPhase] = useState<Phase>('loading');
  const [factors, setFactors] = useState<MfaFactorSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const intent = useRef<string | null>(null);

  const load = useCallback(async () => {
    setPhase('loading');
    setError(null);
    try {
      const verified = (await listFactors()).filter((f) => f.verified);
      setFactors(verified);
      setSelected(verified[0]?.factor_id ?? null);
      setPhase(verified.length > 0 ? 'ready' : 'enrol');
    } catch {
      setError(MFA_MESSAGES.errors.unavailable);
      setPhase('load-error');
    }
  }, [listFactors]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Re-derives assurance on the server; only a server aal2 ends the step. */
  const confirmElevation = useCallback(async (): Promise<boolean> => {
    let principal: WebSessionPrincipal | null;
    try {
      principal = await refreshStatus();
    } catch {
      setError(MFA_MESSAGES.errors['not-confirmed']);
      return false;
    }
    if (!principal) {
      setError(MFA_MESSAGES.errors['step-up']);
      return false;
    }
    if (principal.assurance !== 'aal2' || principal.mfaRequired) {
      setError(MFA_MESSAGES.errors['not-confirmed']);
      return false;
    }
    onElevated(principal);
    return true;
  }, [refreshStatus, onElevated]);

  const submit = useCallback(
    async (code: string): Promise<boolean> => {
      if (inFlight.current || !selected) return false;
      if (!online) {
        setError(offlineError().message);
        return false;
      }
      inFlight.current = true;
      setBusy(true);
      setError(null);
      const intentId = intent.current ?? newIntentId();
      intent.current = intentId;
      try {
        await transport.challenge(selected, code, intentId);
        intent.current = null;
        await confirmElevation();
        return true;
      } catch (failure) {
        const errCode = failure instanceof MfaTransportError ? failure.code : null;
        const mapped = mapMfaError('challenge', errCode);
        // A refused code is final for this intent; an unconfirmed one keeps it.
        intent.current = mapped.keepIntent ? intentId : null;
        setError(errCode && SESSION_GONE.has(errCode) ? MFA_MESSAGES.errors['step-up'] : mapped.message);
        return false;
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [selected, online, transport, confirmElevation],
  );

  return (
    <Box component="section" aria-labelledby="sign-in-mfa-title" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="sign-in-mfa-title" variant="h5" component="h2" sx={{ fontWeight: 600 }}>
        {MFA_MESSAGES.title}
      </Typography>
      <MfaOnlineNotice online={online} />

      {phase === 'loading' && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CircularProgress size={18} aria-hidden />
          <Typography>{SIGN_IN_MFA_COPY.loading}</Typography>
        </Box>
      )}

      {phase === 'load-error' && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" onClick={() => void load()} sx={{ minHeight: 48 }}>
              {SIGN_IN_MFA_COPY.retryLoad}
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {phase === 'enrol' && (
        <>
          <Typography>{SIGN_IN_MFA_COPY.noFactor}</Typography>
          {/* INV-SEC-075: the cookie-session enrolment, never the native /auth/mfa/* ceremony. */}
          <MfaCeremonyPanel mode="enroll" activeFactors={NO_FACTORS} onDone={() => void confirmElevation()} onSignIn={onCancel} />
          {error && (
            <Alert severity="warning" role="alert">
              {error}
            </Alert>
          )}
        </>
      )}

      {phase === 'ready' && (
        <>
          <Typography>{SIGN_IN_MFA_COPY.intro}</Typography>
          {factors.length > 1 && (
            <FormControl>
              <FormLabel id="sign-in-mfa-factor">{SIGN_IN_MFA_COPY.chooseFactor}</FormLabel>
              <RadioGroup
                aria-labelledby="sign-in-mfa-factor"
                value={selected ?? ''}
                onChange={(e) => {
                  setSelected(e.target.value);
                  intent.current = null;
                  setError(null);
                }}
              >
                {factors.map((f, i) => (
                  <FormControlLabel
                    key={f.factor_id}
                    value={f.factor_id}
                    control={<Radio />}
                    label={f.friendly_name ?? SIGN_IN_MFA_COPY.unnamed(i + 1)}
                    disabled={busy}
                  />
                ))}
              </RadioGroup>
            </FormControl>
          )}
          <MfaChallengeForm busy={busy} disabled={!online || !selected} error={error} onSubmit={submit} />
          <Typography variant="body2" color="text.secondary">
            {MFA_MESSAGES.noWeakerFactor}
          </Typography>
        </>
      )}

      <MfaLostDevicePanel />

      <Button variant="text" onClick={onCancel} disabled={busy} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
        {SIGN_IN_MFA_COPY.cancel}
      </Button>
    </Box>
  );
}
