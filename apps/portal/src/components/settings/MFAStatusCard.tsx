import SmartphoneIcon from '@mui/icons-material/Smartphone';
import { Box, CircularProgress } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMFASettings } from '@/hooks/useMFASettings';
import { isBffWebSessionMode } from '@/lib/auth/web-session/mode';

export function MFAStatusCard() {
  const navigate = useNavigate();
  const { settings, isLoading, isError, error, refetch } = useMFASettings();
  const isActive = settings?.enabled === true && settings.verified === true;
  const isAwaitingVerification = settings?.enabled === true && !settings.verified;

  const status = isActive
    ? 'MFA is active and verified'
    : isAwaitingVerification
      ? 'MFA setup is awaiting verification'
      : 'MFA is not enrolled';

  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: { md: '1.25rem' } }}
        >
          <SmartphoneIcon sx={{ height: 20, width: 20 }} />
          Two-Factor Authentication
        </CardTitle>
      </CardHeader>
      <CardContent
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          p: { md: 3 },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {isLoading ? (
            <CircularProgress size={20} aria-label="Loading MFA status" />
          ) : isError ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontWeight: 500, color: 'error.main' }}>
                MFA status unavailable
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {error instanceof Error
                  ? error.message
                  : 'The enrollment status could not be verified.'}
              </Box>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void refetch();
                }}
              >
                Retry
              </Button>
            </Box>
          ) : (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box component="p" sx={{ fontWeight: 500 }}>
                  {status}
                </Box>
                <Badge
                  variant={isActive ? 'success' : isAwaitingVerification ? 'warning' : 'outline'}
                >
                  {isActive ? 'Active' : isAwaitingVerification ? 'Pending' : 'Off'}
                </Badge>
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {isActive
                  ? `Verified ${settings?.method ?? 'authenticator'} factor`
                  : isBffWebSessionMode()
                    ? 'Two-factor changes are not available on the web yet.'
                    : 'Enrollment and removal are completed through the verified MFA workflow.'}
              </Box>
            </>
          )}
        </Box>
        <Button
          variant="outline"
          onClick={() => { void navigate('/security/mfa'); }}
          disabled={isLoading || isError}
        >
          {isActive ? 'Manage MFA' : 'Set up MFA'}
        </Button>
      </CardContent>
    </Card>
  );
}
