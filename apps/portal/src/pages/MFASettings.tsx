/**
 * MFA Settings Page (provider-owned TOTP through the NestJS BFF).
 *
 * No role-label gate: the MFA population is decided by live grants on the
 * server (OWNER-IDENTITY-001), and the BFF admits or denies each ceremony.
 * Client navigation is a presentation control only (CLAUDE.md rule 8).
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { MFASetup } from '@/components/mfa/MFASetup';

export default function MFASettings() {
  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', paddingInline: 3, py: 5 }}>
      <Box sx={{ mb: { xs: 4, sm: 3 } }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Security Settings
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1 }}>
          Manage two-step sign-in for your account
        </Typography>
      </Box>
      <MFASetup />
    </Box>
  );
}
