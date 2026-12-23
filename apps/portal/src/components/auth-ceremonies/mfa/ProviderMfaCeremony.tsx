/**
 * FR-004 / US-05.4 / FR-011: the portal's only MFA surface.
 *
 * Provider-owned TOTP through the NestJS BFF (`/api/v1/auth/web-session/mfa/*`); no
 * BrightPath seed, verifier or backup codes, no direct provider SDK call, no SMS or
 * email option. The MFA population sets up two authenticators so losing one
 * never silently downgrades assurance; the lost-device path is the second
 * factor, then an operator-assisted reset. Replacing or removing a factor
 * ends every session (the server answers `reauthentication_required`), so
 * the page then asks the principal to sign in again. Online-only: nothing is
 * queued or stored on the device.
 *
 * INV-SEC-275: Replace runs the web-session replacement ceremony
 * (MfaCeremonyPanel, `/auth/web-session/mfa/replace` then `/verify`), which
 * needs FACTOR_CHANGE step-up; the native `/auth/mfa/replace` refuses this
 * channel. Remove has no web-session ceremony and reads as "not available".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { webSessionLogout } from '@/lib/api/auth/web-session';
import { useProviderMfaCeremony, type MfaTransport } from '@/hooks/useProviderMfaCeremony';
import { MfaCeremonyPanel } from '@/components/web-session/MfaCeremonyPanel';
import { MfaEnrolPanel, type VerifiedFactor } from './MfaEnrolPanel';
import { MfaFactorList, type SessionFactor } from './MfaFactorList';
import { MfaLostDevicePanel, MfaOnlineNotice, MfaSignedOutNotice } from './MfaNotices';
import { MFA_MESSAGES } from './mfa-messages';
import { useMfaOnline } from './useMfaOnline';

export const REQUIRED_FACTORS = 2;

type Mode = { kind: 'add' } | { kind: 'replace'; target: SessionFactor } | { kind: 'idle' };

export interface ProviderMfaCeremonyProps {
  /** Called once when the required number of factors is verified. */
  onComplete?: () => void;
  /** Where "Sign in again" goes after sessions end; defaults to /auth. */
  onSignInAgain?: () => void;
  /** Test seam; production uses the BFF transport. */
  transport?: MfaTransport;
  /** Hides the page-level heading when embedded in another card. */
  embedded?: boolean;
}

const defaultSignIn = () => window.location.assign('/auth');

export function ProviderMfaCeremony({ onComplete, onSignInAgain = defaultSignIn, transport, embedded = false }: ProviderMfaCeremonyProps) {
  const ceremony = useProviderMfaCeremony({ transport });
  const online = useMfaOnline();
  const [factors, setFactors] = useState<SessionFactor[]>([]);
  const [mode, setMode] = useState<Mode>({ kind: 'add' });
  const [signedOut, setSignedOut] = useState(false);
  const completed = useRef(false);

  const verifiedCount = factors.filter((f) => f.verified).length;

  useEffect(() => {
    if (verifiedCount >= REQUIRED_FACTORS && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
  }, [verifiedCount, onComplete]);

  const endLocalSession = useCallback(async () => {
    setSignedOut(true);
    try {
      await webSessionLogout(); // server already revoked; this clears local CSRF state
    } catch {
      /* the server-side revocation already happened; nothing else to do */
    }
  }, []);

  const addVerified = (factor: VerifiedFactor) =>
    setFactors((prev) => [...prev.filter((f) => f.factorId !== factor.factorId), { ...factor, verified: true }]);

  const onVerified = async (factor: VerifiedFactor) => {
    addVerified(factor);
    setMode(verifiedCount + 1 >= REQUIRED_FACTORS ? { kind: 'idle' } : { kind: 'add' });
  };

  const onRemove = async (factor: SessionFactor) => {
    const outcome = await ceremony.remove(factor.factorId);
    if (!outcome.ok) return;
    setFactors((prev) => prev.filter((f) => f.factorId !== factor.factorId));
    if (outcome.value.reauthentication_required !== false) await endLocalSession();
    else setMode({ kind: 'add' });
  };

  if (signedOut) {
    return <MfaSignedOutNotice onSignIn={onSignInAgain} />;
  }

  const complete = verifiedCount >= REQUIRED_FACTORS;

  return (
    <Card variant="outlined" component="section" aria-labelledby="provider-mfa-title">
      <CardContent>
        <Stack spacing={3}>
          <Stack spacing={1}>
            <Typography id="provider-mfa-title" variant={embedded ? 'h6' : 'h5'} component="h2">
              {MFA_MESSAGES.title}
            </Typography>
            <Typography>{MFA_MESSAGES.intro}</Typography>
            <Typography sx={{ color: 'text.secondary' }}>{MFA_MESSAGES.twoFactorRule}</Typography>
          </Stack>

          <MfaOnlineNotice online={online} />

          <Stack spacing={1}>
            <Typography id="provider-mfa-progress" aria-live="polite">
              {complete ? MFA_MESSAGES.complete : MFA_MESSAGES.progress(verifiedCount, REQUIRED_FACTORS)}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={(Math.min(verifiedCount, REQUIRED_FACTORS) / REQUIRED_FACTORS) * 100}
              aria-labelledby="provider-mfa-progress"
            />
          </Stack>

          {mode.kind === 'replace' && (
            <Stack spacing={1}>
              <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                {MFA_MESSAGES.replaceTitle}: {mode.target.name}
              </Typography>
              <Typography sx={{ color: 'text.secondary' }}>{MFA_MESSAGES.replaceBody}</Typography>
            </Stack>
          )}

          {mode.kind === 'replace' && (
            <MfaCeremonyPanel
              key={`replace-${mode.target.factorId}`}
              mode="replace"
              replaceFactorRef={mode.target.factorId}
              activeFactors={factors.filter((f) => f.verified).map((f) => ({ ref: f.factorId, label: f.name }))}
              onDone={() => setMode({ kind: 'idle' })}
              onSignIn={onSignInAgain}
            />
          )}

          {mode.kind === 'add' && (
            <MfaEnrolPanel
              key={`add-${factors.length}`}
              ceremony={ceremony}
              mode="add"
              disabled={!online}
              onVerified={onVerified}
              onSessionsEnded={endLocalSession}
              onCancel={complete ? () => setMode({ kind: 'idle' }) : undefined}
            />
          )}

          {mode.kind === 'idle' && ceremony.error && (
            <Typography role="alert" aria-live="assertive" sx={{ color: 'error.main' }}>
              {ceremony.error.message}
            </Typography>
          )}

          <Divider />
          <MfaFactorList
            factors={factors}
            busy={ceremony.busy}
            disabled={!online}
            onReplace={(target) => {
              ceremony.clearError();
              setMode({ kind: 'replace', target });
            }}
            onRemove={onRemove}
          />
          <Divider />
          <MfaLostDevicePanel />
        </Stack>
      </CardContent>
    </Card>
  );
}
