/**
 * Environment Setup Banner
 * Shows when Supabase credentials are not configured
 * Uses runtime health check to avoid false positives
 */

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';
import { validateEnv } from '@/lib/env';
import { checkBackendHealth } from '@/lib/api/backend-api-client';
import { Box } from "@mui/material";
import { openSafeUrl } from '@/lib/safe-url';

const DISMISS_STORAGE_KEY = 'envBannerDismissed';

export function EnvironmentSetupBanner() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Only show in DEV mode
    if (!import.meta.env.DEV) {
      setShow(false);
      setChecking(false);
      return;
    }

    // Check if user dismissed the banner
    const wasDismissed = localStorage.getItem(DISMISS_STORAGE_KEY) === 'true';
    if (wasDismissed) {
      setDismissed(true);
      setChecking(false);
      return;
    }

    // Try validated env first
    try {
      const validation = validateEnv(false);
      if (validation.valid) {
        setShow(false);
        setChecking(false);
        return;
      }
    } catch {
      // Validation failed, continue to runtime check
    }

    // Runtime health probe
    const performHealthCheck = async () => {
      try {
        const isHealthy = await checkBackendHealth();
        setShow(!isHealthy);
      } catch {
        // Any error - show banner
        setShow(true);
      } finally {
        setChecking(false);
      }
    };

    void performHealthCheck(); // performHealthCheck catches its own errors
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
  };

  if (!show || dismissed || checking) {
    return null;
  }

  return (
    <Alert variant="destructive" sx={{ borderRadius: 0, borderLeft: 0, borderRight: 0, borderTop: 0 }}>
      <WarningIcon sx={{ height: 16, width: 16 }} />
      <AlertTitle>Development Mode - Backend Not Connected</AlertTitle>
      <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <p>
          Supabase credentials are not configured. The app is running in offline demo mode with limited functionality.
        </p>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openSafeUrl('https://supabase.com/dashboard')}
          >
            <OpenInNewIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
            Get Supabase Credentials
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openSafeUrl('/env.example.txt')}
          >
            View Setup Guide
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
          >
            Dismiss
          </Button>
        </Box>
      </AlertDescription>
    </Alert>
  );
}

