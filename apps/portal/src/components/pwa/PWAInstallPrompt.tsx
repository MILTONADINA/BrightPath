/**
 * PWA Install Prompt
 * Minimal popup with X button to dismiss
 */

import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import GetAppIcon from "@mui/icons-material/GetApp";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    // Check if dismissed in this session
    const dismissed = sessionStorage.getItem("pwa-install-dismissed");
    if (dismissed) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Show after short delay
      setTimeout(() => setShowPrompt(true), 2000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    sessionStorage.setItem("pwa-install-dismissed", "true");
  };

  if (!showPrompt || !deferredPrompt) return null;

  return (
    <Box sx={{ position: 'fixed', bottom: 16, right: 16, zIndex: 50, '@keyframes slideInFromBottom': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } }, animation: 'slideInFromBottom 0.3s ease-out' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 2, pr: 1, py: 1, bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 2, boxShadow: 3 }}>
        <GetAppIcon sx={{ height: 16, width: 16 }} />
        <Box
          component="button"
          onClick={handleInstall}
          sx={{ fontSize: '0.875rem', fontWeight: 500, textDecoration: 'none', transition: 'all 0.2s', '&:hover': { textDecoration: 'underline', opacity: 0.9 }, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', p: 0 }}
        >
          Install App
        </Box>
        <Box
          component="button"
          onClick={handleDismiss}
          sx={{ p: 0.75, borderRadius: '50%', transition: 'all 0.2s', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)', transform: 'scale(1.1)' }, '&:active': { transform: 'scale(0.95)' }, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
          aria-label="Dismiss"
        >
          <CloseIcon sx={{ height: 16, width: 16 }} />
        </Box>
      </Box>
    </Box>
  );
}
