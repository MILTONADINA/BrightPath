/**
 * PWA Installation Hook
 * Manages Progressive Web App installation with robust error handling
 */

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const { profile } = useAuth();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstallable, setIsInstallable] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);

  // Ref to track if installation has been logged to prevent duplicates
  const hasLoggedInstallation = useRef(false);

  const logInstallation = React.useCallback(async (source: 'browser' | 'store') => {
    // Prevent duplicate logging
    if (hasLoggedInstallation.current) {
      prodConsole.log("Installation already logged, skipping duplicate log");
      return;
    }

    if (!profile?.tenant_id) {
      prodConsole.warn("Cannot log PWA installation: No tenant_id available");
      return;
    }

    const deviceInfo = {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      screenSize: `${window.screen.width}x${window.screen.height}`,
      timestamp: new Date().toISOString(),
    };

    try {
      const { error } = await (supabase as any)
        .from("pwa_installations")
        .insert({
          user_id: profile?.id || null,
          tenant_id: profile.tenant_id,
          device_info: deviceInfo,
          install_source: source,
        });

      if (error) {
        // Check if it's a duplicate entry error (user already has installation logged)
        if (error.code === '23505') {
          prodConsole.log("PWA installation already recorded for this user");
        } else {
          throw error;
        }
      }

      hasLoggedInstallation.current = true;
      prodConsole.log(`PWA installation logged successfully (source: ${source})`);
    } catch (error) {
      // Handle potential errors gracefully
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      prodConsole.error("Failed to log PWA installation:", errorMessage);
      // Don't throw - this is non-critical functionality
    }
  }, [profile]);

  useEffect(() => {
    // Check if already installed
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const isRunningStandalone = mediaQuery.matches || (window.navigator as { standalone?: boolean }).standalone === true;

    if (isRunningStandalone && !isInstalled) {
      setIsInstalled(true);
      // Only log if we haven't logged before
      if (!hasLoggedInstallation.current) {
        logInstallation('browser');
      }
    }

    // Listen for install prompt
    // Note: We don't call preventDefault() here because this hook is for programmatic use.
    // The component using this hook should handle preventDefault() when it actually wants to show the prompt.
    const handleBeforeInstallPrompt = (e: Event) => {
      setInstallPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
      prodConsole.log("PWA install prompt available");
    };

    // Listen for successful installation
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setInstallPrompt(null);
      prodConsole.log("PWA installed successfully");

      // Only log if we haven't logged before
      if (!hasLoggedInstallation.current) {
        logInstallation('browser');
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [logInstallation, isInstalled]);

  const promptInstall = async () => {
    if (!installPrompt) {
      setInstallError("Install prompt is not available");
      return;
    }

    try {
      setInstallError(null);
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      if (choice.outcome === 'accepted') {
        prodConsole.log("User accepted PWA install prompt");
        setIsInstallable(false);
        setInstallPrompt(null);
      } else {
        prodConsole.log("User dismissed PWA install prompt");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to show install prompt";
      prodConsole.error("Error showing PWA install prompt:", errorMessage);
      setInstallError(errorMessage);
    }
  };

  return {
    isInstalled,
    isInstallable,
    promptInstall,
    canInstall: isInstallable && !isInstalled,
    installError,
  };
}
