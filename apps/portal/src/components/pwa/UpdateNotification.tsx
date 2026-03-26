/**
 * PWA Update Notification
 * Shows update banner with reload option and force update after multiple dismissals
 */

import { useState, useEffect, useCallback } from "react";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";

const DISMISSAL_KEY = "pwa-update-dismissals";
const MAX_DISMISSALS = 3;
const DISMISSAL_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

interface DismissalRecord {
  count: number;
  lastDismissed: number;
}

export function UpdateNotification() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [dismissalCount, setDismissalCount] = useState(0);
  const [forceUpdate, setForceUpdate] = useState(false);

  // Disable in development mode to prevent intrusive popups from HMR updates
  // Service workers and PWA updates should only run in production
  const isDev = import.meta.env.DEV;

  // Load dismissal count from localStorage
  useEffect(() => {
    if (isDev) return;
    const stored = localStorage.getItem(DISMISSAL_KEY);
    if (stored) {
      try {
        const record: DismissalRecord = JSON.parse(stored);
        const now = Date.now();

        // Reset if expired (24 hours)
        if (now - record.lastDismissed > DISMISSAL_EXPIRY_MS) {
          localStorage.removeItem(DISMISSAL_KEY);
          setDismissalCount(0);
        } else {
          setDismissalCount(record.count);
          // Force update if max dismissals reached
          if (record.count >= MAX_DISMISSALS) {
            setForceUpdate(true);
          }
        }
      } catch {
        // Invalid data, reset
        localStorage.removeItem(DISMISSAL_KEY);
      }
    }
  }, [isDev]);

  // Check for service worker updates
  useEffect(() => {
    if (isDev) return;
    if (!("serviceWorker" in navigator)) return;

    let reg: ServiceWorkerRegistration | null = null;
    let updateIntervalId: NodeJS.Timeout | null = null;

    const checkForUpdates = async () => {
      try {
        reg = await navigator.serviceWorker.ready;
        setRegistration(reg);

        // Check if there's a waiting service worker
        if (reg.waiting) {
          setShowUpdate(true);
          return;
        }

        // Listen for updates
        reg.addEventListener("updatefound", () => {
          const newWorker = reg?.installing;
          if (newWorker) {
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed") {
                // Only show if there's a controller (not first install)
                if (navigator.serviceWorker.controller) {
                  setShowUpdate(true);
                }
              }
            });
          }
        });

        // Periodic check for updates (every 5 minutes)
        updateIntervalId = setInterval(async () => {
          try {
            await reg?.update();
          } catch {
            // Silently fail - update check is non-critical
          }
        }, 5 * 60 * 1000);
      } catch {
        // Service worker not available or error
      }
    };

    checkForUpdates();

    // Also check on page visibility change
    const handleVisibilityChange = () => {
      if (!document.hidden && reg) {
        reg.update().catch(() => {
          // Silently fail
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (updateIntervalId) {
        clearInterval(updateIntervalId);
      }
    };
  }, [isDev]);

  const handleReload = useCallback(() => {
    if (!registration?.waiting) {
      // Fallback: just reload
      window.location.reload();
      return;
    }

    setIsUpdating(true);

    // Send skip waiting message to service worker
    registration.waiting.postMessage({ type: "SKIP_WAITING" });

    // Listen for controller change
    const handleControllerChange = () => {
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    // Fallback: reload after 1 second if controller doesn't change
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  }, [registration]);

  const handleDismiss = useCallback(() => {
    setShowUpdate(false);

    // Increment dismissal count
    const newCount = dismissalCount + 1;
    setDismissalCount(newCount);

    const record: DismissalRecord = {
      count: newCount,
      lastDismissed: Date.now(),
    };

    localStorage.setItem(DISMISSAL_KEY, JSON.stringify(record));

    // Force update if max dismissals reached
    if (newCount >= MAX_DISMISSALS) {
      setForceUpdate(true);
      toast.warning(
        "Update required. The app will reload automatically to apply the latest version.",
        { duration: 5000 }
      );

      // Force reload after a short delay
      setTimeout(() => {
        handleReload();
      }, 2000);
    } else {
      toast.info(
        `Update dismissed. You can reload later. (${newCount}/${MAX_DISMISSALS} dismissals)`,
        { duration: 3000 }
      );
    }
  }, [dismissalCount, handleReload]);

  // Auto-reload if force update is required
  useEffect(() => {
    if (forceUpdate && showUpdate) {
      const timer = setTimeout(() => {
        handleReload();
      }, 5000); // Give user 5 seconds before forcing

      return () => clearTimeout(timer);
    }
  }, [forceUpdate, showUpdate, handleReload]);

  // Disable in development mode
  if (isDev || !showUpdate) {
    return null;
  }

  return (
    <Box sx={{ position: 'fixed', bottom: 16, right: 16, zIndex: 50, maxWidth: 'md', '@keyframes slideInFromBottom': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } }, animation: 'slideInFromBottom 0.3s ease-out' }}>
      <Alert
        variant={forceUpdate ? "destructive" : "default"}
        sx={{ boxShadow: 3, border: '2px solid', borderColor: 'divider' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
          <Box sx={{ flexShrink: 0 }}>
            {forceUpdate ? (
              <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
            ) : (
              <RefreshIcon sx={{ height: 20, width: 20 }} />
            )}
          </Box>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <AlertTitle sx={{ fontSize: '1rem', fontWeight: 600 }}>
              {forceUpdate
                ? "Update Required"
                : "Update Available"}
            </AlertTitle>
            <AlertDescription sx={{ fontSize: '0.875rem' }}>
              {forceUpdate ? (
                <>
                  A new version is available and must be installed. The app will reload automatically in a few seconds.
                  {dismissalCount >= MAX_DISMISSALS && (
                    <Box component="span" sx={{ display: 'block', mt: 0.5, fontSize: '0.75rem' }}>
                      You've dismissed this update {MAX_DISMISSALS} times. Please reload to continue.
                    </Box>
                  )}
                </>
              ) : (
                <>
                  A new version of the app is available. Reload to get the latest features and improvements.
                  {dismissalCount > 0 && (
                    <Box component="span" sx={{ display: 'block', mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
                      Dismissed {dismissalCount}/{MAX_DISMISSALS} times
                    </Box>
                  )}
                </>
              )}
            </AlertDescription>
            <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
              <Button
                onClick={handleReload}
                size="sm"
                variant={forceUpdate ? "default" : "default"}
                disabled={isUpdating}
                sx={{ flex: 1 }}
              >
                {isUpdating ? (
                  <>
                    <RefreshIcon sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                    Updating...
                  </>
                ) : (
                  <>
                    <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Reload Now
                  </>
                )}
              </Button>
              {!forceUpdate && (
                <Button
                  onClick={handleDismiss}
                  size="sm"
                  variant="outline"
                  sx={{ flexShrink: 0 }}
                >
                  <CloseIcon sx={{ height: 16, width: 16 }} />
                </Button>
              )}
            </Box>
          </Box>
        </Box>
      </Alert>
    </Box>
  );
}
