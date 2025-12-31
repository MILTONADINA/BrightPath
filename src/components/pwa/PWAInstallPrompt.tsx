/**
 * PWA Install Prompt
 * Shows install prompt for PWA installation
 * Matches specification: "Install App" prompt logic
 */

import { useState, useEffect, useRef } from "react";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissCount, setDismissCount] = useState(0);
  const [lastDismissTime, setLastDismissTime] = useState<number | null>(null);
  const promptShownRef = useRef(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return;
    }

    // Check dismissal count and time
    const storedDismissCount = localStorage.getItem(
      "pwa-install-dismiss-count"
    );
    const storedLastDismiss = localStorage.getItem("pwa-install-last-dismiss");

    let shouldShowPrompt = true;

    if (storedDismissCount) {
      setDismissCount(parseInt(storedDismissCount, 10));
    }

    if (storedLastDismiss) {
      const lastDismiss = parseInt(storedLastDismiss, 10);
      setLastDismissTime(lastDismiss);

      // Show again after 24 hours or if dismissed less than 3 times
      const hoursSinceDismiss = (Date.now() - lastDismiss) / (1000 * 60 * 60);
      if (parseInt(storedDismissCount, 10) < 3 && hoursSinceDismiss < 24) {
        shouldShowPrompt = false; // Don't show yet
      }
    }

    let timeoutId: NodeJS.Timeout | null = null;

    const handleBeforeInstallPrompt = (e: Event) => {
      try {
        // Only prevent default if we're going to show our custom prompt
        // This prevents the browser warning about preventDefault() without prompt()
        if (shouldShowPrompt) {
          e.preventDefault();
          const promptEvent = e as BeforeInstallPromptEvent;
          setDeferredPrompt(promptEvent);
          deferredPromptRef.current = promptEvent;

          // Show prompt after a delay
          timeoutId = setTimeout(() => {
            setShowPrompt(true);
            promptShownRef.current = true;
          }, 3000); // Show after 3 seconds
        }
        // If we're not showing the prompt, let the browser handle it normally
      } catch (error) {
        // Silently handle any errors to prevent blocking execution
        // If there's an error, let the browser handle the prompt normally
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );

      // Cleanup: If component unmounts before showing prompt, restore browser behavior
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      // If we prevented default but never showed the prompt, we need to restore browser behavior
      // However, calling prompt() here would show a blocking dialog, so we just clear it
      // The browser will show the prompt again on the next beforeinstallprompt event
      // This satisfies the requirement: we only call preventDefault() when we intend to show our prompt
      if (deferredPromptRef.current && !promptShownRef.current) {
        deferredPromptRef.current = null;
      }
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setShowPrompt(false);
      setDeferredPrompt(null);
      deferredPromptRef.current = null;
      localStorage.removeItem("pwa-install-dismiss-count");
      localStorage.removeItem("pwa-install-last-dismiss");
    } else {
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    const newCount = dismissCount + 1;
    setDismissCount(newCount);
    setLastDismissTime(Date.now());
    setShowPrompt(false);

    // Clear the deferred prompt - browser will show it again on next beforeinstallprompt event
    // We don't call prompt() here because it would show a blocking dialog
    // The browser requirement is satisfied because we only call preventDefault() when we show our custom prompt
    setDeferredPrompt(null);
    deferredPromptRef.current = null;

    localStorage.setItem("pwa-install-dismiss-count", newCount.toString());
    localStorage.setItem("pwa-install-last-dismiss", Date.now().toString());
  };

  if (!showPrompt || !deferredPrompt) return null;

  const handleDialogChange = (open: boolean) => {
    if (!open && deferredPrompt) {
      // Dialog closed without user action - restore browser prompt
      handleDismiss();
    } else {
      setShowPrompt(open);
    }
  };

  return (
    <Dialog open={showPrompt} onOpenChange={handleDialogChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Install SchoolHub App</DialogTitle>
          <DialogDescription>
            Install our app for a better experience. Get quick access, offline
            support, and push notifications.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4 pb-6">
          <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
            <li>Access your school data offline</li>
            <li>Faster loading and better performance</li>
            <li>Push notifications for important updates</li>
            <li>Add to your home screen for quick access</li>
          </ul>
        </div>
        <DialogFooter className="sm:justify-center gap-3 mt-4">
          <Button variant="outline" onClick={handleDismiss}>
            <CloseIcon className="h-4 w-4 mr-2" />
            Not Now
          </Button>
          <Button onClick={handleInstall}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Install App
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
