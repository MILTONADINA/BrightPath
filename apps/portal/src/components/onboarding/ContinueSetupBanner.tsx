import { useState, useEffect, useCallback } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CloseIcon from '@mui/icons-material/Close';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getMyOnboardingState } from '@/lib/api/onboarding';
import { Box } from '@mui/material';

interface ContinueSetupBannerProps {
  persona: 'school_admin' | 'end_user';
  onboardingRoute: string;
}

export function ContinueSetupBanner({ onboardingRoute }: ContinueSetupBannerProps) {
  const [show, setShow] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const navigate = useNavigate();

  const checkOnboardingStatus = useCallback(async () => {
    try {
      // Use backend API instead of direct Supabase
      const state = await getMyOnboardingState();

      if (state && !state.completed_at && (state.current_step || 0) < (state.total_steps || 0)) {
        setShow(true);
        setProgress({
          current: state.current_step || 0,
          total: state.total_steps || 0,
        });
      }
    } catch (error) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Failed to check onboarding status:', error);
    }
  }, []);

  useEffect(() => {
    void checkOnboardingStatus(); // void: checkOnboardingStatus catches and logs its own errors
  }, [checkOnboardingStatus]);

  const handleDismiss = () => {
    setShow(false);
    browserStore.setItem('onboardingBannerDismissed', 'true');
  };

  const handleContinue = () => {
    void navigate(onboardingRoute); // void: router navigation does not reject unhandled
  };

  if (!show || browserStore.getItem('onboardingBannerDismissed')) {
    return null;
  }

  return (
    <Box
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        width: '100%',
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        boxShadow: 1,
      }}
    >
      <Box
        sx={{
          mx: 'auto',
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Continue where you left off
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', opacity: 0.9 }}>
              Step {progress.current + 1} of {progress.total} complete • Complete your profile to
              unlock all features
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button variant="secondary" size="sm" onClick={handleContinue} sx={{ gap: 1 }}>
            Continue Setup
            <ArrowForwardIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDismiss}
            sx={{
              height: 32,
              width: 32,
              color: 'primary.contrastText',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
            }}
            aria-label="Dismiss banner"
          >
            <CloseIcon sx={{ height: 16, width: 16 }} />
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
