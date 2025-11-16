/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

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
        } catch (e) {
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

    // Initialize Sentry only if analytics consented
    if (prefs.analytics && import.meta.env.PROD) {
      import('@/lib/monitoring/sentry').then(({ initSentry }) => {
        initSentry();
      });
    }
  };

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
    >
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle id="cookie-consent-title">Cookie Preferences</CardTitle>
              <CardDescription id="cookie-consent-description">
                We use cookies to enhance your experience and analyze site usage.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => setIsVisible(false)}
              aria-label="Close cookie banner"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        {showDetails && (
          <CardContent className="space-y-4">
            <div className="space-y-4">
              {/* Necessary Cookies */}
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="necessary"
                  checked={preferences.necessary}
                  disabled
                  aria-label="Necessary cookies (required)"
                />
                <div className="flex-1">
                  <Label htmlFor="necessary" className="font-medium">
                    Necessary Cookies (Required)
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Essential for the website to function. Cannot be disabled.
                  </p>
                </div>
              </div>

              {/* Functional Cookies */}
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="functional"
                  checked={preferences.functional}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, functional: !!checked })
                  }
                  aria-label="Functional cookies"
                />
                <div className="flex-1">
                  <Label htmlFor="functional" className="font-medium">
                    Functional Cookies
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Remember your preferences and settings (theme, language).
                  </p>
                </div>
              </div>

              {/* Analytics Cookies */}
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="analytics"
                  checked={preferences.analytics}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, analytics: !!checked })
                  }
                  aria-label="Analytics cookies"
                />
                <div className="flex-1">
                  <Label htmlFor="analytics" className="font-medium">
                    Analytics Cookies
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Help us understand how you use our service (Sentry, Web Vitals).
                  </p>
                </div>
              </div>

              {/* Marketing Cookies */}
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="marketing"
                  checked={preferences.marketing}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, marketing: !!checked })
                  }
                  aria-label="Marketing cookies"
                />
                <div className="flex-1">
                  <Label htmlFor="marketing" className="font-medium">
                    Marketing Cookies
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Used to deliver relevant advertisements and measure effectiveness.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              You can change your preferences anytime in Settings → Privacy.
              See our{" "}
              <a href="/privacy" className="underline hover:text-foreground">
                Privacy Policy
              </a>{" "}
              for more information.
            </p>
          </CardContent>
        )}

        <CardFooter className="flex flex-col sm:flex-row gap-2">
          {!showDetails ? (
            <>
              <Button
                variant="outline"
                onClick={() => setShowDetails(true)}
                className="flex-1 sm:flex-none"
              >
                Customize
              </Button>
              <Button
                variant="outline"
                onClick={handleRejectAll}
                className="flex-1 sm:flex-none"
              >
                Reject All
              </Button>
              <Button
                onClick={handleAcceptAll}
                className="flex-1 sm:flex-none"
              >
                Accept All
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => setShowDetails(false)}
                className="flex-1 sm:flex-none"
              >
                Back
              </Button>
              <Button
                onClick={handleAcceptSelected}
                className="flex-1 sm:flex-none"
              >
                Save Preferences
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

// Hook to check if user has consented to specific cookie category
// eslint-disable-next-line react-refresh/only-export-components
export function useCookieConsent(category: keyof CookiePreferences): boolean {
  const [hasConsent, setHasConsent] = useState(false);

  useEffect(() => {
    const savedPrefs = localStorage.getItem(COOKIE_PREFERENCES_KEY);
    if (savedPrefs) {
      try {
        const prefs: CookiePreferences = JSON.parse(savedPrefs);
        setHasConsent(prefs[category]);
      } catch (e) {
        setHasConsent(false);
      }
    }
  }, [category]);

  return hasConsent;
}

// Get current cookie preferences
// eslint-disable-next-line react-refresh/only-export-components
export function getCookiePreferences(): CookiePreferences | null {
  const savedPrefs = localStorage.getItem(COOKIE_PREFERENCES_KEY);
  if (savedPrefs) {
    try {
      return JSON.parse(savedPrefs);
    } catch (e) {
      return null;
    }
  }
  return null;
}

