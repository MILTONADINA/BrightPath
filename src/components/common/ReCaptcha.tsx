/**
 * reCAPTCHA v3 integration for form protection
 * Invisible challenge that runs on form submit
 */

import { useEffect } from "react";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (
        siteKey: string,
        options: { action: string }
      ) => Promise<string>;
    };
  }
}

const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

export function useRecaptcha() {
  useEffect(() => {
    if (!SITE_KEY) return;

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    script.async = true;
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  const executeRecaptcha = async (action: string): Promise<string | null> => {
    if (!SITE_KEY) {
      // Only warn in development - missing key is not critical
      if (import.meta.env.DEV) {
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.warn("reCAPTCHA site key not configured");
          })
          .catch(() => console.warn("[ReCaptcha] Logger import failed"));
      }
      return null;
    }

    return new Promise((resolve) => {
      if (typeof window.grecaptcha === "undefined") {
        // Only warn in development
        if (import.meta.env.DEV) {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.warn("reCAPTCHA not loaded");
            })
            .catch(() => console.warn("[ReCaptcha] Logger import failed"));
        }
        resolve(null);
        return;
      }

      window.grecaptcha.ready(() => {
        window
          .grecaptcha!.execute(SITE_KEY, { action })
          .then((token: string) => resolve(token))
          .catch(() => resolve(null));
      });
    });
  };

  return { executeRecaptcha };
}
