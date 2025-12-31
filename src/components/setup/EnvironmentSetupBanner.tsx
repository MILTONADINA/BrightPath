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
        // Resolve base URL with fallback
        const url = import.meta.env.VITE_SUPABASE_URL ??
          (import.meta.env.VITE_SUPABASE_PROJECT_ID
            ? `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co`
            : undefined);

        const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

        if (!url || !key) {
          setShow(true);
          setChecking(false);
          return;
        }

        // Perform health check with timeout
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);

        try {
          const response = await fetch(`${url}/auth/v1/health`, {
            method: 'HEAD',
            signal: controller.signal,
            headers: {
              'apikey': key,
            },
          });

          clearTimeout(timeout);

          // If health check succeeds, hide banner
          setShow(!response.ok);
        } catch (error) {
          clearTimeout(timeout);
          // Network error or timeout - show banner
          setShow(true);
        }
      } catch (error) {
        // Any other error - show banner
        setShow(true);
      } finally {
        setChecking(false);
      }
    };

    performHealthCheck();
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
  };

  if (!show || dismissed || checking) {
    return null;
  }

  return (
    <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
      <WarningIcon className="h-4 w-4" />
      <AlertTitle>Development Mode - Backend Not Connected</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          Supabase credentials are not configured. The app is running in offline demo mode with limited functionality.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('https://supabase.com/dashboard', '_blank')}
          >
            <OpenInNewIcon className="h-3 w-3 mr-1" />
            Get Supabase Credentials
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/env.example.txt', '_blank')}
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
        </div>
      </AlertDescription>
    </Alert>
  );
}

