/**
 * Environment Setup Banner
 * Shows when Supabase credentials are not configured
 */

import { AlertTriangle, ExternalLink } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';

export function EnvironmentSetupBanner() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    // Check if credentials are placeholder values
    const isPlaceholder =
      !url ||
      !key ||
      url.includes('your-project-url') ||
      key.includes('your-supabase-anon-key') ||
      url === 'http://localhost:54321';

    setShow(isPlaceholder);
  }, []);

  if (!show || dismissed) {
    return null;
  }

  return (
    <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
      <AlertTriangle className="h-4 w-4" />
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
            <ExternalLink className="h-3 w-3 mr-1" />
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
            onClick={() => setDismissed(true)}
          >
            Dismiss
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

