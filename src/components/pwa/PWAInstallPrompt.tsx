/**
 * PWA Install Prompt
 * Shows install prompt for PWA installation
 * Matches specification: "Install App" prompt logic
 */

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissCount, setDismissCount] = useState(0);
  const [lastDismissTime, setLastDismissTime] = useState<number | null>(null);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return;
    }

    // Check dismissal count and time
    const storedDismissCount = localStorage.getItem("pwa-install-dismiss-count");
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

    const handleBeforeInstallPrompt = (e: Event) => {
      // Only prevent default if we're going to show our custom prompt
      // This prevents the browser warning about preventDefault() without prompt()
      if (shouldShowPrompt) {
        e.preventDefault();
        setDeferredPrompt(e as BeforeInstallPromptEvent);

        // Show prompt after a delay
        setTimeout(() => {
          setShowPrompt(true);
        }, 3000); // Show after 3 seconds
      }
      // If we're not showing the prompt, let the browser handle it normally
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setShowPrompt(false);
      setDeferredPrompt(null);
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

    localStorage.setItem("pwa-install-dismiss-count", newCount.toString());
    localStorage.setItem("pwa-install-last-dismiss", Date.now().toString());
  };

  if (!showPrompt || !deferredPrompt) return null;

  return (
    <Dialog open={showPrompt} onOpenChange={setShowPrompt}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Install SchoolHub App</DialogTitle>
          <DialogDescription>
            Install our app for a better experience. Get quick access, offline support, and push notifications.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
            <li>Access your school data offline</li>
            <li>Faster loading and better performance</li>
            <li>Push notifications for important updates</li>
            <li>Add to your home screen for quick access</li>
          </ul>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleDismiss}>
            <X className="h-4 w-4 mr-2" />
            Not Now
          </Button>
          <Button onClick={handleInstall}>
            <Download className="h-4 w-4 mr-2" />
            Install App
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
