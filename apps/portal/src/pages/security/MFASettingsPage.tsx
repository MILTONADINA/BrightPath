/**
 * /security/mfa: provider-owned TOTP ceremony through the NestJS BFF
 * (FR-004, US-05.4, FR-011). The former BrightPath-owned
 * per-user TOTP and backup-code flow is retired: those routes are
 * denied by LegacyCredentialWriteGuard and BrightPath runs no verifier.
 */
import Box from '@mui/material/Box';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProviderMfaCeremony } from '@/components/auth-ceremonies/mfa';

export default function MFASettingsPage() {
  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', paddingInline: { xs: 2, sm: 3 }, py: { xs: 3, sm: 4 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Two-step sign-in"
        description="Set up, replace or remove the authenticator apps that protect your account."
        breadcrumbs={[{ label: 'Security' }, { label: 'Two-step sign-in' }]}
      />
      <ProviderMfaCeremony />
    </Box>
  );
}
