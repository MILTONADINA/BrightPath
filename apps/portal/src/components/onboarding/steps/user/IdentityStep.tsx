/**
 * Onboarding identity step — FR-002 / FR-010 / FR-016.
 *
 * The browser writes no password: the former provider `updateUser`
 * password write is removed. A password is set only through the emailed,
 * single-use setup link (`/auth/setup/complete`, landed by ResetPassword),
 * which the BFF mediates. Passkeys are a disabled ceremony (O-05-1), so no
 * passkey tab or button renders. The optional MFA enrolment hosts the
 * provider-owned TOTP ceremony through the BFF (FR-004, FR-011); the legacy
 * per-user MFA routes and backup codes are not used.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import SecurityIcon from '@mui/icons-material/Security';

import type { OnboardingStepProps } from '@/types/onboarding';
import { MFAEnrollmentCompletion } from './MFAEnrollmentCompletion';

export const PASSWORD_SET_BY_LINK_NOTICE =
  'Your password is set from the secure link we emailed you. To change it later, use "Forgot password" on the sign-in page.';

export function IdentityStep({ onNext }: OnboardingStepProps) {
  const [enableMFA, setEnableMFA] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const handleContinue = () => {
    if (!enableMFA) {
      onNext();
      return;
    }
    setEnrolling(true);
  };

  if (enrolling) {
    return <MFAEnrollmentCompletion onComplete={onNext} />;
  }

  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 600 }}>
          Secure Your Account
        </Typography>
        <Alert severity="info">{PASSWORD_SET_BY_LINK_NOTICE}</Alert>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
          <FormControlLabel
            control={
              <Switch
                id="mfa"
                checked={enableMFA}
                onChange={(_e, checked) => setEnableMFA(checked)}
              />
            }
            label="Multi-factor authentication (authenticator app)"
          />
        </Box>
        {enableMFA && (
          <Typography variant="body2" color="text.secondary">
            You will set up and verify two authenticator apps before continuing.
          </Typography>
        )}

        <Button
          variant="contained"
          onClick={handleContinue}
          sx={{ width: '100%', minHeight: 48 }}
        >
          Continue
        </Button>
      </CardContent>
    </Card>
  );
}
