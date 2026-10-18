/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from "react";
import { prodConsole } from "@/lib/production-logger";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { isTelemetryPermitted } from "@/lib/telemetry/telemetry-gate";

interface CookiePreferences {
  necessary: boolean;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
}

const COOKIE_CONSENT_KEY = 'cookie-consent';
const COOKIE_PREFERENCES_KEY = 'cookie-preferences';

export function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    necessary: true, // Always true, cannot be disabled
    functional: true,
    analytics: false,
    marketing: false,
  });

  useEffect(() => {
    // Check if user has already consented
    const hasConsented = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!hasConsented) {
      // Show banner after 1 second delay
      const timer = setTimeout(() => setIsVisible(true), 1000);
      return () => clearTimeout(timer);
    } else {
      // Load saved preferences
      const savedPrefs = localStorage.getItem(COOKIE_PREFERENCES_KEY);
      if (savedPrefs) {
        try {
          setPreferences(JSON.parse(savedPrefs));
        } catch {
          // Invalid JSON, use defaults
        }
      }
    }
  }, []);

  const handleAcceptAll = () => {
    const allAccepted: CookiePreferences = {
      necessary: true,
      functional: true,
      analytics: true,
      marketing: true,
    };
    saveConsent(allAccepted);
  };

  const handleAcceptSelected = () => {
    saveConsent(preferences);
  };

  const handleRejectAll = () => {
    const minimal: CookiePreferences = {
      necessary: true, // Necessary cookies cannot be rejected
      functional: false,
      analytics: false,
      marketing: false,
    };
    saveConsent(minimal);
  };

  const saveConsent = (prefs: CookiePreferences) => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'true');
    localStorage.setItem(COOKIE_PREFERENCES_KEY, JSON.stringify(prefs));
    setIsVisible(false);

    // Apply preferences (disable analytics if not consented)
    if (!prefs.analytics) {
      // Disable analytics tracking
      if (typeof window !== 'undefined') {
        (window as { 'ga-disable'?: boolean })['ga-disable'] = true;
      }
    }

    // Initialize Sentry only if analytics consented AND the telemetry gate
    // permits it (INV-SEC-032): consent narrows telemetry, it never widens it.
    if (prefs.analytics && import.meta.env.PROD && isTelemetryPermitted('sentry')) {
      import('@/lib/monitoring/sentry')
        .then(({ initSentry }) => initSentry())
        .catch((error: unknown) => {
          prodConsole.error('Failed to initialize Sentry after consent:', error);
        });
    }
  };

  if (!isVisible) return null;

  return (
    <Box
      sx={{ position: 'fixed', inset: 0, display: 'flex', alignItems: { xs: 'flex-end', sm: 'center' }, justifyContent: 'center', p: 2, zIndex: 50, bgcolor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
    >
      <Card sx={{ width: '100%', maxWidth: '2xl' }}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle id="cookie-consent-title">Cookie Preferences</CardTitle>
              <CardDescription id="cookie-consent-description">
                We use cookies to enhance your experience and analyze site usage.
              </CardDescription>
            </Box>
            <Button
              variant="ghost"
              size="icon"
              sx={{ flexShrink: 0 }}
              onClick={() => setIsVisible(false)}
              aria-label="Close cookie banner"
            >
              <CloseIcon sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>

        {showDetails && (
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Necessary Cookies */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id="necessary"
                  checked={preferences.necessary}
                  disabled
                  aria-label="Necessary cookies (required)"
                />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor="necessary" sx={{ fontWeight: 500 }}>
                    Necessary Cookies (Required)
                  </Label>
                  <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>
                    Essential for the website to function. Cannot be disabled.
                  </Box>
                </Box>
              </Box>

              {/* Functional Cookies */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id="functional"
                  checked={preferences.functional}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, functional: !!checked })
                  }
                  aria-label="Functional cookies"
                />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor="functional" sx={{ fontWeight: 500 }}>
                    Functional Cookies
                  </Label>
                  <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>
                    Remember your preferences and settings (theme, language).
                  </Box>
                </Box>
              </Box>

              {/* Analytics Cookies */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id="analytics"
                  checked={preferences.analytics}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, analytics: !!checked })
                  }
                  aria-label="Analytics cookies"
                />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor="analytics" sx={{ fontWeight: 500 }}>
                    Analytics Cookies
                  </Label>
                  <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>
                    Help us understand how you use our service (Sentry, Web Vitals).
                  </Box>
                </Box>
              </Box>

              {/* Marketing Cookies */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Checkbox
                  id="marketing"
                  checked={preferences.marketing}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, marketing: !!checked })
                  }
                  aria-label="Marketing cookies"
                />
                <Box sx={{ flex: 1 }}>
                  <Label htmlFor="marketing" sx={{ fontWeight: 500 }}>
                    Marketing Cookies
                  </Label>
                  <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>
                    Used to deliver relevant advertisements and measure effectiveness.
                  </Box>
                </Box>
              </Box>
            </Box>

            <Box component="p" sx={{  fontSize: '0.75rem' ,  color: 'text.secondary'  }}>
              You can change your preferences anytime in Settings &rarr; Privacy.
              See our{" "}
              <Box component="a" href="/privacy" sx={{ textDecoration: 'underline', '&:hover': { color: 'text.primary' } }}>
                Privacy Policy
              </Box>{" "}
              for more information.
            </Box>
          </CardContent>
        )}

        <CardFooter sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: 1 }}>
          {!showDetails ? (
            <>
              <Button
                variant="outline"
                onClick={() => setShowDetails(true)}
                sx={{ flex: { sm: 'none' } }}
              >
                Customize
              </Button>
              <Button
                variant="outline"
                onClick={handleRejectAll}
                sx={{ flex: { sm: 'none' } }}
              >
                Reject All
              </Button>
              <Button
                onClick={handleAcceptAll}
                sx={{ flex: { sm: 'none' } }}
              >
                Accept All
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => setShowDetails(false)}
                sx={{ flex: { sm: 'none' } }}
              >
                Back
              </Button>
              <Button
                onClick={handleAcceptSelected}
                sx={{ flex: { sm: 'none' } }}
              >
                Save Preferences
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </Box>
  );
}

// Hook to check if user has consented to specific cookie category
export function useCookieConsent(category: keyof CookiePreferences): boolean {
  const [hasConsent, setHasConsent] = useState(false);

  useEffect(() => {
    const savedPrefs = localStorage.getItem(COOKIE_PREFERENCES_KEY);
    if (savedPrefs) {
      try {
        const prefs: CookiePreferences = JSON.parse(savedPrefs);
        setHasConsent(prefs[category]);
      } catch {
        setHasConsent(false);
      }
    }
  }, [category]);

  return hasConsent;
}

// Get current cookie preferences
export function getCookiePreferences(): CookiePreferences | null {
  const savedPrefs = localStorage.getItem(COOKIE_PREFERENCES_KEY);
  if (savedPrefs) {
    try {
      return JSON.parse(savedPrefs);
    } catch {
      return null;
    }
  }
  return null;
}
