/**
 * Standalone account-security page for app-based (TOTP) two-step sign-in.
 *
 * Renders the provider-owned ceremony through the NestJS BFF (FR-004,
 * US-05.4, FR-011). The legacy BrightPath-owned 2FA and per-user MFA
 * routes and backup codes are retired; BrightPath runs no TOTP verifier.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { ProviderMfaCeremony } from '@/components/auth-ceremonies/mfa';

export default function TwoFactorSetup() {
  return (
    <Box sx={{ maxWidth: '48rem', mx: 'auto', paddingInline: { xs: 2, sm: 3 }, py: { xs: 3, sm: 4 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">
        Two-step sign-in
      </Typography>
      <ProviderMfaCeremony />
    </Box>
  );
}
