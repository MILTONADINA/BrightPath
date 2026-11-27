/**
 * Two-step sign-in entry card on the security settings pages.
 *
 * It no longer reads the retired BrightPath factor store
 * (per-user legacy MFA routes). Factor state is provider-owned and the BFF exposes
 * no factor-status read yet (open question O-05-MFA-LIST), so the card claims
 * no status it cannot verify: it states the rule and links to the ceremony.
 */
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import { MFA_MESSAGES } from '@/components/auth-ceremonies/mfa/mfa-messages';

export function MFAStatusCard() {
  const navigate = useNavigate();
  return (
    <Card variant="outlined">
      <CardHeader
        avatar={<SmartphoneIcon aria-hidden />}
        title={
          <Typography variant="h6" component="h2">
            Two-Factor Authentication
          </Typography>
        }
      />
      <CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
          <Stack spacing={0.5}>
            <Typography>{MFA_MESSAGES.twoFactorRule}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {MFA_MESSAGES.noWeakerFactor}
            </Typography>
          </Stack>
          <Button variant="outlined" onClick={() => void navigate('/security/mfa')} sx={{ minHeight: 48, flexShrink: 0 }}>
            Manage two-step sign-in
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
