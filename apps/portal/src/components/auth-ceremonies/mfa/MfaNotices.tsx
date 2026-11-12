/**
 * Static guidance for the MFA ceremony: the online-only notice and the
 * lost-device path (use the second factor, then operator-assisted reset).
 * Neither offers an SMS or email code: no weaker factor is a fallback.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { MFA_MESSAGES } from './mfa-messages';

export function MfaOnlineNotice({ online }: { online: boolean }) {
  return (
    <Alert severity={online ? 'info' : 'warning'} role="status" aria-live="polite">
      {online ? MFA_MESSAGES.onlineOnly : MFA_MESSAGES.offline}
    </Alert>
  );
}

export function MfaLostDevicePanel() {
  return (
    <Box component="section" aria-labelledby="mfa-lost-device-title" sx={{ borderInlineStart: 4, borderColor: 'divider', paddingInlineStart: 2 }}>
      <Typography id="mfa-lost-device-title" variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {MFA_MESSAGES.lostTitle}
      </Typography>
      <Typography sx={{ mb: 1 }}>{MFA_MESSAGES.lostBody}</Typography>
      <Box component="ol" sx={{ m: 0, paddingInlineStart: 3 }}>
        {MFA_MESSAGES.lostSteps.map((step) => (
          <li key={step}>
            <Typography component="span">{step}</Typography>
          </li>
        ))}
      </Box>
    </Box>
  );
}

export function MfaSignedOutNotice({ onSignIn }: { onSignIn: () => void }) {
  return (
    <Alert
      severity="success"
      role="status"
      aria-live="polite"
      action={
        <Button color="inherit" variant="outlined" onClick={onSignIn} sx={{ minHeight: 48 }}>
          {MFA_MESSAGES.signInAgain}
        </Button>
      }
    >
      <AlertTitle>{MFA_MESSAGES.signInAgain}</AlertTitle>
      {MFA_MESSAGES.signedOut}
    </Alert>
  );
}
